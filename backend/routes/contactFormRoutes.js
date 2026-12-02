/**
 * ============================================================================
 * CONTACT FORM ROUTES (backend/routes/contactFormRoutes.js)
 * ============================================================================
 */

const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const ContactForm = require("../models/ContactForm");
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

// Shared helper to create a contact_form record (used by both public website & admin)
async function handleCreateContactForm(req, res, isPublic = false) {
    try {
        const {
            name,
            email,
            description,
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

        logger.info(`[ContactForm] Data received`, {
            name: String(name).trim(),
            email: String(email).trim(),
            websiteId: resolvedWebsiteId,
            isPublic,
        });

        const created = await ContactForm.create({
            name: String(name).trim(),
            email: String(email).trim(),
            description: description ? String(description).trim() : null,
            city_id: resolvedCityId,
            country_code: country_code ? String(country_code).trim() : null,
            mobile: rawMobile ? String(rawMobile).trim() : null,
            whatsapp: whatsapp ? String(whatsapp).trim() : null,
            created_by: userId,
            created_at: now,
            updated_at: now,
            updated_by: userId,
            status: normStatus,
            company_id: toNullableInt(company_id),
            website_id: resolvedWebsiteId
        });

        logger.info(`[ContactForm] Stored in DB (id=${created.id}), queuing mail execution`);
        const detailLink = `/contact-forms/edit/${created.id}`;

        let resolvedCityName = req.body?.city_name || req.body?.city || "";
        if (!resolvedCityName && resolvedCityId) {
            const cityRow = await City.findByPk(resolvedCityId, { attributes: ["name"], raw: true });
            if (cityRow?.name) resolvedCityName = cityRow.name;
        }

        res.status(201).json({
            success: true,
            message: "Contact form submitted successfully",
            data: created
        });

        notifyAdmins({
            title: "New Contact Inquiry Received",
            body: `${created.name} (${created.email}) submitted a contact form${resolvedWebsiteId ? ` from Website #${resolvedWebsiteId}` : ""}.`,
            type: "contact",
            severity: "info",
            link: detailLink,
        });

        const fullPhone = [country_code ? String(country_code).trim() : "", rawMobile ? String(rawMobile).trim() : ""].filter(Boolean).join(" ");
        const fullWa = [country_code ? String(country_code).trim() : "", whatsapp ? String(whatsapp).trim() : ""].filter(Boolean).join(" ");
        triggerEnquiryEmailAsync({
            formType: "contact",
            websiteId: resolvedWebsiteId,
            referenceId: `CNT-${created.id}`,
            submissionDate: now.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
            contactName: created.name,
            contactEmail: created.email,
            fields: [
                { label: "Name", value: created.name },
                { label: "Email", value: created.email },
                { label: "Mobile", value: fullPhone },
                { label: "WhatsApp", value: fullWa },
                { label: "City", value: resolvedCityName },
                { label: "Message", value: created.description || "" },
            ],
        }, { link: detailLink });
    } catch (error) {
        logger.error(`[ContactForm] Create error: ${error.message}`);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to submit contact form"
        });
    }
}

// 0. Public website submission endpoint (no authMiddleware required)
router.post("/public", async (req, res) => {
    return handleCreateContactForm(req, res, true);
});

// 1. List contact form submissions with search, filters & pagination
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
            ContactForm.findAll({ where, order: [["id", "DESC"]], raw: true }),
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

        let allRows = rows.map((cf) => {
            const ci = cf.city_id ? cityMap.get(Number(cf.city_id)) : null;
            const st = ci?.state_id ? stateMap.get(Number(ci.state_id)) : null;
            const coName = st?.country_id ? countryMap.get(Number(st.country_id)) || null : null;
            return {
                ...cf,
                city_name: ci?.name || null,
                state_name: st?.name || null,
                country_name: coName,
                company_name: cf.company_id ? companyMap.get(Number(cf.company_id)) || null : null,
                website_name: cf.website_id ? websiteMap.get(Number(cf.website_id)) || null : null
            };
        });

        if (params.search && String(params.search).trim()) {
            const q = String(params.search).trim().toLowerCase();
            allRows = allRows.filter(
                (r) =>
                    (r.name && r.name.toLowerCase().includes(q)) ||
                    (r.email && r.email.toLowerCase().includes(q)) ||
                    (r.mobile && String(r.mobile).toLowerCase().includes(q)) ||
                    (r.whatsapp && String(r.whatsapp).toLowerCase().includes(q)) ||
                    (r.description && r.description.toLowerCase().includes(q)) ||
                    (r.city_name && r.city_name.toLowerCase().includes(q)) ||
                    (r.company_name && r.company_name.toLowerCase().includes(q)) ||
                    (r.website_name && r.website_name.toLowerCase().includes(q))
            );
        }

        const total = allRows.length;

        if (params.all === "true" || params.pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Contacts retrieved successfully",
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
            message: "Contacts retrieved successfully",
            totalRecords: total,
            total,
            page,
            pageSize,
            totalPages: Math.max(1, Math.ceil(total / pageSize)),
            data: paginatedRows
        });
    } catch (error) {
        console.error("List contact forms error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve contact form submissions"
        });
    }
});

