/**
 * ============================================================================
 * DATABASE CONFIGURATION HELPER (backend/utils/configHelper.js)
 * ============================================================================
 * 
 * Manages runtime application settings directly from MySQL `config` and `website` tables.
 * ============================================================================
 */

const sequelize = require("../config/database");

// In-memory cache for zero-latency synchronous access
const cache = new Map();
const websiteCaches = new Map();
let isInitialized = false;

const configService = {
    init: async () => {
        try {
            await configService.reload();
            isInitialized = true;
            console.log(`[ConfigHelper] Successfully loaded configuration from database for ${websiteCaches.size} websites.`);
            return true;
        } catch (error) {
            console.error("[ConfigHelper] Database initialization error:", error.message);
            return false;
        }
    },

    reload: async () => {
        const [rows] = await sequelize.query(
            "SELECT website_id, config_key, config_value FROM `config` WHERE status = 'active'"
        );

        cache.clear();
        websiteCaches.clear();

        for (const row of rows) {
            const siteId = Number(row.website_id);
            if (!websiteCaches.has(siteId)) {
                websiteCaches.set(siteId, new Map());
            }
            websiteCaches.get(siteId).set(row.config_key, row.config_value);

            if (siteId === 1) {
                cache.set(row.config_key, row.config_value);
                process.env[row.config_key] = row.config_value;
            }
        }
        return Object.fromEntries(cache);
    },

    getWebsites: async () => {
        const [rows] = await sequelize.query(
            "SELECT id, website_name, description, status, created_date_time, updated_date_time FROM `website` ORDER BY id ASC"
        );
        return rows;
    },

    get: (key, defaultValue = null) => {
        if (cache.has(key)) {
            return cache.get(key);
        }
        if (process.env[key] !== undefined) {
            return process.env[key];
        }
        return defaultValue;
    },

    getByWebsite: (websiteId, key, defaultValue = null) => {
        const siteCache = websiteCaches.get(Number(websiteId));
        if (siteCache && siteCache.has(key)) {
            return siteCache.get(key);
        }
        return defaultValue;
    },

    getNumber: (key, defaultValue = 0) => {
        const val = configService.get(key);
        if (val === null || val === undefined || val === "") return defaultValue;
        const num = Number(val);
        return Number.isFinite(num) ? num : defaultValue;
    },

    getBoolean: (key, defaultValue = false) => {
        const val = configService.get(key);
        if (val === null || val === undefined) return defaultValue;
        const s = String(val).trim().toLowerCase();
        return s === "true" || s === "1" || s === "yes";
    },

    getAll: async (websiteId = 1) => {
        if (websiteId === null || websiteId === "all" || websiteId === 0 || websiteId === "0") {
            const [rows] = await sequelize.query(`
                SELECT c.id, c.website_id, w.website_name, c.config_key, c.config_value, c.description, c.status, c.updated_date_time
                FROM \`config\` c
                LEFT JOIN \`website\` w ON c.website_id = w.id
                ORDER BY c.website_id ASC, c.config_key ASC
            `);
            return rows;
        }

        const [rows] = await sequelize.query(`
            SELECT c.id, c.website_id, w.website_name, c.config_key, c.config_value, c.description, c.status, c.updated_date_time
            FROM \`config\` c
            LEFT JOIN \`website\` w ON c.website_id = w.id
            WHERE c.website_id = ?
            ORDER BY c.config_key ASC
        `, { replacements: [Number(websiteId)] });
        return rows;
    },

    set: async (key, value, description = null, websiteId = 1, userId = null) => {
        const targetSiteId = Number(websiteId) || 1;
        const strVal = value !== null && value !== undefined ? String(value) : "";
        await sequelize.query(`
            INSERT INTO \`config\` (\`website_id\`, \`config_key\`, \`config_value\`, \`description\`, \`status\`, \`updated_by\`)
            VALUES (?, ?, ?, ?, 'active', ?)
            ON DUPLICATE KEY UPDATE 
                \`config_value\` = VALUES(\`config_value\`),
                \`description\` = COALESCE(VALUES(\`description\`), \`description\`),
                \`status\` = 'active',
                \`updated_by\` = VALUES(\`updated_by\`)
        `, { replacements: [targetSiteId, key, strVal, description, userId] });

        if (!websiteCaches.has(targetSiteId)) {
            websiteCaches.set(targetSiteId, new Map());
        }
        websiteCaches.get(targetSiteId).set(key, strVal);

        if (targetSiteId === 1) {
            cache.set(key, strVal);
            process.env[key] = strVal;
        }
        return { success: true, website_id: targetSiteId, key, value: strVal };
    },

    delete: async (key, websiteId = 1) => {
        const targetSiteId = Number(websiteId) || 1;
        await sequelize.query(
            "UPDATE `config` SET status = 'inactive' WHERE website_id = ? AND config_key = ?",
            { replacements: [targetSiteId, key] }
        );
        if (websiteCaches.has(targetSiteId)) {
            websiteCaches.get(targetSiteId).delete(key);
        }
        if (targetSiteId === 1) {
            cache.delete(key);
            delete process.env[key];
        }
        return { success: true, website_id: targetSiteId, key };
    }
};

configService.configService = configService;
module.exports = configService;
