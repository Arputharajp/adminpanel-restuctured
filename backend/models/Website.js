const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const WEBSITE_STATUS = Object.freeze({
    ACTIVE: "active",
    INACTIVE: "inactive"
});

const Website = sequelize.define(
    "website",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        website_name: { type: DataTypes.STRING(150), allowNull: false },
        domain: { type: DataTypes.STRING(255), allowNull: true },
        api_key: { type: DataTypes.STRING(255), allowNull: true },
        logo: { type: DataTypes.STRING(500), allowNull: true },
        description: { type: DataTypes.TEXT, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" },
        created_date_time: { type: DataTypes.DATE, allowNull: true },
        created_by: { type: DataTypes.BIGINT, allowNull: true },
        updated_date_time: { type: DataTypes.DATE, allowNull: true },
        updated_by: { type: DataTypes.BIGINT, allowNull: true }
    },
    {
        tableName: "website",
        freezeTableName: true,
        timestamps: false
    }
);

Website.getMetrics = async () => {
    const [metricRows] = await sequelize.query(
        "SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS activeCount, SUM(CASE WHEN status = 'inactive' THEN 1 ELSE 0 END) AS inactiveCount, SUM(CASE WHEN domain IS NOT NULL AND domain != '' THEN 1 ELSE 0 END) AS customDomainsCount FROM `website`"
    );

    return {
        totalWebsites: Number(metricRows[0]?.total || 0),
        activeSites: Number(metricRows[0]?.activeCount || 0),
        inactiveSites: Number(metricRows[0]?.inactiveCount || 0),
        customDomains: Number(metricRows[0]?.customDomainsCount || 0)
    };
};

Website.findWithMetrics = async (filters = {}) => {
    const { search, status, updated_date } = filters;

    let query = "SELECT id, website_name, domain, api_key, logo, description, status, created_date_time, updated_date_time FROM `website` WHERE 1=1";
    const params = [];

    if (status && status !== "all" && (status === "active" || status === "inactive")) {
        query += " AND status = ?";
        params.push(status);
    }

    if (search && search.trim()) {
        const term = `%${search.trim()}%`;
        query += " AND (website_name LIKE ? OR domain LIKE ? OR description LIKE ?)";
        params.push(term, term, term);
    }

    if (updated_date && updated_date.trim()) {
        query += " AND DATE(updated_date_time) = ?";
        params.push(updated_date.trim());
    }

    query += " ORDER BY id ASC";

    const [rows] = await sequelize.query(query, { replacements: params });
    const metrics = await Website.getMetrics();

    return {
        metrics,
        total: rows.length,
        data: rows
    };
};

Website.getContent = async (websiteId) => {
    const website = await Website.findByPk(websiteId, { raw: true });
    if (!website) return null;

    const [rows] = await sequelize.query(
        "SELECT id, website_id, section, config_key, config_value, value_type, description, status, updated_date_time FROM `config` WHERE website_id = ? ORDER BY section ASC, id ASC",
        { replacements: [websiteId] }
    );

    const sectionsMap = new Map();

    for (const row of rows) {
        const sec = (row.section && row.section.trim()) || "hero_banner";
        if (!sectionsMap.has(sec)) {
            sectionsMap.set(sec, {
                name: sec,
                status: "active",
                count: 0,
                entries: []
            });
        }
        const secObj = sectionsMap.get(sec);
        secObj.entries.push({
            id: row.id,
            key: row.config_key,
            value: row.config_value,
            type: row.value_type || "text",
            description: row.description || "",
            status: row.status || "active",
            updatedAt: row.updated_date_time
        });
        secObj.count += 1;
        if (row.status === "inactive" && secObj.entries.every((e) => e.status === "inactive")) {
            secObj.status = "inactive";
        }
    }

    if (sectionsMap.size === 0) {
        const defaultSections = [
            {
                name: "hero_banner",
                status: "active",
                count: 3,
                entries: [
                    { key: "hero_headline", type: "text", value: "Pure Ayurveda Herbs, Direct from Indian Farms", description: "Main headline displayed above the fold on the homepage", status: "active" },
                    { key: "hero_subcopy_html", type: "html", value: "<p>Lab-tested botanical extracts with fast global delivery.</p>", description: "Formatted promotional sub-copy directly beneath the hero headline", status: "active" },
                    { key: "hero_banner_image", type: "file", value: "", description: "Desktop hero background image (1920x800px recommended)", status: "active" }
                ]
            },
            {
                name: "promo_bar",
                status: "active",
                count: 2,
                entries: [
                    { key: "announcement_text", type: "text", value: "Free shipping on orders over ₹999 across India • Use code HERBS10", description: "Top header notification bar message", status: "active" },
                    { key: "coupon_code", type: "text", value: "HERBS10", description: "Active coupon promotion code", status: "active" }
                ]
            },
            {
                name: "about_us",
                status: "active",
                count: 1,
                entries: [
                    { key: "brand_story", type: "text", value: "Founded in 2018, Herbs Green partners directly with smallholder organic farmers across India.", description: "Brand narrative paragraph on about page", status: "active" }
                ]
            },
            {
                name: "seasonal_offer",
                status: "inactive",
                count: 2,
                entries: [
                    { key: "seasonal_bundle_text", type: "text", value: "Winter Wellness Herbal Care Kit", description: "Seasonal bundle promotional title", status: "inactive" },
                    { key: "cta_button_label", type: "text", value: "Shop Wellness Kits", description: "Call to action button text", status: "inactive" }
                ]
            }
        ];

        for (const ds of defaultSections) {
            sectionsMap.set(ds.name, ds);
        }
    }

    const sections = Array.from(sectionsMap.values());
    const allEntries = sections.flatMap((s) => s.entries.map((e) => ({ ...e, section: s.name })));

    return {
        website,
        sections,
        entries: allEntries
    };
};

