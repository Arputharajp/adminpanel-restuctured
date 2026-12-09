/**
 * ============================================================================
 * CANDIDATE ROUTES (backend/routes/candidateRoutes.js)
 * ============================================================================
 */

const express = require("express");
const { Readable } = require("stream");
const { randomUUID } = require("crypto");
const authMiddleware = require("../middleware/authMiddleware");
const { resumeUpload } = require("../middleware/uploadMiddleware");
const { uploadResumeToR2, getResumeStreamFromR2 } = require("../utils/r2Helper");
const Candidate = require("../models/Candidate");
const Gender = require("../models/Gender");
const Country = require("../models/Country");
const City = require("../models/City");
const Job = require("../models/Job");
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Ephemeral single-use access ticket store for candidate resumes (30s TTL)
const singleUseResumeTickets = new Map();
setInterval(() => {
    const now = Date.now();
    for (const [id, data] of singleUseResumeTickets.entries()) {
        if (data.expiresAt < now) singleUseResumeTickets.delete(id);
    }
}, 30000);

function renderResumeAccessDeniedHtml(reason = "") {
    let detailMsg = "This resume link is private and protected. Direct address bar access or opening copied links in another tab or browser is strictly prohibited.";
    if (reason === "ticket_already_consumed_pasted_link_blocked" || reason === "ticket_invalid_or_already_consumed") {
        detailMsg = "This resume link has already been used or expired. Copying and pasting links into new tabs or another browser is strictly prohibited. You can only view resumes by clicking the link directly from the Herbs Green Admin Panel.";
    } else if (reason === "ticket_required") {
        detailMsg = "Direct address bar pasting is blocked. Candidate resumes can only be viewed by clicking the View Resume button inside the website.";
    }
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Access Denied - Protected Resume</title>
  <style>
    body { margin: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; color: #0f172a; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 20px; padding: 40px 32px; max-width: 480px; width: 90%; text-align: center; box-shadow: 0 20px 25px -5px rgba(0,0,0,.05); }
    .icon-box { width: 56px; height: 56px; border-radius: 16px; background: #fee2e2; color: #ef4444; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 20px; }
    h1 { font-size: 20px; font-weight: 700; margin: 0 0 8px; }
    p { font-size: 14px; line-height: 1.6; color: #64748b; margin: 0 0 24px; }
    .notice { background: #f1f5f9; border-radius: 10px; padding: 12px; font-size: 12px; color: #475569; text-align: left; }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-box">🔒</div>
    <h1>Access Denied: Private Resume</h1>
    <p>${detailMsg}</p>
    <div class="notice"><strong>Security Enforcement:</strong> Access is permitted exclusively by clicking the link from the official Herbs Green website.</div>
  </div>
</body>
</html>`;
}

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

// 0b. Upload candidate resume to Cloudflare R2 (bucket: herbsgreen-storage-private)
router.post("/upload-resume", authMiddleware, resumeUpload, async (req, res) => {
    console.log("route called");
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

// 0c. Generate single-use short-lived ticket for opening resume in new tab
router.post("/resume/ticket", authMiddleware, (req, res) => {
    const rawKey = req.body?.key;
    if (!rawKey || !String(rawKey).trim()) {
        return res.status(400).json({ success: false, message: "Resume key is required." });
    }
    let cleanKey = String(rawKey).trim();
    const qMatch = cleanKey.match(/[?&]key=([^&]+)/i);
    if (qMatch) {
        try { cleanKey = decodeURIComponent(qMatch[1]).trim(); } catch { cleanKey = qMatch[1].trim(); }
    }
    const ticket = randomUUID();
    singleUseResumeTickets.set(ticket, {
        docKey: cleanKey,
        expiresAt: Date.now() + 30000,
        firstUsedAt: null,
    });
    return res.json({ success: true, ticket, key: cleanKey });
});

// 0d. Stream/view candidate resume from Cloudflare R2 (single-use ticket protected)
router.get("/resume/view", async (req, res) => {
    try {
        const key = req.query?.key;
        const ticketId = String(req.query?.ticket || "").trim();

        if (!key) {
            return res.status(400).json({ success: false, message: "Resume key is required." });
        }

        if (!ticketId) {
            return res.status(403).send(renderResumeAccessDeniedHtml("ticket_required"));
        }

        if (!singleUseResumeTickets.has(ticketId)) {
            return res.status(403).send(renderResumeAccessDeniedHtml("ticket_invalid_or_already_consumed"));
        }

        const ticketData = singleUseResumeTickets.get(ticketId);
        const now = Date.now();
        if (now > ticketData.expiresAt) {
            singleUseResumeTickets.delete(ticketId);
            return res.status(403).send(renderResumeAccessDeniedHtml("ticket_invalid_or_already_consumed"));
        }

        if (ticketData.firstUsedAt !== null) {
            if (now - ticketData.firstUsedAt > 2000) {
                singleUseResumeTickets.delete(ticketId);
                return res.status(403).send(renderResumeAccessDeniedHtml("ticket_already_consumed_pasted_link_blocked"));
            }
        } else {
            if (String(ticketData.docKey).toLowerCase() !== String(key).trim().toLowerCase()) {
                return res.status(403).send(renderResumeAccessDeniedHtml("ticket_invalid_or_already_consumed"));
            }
            ticketData.firstUsedAt = now;
            setTimeout(() => singleUseResumeTickets.delete(ticketId), 3500);
        }

        const { stream, contentType, contentLength, fileName } = await getResumeStreamFromR2(key);
        res.setHeader("Content-Type", contentType || "application/pdf");
        if (contentLength) res.setHeader("Content-Length", String(contentLength));
        res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(fileName)}"`);
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
        if (typeof stream.pipe === "function") {
            stream.pipe(res);
        } else {
            Readable.fromWeb(stream).pipe(res);
        }
    } catch (error) {
        console.error("Stream candidate resume error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to load resume."
        });
    }
});