// 2. Get single contact form submission by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid contact ID" });
        }
        const cf = await ContactForm.findByPk(id, { raw: true });
        if (!cf) {
            return res.status(404).json({
                success: false,
                message: "Contact form record not found"
            });
        }

        const [ci, co, ws] = await Promise.all([
            cf.city_id ? City.findByPk(cf.city_id, { attributes: ["name", "state_id"], raw: true }) : null,
            cf.company_id ? Company.findByPk(cf.company_id, { attributes: ["name"], raw: true }) : null,
            cf.website_id ? Website.findByPk(cf.website_id, { attributes: ["website_name"], raw: true }) : null
        ]);
        const st = ci?.state_id ? await State.findByPk(ci.state_id, { attributes: ["name", "country_id"], raw: true }) : null;
        const country = st?.country_id ? await Country.findByPk(st.country_id, { attributes: ["name"], raw: true }) : null;

        return res.json({
            success: true,
            data: {
                ...cf,
                city_name: ci?.name || null,
                state_name: st?.name || null,
                country_name: country?.name || null,
                company_name: co?.name || null,
                website_name: ws?.website_name || null
            }
        });
    } catch (error) {
        console.error("Get contact form error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve contact form record"
        });
    }
});

// 3. Admin create contact form record
router.post("/add", authMiddleware, uploadNone, async (req, res) => {
    return handleCreateContactForm(req, res, false);
});

// 4. Update contact form record
router.put("/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid contact ID" });
        }
        const existing = await ContactForm.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Contact form record not found" });
        }

        const {
            name,
            email,
            description,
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
        await ContactForm.update(
            {
                name: name !== undefined ? String(name).trim() : existing.name,
                email: email !== undefined ? String(email).trim() : existing.email,
                description: description !== undefined ? (description ? String(description).trim() : null) : existing.description,
                city_id: city_id !== undefined ? toNullableInt(city_id) : existing.city_id,
                country_code: country_code !== undefined ? (country_code ? String(country_code).trim() : null) : existing.country_code,
                mobile: rawMobile !== undefined ? (rawMobile ? String(rawMobile).trim() : null) : existing.mobile,
                whatsapp: whatsapp !== undefined ? (whatsapp ? String(whatsapp).trim() : null) : existing.whatsapp,
                updated_at: now,
                updated_by: userId,
                status: normStatus,
                company_id: company_id !== undefined ? toNullableInt(company_id) : existing.company_id,
                website_id: website_id !== undefined ? toNullableInt(website_id) : existing.website_id
            },
            { where: { id } }
        );

        const updated = await ContactForm.findByPk(id, { raw: true });
        return res.json({
            success: true,
            message: "Contact form record updated successfully",
            data: updated
        });
    } catch (error) {
        console.error("Update contact form error:", error.message);
        return res.status(400).json({
            success: false,
            message: error.message || "Failed to update contact form record"
        });
    }
});

// 5. Delete contact form record
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid contact ID" });
        }
        const existing = await ContactForm.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Contact form record not found" });
        }

        await ContactForm.destroy({ where: { id } });

        return res.json({
            success: true,
            message: "Contact form record deleted successfully"
        });
    } catch (error) {
        console.error("Delete contact form error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to delete contact form record"
        });
    }
});

module.exports = router;
