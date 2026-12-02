/**
 * ============================================================================
 * INVESTOR ROUTES (backend/routes/investorRoutes.js)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const Investor = require("../models/Investor");
const { toNullableInt, resolveWebsiteId, resolveCityId } = require("../utils/websiteResolver");
const { triggerEnquiryEmailAsync } = require("../utils/mailServiceHelper");
const { notifyAdmins } = require("../utils/notificationHelper");
const logger = require("../middleware/services/logger/logger");
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Shared helper to create an investor record (used by both public website & admin)
async function handleCreateInvestor(req, res, isPublic = false) {
    try {
        const {
            name,
            investor_company_name,
            email,
            city_id,
            country_code,
            mobile,
            phone,
            whatsapp,
            status,
            company_id,
            website_id
        } = req.body || {};

        if (!name || !String(name).trim()) {
            return res.status(400).json({ success: false, message: "Name is required" });
        }
        if (!email || !String(email).trim()) {
            return res.status(400).json({ success: false, message: "Email is required" });
        }

        const now = new Date();
        const userId = isPublic ? null : (req.user?.id || null);
        const normStatus =
            !isPublic && String(status || "active").toLowerCase() === "inactive"
                ? "inactive"
                : "active";

        const resolvedCityId = await resolveCityId(req.body);
        const resolvedWebsiteId = await resolveWebsiteId(req);
        const rawMobile = mobile !== undefined ? mobile : phone;

        logger.info(`[Investor] Data received`, {
            name: String(name).trim(),
            email: String(email).trim(),
            websiteId: resolvedWebsiteId,
            isPublic,
        });

        const created = await Investor.create({
            name: String(name).trim(),
            investor_company_name: investor_company_name ? String(investor_company_name).trim() : null,
            email: String(email).trim(),
            city_id: resolvedCityId,
            country_code: country_code ? String(country_code).trim() : null,
            mobile: rawMobile ? String(rawMobile).trim() : null,
            whatsapp: whatsapp ? String(whatsapp).trim() : null,
            created_by: userId,
            created_at: now,
            updated_by: userId,
            updated_at: now,
            status: normStatus,
            company_id: toNullableInt(company_id),
            website_id: resolvedWebsiteId
        });

        logger.info(`[Investor] Stored in DB (id=${created.id}), queuing mail execution`);
        const detailLink = `/investors/edit/${created.id}`;

        let resolvedCityName = req.body?.city_name || req.body?.city || "";
        if (!resolvedCityName && resolvedCityId) {
            const [cityRows] = await sequelize.query("SELECT name FROM `city` WHERE id = ? LIMIT 1", {
                replacements: [resolvedCityId]
            });
            if (cityRows?.length) resolvedCityName = cityRows[0].name;
        }

        res.status(201).json({
            success: true,
            message: "Investor inquiry submitted successfully",
            data: created
        });

        notifyAdmins({
            title: "New Investor Inquiry Received",
            body: `${created.name}${created.investor_company_name ? ` (${created.investor_company_name})` : ""} — ${created.email} submitted an investor inquiry${resolvedWebsiteId ? ` from Website #${resolvedWebsiteId}` : ""}.`,
            type: "investor",
            severity: "info",
            link: detailLink,
        });

        const fullPhone = [country_code ? String(country_code).trim() : "", rawMobile ? String(rawMobile).trim() : ""].filter(Boolean).join(" ");
        const fullWa = [country_code ? String(country_code).trim() : "", whatsapp ? String(whatsapp).trim() : ""].filter(Boolean).join(" ");
        triggerEnquiryEmailAsync({
            formType: "investor",
            websiteId: resolvedWebsiteId,
            referenceId: `INV-${created.id}`,
            submissionDate: now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
            contactName: created.name,
            contactEmail: created.email,
            companyName: created.investor_company_name || "",
            fields: [
                { label: "Name", value: created.name },
                { label: "Company", value: created.investor_company_name || "" },
                { label: "Email", value: created.email },
                { label: "Mobile", value: fullPhone },
                { label: "WhatsApp", value: fullWa },
                { label: "City", value: resolvedCityName },
            ],
        }, { link: detailLink });
    } catch (error) {
        logger.error(`[Investor] Create error: ${error.message}`);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to submit investor inquiry"
        });
    }
}

// 0. Public website submission endpoint (no authMiddleware required)
router.post("/public", async (req, res) => {
    return handleCreateInvestor(req, res, true);
});

// 1. List investors with search, filters & pagination
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query || {};
        let query = `
            SELECT
                inv.id,
                inv.name,
                inv.investor_company_name,
                inv.email,
                inv.city_id,
                ci.name AS city_name,
                st.name AS state_name,
                co.name AS country_name,
                inv.country_code,
                inv.mobile,
                inv.whatsapp,
                inv.created_by,
                inv.created_at,
                inv.updated_by,
                inv.updated_at,
                inv.status,
                inv.company_id,
                c.name AS company_name,
                inv.website_id,
                w.website_name AS website_name
            FROM \`investor\` inv
            LEFT JOIN \`city\` ci ON ci.id = inv.city_id
            LEFT JOIN \`state\` st ON st.id = ci.state_id
            LEFT JOIN \`country\` co ON co.id = st.country_id
            LEFT JOIN \`company\` c ON c.id = inv.company_id
            LEFT JOIN \`website\` w ON w.id = inv.website_id
            WHERE 1=1
        `;
        const queryParams = [];

        if (params.search && String(params.search).trim()) {
            query += " AND (inv.name LIKE ? OR inv.investor_company_name LIKE ? OR inv.email LIKE ? OR inv.mobile LIKE ? OR inv.whatsapp LIKE ? OR ci.name LIKE ? OR c.name LIKE ? OR w.website_name LIKE ?)";
            const s = `%${String(params.search).trim()}%`;
            queryParams.push(s, s, s, s, s, s, s, s);
        }

        if (params.status && params.status !== "all") {
            query += " AND inv.status = ?";
            queryParams.push(String(params.status).trim().toLowerCase());
        }

        if (params.company_id && params.company_id !== "all") {
            query += " AND inv.company_id = ?";
            queryParams.push(Number(params.company_id));
        }

        if (params.website_id && params.website_id !== "all") {
            query += " AND inv.website_id = ?";
            queryParams.push(Number(params.website_id));
        }

        if (params.city_id && params.city_id !== "all") {
            query += " AND inv.city_id = ?";
            queryParams.push(Number(params.city_id));
        }

        query += " ORDER BY inv.id DESC";

        const [allRows] = await sequelize.query(query, { replacements: queryParams });
        const total = allRows.length;

        if (params.all === "true" || params.pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Investors retrieved successfully",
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
            message: "Investors retrieved successfully",
            totalRecords: total,
            total,
            page,
            pageSize,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
            data: paginatedRows
        });
    } catch (error) {
        console.error("List investors error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve investors"
        });
    }
});

// 2. Get single investor by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid investor ID" });
        }
        const [rows] = await sequelize.query(
            `SELECT
                inv.*,
                ci.name AS city_name,
                st.name AS state_name,
                co.name AS country_name,
                c.name AS company_name,
                w.website_name AS website_name
             FROM \`investor\` inv
             LEFT JOIN \`city\` ci ON ci.id = inv.city_id
             LEFT JOIN \`state\` st ON st.id = ci.state_id
             LEFT JOIN \`country\` co ON co.id = st.country_id
             LEFT JOIN \`company\` c ON c.id = inv.company_id
             LEFT JOIN \`website\` w ON w.id = inv.website_id
             WHERE inv.id = ?
             LIMIT 1`,
            { replacements: [id] }
        );

        if (!rows || rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Investor record not found"
            });
        }

        return res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error("Get investor error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve investor record"
        });
    }
});

// 3. Admin create investor record
router.post("/add", authMiddleware, uploadNone, async (req, res) => {
    return handleCreateInvestor(req, res, false);
});

// 4. Update investor record
router.put("/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid investor ID" });
        }
        const existing = await Investor.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Investor record not found" });
        }

        const {
            name,
            investor_company_name,
            email,
            city_id,
            country_code,
            mobile,
            phone,
            whatsapp,
            status,
            company_id,
            website_id
        } = req.body || {};

        if (name !== undefined && !String(name).trim()) {
            return res.status(400).json({ success: false, message: "Name cannot be empty" });
        }
        if (email !== undefined && !String(email).trim()) {
            return res.status(400).json({ success: false, message: "Email cannot be empty" });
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
        await Investor.update(
            {
                name: name !== undefined ? String(name).trim() : existing.name,
                investor_company_name: investor_company_name !== undefined ? (investor_company_name ? String(investor_company_name).trim() : null) : existing.investor_company_name,
                email: email !== undefined ? String(email).trim() : existing.email,
                city_id: city_id !== undefined ? toNullableInt(city_id) : existing.city_id,
                country_code: country_code !== undefined ? (country_code ? String(country_code).trim() : null) : existing.country_code,
                mobile: rawMobile !== undefined ? (rawMobile ? String(rawMobile).trim() : null) : existing.mobile,
                whatsapp: whatsapp !== undefined ? (whatsapp ? String(whatsapp).trim() : null) : existing.whatsapp,
                updated_by: userId,
                updated_at: now,
                status: normStatus,
                company_id: company_id !== undefined ? toNullableInt(company_id) : existing.company_id,
                website_id: website_id !== undefined ? toNullableInt(website_id) : existing.website_id
            },
            { where: { id } }
        );

        const updated = await Investor.findByPk(id, { raw: true });
        return res.json({
            success: true,
            message: "Investor record updated successfully",
            data: updated
        });
    } catch (error) {
        console.error("Update investor error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to update investor record"
        });
    }
});

// 5. Delete investor record
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid investor ID" });
        }
        const existing = await Investor.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Investor record not found" });
        }

        await Investor.destroy({ where: { id } });

        return res.json({
            success: true,
            message: "Investor record deleted successfully"
        });
    } catch (error) {
        console.error("Delete investor error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to delete investor record"
        });
    }
});

module.exports = router;
