/**
 * ============================================================================
 * CONFIGURATION ROUTES (backend/routes/configRoutes.js)
 * ============================================================================
 * 
 * Endpoints for database configuration management:
 *   - GET  /api/config/websites - List registered websites
 *   - GET  /api/config          - List all configurations (Admin only)
 *   - GET  /api/config/:key     - Get single config by key
 *   - PUT  /api/config/:key     - Update config by key (Admin only)
 *   - POST /api/config/reload   - Reload configs from DB (Admin only)
 * ============================================================================
 */

const express = require("express");
const configService = require("../utils/configHelper");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;

const router = express.Router();

// List of sensitive config keys that should be masked on public list
const SENSITIVE_KEYS = new Set([
    "JWT_SECRET",
    "MAIL_PASS",
    "R2_SECRET_ACCESS_KEY",
    "R2_SECRET_ACCESS_KEY_LOGOS",
    "R2_SECRET_ACCESS_KEY_PRODUCTS",
    "R2_SECRET_ACCESS_KEY_DOCS"
]);

// List websites (accessible for authenticated website selection)
router.get("/websites", authMiddleware, async (req, res) => {
    try {
        const websites = await configService.getWebsites();
        return res.json({
            success: true,
            total: websites.length,
            data: websites
        });
    } catch (error) {
        console.error("List websites error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to retrieve websites"
        });
    }
});

// List configurations from `config` table
router.get("/", authMiddleware, adminOnly, async (req, res) => {
    try {
        const websiteId = req.query.website_id !== undefined ? req.query.website_id : 1;
        const rows = await configService.getAll(websiteId);
        const showSecrets = req.query.reveal === "true";

        const sanitized = rows.map(r => ({
            id: r.id,
            website_id: r.website_id,
            website_name: r.website_name,
            config_key: r.config_key,
            config_value: (!showSecrets && SENSITIVE_KEYS.has(r.config_key) && r.config_value)
                ? "••••••••••••"
                : r.config_value,
            description: r.description,
            status: r.status,
            updated_date_time: r.updated_date_time
        }));

        return res.json({
            success: true,
            website_id: websiteId,
            total: sanitized.length,
            data: sanitized
        });
    } catch (error) {
        console.error("List configs error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to retrieve configurations"
        });
    }
});

// Get single configuration key
router.get("/:key", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { key } = req.params;
        const websiteId = Number(req.query.website_id) || 1;
        const value = configService.getByWebsite(websiteId, key);

        if (value === null || value === undefined) {
            return res.status(404).json({
                success: false,
                message: `Configuration key '${key}' not found for website ${websiteId}`
            });
        }
        return res.json({
            success: true,
            website_id: websiteId,
            key,
            value
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to retrieve configuration"
        });
    }
});

// Update or insert configuration key in `config` table
router.put("/:key", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { key } = req.params;
        const { value, description } = req.body;
        const websiteId = Number(req.query.website_id || req.body.website_id) || 1;

        if (value === undefined) {
            return res.status(400).json({
                success: false,
                message: "Configuration 'value' is required in request body"
            });
        }

        const userId = req.user?.id || null;
        await configService.set(key, value, description, websiteId, userId);

        return res.json({
            success: true,
            message: `Configuration '${key}' updated successfully for website ${websiteId}`,
            website_id: websiteId,
            key,
            value
        });
    } catch (error) {
        console.error("Update config error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update configuration"
        });
    }
});

// Force reload all configurations from database into memory and process.env
router.post("/reload", authMiddleware, adminOnly, async (req, res) => {
    try {
        const configs = await configService.reload();
        return res.json({
            success: true,
            message: "Configuration memory cache and environment reloaded successfully from database",
            total_loaded: Object.keys(configs).length
        });
    } catch (error) {
        console.error("Reload configs error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to reload configurations from database"
        });
    }
});

module.exports = router;
