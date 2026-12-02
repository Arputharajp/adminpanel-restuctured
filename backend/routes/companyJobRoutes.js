/**
 * ============================================================================
 * COMPANY JOB ROUTES (backend/routes/companyJobRoutes.js)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const CompanyJob = require("../models/CompanyJob");
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// 1. List company-job mappings with company, job & country details
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query || {};
        let query = `
            SELECT
                cj.id,
                cj.company_id,
                cj.job_id,
                cj.created_by,
                cj.created_time,
                cj.updated_by,
                cj.updated_time,
                cj.status,
                c.name AS company_name,
                c.logo AS company_logo,
                j.title AS job_title,
                j.opening_count,
                j.education,
                j.min_experience,
                j.country_id,
                co.name AS country_name,
                DATE_FORMAT(j.closing_date, '%Y-%m-%d') AS closing_date,
                j.status AS job_status
            FROM \`company_job\` cj
            LEFT JOIN \`company\` c ON c.id = cj.company_id
            LEFT JOIN \`job\` j ON j.id = cj.job_id
            LEFT JOIN \`country\` co ON co.id = j.country_id
            WHERE 1=1
        `;
        const queryParams = [];

        if (params.search && String(params.search).trim()) {
            query += " AND (c.name LIKE ? OR j.title LIKE ? OR co.name LIKE ?)";
            const s = `%${String(params.search).trim()}%`;
            queryParams.push(s, s, s);
        }

        if (params.company_id && params.company_id !== "all") {
            query += " AND cj.company_id = ?";
            queryParams.push(Number(params.company_id));
        }

        if (params.job_id && params.job_id !== "all") {
            query += " AND cj.job_id = ?";
            queryParams.push(Number(params.job_id));
        }

        if (params.status && params.status !== "all") {
            query += " AND cj.status = ?";
            queryParams.push(String(params.status).trim().toLowerCase());
        }

        query += " ORDER BY cj.id DESC";

        const [allRows] = await sequelize.query(query, { replacements: queryParams });
        const total = allRows.length;

        if (params.all === "true" || params.pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Company jobs retrieved successfully",
                totalRecords: total,
                total,
                data: allRows
            });
        }

        const page = Math.max(1, parseInt(params.page, 10) || 1);
        const pageSize = Math.max(1, parseInt(params.pageSize || params.limit, 10) || 10);
        const startIndex = (page - 1) * pageSize;
        const paginatedRows = allRows.slice(startIndex, startIndex + pageSize);

        return res.status(200).json({
            success: true,
            message: "Company jobs retrieved successfully",
            totalRecords: total,
            total,
            page,
            pageSize,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
            data: paginatedRows
        });
    } catch (error) {
        console.error("List company jobs error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve company jobs"
        });
    }
});

// 2. Get single company_job by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid company job ID" });
        }
        const [rows] = await sequelize.query(
            `SELECT
                cj.*,
                c.name AS company_name,
                c.logo AS company_logo,
                j.title AS job_title,
                j.description AS job_description,
                j.opening_count,
                j.education,
                j.min_experience,
                j.country_id,
                co.name AS country_name,
                DATE_FORMAT(j.closing_date, '%Y-%m-%d') AS closing_date
             FROM \`company_job\` cj
             LEFT JOIN \`company\` c ON c.id = cj.company_id
             LEFT JOIN \`job\` j ON j.id = cj.job_id
             LEFT JOIN \`country\` co ON co.id = j.country_id
             WHERE cj.id = ?
             LIMIT 1`,
            { replacements: [id] }
        );

        if (!rows || rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Company job mapping not found"
            });
        }

        return res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error("Get company job error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve company job"
        });
    }
});

// 3. Assign job to company (or multiple companies): deletes old company_job records for that job_id and inserts the new ones
router.post("/add", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { company_id, company_ids, job_id, status } = req.body || {};
        const jobIdNum = Number(job_id);

        if (!jobIdNum || !Number.isInteger(jobIdNum) || jobIdNum <= 0) {
            return res.status(400).json({ success: false, message: "Valid job_id is required" });
        }

        const rawCompanyIds = Array.isArray(company_ids)
            ? company_ids
            : company_id !== undefined && company_id !== null && company_id !== ""
                ? [company_id]
                : [];
        const uniqueCompanyIds = [...new Set(rawCompanyIds.map((c) => Number(c)).filter((c) => Number.isInteger(c) && c > 0))];

        if (uniqueCompanyIds.length === 0) {
            return res.status(400).json({ success: false, message: "At least one valid company_id is required" });
        }

        const [jobRows] = await sequelize.query("SELECT id FROM `job` WHERE id = ? LIMIT 1", {
            replacements: [jobIdNum]
        });
        if (!jobRows || jobRows.length === 0) {
            return res.status(400).json({ success: false, message: "Selected job does not exist" });
        }

        const [companyRows] = await sequelize.query(
            "SELECT id FROM `company` WHERE id IN (?)",
            { replacements: [uniqueCompanyIds] }
        );
        if (!companyRows || companyRows.length !== uniqueCompanyIds.length) {
            return res.status(400).json({ success: false, message: "One or more selected companies do not exist" });
        }

        const now = new Date();
        const userId = req.user?.id || null;
        const normStatus = String(status || "active").toLowerCase() === "inactive" ? "inactive" : "active";

        const createdRecords = await sequelize.transaction(async (t) => {
            // Delete old posted company_job records for this job_id before inserting the new ones
            await sequelize.query("DELETE FROM `company_job` WHERE job_id = ?", {
                replacements: [jobIdNum],
                transaction: t
            });

            const inserted = [];
            for (const cid of uniqueCompanyIds) {
                const record = await CompanyJob.create(
                    {
                        company_id: cid,
                        job_id: jobIdNum,
                        created_by: userId,
                        created_time: now,
                        updated_by: userId,
                        updated_time: now,
                        status: normStatus
                    },
                    { transaction: t }
                );
                inserted.push(record);
            }
            return inserted;
        });

        return res.status(201).json({
            success: true,
            message: "Company job updated successfully",
            data: Array.isArray(company_ids) ? createdRecords : createdRecords[0],
            records: createdRecords
        });
    } catch (error) {
        console.error("Create company job error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to assign company job"
        });
    }
});

// 4. Update company_job mapping
router.put("/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid company job ID" });
        }
        const existing = await CompanyJob.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Company job mapping not found" });
        }

        const { company_id, company_ids, job_id, status } = req.body || {};
        const nextJobId = job_id !== undefined ? Number(job_id) : existing.job_id;
        if (!nextJobId || !Number.isInteger(nextJobId) || nextJobId <= 0) {
            return res.status(400).json({ success: false, message: "Valid job_id is required" });
        }

        if (Array.isArray(company_ids)) {
            const uniqueCompanyIds = [...new Set(company_ids.map((c) => Number(c)).filter((c) => Number.isInteger(c) && c > 0))];
            if (uniqueCompanyIds.length === 0) {
                return res.status(400).json({ success: false, message: "At least one valid company_id is required" });
            }
            const [[jobRows], [companyRows]] = await Promise.all([
                sequelize.query("SELECT id FROM `job` WHERE id = ? LIMIT 1", { replacements: [nextJobId] }),
                sequelize.query("SELECT id FROM `company` WHERE id IN (?)", { replacements: [uniqueCompanyIds] })
            ]);
            if (!jobRows || jobRows.length === 0) {
                return res.status(400).json({ success: false, message: "Selected job does not exist" });
            }
            if (!companyRows || companyRows.length !== uniqueCompanyIds.length) {
                return res.status(400).json({ success: false, message: "One or more selected companies do not exist" });
            }

            const now = new Date();
            const userId = req.user?.id || null;
            const normStatus = status !== undefined
                ? (String(status).toLowerCase() === "inactive" ? "inactive" : "active")
                : existing.status;

            const updatedRecords = await sequelize.transaction(async (t) => {
                await sequelize.query("DELETE FROM `company_job` WHERE job_id = ?", {
                    replacements: [nextJobId],
                    transaction: t
                });
                const inserted = [];
                for (const cid of uniqueCompanyIds) {
                    const rec = await CompanyJob.create(
                        {
                            company_id: cid,
                            job_id: nextJobId,
                            created_by: userId,
                            created_time: now,
                            updated_by: userId,
                            updated_time: now,
                            status: normStatus
                        },
                        { transaction: t }
                    );
                    inserted.push(rec);
                }
                return inserted;
            });

            return res.json({
                success: true,
                message: "Company job updated successfully",
                data: updatedRecords,
                records: updatedRecords
            });
        }

        const nextCompanyId = company_id !== undefined ? Number(company_id) : existing.company_id;
        if (!nextCompanyId || !Number.isInteger(nextCompanyId) || nextCompanyId <= 0) {
            return res.status(400).json({ success: false, message: "Valid company_id is required" });
        }

        const [[companyRows], [jobRows]] = await Promise.all([
            sequelize.query("SELECT id FROM `company` WHERE id = ? LIMIT 1", { replacements: [nextCompanyId] }),
            sequelize.query("SELECT id FROM `job` WHERE id = ? LIMIT 1", { replacements: [nextJobId] })
        ]);

        if (!companyRows || companyRows.length === 0) {
            return res.status(400).json({ success: false, message: "Selected company does not exist" });
        }
        if (!jobRows || jobRows.length === 0) {
            return res.status(400).json({ success: false, message: "Selected job does not exist" });
        }

        const updated = await sequelize.transaction(async (t) => {
            await sequelize.query("DELETE FROM `company_job` WHERE job_id = ? AND id != ?", {
                replacements: [nextJobId, id],
                transaction: t
            });
            await CompanyJob.update(
                {
                    company_id: nextCompanyId,
                    job_id: nextJobId,
                    updated_by: req.user?.id || null,
                    updated_time: new Date(),
                    status: status !== undefined ? (String(status).toLowerCase() === "inactive" ? "inactive" : "active") : existing.status
                },
                { where: { id }, transaction: t }
            );
            return CompanyJob.findByPk(id, { raw: true, transaction: t });
        });

        return res.json({
            success: true,
            message: "Company job updated successfully",
            data: updated
        });
    } catch (error) {
        console.error("Update company job error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to update company job"
        });
    }
});

// 5. Delete company_job mapping
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid company job ID" });
        }
        const existing = await CompanyJob.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Company job mapping not found" });
        }

        await CompanyJob.destroy({ where: { id } });

        return res.json({
            success: true,
            message: "Company job removed successfully",
            id: Number(id)
        });
    } catch (error) {
        console.error("Delete company job error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to delete company job"
        });
    }
});

module.exports = router;
