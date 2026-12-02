/**
 * ============================================================================
 * COMPANY JOB ROUTES (backend/routes/companyJobRoutes.js)
 * ============================================================================
 */

const express = require("express");
const { Op } = require("sequelize");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const CompanyJob = require("../models/CompanyJob");
const Company = require("../models/Company");
const Job = require("../models/Job");
const Country = require("../models/Country");
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

const formatDateOnly = (val) => {
    if (!val) return null;
    if (typeof val === "string") return val.slice(0, 10);
    return new Date(val).toISOString().slice(0, 10);
};

// 1. List company-job mappings with company, job & country details
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query || {};
        const where = {};

        if (params.company_id && params.company_id !== "all") {
            where.company_id = Number(params.company_id);
        }

        if (params.job_id && params.job_id !== "all") {
            where.job_id = Number(params.job_id);
        }

        if (params.status && params.status !== "all") {
            where.status = String(params.status).trim().toLowerCase();
        }

        const [mappings, companies, jobs, countries] = await Promise.all([
            CompanyJob.findAll({ where, order: [["id", "DESC"]], raw: true }),
            Company.findAll({ attributes: ["id", "name", "logo"], raw: true }),
            Job.findAll({
                attributes: ["id", "title", "opening_count", "education", "min_experience", "country_id", "closing_date", "status"],
                raw: true
            }),
            Country.findAll({ attributes: ["id", "name"], raw: true })
        ]);

        const companyMap = new Map(companies.map((c) => [Number(c.id), c]));
        const jobMap = new Map(jobs.map((j) => [Number(j.id), j]));
        const countryMap = new Map(countries.map((co) => [Number(co.id), co.name]));

        let allRows = mappings.map((cj) => {
            const co = companyMap.get(Number(cj.company_id));
            const jb = jobMap.get(Number(cj.job_id));
            const countryName = jb?.country_id ? countryMap.get(Number(jb.country_id)) || null : null;
            return {
                ...cj,
                company_name: co?.name || null,
                company_logo: co?.logo || null,
                job_title: jb?.title || null,
                opening_count: jb?.opening_count ?? null,
                education: jb?.education || null,
                min_experience: jb?.min_experience ?? null,
                country_id: jb?.country_id || null,
                country_name: countryName,
                closing_date: formatDateOnly(jb?.closing_date),
                job_status: jb?.status || null
            };
        });

        if (params.search && String(params.search).trim()) {
            const q = String(params.search).trim().toLowerCase();
            allRows = allRows.filter(
                (r) =>
                    (r.company_name && r.company_name.toLowerCase().includes(q)) ||
                    (r.job_title && r.job_title.toLowerCase().includes(q)) ||
                    (r.country_name && r.country_name.toLowerCase().includes(q))
            );
        }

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

        const cj = await CompanyJob.findByPk(id, { raw: true });
        if (!cj) {
            return res.status(404).json({
                success: false,
                message: "Company job mapping not found"
            });
        }

        const [co, jb] = await Promise.all([
            cj.company_id ? Company.findByPk(cj.company_id, { attributes: ["name", "logo"], raw: true }) : null,
            cj.job_id ? Job.findByPk(cj.job_id, { raw: true }) : null
        ]);
        const country = jb?.country_id
            ? await Country.findByPk(jb.country_id, { attributes: ["name"], raw: true })
            : null;

        return res.json({
            success: true,
            data: {
                ...cj,
                company_name: co?.name || null,
                company_logo: co?.logo || null,
                job_title: jb?.title || null,
                job_description: jb?.description || null,
                opening_count: jb?.opening_count ?? null,
                education: jb?.education || null,
                min_experience: jb?.min_experience ?? null,
                country_id: jb?.country_id || null,
                country_name: country?.name || null,
                closing_date: formatDateOnly(jb?.closing_date)
            }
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

        const [jobRow, companyRows] = await Promise.all([
            Job.findByPk(jobIdNum, { attributes: ["id"], raw: true }),
            Company.findAll({ where: { id: { [Op.in]: uniqueCompanyIds } }, attributes: ["id"], raw: true })
        ]);
        if (!jobRow) {
            return res.status(400).json({ success: false, message: "Selected job does not exist" });
        }
        if (!companyRows || companyRows.length !== uniqueCompanyIds.length) {
            return res.status(400).json({ success: false, message: "One or more selected companies do not exist" });
        }

        const now = new Date();
        const userId = req.user?.id || null;
        const normStatus = String(status || "active").toLowerCase() === "inactive" ? "inactive" : "active";

        const createdRecords = await sequelize.transaction(async (t) => {
            await CompanyJob.destroy({ where: { job_id: jobIdNum }, transaction: t });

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
            const [jobRow, companyRows] = await Promise.all([
                Job.findByPk(nextJobId, { attributes: ["id"], raw: true }),
                Company.findAll({ where: { id: { [Op.in]: uniqueCompanyIds } }, attributes: ["id"], raw: true })
            ]);
            if (!jobRow) {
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
                await CompanyJob.destroy({ where: { job_id: nextJobId }, transaction: t });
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

        const [companyRow, jobRow] = await Promise.all([
            Company.findByPk(nextCompanyId, { attributes: ["id"], raw: true }),
            Job.findByPk(nextJobId, { attributes: ["id"], raw: true })
        ]);

        if (!companyRow) {
            return res.status(400).json({ success: false, message: "Selected company does not exist" });
        }
        if (!jobRow) {
            return res.status(400).json({ success: false, message: "Selected job does not exist" });
        }

        const updated = await sequelize.transaction(async (t) => {
            await CompanyJob.destroy({
                where: { job_id: nextJobId, id: { [Op.ne]: id } },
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
