/**
 * ============================================================================
 * GEOGRAPHY ROUTES (backend/routes/geoRoutes.js)
 * ============================================================================
 * 
 * Routes for managing Countries, States, and Cities:
 *   - /api/geo/stats
 *   - /api/geo/countries (GET, POST, GET :id, PUT :id, DELETE :id)
 *   - /api/geo/states (GET, POST, GET :id, PUT :id, DELETE :id)
 *   - /api/geo/cities (GET, POST, GET :id, PUT :id, DELETE :id)
 *   - /api/geo/seed (POST)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const Country = require("../models/Country");
const State = require("../models/State");
const City = require("../models/City");
const authMiddleware = require("../middleware/authMiddleware");
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Helper to safely parse integer or fallback
const toBigIntCode = (val, fallback = 0) => {
    if (val === undefined || val === null || val === "") {
        return fallback || Math.floor(Math.random() * 90000) + 10000;
    }
    const parsed = parseInt(val, 10);
    return isNaN(parsed) ? (fallback || 1) : parsed;
};

// ============================================================================
// 1. OVERALL STATS & SEEDING
// ============================================================================

router.get("/stats", authMiddleware, async (req, res) => {
    try {
        const [[countryCount]] = await sequelize.query("SELECT COUNT(*) AS total FROM country");
        const [[stateCount]] = await sequelize.query("SELECT COUNT(*) AS total FROM state");
        const [[cityCount]] = await sequelize.query("SELECT COUNT(*) AS total FROM city");

        const [[activeCountries]] = await sequelize.query("SELECT COUNT(*) AS total FROM country WHERE status = 'active'");
        const [[activeStates]] = await sequelize.query("SELECT COUNT(*) AS total FROM state WHERE status = 'active'");
        const [[activeCities]] = await sequelize.query("SELECT COUNT(*) AS total FROM city WHERE status = 'active'");

        return res.json({
            success: true,
            data: {
                totalCountries: Number(countryCount.total || 0),
                activeCountries: Number(activeCountries.total || 0),
                totalStates: Number(stateCount.total || 0),
                activeStates: Number(activeStates.total || 0),
                totalCities: Number(cityCount.total || 0),
                activeCities: Number(activeCities.total || 0)
            }
        });
    } catch (error) {
        console.error("Get Geo Stats error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve geography stats" });
    }
});

router.post("/seed", authMiddleware, async (req, res) => {
    try {
        const [[{ count }]] = await sequelize.query("SELECT COUNT(*) as count FROM country");
        if (count > 0) {
            return res.json({
                success: true,
                message: "Geography data already exists in database",
                seeded: false
            });
        }

        const getId = (r) => (r && typeof r === "object" && r.id ? r.id : r);

        const indiaRecord = await Country.create({
            name: "India",
            code: 91,
            description: "Republic of India",
            status: "active"
        });
        const indiaId = getId(indiaRecord);

        const usaRecord = await Country.create({
            name: "United States",
            code: 1,
            description: "United States of America",
            status: "active"
        });
        const usaId = getId(usaRecord);

        await Country.create({
            name: "United Arab Emirates",
            code: 971,
            description: "UAE",
            status: "active"
        });

        await Country.create({
            name: "United Kingdom",
            code: 44,
            description: "UK",
            status: "active"
        });

        const statesData = [
            { name: "Maharashtra", code: 27, desc: "Western State", cities: ["Mumbai", "Pune", "Nagpur", "Nashik"] },
            { name: "Gujarat", code: 24, desc: "Western State", cities: ["Ahmedabad", "Surat", "Vadodara", "Rajkot"] },
            { name: "Karnataka", code: 29, desc: "Southern State", cities: ["Bengaluru", "Mysuru", "Hubli"] },
            { name: "Delhi", code: 7, desc: "National Capital Territory", cities: ["New Delhi", "North Delhi", "South Delhi"] },
            { name: "Tamil Nadu", code: 33, desc: "Southern State", cities: ["Chennai", "Coimbatore", "Madurai"] },
            { name: "Rajasthan", code: 8, desc: "Northern State", cities: ["Jaipur", "Jodhpur", "Udaipur"] },
            { name: "Kerala", code: 32, desc: "Southern State", cities: ["Kochi", "Thiruvananthapuram", "Kozhikode"] }
        ];

        let stateCount = 0;
        let cityCount = 0;

        for (const s of statesData) {
            const sRecord = await State.create({
                country_id: indiaId,
                name: s.name,
                code: s.code,
                description: s.desc,
                status: "active"
            });
            const sId = getId(sRecord);
            stateCount++;

            for (const cityName of s.cities) {
                await City.create({
                    state_id: sId,
                    name: cityName,
                    code: s.code * 1000 + cityCount + 1,
                    description: `${cityName}, ${s.name}`,
                    status: "active"
                });
                cityCount++;
            }
        }

        const nyRecord = await State.create({
            country_id: usaId,
            name: "New York",
            code: 36,
            description: "State of New York",
            status: "active"
        });
        const nyStateId = getId(nyRecord);

        await City.create({
            state_id: nyStateId,
            name: "New York City",
            code: 10001,
            description: "NYC",
            status: "active"
        });

        const caRecord = await State.create({
            country_id: usaId,
            name: "California",
            code: 6,
            description: "Golden State",
            status: "active"
        });
        const caStateId = getId(caRecord);

        await City.create({
            state_id: caStateId,
            name: "Los Angeles",
            code: 90001,
            description: "LA",
            status: "active"
        });
        await City.create({
            state_id: caStateId,
            name: "San Francisco",
            code: 94101,
            description: "SF Bay Area",
            status: "active"
        });

        return res.json({
            success: true,
            message: "Default geography data seeded successfully",
            seeded: true,
            stats: {
                countries: 4,
                states: stateCount + 2,
                cities: cityCount + 3
            }
        });
    } catch (error) {
        console.error("Seed Geo error:", error);
        return res.status(500).json({ success: false, message: "Failed to seed default geography data" });
    }
});

// ============================================================================
// 2. COUNTRIES CRUD
// ============================================================================

router.get("/countries/list", authMiddleware, async (req, res) => {
    try {
        const { search, status, page, pageSize, all } = req.query;

        let query = `
            SELECT c.id, c.name, c.code, c.description, c.status,
                   COUNT(s.id) AS state_count
            FROM country c
            LEFT JOIN state s ON s.country_id = c.id
        `;
        const conditions = [];
        const params = [];

        if (status && status !== "all") {
            conditions.push("c.status = ?");
            params.push(status);
        }

        if (search && search.trim()) {
            conditions.push("(c.name LIKE ? OR CAST(c.code AS CHAR) LIKE ? OR c.description LIKE ?)");
            const s = `%${search.trim()}%`;
            params.push(s, s, s);
        }

        if (conditions.length > 0) {
            query += " WHERE " + conditions.join(" AND ");
        }

        query += " GROUP BY c.id ORDER BY c.name ASC";

        if (all === "true" || all === "1") {
            const [rows] = await sequelize.query(query, { replacements: params });
            return res.json({
                success: true,
                total: rows.length,
                data: rows
            });
        }

        const curPage = Math.max(1, parseInt(page, 10) || 1);
        const limit = Math.max(1, Math.min(100, parseInt(pageSize, 10) || 20));
        const offset = (curPage - 1) * limit;

        let countQuery = "SELECT COUNT(*) AS total FROM country c";
        if (conditions.length > 0) {
            countQuery += " WHERE " + conditions.join(" AND ");
        }
        const [[{ total }]] = await sequelize.query(countQuery, { replacements: params });

        query += " LIMIT ? OFFSET ?";
        const [rows] = await sequelize.query(query, { replacements: [...params, limit, offset] });

        return res.json({
            success: true,
            total: Number(total || 0),
            page: curPage,
            pageSize: limit,
            totalPages: Math.ceil(Number(total || 0) / limit),
            data: rows
        });
    } catch (error) {
        console.error("List Countries error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve countries" });
    }
});

router.get("/countries/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid country ID" });
        }
        const [rows] = await sequelize.query(
            `SELECT c.*, COUNT(s.id) AS state_count
             FROM country c
             LEFT JOIN state s ON s.country_id = c.id
             WHERE c.id = ?
             GROUP BY c.id`,
            { replacements: [id] }
        );

        if (!rows || rows.length === 0) {
            return res.status(404).json({ success: false, message: "Country not found" });
        }

        return res.json({ success: true, data: rows[0] });
    } catch (error) {
        console.error("Get Country error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve country" });
    }
});

router.post("/countries/add", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { name, code, description, status } = req.body;
        if (!name || !name.trim()) {
            return res.status(400).json({ success: false, message: "Country name is required" });
        }

        const existing = await Country.findOne({ where: { name: name.trim() }, raw: true });
        if (existing) {
            return res.status(400).json({ success: false, message: `Country "${name.trim()}" already exists` });
        }

        const numericCode = toBigIntCode(code, 91);
        const recordStatus = status === "inactive" ? "inactive" : "active";

        const created = await Country.create({
            name: name.trim(),
            code: numericCode,
            description: description ? description.trim() : null,
            status: recordStatus
        });

        const record = created.get ? created.get({ plain: true }) : created;
        return res.status(201).json({
            success: true,
            message: "Country created successfully",
            data: record
        });
    } catch (error) {
        console.error("Create Country error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to create country" });
    }
});

router.put("/countries/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid country ID" });
        }
        const { name, code, description, status } = req.body;

        const country = await Country.findByPk(id, { raw: true });
        if (!country) {
            return res.status(404).json({ success: false, message: "Country not found" });
        }

        const updateData = {};
        if (name !== undefined) {
            if (!name.trim()) {
                return res.status(400).json({ success: false, message: "Country name cannot be empty" });
            }
            updateData.name = name.trim();
        }
        if (code !== undefined) {
            updateData.code = toBigIntCode(code, country.code);
        }
        if (description !== undefined) {
            updateData.description = description ? description.trim() : null;
        }
        if (status !== undefined) {
            updateData.status = status === "inactive" ? "inactive" : "active";
        }

        await Country.update(updateData, { where: { id } });
        const updated = await Country.findByPk(id, { raw: true });

        return res.json({
            success: true,
            message: "Country updated successfully",
            data: updated
        });
    } catch (error) {
        console.error("Update Country error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to update country" });
    }
});

router.delete("/countries/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid country ID" });
        }
        const country = await Country.findByPk(id, { raw: true });
        if (!country) {
            return res.status(404).json({ success: false, message: "Country not found" });
        }

        const [[{ stateCount }]] = await sequelize.query(
            "SELECT COUNT(*) AS stateCount FROM state WHERE country_id = ?",
            { replacements: [id] }
        );

        if (stateCount > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete "${country.name}". It has ${stateCount} associated state(s). Please delete or reassign them first.`
            });
        }

        await Country.destroy({ where: { id } });
        return res.json({
            success: true,
            message: `Country "${country.name}" deleted successfully`
        });
    } catch (error) {
        console.error("Delete Country error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to delete country" });
    }
});

// ============================================================================
// 3. STATES CRUD
// ============================================================================

router.get("/states/list", authMiddleware, async (req, res) => {
    try {
        const { country_id, search, status, page, pageSize, all } = req.query;

        let query = `
            SELECT s.id, s.country_id, s.name, s.code, s.description, s.status,
                   c.name AS country_name,
                   COUNT(ci.id) AS city_count
            FROM state s
            LEFT JOIN country c ON c.id = s.country_id
            LEFT JOIN city ci ON ci.state_id = s.id
        `;
        const conditions = [];
        const params = [];

        if (country_id && country_id !== "all") {
            conditions.push("s.country_id = ?");
            params.push(country_id);
        }

        if (status && status !== "all") {
            conditions.push("s.status = ?");
            params.push(status);
        }

        if (search && search.trim()) {
            conditions.push("(s.name LIKE ? OR c.name LIKE ? OR CAST(s.code AS CHAR) LIKE ? OR s.description LIKE ?)");
            const s = `%${search.trim()}%`;
            params.push(s, s, s, s);
        }

        if (conditions.length > 0) {
            query += " WHERE " + conditions.join(" AND ");
        }

        query += " GROUP BY s.id ORDER BY c.name ASC, s.name ASC";

        if (all === "true" || all === "1") {
            const [rows] = await sequelize.query(query, { replacements: params });
            return res.json({
                success: true,
                total: rows.length,
                data: rows
            });
        }

        const curPage = Math.max(1, parseInt(page, 10) || 1);
        const limit = Math.max(1, Math.min(100, parseInt(pageSize, 10) || 20));
        const offset = (curPage - 1) * limit;

        let countQuery = "SELECT COUNT(*) AS total FROM state s LEFT JOIN country c ON c.id = s.country_id";
        if (conditions.length > 0) {
            countQuery += " WHERE " + conditions.join(" AND ");
        }
        const [[{ total }]] = await sequelize.query(countQuery, { replacements: params });

        query += " LIMIT ? OFFSET ?";
        const [rows] = await sequelize.query(query, { replacements: [...params, limit, offset] });

        return res.json({
            success: true,
            total: Number(total || 0),
            page: curPage,
            pageSize: limit,
            totalPages: Math.ceil(Number(total || 0) / limit),
            data: rows
        });
    } catch (error) {
        console.error("List States error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve states" });
    }
});

router.get("/states/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid state ID" });
        }
        const [rows] = await sequelize.query(
            `SELECT s.*, c.name AS country_name, COUNT(ci.id) AS city_count
             FROM state s
             LEFT JOIN country c ON c.id = s.country_id
             LEFT JOIN city ci ON ci.state_id = s.id
             WHERE s.id = ?
             GROUP BY s.id`,
            { replacements: [id] }
        );

        if (!rows || rows.length === 0) {
            return res.status(404).json({ success: false, message: "State not found" });
        }

        return res.json({ success: true, data: rows[0] });
    } catch (error) {
        console.error("Get State error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve state" });
    }
});

router.post("/states/add", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { country_id, name, code, description, status } = req.body;
        if (!country_id) {
            return res.status(400).json({ success: false, message: "Country is required" });
        }
        if (!name || !name.trim()) {
            return res.status(400).json({ success: false, message: "State name is required" });
        }

        const country = await Country.findByPk(country_id, { raw: true });
        if (!country) {
            return res.status(400).json({ success: false, message: "Selected country does not exist" });
        }

        const existing = await State.findOne({ where: { country_id, name: name.trim() }, raw: true });
        if (existing) {
            return res.status(400).json({ success: false, message: `State "${name.trim()}" already exists in ${country.name}` });
        }

        const numericCode = toBigIntCode(code, 0);
        const recordStatus = status === "inactive" ? "inactive" : "active";

        const created = await State.create({
            country_id,
            name: name.trim(),
            code: numericCode,
            description: description ? description.trim() : null,
            status: recordStatus
        });

        const record = created.get ? created.get({ plain: true }) : created;
        return res.status(201).json({
            success: true,
            message: "State created successfully",
            data: { ...record, country_name: country.name }
        });
    } catch (error) {
        console.error("Create State error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to create state" });
    }
});

router.put("/states/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid state ID" });
        }
        const { country_id, name, code, description, status } = req.body;

        const state = await State.findByPk(id, { raw: true });
        if (!state) {
            return res.status(404).json({ success: false, message: "State not found" });
        }

        const updateData = {};
        if (country_id !== undefined) {
            const country = await Country.findByPk(country_id, { raw: true });
            if (!country) {
                return res.status(400).json({ success: false, message: "Selected country does not exist" });
            }
            updateData.country_id = country_id;
        }

        if (name !== undefined) {
            if (!name.trim()) {
                return res.status(400).json({ success: false, message: "State name cannot be empty" });
            }
            updateData.name = name.trim();
        }

        if (code !== undefined) {
            updateData.code = toBigIntCode(code, state.code);
        }

        if (description !== undefined) {
            updateData.description = description ? description.trim() : null;
        }

        if (status !== undefined) {
            updateData.status = status === "inactive" ? "inactive" : "active";
        }

        await State.update(updateData, { where: { id } });
        const updated = await State.findByPk(id, { raw: true });

        return res.json({
            success: true,
            message: "State updated successfully",
            data: updated
        });
    } catch (error) {
        console.error("Update State error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to update state" });
    }
});

router.delete("/states/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid state ID" });
        }
        const state = await State.findByPk(id, { raw: true });
        if (!state) {
            return res.status(404).json({ success: false, message: "State not found" });
        }

        const [[{ cityCount }]] = await sequelize.query(
            "SELECT COUNT(*) AS cityCount FROM city WHERE state_id = ?",
            { replacements: [id] }
        );

        if (cityCount > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete "${state.name}". It has ${cityCount} associated cit(y/ies). Please delete or reassign them first.`
            });
        }

        await State.destroy({ where: { id } });
        return res.json({
            success: true,
            message: `State "${state.name}" deleted successfully`
        });
    } catch (error) {
        console.error("Delete State error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to delete state" });
    }
});

// ============================================================================
// 4. CITIES CRUD
// ============================================================================

router.get("/cities/list", authMiddleware, async (req, res) => {
    try {
        const { state_id, country_id, search, status, page, pageSize, all } = req.query;

        let query = `
            SELECT ci.id, ci.state_id, ci.name, ci.code, ci.description, ci.status,
                   s.name AS state_name,
                   s.country_id,
                   c.name AS country_name
            FROM city ci
            LEFT JOIN state s ON s.id = ci.state_id
            LEFT JOIN country c ON c.id = s.country_id
        `;
        const conditions = [];
        const params = [];

        if (state_id && state_id !== "all") {
            conditions.push("ci.state_id = ?");
            params.push(state_id);
        }

        if (country_id && country_id !== "all") {
            conditions.push("s.country_id = ?");
            params.push(country_id);
        }

        if (status && status !== "all") {
            conditions.push("ci.status = ?");
            params.push(status);
        }

        if (search && search.trim()) {
            conditions.push("(ci.name LIKE ? OR s.name LIKE ? OR c.name LIKE ? OR CAST(ci.code AS CHAR) LIKE ? OR ci.description LIKE ?)");
            const s = `%${search.trim()}%`;
            params.push(s, s, s, s, s);
        }

        if (conditions.length > 0) {
            query += " WHERE " + conditions.join(" AND ");
        }

        query += " ORDER BY c.name ASC, s.name ASC, ci.name ASC";

        if (all === "true" || all === "1") {
            const [rows] = await sequelize.query(query, { replacements: params });
            return res.json({
                success: true,
                total: rows.length,
                data: rows
            });
        }

        const curPage = Math.max(1, parseInt(page, 10) || 1);
        const limit = Math.max(1, Math.min(100, parseInt(pageSize, 10) || 20));
        const offset = (curPage - 1) * limit;

        let countQuery = `
            SELECT COUNT(*) AS total
            FROM city ci
            LEFT JOIN state s ON s.id = ci.state_id
            LEFT JOIN country c ON c.id = s.country_id
        `;
        if (conditions.length > 0) {
            countQuery += " WHERE " + conditions.join(" AND ");
        }
        const [[{ total }]] = await sequelize.query(countQuery, { replacements: params });

        query += " LIMIT ? OFFSET ?";
        const [rows] = await sequelize.query(query, { replacements: [...params, limit, offset] });

        return res.json({
            success: true,
            total: Number(total || 0),
            page: curPage,
            pageSize: limit,
            totalPages: Math.ceil(Number(total || 0) / limit),
            data: rows
        });
    } catch (error) {
        console.error("List Cities error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve cities" });
    }
});

router.get("/cities/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid city ID" });
        }
        const [rows] = await sequelize.query(
            `SELECT ci.*, s.name AS state_name, s.country_id, c.name AS country_name
             FROM city ci
             LEFT JOIN state s ON s.id = ci.state_id
             LEFT JOIN country c ON c.id = s.country_id
             WHERE ci.id = ?`,
            { replacements: [id] }
        );

        if (!rows || rows.length === 0) {
            return res.status(404).json({ success: false, message: "City not found" });
        }

        return res.json({ success: true, data: rows[0] });
    } catch (error) {
        console.error("Get City error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve city" });
    }
});

router.post("/cities/add", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { state_id, name, code, description, status } = req.body;
        if (!state_id) {
            return res.status(400).json({ success: false, message: "State is required" });
        }
        if (!name || !name.trim()) {
            return res.status(400).json({ success: false, message: "City name is required" });
        }

        const state = await State.findByPk(state_id, { raw: true });
        if (!state) {
            return res.status(400).json({ success: false, message: "Selected state does not exist" });
        }

        const existing = await City.findOne({ where: { state_id, name: name.trim() }, raw: true });
        if (existing) {
            return res.status(400).json({ success: false, message: `City "${name.trim()}" already exists in ${state.name}` });
        }

        const numericCode = toBigIntCode(code, 0);
        const recordStatus = status === "inactive" ? "inactive" : "active";

        const created = await City.create({
            state_id,
            name: name.trim(),
            code: numericCode,
            description: description ? description.trim() : null,
            status: recordStatus
        });

        const record = created.get ? created.get({ plain: true }) : created;
        return res.status(201).json({
            success: true,
            message: "City created successfully",
            data: { ...record, state_name: state.name }
        });
    } catch (error) {
        console.error("Create City error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to create city" });
    }
});

router.put("/cities/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid city ID" });
        }
        const { state_id, name, code, description, status } = req.body;

        const city = await City.findByPk(id, { raw: true });
        if (!city) {
            return res.status(404).json({ success: false, message: "City not found" });
        }

        const updateData = {};
        if (state_id !== undefined) {
            const state = await State.findByPk(state_id, { raw: true });
            if (!state) {
                return res.status(400).json({ success: false, message: "Selected state does not exist" });
            }
            updateData.state_id = state_id;
        }

        if (name !== undefined) {
            if (!name.trim()) {
                return res.status(400).json({ success: false, message: "City name cannot be empty" });
            }
            updateData.name = name.trim();
        }

        if (code !== undefined) {
            updateData.code = toBigIntCode(code, city.code);
        }

        if (description !== undefined) {
            updateData.description = description ? description.trim() : null;
        }

        if (status !== undefined) {
            updateData.status = status === "inactive" ? "inactive" : "active";
        }

        await City.update(updateData, { where: { id } });
        const updated = await City.findByPk(id, { raw: true });

        return res.json({
            success: true,
            message: "City updated successfully",
            data: updated
        });
    } catch (error) {
        console.error("Update City error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to update city" });
    }
});

router.delete("/cities/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid city ID" });
        }
        const city = await City.findByPk(id, { raw: true });
        if (!city) {
            return res.status(404).json({ success: false, message: "City not found" });
        }

        await City.destroy({ where: { id } });
        return res.json({
            success: true,
            message: `City "${city.name}" deleted successfully`
        });
    } catch (error) {
        console.error("Delete City error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to delete city" });
    }
});

module.exports = router;
