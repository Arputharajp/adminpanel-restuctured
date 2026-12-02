const { DataTypes, Op } = require("sequelize");
const sequelize = require("../config/database");
const Config = require("./Config");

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
    const allSites = await Website.findAll({
        attributes: ["status", "domain"],
        raw: true
    });

    return {
        totalWebsites: allSites.length,
        activeSites: allSites.filter((s) => s.status === "active").length,
        inactiveSites: allSites.filter((s) => s.status === "inactive").length,
        customDomains: allSites.filter((s) => s.domain && String(s.domain).trim() !== "").length
    };
};

Website.findWithMetrics = async (filters = {}) => {
    const { search, status, updated_date } = filters;
    const where = {};

    if (status && status !== "all" && (status === "active" || status === "inactive")) {
        where.status = status;
    }

    if (search && search.trim()) {
        const term = `%${search.trim()}%`;
        where[Op.or] = [
            { website_name: { [Op.like]: term } },
            { domain: { [Op.like]: term } },
            { description: { [Op.like]: term } }
        ];
    }

    let rows = await Website.findAll({
        where,
        attributes: ["id", "website_name", "domain", "api_key", "logo", "description", "status", "created_date_time", "updated_date_time"],
        order: [["id", "ASC"]],
        raw: true
    });

    if (updated_date && updated_date.trim()) {
        const targetDate = updated_date.trim();
        rows = rows.filter((r) => {
            if (!r.updated_date_time) return false;
            return new Date(r.updated_date_time).toISOString().slice(0, 10) === targetDate;
        });
    }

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

    const rows = await Config.findAll({
        where: { website_id: websiteId },
        attributes: ["id", "website_id", "section", "config_key", "config_value", "value_type", "description", "status", "updated_date_time"],
        order: [["section", "ASC"], ["id", "ASC"]],
        raw: true
    });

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

            const existing = await Config.findOne({
                where: { website_id: websiteId, config_key: key },
                attributes: ["id"],
                raw: true
            });

            if (existing) {
                await Config.update(
                    {
                        section: cleanSection,
                        config_value: val,
                        value_type: valType,
                        description: desc,
                        status: itemStatus,
                        updated_date_time: now,
                        updated_by: userId
                    },
                    { where: { id: existing.id } }
                );
            } else {
                await Config.create({
                    website_id: websiteId,
                    section: cleanSection,
                    config_key: key,
                    config_value: val,
                    value_type: valType,
                    description: desc,
                    status: itemStatus,
                    created_date_time: now,
                    created_by: userId,
                    updated_date_time: now,
                    updated_by: userId
                });
            }
        }
    }

    return { success: true, section: cleanSection };
};

Website.updateContentEntry = async (websiteId, configId, entryData = {}, userId = null) => {
    const existing = await Config.findOne({
        where: { id: configId, website_id: websiteId },
        raw: true
    });

    if (!existing) {
        throw new Error("Content entry not found");
    }

    const now = new Date();
    const { key, value, type, description, status } = entryData;

    await Config.update(
        {
            config_key: key !== undefined ? key : existing.config_key,
            config_value: value !== undefined ? value : existing.config_value,
            value_type: type !== undefined ? type : existing.value_type,
            description: description !== undefined ? description : existing.description,
            status: status !== undefined ? status : existing.status,
            updated_date_time: now,
            updated_by: userId
        },
        { where: { id: configId } }
    );

    return { success: true, id: configId };
};

Website.WEBSITE_STATUS = WEBSITE_STATUS;
module.exports = Website;
