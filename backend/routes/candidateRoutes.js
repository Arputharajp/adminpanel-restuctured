/**
 * ============================================================================
 * CANDIDATE ROUTES (backend/routes/candidateRoutes.js)
 * ============================================================================
 */

const express = require("express");
const { Readable } = require("stream");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const { resumeUpload } = require("../middleware/uploadMiddleware");
const { uploadResumeToR2, getResumeStreamFromR2 } = require("../utils/r2Helper");
const Candidate = require("../models/Candidate");
const Gender = require("../models/Gender");

const router = express.Router();

const toNullableInt = (val) => {
    if (val === undefined || val === null || val === "") return null;
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
};

const toNullableDateTime = (val) => {
    if (!val || !String(val).trim()) return null;
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
};

// 0. List active genders for candidate form dropdown
router.get("/genders", authMiddleware, async (req, res) => {
    try {
        const rows = await Gender.findAll({
            where: { status: "active" },
            order: [["id", "ASC"]],
            raw: true
        });
        return res.json({ success: true, data: rows });
    } catch (error) {
        console.error("List genders error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve genders"
        });
    }
});

// 0b. Upload candidate resume to Cloudflare R2 (bucket: herbsgreen-storage-resume)
router.post("/upload-resume", authMiddleware, resumeUpload, async (req, res) => {
    try {
        const file = req.files?.[0] || req.file;
        if (!file) {
            return res.status(400).json({ success: false, message: "Resume file is required." });
        }
        const customName = req.body?.fileName || file.originalname;
        const result = await uploadResumeToR2(file, customName);
        return res.status(201).json({ success: true, ...result });
    } catch (error) {
        console.error("Upload candidate resume error:", error.message);
        return res.status(500).json({
            success: false,
            message: error.message || "Resume upload to Cloudflare R2 failed."
        });
    }
});

// 0c. Stream/view candidate resume from Cloudflare R2 (bucket: herbsgreen-storage-resume)
router.get("/resume/view", authMiddleware, async (req, res) => {
    try {
        const key = req.query?.key;
        if (!key) {
            return res.status(400).json({ success: false, message: "Resume key is required." });
        }
        const { stream, contentType, contentLength, fileName } = await getResumeStreamFromR2(key);
        res.setHeader("Content-Type", contentType || "application/pdf");
        if (contentLength) res.setHeader("Content-Length", String(contentLength));
        res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(fileName)}"`);
        Readable.fromWeb(stream).pipe(res);
    } catch (error) {
        console.error("Stream candidate resume error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to load resume."
        });
    }
});

// 1. List candidates with search, status, country, job filter & pagination
router.get("/", authMiddleware, async (req, res) => {
    try {
        const params = req.query || {};
        let query = `
            SELECT
                ca.id,
                ca.full_name,
                ca.email,
                ca.phone,
                ca.whatsapp_number,
                DATE_FORMAT(ca.date_of_birth, '%Y-%m-%d') AS date_of_birth,
                ca.gender_id,
                g.name AS gender_name,
                ca.education,
                ca.experience,
                ca.country_id,
                co.name AS country_name,
                ca.city_id,
                ci.name AS city_name,
                ca.job_id,
                j.title AS job_title,
                ca.address,
                ca.resume,
                ca.remarks,
                ca.first_call,
                DATE_FORMAT(ca.first_call_date, '%Y-%m-%d %H:%i:%s') AS first_call_date,
                ca.first_call_remark,
                ca.created_by,
                ca.created_time,
                ca.updated_by,
                ca.updated_time,
                ca.status
            FROM \`candidate\` ca
            LEFT JOIN \`gender\` g ON g.id = ca.gender_id
            LEFT JOIN \`country\` co ON co.id = ca.country_id
            LEFT JOIN \`city\` ci ON ci.id = ca.city_id
            LEFT JOIN \`job\` j ON j.id = ca.job_id
            WHERE 1=1
        `;
        const queryParams = [];

        if (params.search && String(params.search).trim()) {
            query += " AND (ca.full_name LIKE ? OR ca.email LIKE ? OR ca.phone LIKE ? OR ca.whatsapp_number LIKE ? OR ca.education LIKE ? OR co.name LIKE ? OR ci.name LIKE ? OR j.title LIKE ?)";
            const s = `%${String(params.search).trim()}%`;
            queryParams.push(s, s, s, s, s, s, s, s);
        }

        if (params.status && params.status !== "all") {
            query += " AND ca.status = ?";
            queryParams.push(String(params.status).trim().toLowerCase());
        }

        if (params.country_id && params.country_id !== "all") {
            query += " AND ca.country_id = ?";
            queryParams.push(Number(params.country_id));
        }

        if (params.job_id && params.job_id !== "all") {
            query += " AND ca.job_id = ?";
            queryParams.push(Number(params.job_id));
        }

        query += " ORDER BY ca.id DESC";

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
        console.error("List candidates error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve candidates"
        });
    }
});

// 2. Get single candidate by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const [rows] = await sequelize.query(
            `SELECT
                ca.*,
                g.name AS gender_name,
                co.name AS country_name,
                ci.name AS city_name,
                j.title AS job_title,
                DATE_FORMAT(ca.date_of_birth, '%Y-%m-%d') AS date_of_birth,
                DATE_FORMAT(ca.first_call_date, '%Y-%m-%dT%H:%i') AS first_call_date_input
             FROM \`candidate\` ca
             LEFT JOIN \`gender\` g ON g.id = ca.gender_id
             LEFT JOIN \`country\` co ON co.id = ca.country_id
             LEFT JOIN \`city\` ci ON ci.id = ca.city_id
             LEFT JOIN \`job\` j ON j.id = ca.job_id
             WHERE ca.id = ?
             LIMIT 1`,
            { replacements: [id] }
        );

        if (!rows || rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Candidate not found"
            });
        }

        return res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error("Get candidate error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve candidate"
        });
    }
});

