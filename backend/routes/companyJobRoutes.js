/**
 * ============================================================================
 * COMPANY JOB ROUTES (backend/routes/companyJobRoutes.js)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const CompanyJob = require("../models/CompanyJob");

const router = express.Router();

// 1. List company-job mappings with company, job & country details
router.get("/", authMiddleware, async (req, res) => {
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
            return res.json({
                success: true,
                total,
                data: allRows
            });
        }

        const page = Math.max(1, parseInt(params.page, 10) || 1);
        const pageSize = Math.max(1, parseInt(params.pageSize || params.limit, 10) || 10);
        const startIndex = (page - 1) * pageSize;
        const paginatedRows = allRows.slice(startIndex, startIndex + pageSize);

        return res.json({
            success: true,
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

// 3. Assign job to company
router.post("/", authMiddleware, async (req, res) => {
    try {
        const { company_id, job_id, status } = req.body || {};
        const companyIdNum = Number(company_id);
        const jobIdNum = Number(job_id);

        if (!companyIdNum || !Number.isInteger(companyIdNum) || companyIdNum <= 0) {
            return res.status(400).json({ success: false, message: "Valid company_id is required" });
        }
        if (!jobIdNum || !Number.isInteger(jobIdNum) || jobIdNum <= 0) {
            return res.status(400).json({ success: false, message: "Valid job_id is required" });
        }

        const [[companyRows], [jobRows]] = await Promise.all([
            sequelize.query("SELECT id FROM `company` WHERE id = ? LIMIT 1", { replacements: [companyIdNum] }),
            sequelize.query("SELECT id FROM `job` WHERE id = ? LIMIT 1", { replacements: [jobIdNum] })
        ]);

        if (!companyRows || companyRows.length === 0) {
            return res.status(400).json({ success: false, message: "Selected company does not exist" });
        }
        if (!jobRows || jobRows.length === 0) {
            return res.status(400).json({ success: false, message: "Selected job does not exist" });
        }

        const [existing] = await sequelize.query(
            "SELECT id FROM `company_job` WHERE company_id = ? AND job_id = ? LIMIT 1",
            { replacements: [companyIdNum, jobIdNum] }
        );
        if (existing && existing.length > 0) {
            return res.status(400).json({ success: false, message: "This job is already assigned to the selected company" });
        }

        const now = new Date();
        const userId = req.user?.id || null;
        const normStatus = String(status || "active").toLowerCase() === "inactive" ? "inactive" : "active";

        const created = await CompanyJob.create({
            company_id: companyIdNum,
            job_id: jobIdNum,
            created_by: userId,
            created_time: now,
            updated_by: userId,
            updated_time: now,
            status: normStatus
        });

        return res.status(201).json({
            success: true,
            message: "Company job assigned successfully",
            data: created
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
router.put("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const existing = await CompanyJob.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Company job mapping not found" });
        }

        const { company_id, job_id, status } = req.body || {};
        const nextCompanyId = company_id !== undefined ? Number(company_id) : existing.company_id;
        const nextJobId = job_id !== undefined ? Number(job_id) : existing.job_id;

        if (!nextCompanyId || !Number.isInteger(nextCompanyId) || nextCompanyId <= 0) {
            return res.status(400).json({ success: false, message: "Valid company_id is required" });
        }
        if (!nextJobId || !Number.isInteger(nextJobId) || nextJobId <= 0) {
            return res.status(400).json({ success: false, message: "Valid job_id is required" });
        }

        const [[companyRows], [jobRows], [duplicateRows]] = await Promise.all([
            sequelize.query("SELECT id FROM `company` WHERE id = ? LIMIT 1", { replacements: [nextCompanyId] }),
            sequelize.query("SELECT id FROM `job` WHERE id = ? LIMIT 1", { replacements: [nextJobId] }),
            sequelize.query("SELECT id FROM `company_job` WHERE company_id = ? AND job_id = ? AND id != ? LIMIT 1", {
                replacements: [nextCompanyId, nextJobId, id]
            })
        ]);

        if (!companyRows || companyRows.length === 0) {
            return res.status(400).json({ success: false, message: "Selected company does not exist" });
        }
        if (!jobRows || jobRows.length === 0) {
            return res.status(400).json({ success: false, message: "Selected job does not exist" });
        }
        if (duplicateRows && duplicateRows.length > 0) {
            return res.status(400).json({ success: false, message: "This job is already assigned to the selected company" });
        }

        await CompanyJob.update(
            {
                company_id: nextCompanyId,
                job_id: nextJobId,
                updated_by: req.user?.id || null,
                updated_time: new Date(),
                status: status !== undefined ? (String(status).toLowerCase() === "inactive" ? "inactive" : "active") : existing.status
            },
            { where: { id } }
        );

        const updated = await CompanyJob.findByPk(id, { raw: true });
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
router.delete("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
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
