/**
 * ============================================================================
 * WEBSITE ROUTES (backend/routes/websiteRoutes.js)
 * ============================================================================
 * 
 * Endpoints:
 *   - GET  /api/websites                      - List all websites with metrics & search
 *   - GET  /api/websites/:id                  - Get single website details
 *   - POST /api/websites                      - Register new website
 *   - PUT  /api/websites/:id                  - Update website identity and status
 *   - GET  /api/websites/:id/content          - Get sections & key-value pairs
 *   - POST /api/websites/:id/content          - Save section & key-values
 *   - PUT  /api/websites/:id/content/:configId - Update single key-value entry
 * 
 * NOTE: As required, delete endpoints for websites and sections are omitted.
 * ============================================================================
 */

const express = require("express");
const { randomUUID } = require("crypto");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const Website = require("../models/Website");
const configService = require("../utils/configHelper");
const { validId, uploadNone } = require("../utils/routeHelper");
const { r2UploadMiddleware } = require("../middleware/uploadMiddleware");
const uploadToR2 = require("../utils/r2Helper");

const router = express.Router();

// Upload website logo/asset to Cloudflare R2
router.post("/upload-logo", authMiddleware, r2UploadMiddleware, async (req, res) => {
    try {
        const file = req.files?.[0] || req.file;
        if (!file) {
            return res.status(400).json({ success: false, message: "Website image file is required." });
        }
        const location = req.body?.location || req.query?.location || "Logo";
        const customFileName = req.body?.fileName || req.body?.filename || req.query?.fileName || file.originalname;
        const rawCompress = req.body?.compress !== undefined ? req.body.compress : req.query?.compress;
        const shouldCompress = rawCompress === undefined ? true : (rawCompress === "true" || rawCompress === true || rawCompress === "1");
        const result = await uploadToR2(file, location, customFileName, shouldCompress);
        return res.status(201).json({ success: true, ...result });
    } catch (error) {
        console.error("R2 website upload failed:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Website upload to Cloudflare R2 failed."
        });
    }
});

// Upload website content image to Cloudflare R2 (bucket: herbsgreen-storage)
router.post("/upload-image", authMiddleware, r2UploadMiddleware, async (req, res) => {
    try {
        const file = req.files?.[0] || req.file;
        if (!file) {
            return res.status(400).json({ success: false, message: "Image file is required." });
        }
        const location = req.body?.location || req.query?.location || "Website";
        const customFileName = req.body?.fileName || req.body?.filename || req.query?.fileName || file.originalname;
        const rawCompress = req.body?.compress !== undefined ? req.body.compress : req.query?.compress;
        const shouldCompress = rawCompress === undefined ? true : (rawCompress === "true" || rawCompress === true || rawCompress === "1");
        const result = await uploadToR2(file, location, customFileName, shouldCompress);
        return res.status(201).json({ success: true, ...result });
    } catch (error) {
        console.error("R2 website content image upload failed:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Website content image upload to Cloudflare R2 failed."
        });
    }
});

// Get All Websites
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const { search, status, updated_date } = req.query;

        const result = await Website.findWithMetrics({
            search,
            status,
            updated_date
        });

        return res.status(200).json({
            success: true,
            message: "Websites retrieved successfully",
            metrics: result.metrics,
            totalRecords: result.total,
            total: result.total,
            data: result.data
        });
    } catch (error) {
        console.error("[WebsiteRoutes] listWebsites error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to retrieve websites"
        });
    }
});

// Get Website by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid website ID" });
        }
        const website = await Website.findByPk(id, { raw: true });

        if (!website) {
            return res.status(404).json({
                success: false,
                message: "Website not found"
            });
        }

        return res.json({
            success: true,
            data: website
        });
    } catch (error) {
        console.error("[WebsiteRoutes] getWebsite error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to retrieve website"
        });
    }
});

// Add Website
router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { website_name, domain, api_key, logo, description, status } = req.body;

        if (!website_name || !website_name.trim()) {
            return res.status(400).json({ success: false, message: "Website name is required." });
        }

        const normStatus = (status && String(status).toLowerCase() === "inactive") ? "inactive" : "active";
        const effectiveApiKey = api_key && api_key.trim()
            ? api_key.trim()
            : `hg_live_${randomUUID().replace(/-/g, "").slice(0, 24)}`;

        const now = new Date();
        const userId = req.user?.id || null;

        const created = await Website.create({
            website_name: website_name.trim(),
            domain: domain ? domain.trim() : null,
            api_key: effectiveApiKey,
            logo: logo ? logo.trim() : null,
            description: description ? description.trim() : null,
            status: normStatus,
            created_date_time: now,
            created_by: userId,
            updated_date_time: now,
            updated_by: userId
        });

        await configService.reload().catch(() => {});

        return res.status(201).json({
            success: true,
            message: "Website registered successfully",
            data: created
        });
    } catch (error) {
        console.error("[WebsiteRoutes] createWebsite error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to create website"
        });
    }
});

// Update Website
router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid website ID" });
        }
        const { website_name, domain, api_key, logo, description, status } = req.body;

        const existing = await Website.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({ success: false, message: "Website not found" });
        }

        const normStatus = status !== undefined
            ? (String(status).toLowerCase() === "inactive" ? "inactive" : "active")
            : existing.status;

        const now = new Date();
        const userId = req.user?.id || null;

        await Website.update({
            website_name: website_name !== undefined ? (website_name ? website_name.trim() : null) : existing.website_name,
            domain: domain !== undefined ? (domain ? domain.trim() : null) : existing.domain,
            api_key: api_key !== undefined ? (api_key ? api_key.trim() : null) : existing.api_key,
            logo: logo !== undefined ? (logo ? logo.trim() : null) : existing.logo,
            description: description !== undefined ? (description ? description.trim() : null) : existing.description,
            status: normStatus,
            updated_date_time: now,
            updated_by: userId
        }, { where: { id } });

        const updated = await Website.findByPk(id, { raw: true });

        await configService.reload().catch(() => {});

        return res.json({
            success: true,
            message: "Website updated successfully",
            data: updated
        });
    } catch (error) {
        console.error("[WebsiteRoutes] updateWebsite error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update website"
        });
    }
});

router.get("/:id/content", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const result = await Website.getContent(id);

        if (!result) {
            return res.status(404).json({ success: false, message: "Website not found" });
        }

        return res.json({
            success: true,
            website: result.website,
            sections: result.sections,
            entries: result.entries
        });
    } catch (error) {
        console.error("[WebsiteRoutes] getWebsiteContent error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to retrieve website content"
        });
    }
});

router.post("/:id/content", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const { section_name, status, entries } = req.body;

        const result = await Website.saveSection(id, section_name, entries, status, req.user?.id || null);

        await configService.reload().catch(() => {});

        return res.json({
            success: true,
            message: `Section '${result.section}' saved successfully.`
        });
    } catch (error) {
        console.error("[WebsiteRoutes] saveWebsiteSection error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to save section content"
        });
    }
});

router.put("/:id/content/:configId", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id, configId } = req.params;
        const { key, value, type, description, status } = req.body;

        await Website.updateContentEntry(
            id,
            configId,
            { key, value, type, description, status },
            req.user?.id || null
        );

        await configService.reload().catch(() => {});

        return res.json({
            success: true,
            message: "Content entry updated successfully."
        });
    } catch (error) {
        console.error("[WebsiteRoutes] updateContentEntry error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update content entry"
        });
    }
});

module.exports = router;