// 1. List candidates with search, status, country, job filter & pagination
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query || {};
        const where = {};

        if (params.status && params.status !== "all") {
            where.status = String(params.status).trim().toLowerCase();
        }
        if (params.country_id && params.country_id !== "all") {
            where.country_id = Number(params.country_id);
        }
        if (params.job_id && params.job_id !== "all") {
            where.job_id = Number(params.job_id);
        }

        const [candidates, genders, countries, cities, jobs] = await Promise.all([
            Candidate.findAll({ where, order: [["id", "DESC"]], raw: true }),
            Gender.findAll({ attributes: ["id", "name"], raw: true }),
            Country.findAll({ attributes: ["id", "name"], raw: true }),
            City.findAll({ attributes: ["id", "name"], raw: true }),
            Job.findAll({ attributes: ["id", "title"], raw: true })
        ]);

        const genderMap = new Map(genders.map((g) => [Number(g.id), g.name]));
        const countryMap = new Map(countries.map((co) => [Number(co.id), co.name]));
        const cityMap = new Map(cities.map((ci) => [Number(ci.id), ci.name]));
        const jobMap = new Map(jobs.map((j) => [Number(j.id), j.title]));

        const fmtDate = (d) => (d ? (typeof d === "string" ? d.slice(0, 10) : new Date(d).toISOString().slice(0, 10)) : null);
        const fmtDateTime = (d) => (d ? (typeof d === "string" ? d.replace("T", " ").slice(0, 19) : new Date(d).toISOString().replace("T", " ").slice(0, 19)) : null);

        let allRows = candidates.map((ca) => ({
            ...ca,
            date_of_birth: fmtDate(ca.date_of_birth),
            first_call_date: fmtDateTime(ca.first_call_date),
            gender_name: ca.gender_id ? genderMap.get(Number(ca.gender_id)) || null : null,
            country_name: ca.country_id ? countryMap.get(Number(ca.country_id)) || null : null,
            city_name: ca.city_id ? cityMap.get(Number(ca.city_id)) || null : null,
            job_title: ca.job_id ? jobMap.get(Number(ca.job_id)) || null : null
        }));

        if (params.search && String(params.search).trim()) {
            const q = String(params.search).trim().toLowerCase();
            allRows = allRows.filter(
                (r) =>
                    (r.full_name && r.full_name.toLowerCase().includes(q)) ||
                    (r.email && r.email.toLowerCase().includes(q)) ||
                    (r.mobile && String(r.mobile).toLowerCase().includes(q)) ||
                    (r.whatsapp_number && String(r.whatsapp_number).toLowerCase().includes(q)) ||
                    (r.education && r.education.toLowerCase().includes(q)) ||
                    (r.country_name && r.country_name.toLowerCase().includes(q)) ||
                    (r.city_name && r.city_name.toLowerCase().includes(q)) ||
                    (r.job_title && r.job_title.toLowerCase().includes(q))
            );
        }

        const total = allRows.length;

        if (params.all === "true" || params.pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Candidates retrieved successfully",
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
            message: "Candidates retrieved successfully",
            totalRecords: total,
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
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid candidate ID" });
        }
        const ca = await Candidate.findByPk(id, { raw: true });
        if (!ca) {
            return res.status(404).json({
                success: false,
                message: "Candidate not found"
            });
        }

        const [g, co, ci, jb] = await Promise.all([
            ca.gender_id ? Gender.findByPk(ca.gender_id, { attributes: ["name"], raw: true }) : null,
            ca.country_id ? Country.findByPk(ca.country_id, { attributes: ["name"], raw: true }) : null,
            ca.city_id ? City.findByPk(ca.city_id, { attributes: ["name"], raw: true }) : null,
            ca.job_id ? Job.findByPk(ca.job_id, { attributes: ["title"], raw: true }) : null
        ]);

        const dobStr = ca.date_of_birth
            ? (typeof ca.date_of_birth === "string" ? ca.date_of_birth.slice(0, 10) : new Date(ca.date_of_birth).toISOString().slice(0, 10))
            : null;
        const firstCallInput = ca.first_call_date
            ? (typeof ca.first_call_date === "string" ? ca.first_call_date.replace(" ", "T").slice(0, 16) : new Date(ca.first_call_date).toISOString().slice(0, 16))
            : null;

        return res.json({
            success: true,
            data: {
                ...ca,
                gender_name: g?.name || null,
                country_name: co?.name || null,
                city_name: ci?.name || null,
                job_title: jb?.title || null,
                date_of_birth: dobStr,
                first_call_date_input: firstCallInput
            }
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
router.post("/add", authMiddleware, uploadNone, async (req, res) => {
    try {
        const {
            full_name,
            email,
            mobile,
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

        const rawMobile = mobile !== undefined ? mobile : phone;
        const created = await Candidate.create({
            full_name: String(full_name).trim(),
            email: email ? String(email).trim() : null,
            mobile: rawMobile ? String(rawMobile).trim() : null,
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
router.put("/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid candidate ID" });
        }
        const existing = await Candidate.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Candidate not found" });
        }

        const {
            full_name,
            email,
            mobile,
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

        const rawMobile = mobile !== undefined ? mobile : phone;
        await Candidate.update(
            {
                full_name: full_name !== undefined ? String(full_name).trim() : existing.full_name,
                email: email !== undefined ? (email ? String(email).trim() : null) : existing.email,
                mobile: rawMobile !== undefined ? (rawMobile ? String(rawMobile).trim() : null) : existing.mobile,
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
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid candidate ID" });
        }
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
