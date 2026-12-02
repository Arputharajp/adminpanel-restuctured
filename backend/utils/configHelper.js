/**
 * ============================================================================
 * DATABASE CONFIGURATION HELPER (backend/utils/configHelper.js)
 * ============================================================================
 * 
 * Manages runtime application settings directly from MySQL `config` and `website` tables.
 * ============================================================================
 */

const Config = require("../models/Config");
const Website = require("../models/Website");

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
        const rows = await Config.findAll({
            where: { status: "active" },
            attributes: ["website_id", "config_key", "config_value"],
            raw: true
        });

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
        return Website.findAll({
            attributes: ["id", "website_name", "description", "status", "created_date_time", "updated_date_time"],
            order: [["id", "ASC"]],
            raw: true
        });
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
        const where = {};
        if (websiteId !== null && websiteId !== "all" && websiteId !== 0 && websiteId !== "0") {
            where.website_id = Number(websiteId);
        }

        const [configs, websites] = await Promise.all([
            Config.findAll({
                where,
                attributes: ["id", "website_id", "config_key", "config_value", "description", "status", "updated_date_time"],
                order: [["website_id", "ASC"], ["config_key", "ASC"]],
                raw: true
            }),
            Website.findAll({ attributes: ["id", "website_name"], raw: true })
        ]);

        const siteMap = new Map(websites.map((w) => [Number(w.id), w.website_name]));
        return configs.map((c) => ({
            ...c,
            website_name: siteMap.get(Number(c.website_id)) || null
        }));
    },

    set: async (key, value, description = null, websiteId = 1, userId = null) => {
        const targetSiteId = Number(websiteId) || 1;
        const strVal = value !== null && value !== undefined ? String(value) : "";
        const now = new Date();

        const existing = await Config.findOne({
            where: { website_id: targetSiteId, config_key: key },
            raw: true
        });

        if (existing) {
            await Config.update(
                {
                    config_value: strVal,
                    description: description !== null ? description : existing.description,
                    status: "active",
                    updated_by: userId,
                    updated_date_time: now
                },
                { where: { id: existing.id } }
            );
        } else {
            await Config.create({
                website_id: targetSiteId,
                config_key: key,
                config_value: strVal,
                description,
                status: "active",
                created_by: userId,
                updated_by: userId,
                created_date_time: now,
                updated_date_time: now
            });
        }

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
        await Config.update(
            { status: "inactive", updated_date_time: new Date() },
            { where: { website_id: targetSiteId, config_key: key } }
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
