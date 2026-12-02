/**
 * ============================================================================
 * INVESTOR ROUTES (backend/routes/investorRoutes.js)
 * ============================================================================
 */

const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const Investor = require("../models/Investor");
const City = require("../models/City");
const State = require("../models/State");
const Country = require("../models/Country");
const Company = require("../models/Company");
const Website = require("../models/Website");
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
            const cityRow = await City.findByPk(resolvedCityId, { attributes: ["name"], raw: true });
            if (cityRow?.name) resolvedCityName = cityRow.name;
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
        const where = {};

        if (params.status && params.status !== "all") {
            where.status = String(params.status).trim().toLowerCase();
        }
        if (params.company_id && params.company_id !== "all") {
            where.company_id = Number(params.company_id);
        }
        if (params.website_id && params.website_id !== "all") {
            where.website_id = Number(params.website_id);
        }
        if (params.city_id && params.city_id !== "all") {
            where.city_id = Number(params.city_id);
        }

        const [rows, cities, states, countries, companies, websites] = await Promise.all([
            Investor.findAll({ where, order: [["id", "DESC"]], raw: true }),
            City.findAll({ attributes: ["id", "name", "state_id"], raw: true }),
            State.findAll({ attributes: ["id", "name", "country_id"], raw: true }),
            Country.findAll({ attributes: ["id", "name"], raw: true }),
            Company.findAll({ attributes: ["id", "name"], raw: true }),
            Website.findAll({ attributes: ["id", "website_name"], raw: true })
        ]);

        const cityMap = new Map(cities.map((ci) => [Number(ci.id), ci]));
        const stateMap = new Map(states.map((st) => [Number(st.id), st]));
        const countryMap = new Map(countries.map((co) => [Number(co.id), co.name]));
        const companyMap = new Map(companies.map((c) => [Number(c.id), c.name]));
        const websiteMap = new Map(websites.map((w) => [Number(w.id), w.website_name]));

        let allRows = rows.map((inv) => {
            const ci = inv.city_id ? cityMap.get(Number(inv.city_id)) : null;
            const st = ci?.state_id ? stateMap.get(Number(ci.state_id)) : null;
            const coName = st?.country_id ? countryMap.get(Number(st.country_id)) || null : null;
            return {
                ...inv,
                city_name: ci?.name || null,
                state_name: st?.name || null,
                country_name: coName,
                company_name: inv.company_id ? companyMap.get(Number(inv.company_id)) || null : null,
                website_name: inv.website_id ? websiteMap.get(Number(inv.website_id)) || null : null
            };
        });

        if (params.search && String(params.search).trim()) {
            const q = String(params.search).trim().toLowerCase();
            allRows = allRows.filter(
                (r) =>
                    (r.name && r.name.toLowerCase().includes(q)) ||
                    (r.investor_company_name && r.investor_company_name.toLowerCase().includes(q)) ||
                    (r.email && r.email.toLowerCase().includes(q)) ||
                    (r.mobile && String(r.mobile).toLowerCase().includes(q)) ||
                    (r.whatsapp && String(r.whatsapp).toLowerCase().includes(q)) ||
                    (r.city_name && r.city_name.toLowerCase().includes(q)) ||
                    (r.company_name && r.company_name.toLowerCase().includes(q)) ||
                    (r.website_name && r.website_name.toLowerCase().includes(q))
            );
        }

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
        const inv = await Investor.findByPk(id, { raw: true });
        if (!inv) {
            return res.status(404).json({
                success: false,
                message: "Investor record not found"
            });
        }

        const [ci, co, ws] = await Promise.all([
            inv.city_id ? City.findByPk(inv.city_id, { attributes: ["name", "state_id"], raw: true }) : null,
            inv.company_id ? Company.findByPk(inv.company_id, { attributes: ["name"], raw: true }) : null,
            inv.website_id ? Website.findByPk(inv.website_id, { attributes: ["website_name"], raw: true }) : null
        ]);
        const st = ci?.state_id ? await State.findByPk(ci.state_id, { attributes: ["name", "country_id"], raw: true }) : null;
        const country = st?.country_id ? await Country.findByPk(st.country_id, { attributes: ["name"], raw: true }) : null;

        return res.json({
            success: true,
            data: {
                ...inv,
                city_name: ci?.name || null,
                state_name: st?.name || null,
                country_name: country?.name || null,
                company_name: co?.name || null,
                website_name: ws?.website_name || null
            }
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
