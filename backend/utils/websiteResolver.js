/**
 * ============================================================================
 * WEBSITE & CITY RESOLVER (backend/utils/websiteResolver.js)
 * ============================================================================
 * Resolves `website_id` from request body, `x-website-key` / `x-api-key`
 * header, or `Origin` / `Referer` domain so external websites on LAN/Wi-Fi
 * automatically tag their submissions with the matching `website.id`.
 * ============================================================================
 */

const sequelize = require("../config/database");

const toNullableInt = (val) => {
    if (val === undefined || val === null || val === "") return null;
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
};

async function resolveWebsiteId(req) {
    const explicitId = toNullableInt(req.body?.website_id);
    if (explicitId) return explicitId;

    const apiKey =
        req.headers["x-website-key"] ||
        req.headers["x-api-key"] ||
        req.body?.api_key ||
        null;

    if (apiKey && String(apiKey).trim()) {
        const [rows] = await sequelize.query(
            "SELECT id FROM `website` WHERE api_key = ? LIMIT 1",
            { replacements: [String(apiKey).trim()] }
        );
        if (rows?.length) return Number(rows[0].id);
    }

    const originHeader = req.headers.origin || req.headers.referer || "";
    if (originHeader) {
        try {
            const parsed = new URL(originHeader);
            const hostWithPort = parsed.host.toLowerCase();
            const hostOnly = parsed.hostname.toLowerCase();
            const [websites] = await sequelize.query(
                "SELECT id, domain FROM `website` WHERE domain IS NOT NULL AND domain <> ''"
            );
            for (const w of websites || []) {
                const rawDomain = String(w.domain || "").trim().toLowerCase();
                if (!rawDomain) continue;
                try {
                    const wParsed = new URL(/^https?:\/\//i.test(rawDomain) ? rawDomain : `http://${rawDomain}`);
                    if (wParsed.host.toLowerCase() === hostWithPort || wParsed.hostname.toLowerCase() === hostOnly) {
                        return Number(w.id);
                    }
                } catch {
                    if (rawDomain.includes(hostWithPort) || rawDomain.includes(hostOnly)) {
                        return Number(w.id);
                    }
                }
            }
        } catch {
            // ignore malformed origin/referer
        }
    }

    return null;
}

async function resolveCityId(body = {}) {
    const explicitId = toNullableInt(body.city_id);
    if (explicitId) return explicitId;

    const cityName = body.city_name || body.city;
    if (cityName && String(cityName).trim()) {
        const [rows] = await sequelize.query(
            "SELECT id FROM `city` WHERE LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1",
            { replacements: [String(cityName).trim()] }
        );
        if (rows?.length) return Number(rows[0].id);
    }

    return null;
}

module.exports = {
    toNullableInt,
    resolveWebsiteId,
    resolveCityId,
};
