/**
 * ============================================================================
 * JOB ROUTES (backend/routes/jobRoutes.js)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const Job = require("../models/Job");
const CompanyJob = require("../models/CompanyJob");
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// 1. List jobs with search, status, country filter & pagination
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query || {};
        let query = `
            SELECT
                j.id,
                j.title,
                j.description,
                j.opening_count,
                j.education,
                j.min_experience,
                j.country_id,
                co.name AS country_name,
                DATE_FORMAT(j.closing_date, '%Y-%m-%d') AS closing_date,
                j.created_by,
                j.created_time,
                j.updated_by,
                j.updated_time,
                j.status,
                COUNT(DISTINCT cj.id) AS companyCount
            FROM \`job\` j
            LEFT JOIN \`country\` co ON co.id = j.country_id
            LEFT JOIN \`company_job\` cj ON cj.job_id = j.id
            WHERE 1=1
        `;
        const queryParams = [];

        if (params.search && String(params.search).trim()) {
            query += " AND (j.title LIKE ? OR j.description LIKE ? OR j.education LIKE ? OR co.name LIKE ?)";
            const s = `%${String(params.search).trim()}%`;
            queryParams.push(s, s, s, s);
        }

        if (params.status && params.status !== "all") {
            query += " AND j.status = ?";
            queryParams.push(String(params.status).trim().toLowerCase());
        }

        if (params.country_id && params.country_id !== "all") {
            query += " AND j.country_id = ?";
            queryParams.push(Number(params.country_id));
        }

        query += " GROUP BY j.id ORDER BY j.id DESC";

        const [allRows] = await sequelize.query(query, { replacements: queryParams });
        const total = allRows.length;

        if (params.all === "true" || params.pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Jobs retrieved successfully",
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
            message: "Jobs retrieved successfully",
            totalRecords: total,
            total,
            page,
            pageSize,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
            data: paginatedRows
        });
    } catch (error) {
        console.error("List jobs error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve jobs"
        });
    }
});

// 2. Get single job by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid job ID" });
        }
        const [rows] = await sequelize.query(
            `SELECT
                j.*,
                co.name AS country_name,
                DATE_FORMAT(j.closing_date, '%Y-%m-%d') AS closing_date
             FROM \`job\` j
             LEFT JOIN \`country\` co ON co.id = j.country_id
             WHERE j.id = ?
             LIMIT 1`,
            { replacements: [id] }
        );

        if (!rows || rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Job not found"
            });
        }

        const [companies] = await sequelize.query(
            `SELECT cj.id AS company_job_id, cj.company_id, cj.status AS assignment_status, c.name AS company_name, c.logo AS company_logo
             FROM \`company_job\` cj
             LEFT JOIN \`company\` c ON c.id = cj.company_id
             WHERE cj.job_id = ?
             ORDER BY cj.id DESC`,
            { replacements: [id] }
        );

        return res.json({
            success: true,
            data: {
                ...rows[0],
                companies: companies || []
            }
        });
    } catch (error) {
        console.error("Get job error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve job"
        });
    }
});

// 3. Create new job
router.post("/add", authMiddleware, uploadNone, async (req, res) => {
    try {
        const {
            title,
            description,
            opening_count,
            education,
            min_experience,
            country_id,
            closing_date,
            status,
            company_id,
            company_ids
        } = req.body || {};

        if (!title || !String(title).trim()) {
            return res.status(400).json({ success: false, message: "Job title is required" });
        }

        const countryIdNum = Number(country_id);
        if (!countryIdNum || !Number.isInteger(countryIdNum) || countryIdNum <= 0) {
            return res.status(400).json({ success: false, message: "Valid country_id is required" });
        }

        const [countryRows] = await sequelize.query(
            "SELECT id FROM `country` WHERE id = ? LIMIT 1",
            { replacements: [countryIdNum] }
        );
        if (!countryRows || countryRows.length === 0) {
            return res.status(400).json({ success: false, message: "Selected country does not exist" });
        }

        const now = new Date();
        const userId = req.user?.id || null;
        const normStatus = String(status || "active").toLowerCase() === "inactive" ? "inactive" : "active";

        const rawCompanyIds = Array.isArray(company_ids)
            ? company_ids
            : company_id !== undefined && company_id !== null && company_id !== ""
                ? [company_id]
                : [];
        const uniqueCompanyIds = [...new Set(rawCompanyIds.map((c) => Number(c)).filter((c) => Number.isInteger(c) && c > 0))];

        const created = await sequelize.transaction(async (t) => {
            const jobRow = await Job.create(
                {
                    title: String(title).trim(),
                    description: description !== undefined && description !== null ? String(description).trim() : null,
                    opening_count: Math.max(1, parseInt(opening_count, 10) || 1),
                    education: education ? String(education).trim() : null,
                    min_experience: Math.max(0, parseInt(min_experience, 10) || 0),
                    country_id: countryIdNum,
                    closing_date: closing_date ? String(closing_date).trim().slice(0, 10) : null,
                    created_by: userId,
                    created_time: now,
                    updated_by: userId,
                    updated_time: now,
                    status: normStatus
                },
                { transaction: t }
            );

            for (const cid of uniqueCompanyIds) {
                await CompanyJob.create(
                    {
                        company_id: cid,
                        job_id: jobRow.id,
                        created_by: userId,
                        created_time: now,
                        updated_by: userId,
                        updated_time: now,
                        status: normStatus
                    },
                    { transaction: t }
                );
            }

            return jobRow;
        });

        return res.status(201).json({
            success: true,
            message: "Job created successfully",
            data: created
        });
    } catch (error) {
        console.error("Create job error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to create job"
        });
    }
});

// 4. Update job
router.put("/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid job ID" });
        }
        const existing = await Job.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Job not found" });
        }

        const {
            title,
            description,
            opening_count,
            education,
            min_experience,
            country_id,
            closing_date,
            status,
            company_id,
            company_ids
        } = req.body || {};

        if (title !== undefined && !String(title).trim()) {
            return res.status(400).json({ success: false, message: "Job title cannot be empty" });
        }

        let nextCountryId = existing.country_id;
        if (country_id !== undefined) {
            const countryIdNum = Number(country_id);
            if (!countryIdNum || !Number.isInteger(countryIdNum) || countryIdNum <= 0) {
                return res.status(400).json({ success: false, message: "Valid country_id is required" });
            }
            const [countryRows] = await sequelize.query(
                "SELECT id FROM `country` WHERE id = ? LIMIT 1",
                { replacements: [countryIdNum] }
            );
            if (!countryRows || countryRows.length === 0) {
                return res.status(400).json({ success: false, message: "Selected country does not exist" });
            }
            nextCountryId = countryIdNum;
        }

        const now = new Date();
        const userId = req.user?.id || null;
        const nextStatus = status !== undefined ? (String(status).toLowerCase() === "inactive" ? "inactive" : "active") : existing.status;

        await sequelize.transaction(async (t) => {
            await Job.update(
                {
                    title: title !== undefined ? String(title).trim() : existing.title,
                    description: description !== undefined ? (description ? String(description).trim() : null) : existing.description,
                    opening_count: opening_count !== undefined ? Math.max(1, parseInt(opening_count, 10) || 1) : existing.opening_count,
                    education: education !== undefined ? (education ? String(education).trim() : null) : existing.education,
                    min_experience: min_experience !== undefined ? Math.max(0, parseInt(min_experience, 10) || 0) : existing.min_experience,
                    country_id: nextCountryId,
                    closing_date: closing_date !== undefined ? (closing_date ? String(closing_date).trim().slice(0, 10) : null) : existing.closing_date,
                    updated_by: userId,
                    updated_time: now,
                    status: nextStatus
                },
                { where: { id }, transaction: t }
            );

            if (company_ids !== undefined || company_id !== undefined) {
                const rawCompanyIds = Array.isArray(company_ids)
                    ? company_ids
                    : company_id !== null && company_id !== ""
                        ? [company_id]
                        : [];
                const uniqueCompanyIds = [...new Set(rawCompanyIds.map((c) => Number(c)).filter((c) => Number.isInteger(c) && c > 0))];

                await sequelize.query("DELETE FROM `company_job` WHERE job_id = ?", {
                    replacements: [id],
                    transaction: t
                });

                for (const cid of uniqueCompanyIds) {
                    await CompanyJob.create(
                        {
                            company_id: cid,
                            job_id: Number(id),
                            created_by: userId,
                            created_time: now,
                            updated_by: userId,
                            updated_time: now,
                            status: nextStatus
                        },
                        { transaction: t }
                    );
                }
            }
        });

        const updated = await Job.findByPk(id, { raw: true });
        return res.json({
            success: true,
            message: "Job updated successfully",
            data: updated
        });
    } catch (error) {
        console.error("Update job error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to update job"
        });
    }
});

// 5. Delete job
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid job ID" });
        }
        const existing = await Job.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Job not found" });
        }

        await sequelize.transaction(async (t) => {
            await sequelize.query("DELETE FROM `company_job` WHERE job_id = ?", { replacements: [id], transaction: t });
            await sequelize.query("DELETE FROM `job` WHERE id = ?", { replacements: [id], transaction: t });
        });

        return res.json({
            success: true,
            message: "Job deleted successfully",
            id: Number(id)
        });
    } catch (error) {
        console.error("Delete job error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to delete job"
        });
    }
});

module.exports = router;