Website.saveSection = async (websiteId, sectionName, entries, status = "active", userId = null) => {
    if (!sectionName || !sectionName.trim()) {
        throw new Error("Section name is required.");
    }

    const cleanSection = sectionName.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
    const normSectionStatus = (status && String(status).toLowerCase() === "inactive") ? "inactive" : "active";
    const now = new Date();

    if (Array.isArray(entries)) {
        for (const item of entries) {
            const key = item.key ? String(item.key).trim() : null;
            if (!key) continue;

            const val = item.value !== undefined ? String(item.value) : "";
            const valType = item.type || "text";
            const desc = item.description || "";
            const itemStatus = item.status || normSectionStatus;

            const [existing] = await sequelize.query(
                "SELECT id FROM `config` WHERE website_id = ? AND config_key = ?",
                { replacements: [websiteId, key] }
            );

            if (existing.length) {
                await sequelize.query(
                    `UPDATE \`config\` SET
                        section = ?,
                        config_value = ?,
                        value_type = ?,
                        description = ?,
                        status = ?,
                        updated_date_time = ?,
                        updated_by = ?
                    WHERE id = ?`,
                    { replacements: [cleanSection, val, valType, desc, itemStatus, now, userId, existing[0].id] }
                );
            } else {
                await sequelize.query(
                    `INSERT INTO \`config\` (
                        website_id, section, config_key, config_value, value_type, description, status, created_date_time, created_by, updated_date_time, updated_by
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    { replacements: [websiteId, cleanSection, key, val, valType, desc, itemStatus, now, userId, now, userId] }
                );
            }
        }
    }

    return { success: true, section: cleanSection };
};

Website.updateContentEntry = async (websiteId, configId, entryData = {}, userId = null) => {
    const [existing] = await sequelize.query(
        "SELECT * FROM `config` WHERE id = ? AND website_id = ?",
        { replacements: [configId, websiteId] }
    );

    if (!existing.length) {
        throw new Error("Content entry not found");
    }

    const now = new Date();
    const { key, value, type, description, status } = entryData;

    await sequelize.query(
        `UPDATE \`config\` SET
            config_key = ?,
            config_value = ?,
            value_type = ?,
            description = ?,
            status = ?,
            updated_date_time = ?,
            updated_by = ?
        WHERE id = ?`,
        {
            replacements: [
                key !== undefined ? key : existing[0].config_key,
                value !== undefined ? value : existing[0].config_value,
                type !== undefined ? type : existing[0].value_type,
                description !== undefined ? description : existing[0].description,
                status !== undefined ? status : existing[0].status,
                now,
                userId,
                configId
            ]
        }
    );

    return { success: true, id: configId };
};

Website.WEBSITE_STATUS = WEBSITE_STATUS;
module.exports = Website;