// 3. Create new candidate
router.post("/", authMiddleware, async (req, res) => {
    try {
        const {
            full_name,
            email,
            phone,
            whatsapp_number,
            date_of_birth,
            gender_id,
            education,
            experience,
            country_id,
            city_id,
            job_id,
            address,
            resume,
            remarks,
            first_call,
            first_call_date,
            first_call_remark,
            status
        } = req.body || {};

        if (!full_name || !String(full_name).trim()) {
            return res.status(400).json({ success: false, message: "Full name is required" });
        }

        const now = new Date();
        const userId = req.user?.id || null;
        const normStatus = String(status || "active").toLowerCase() === "inactive" ? "inactive" : "active";

        const created = await Candidate.create({
            full_name: String(full_name).trim(),
            email: email ? String(email).trim() : null,
            phone: phone ? String(phone).trim() : null,
            whatsapp_number: whatsapp_number ? String(whatsapp_number).trim() : null,
            date_of_birth: date_of_birth ? String(date_of_birth).trim().slice(0, 10) : null,
            gender_id: toNullableInt(gender_id),
            education: education ? String(education).trim() : null,
            experience: Math.max(0, parseInt(experience, 10) || 0),
            country_id: toNullableInt(country_id),
            city_id: toNullableInt(city_id),
            job_id: toNullableInt(job_id),
            address: address ? String(address).trim() : null,
            resume: resume ? String(resume).trim() : null,
            remarks: remarks ? String(remarks).trim() : null,
            first_call: Boolean(first_call),
            first_call_date: toNullableDateTime(first_call_date),
            first_call_remark: first_call_remark ? String(first_call_remark).trim() : null,
            created_by: userId,
            created_time: now,
            updated_by: userId,
            updated_time: now,
            status: normStatus
        });

        return res.status(201).json({
            success: true,
            message: "Candidate created successfully",
            data: created
        });
    } catch (error) {
        console.error("Create candidate error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to create candidate"
        });
    }
});

// 4. Update candidate
router.put("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const existing = await Candidate.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Candidate not found" });
        }

        const {
            full_name,
            email,
            phone,
            whatsapp_number,
            date_of_birth,
            gender_id,
            education,
            experience,
            country_id,
            city_id,
            job_id,
            address,
            resume,
            remarks,
            first_call,
            first_call_date,
            first_call_remark,
            status
        } = req.body || {};

        if (full_name !== undefined && !String(full_name).trim()) {
            return res.status(400).json({ success: false, message: "Full name cannot be empty" });
        }

        const now = new Date();
        const userId = req.user?.id || null;
        const normStatus =
            status !== undefined
                ? String(status).toLowerCase() === "inactive"
                    ? "inactive"
                    : "active"
                : existing.status;

        await Candidate.update(
            {
                full_name: full_name !== undefined ? String(full_name).trim() : existing.full_name,
                email: email !== undefined ? (email ? String(email).trim() : null) : existing.email,
                phone: phone !== undefined ? (phone ? String(phone).trim() : null) : existing.phone,
                whatsapp_number: whatsapp_number !== undefined ? (whatsapp_number ? String(whatsapp_number).trim() : null) : existing.whatsapp_number,
                date_of_birth: date_of_birth !== undefined ? (date_of_birth ? String(date_of_birth).trim().slice(0, 10) : null) : existing.date_of_birth,
                gender_id: gender_id !== undefined ? toNullableInt(gender_id) : existing.gender_id,
                education: education !== undefined ? (education ? String(education).trim() : null) : existing.education,
                experience: experience !== undefined ? Math.max(0, parseInt(experience, 10) || 0) : existing.experience,
                country_id: country_id !== undefined ? toNullableInt(country_id) : existing.country_id,
                city_id: city_id !== undefined ? toNullableInt(city_id) : existing.city_id,
                job_id: job_id !== undefined ? toNullableInt(job_id) : existing.job_id,
                address: address !== undefined ? (address ? String(address).trim() : null) : existing.address,
                resume: resume !== undefined ? (resume ? String(resume).trim() : null) : existing.resume,
                remarks: remarks !== undefined ? (remarks ? String(remarks).trim() : null) : existing.remarks,
                first_call: first_call !== undefined ? Boolean(first_call) : existing.first_call,
                first_call_date: first_call_date !== undefined ? toNullableDateTime(first_call_date) : existing.first_call_date,
                first_call_remark: first_call_remark !== undefined ? (first_call_remark ? String(first_call_remark).trim() : null) : existing.first_call_remark,
                updated_by: userId,
                updated_time: now,
                status: normStatus
            },
            { where: { id } }
        );

        const updated = await Candidate.findByPk(id, { raw: true });
        return res.json({
            success: true,
            message: "Candidate updated successfully",
            data: updated
        });
    } catch (error) {
        console.error("Update candidate error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to update candidate"
        });
    }
});

// 5. Delete candidate
router.delete("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const existing = await Candidate.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Candidate not found" });
        }

        await Candidate.destroy({ where: { id } });

        return res.json({
            success: true,
            message: "Candidate deleted successfully"
        });
    } catch (error) {
        console.error("Delete candidate error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to delete candidate"
        });
    }
});

module.exports = router;
