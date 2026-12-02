/**
 * ============================================================================
 * WEBSITE & CITY RESOLVER (backend/utils/websiteResolver.js)
 * ============================================================================
 * Resolves `website_id` from request body, `x-website-key` / `x-api-key`
 * header, or `Origin` / `Referer` domain so external websites on LAN/Wi-Fi
 * automatically tag their submissions with the matching `website.id`.
 * ============================================================================
 */

const { Op } = require("sequelize");
const Website = require("../models/Website");
const City = require("../models/City");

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
        const site = await Website.findOne({
            where: { api_key: String(apiKey).trim() },
            attributes: ["id"],
            raw: true
        });
        if (site) return Number(site.id);
    }

    const originHeader = req.headers.origin || req.headers.referer || "";
    if (originHeader) {
        try {
            const parsed = new URL(originHeader);
            const hostWithPort = parsed.host.toLowerCase();
            const hostOnly = parsed.hostname.toLowerCase();
            const websites = await Website.findAll({
                where: {
                    domain: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: "" }] }
                },
                attributes: ["id", "domain"],
                raw: true
            });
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
        const target = String(cityName).trim().toLowerCase();
        const cities = await City.findAll({
            attributes: ["id", "name"],
            raw: true
        });
        const match = cities.find((c) => String(c.name || "").trim().toLowerCase() === target);
        if (match) return Number(match.id);
    }

    return null;
}

module.exports = {
    toNullableInt,
    resolveWebsiteId,
    resolveCityId,
};
