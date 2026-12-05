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
 * ============================================================================
 */

const express = require("express");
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
// 1. OVERALL STATS
// ============================================================================

router.get("/stats", authMiddleware, async (req, res) => {
    try {
        const [
            totalCountries,
            totalStates,
            totalCities,
            activeCountries,
            activeStates,
            activeCities
        ] = await Promise.all([
            Country.count(),
            State.count(),
            City.count(),
            Country.count({ where: { status: "active" } }),
            State.count({ where: { status: "active" } }),
            City.count({ where: { status: "active" } })
        ]);

        return res.json({
            success: true,
            data: {
                totalCountries,
                activeCountries,
                totalStates,
                activeStates,
                totalCities,
                activeCities
            }
        });
    } catch (error) {
        console.error("Get Geo Stats error:", error);
        return res.status(500).json({ success: false, message: "Failed to retrieve geography stats" });
    }
});

// ============================================================================
// 2. COUNTRIES CRUD
// ============================================================================

router.get("/countries/list", authMiddleware, async (req, res) => {
    try {
        const { search, status, page, pageSize, all } = req.query;

        const [countries, states] = await Promise.all([
            Country.findAll({ order: [["name", "ASC"]], raw: true }),
            State.findAll({ attributes: ["id", "country_id"], raw: true })
        ]);

        const stateCountMap = new Map();
        states.forEach((s) => {
            const cid = Number(s.country_id);
            stateCountMap.set(cid, (stateCountMap.get(cid) || 0) + 1);
        });

        let rows = countries.map((c) => ({
            id: c.id,
            name: c.name,
            code: c.code,
            description: c.description,
            status: c.status,
            state_count: stateCountMap.get(Number(c.id)) || 0
        }));

        if (status && status !== "all") {
            rows = rows.filter((c) => c.status === status);
        }

        if (search && search.trim()) {
            const term = search.trim().toLowerCase();
            rows = rows.filter((c) =>
                String(c.name || "").toLowerCase().includes(term) ||
                String(c.code || "").toLowerCase().includes(term) ||
                String(c.description || "").toLowerCase().includes(term)
            );
        }

        if (all === "true" || all === "1") {
            return res.json({
                success: true,
                total: rows.length,
                data: rows
            });
        }

        const curPage = Math.max(1, parseInt(page, 10) || 1);
        const limit = Math.max(1, Math.min(100, parseInt(pageSize, 10) || 20));
        const offset = (curPage - 1) * limit;
        const total = rows.length;

        return res.json({
            success: true,
            total,
            page: curPage,
            pageSize: limit,
            totalPages: Math.ceil(total / limit),
            data: rows.slice(offset, offset + limit)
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

        const country = await Country.findByPk(id, { raw: true });
        if (!country) {
            return res.status(404).json({ success: false, message: "Country not found" });
        }

        const stateCount = await State.count({ where: { country_id: id } });
        return res.json({
            success: true,
            data: { ...country, state_count: stateCount }
        });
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

        const stateCount = await State.count({ where: { country_id: id } });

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

        const [states, countries, cities] = await Promise.all([
            State.findAll({ raw: true }),
            Country.findAll({ attributes: ["id", "name"], raw: true }),
            City.findAll({ attributes: ["id", "state_id"], raw: true })
        ]);

        const countryMap = new Map();
        countries.forEach((c) => countryMap.set(Number(c.id), c.name));

        const cityCountMap = new Map();
        cities.forEach((ci) => {
            const sid = Number(ci.state_id);
            cityCountMap.set(sid, (cityCountMap.get(sid) || 0) + 1);
        });

        let rows = states.map((s) => ({
            id: s.id,
            country_id: s.country_id,
            name: s.name,
            code: s.code,
            description: s.description,
            status: s.status,
            country_name: countryMap.get(Number(s.country_id)) || null,
            city_count: cityCountMap.get(Number(s.id)) || 0
        }));

        rows.sort((a, b) => {
            const cCmp = String(a.country_name || "").localeCompare(String(b.country_name || ""));
            return cCmp !== 0 ? cCmp : String(a.name || "").localeCompare(String(b.name || ""));
        });

        if (country_id && country_id !== "all") {
            rows = rows.filter((s) => Number(s.country_id) === Number(country_id));
        }

        if (status && status !== "all") {
            rows = rows.filter((s) => s.status === status);
        }

        if (search && search.trim()) {
            const term = search.trim().toLowerCase();
            rows = rows.filter((s) =>
                String(s.name || "").toLowerCase().includes(term) ||
                String(s.country_name || "").toLowerCase().includes(term) ||
                String(s.code || "").toLowerCase().includes(term) ||
                String(s.description || "").toLowerCase().includes(term)
            );
        }

        if (all === "true" || all === "1") {
            return res.json({
                success: true,
                total: rows.length,
                data: rows
            });
        }

        const curPage = Math.max(1, parseInt(page, 10) || 1);
        const limit = Math.max(1, Math.min(100, parseInt(pageSize, 10) || 20));
        const offset = (curPage - 1) * limit;
        const total = rows.length;

        return res.json({
            success: true,
            total,
            page: curPage,
            pageSize: limit,
            totalPages: Math.ceil(total / limit),
            data: rows.slice(offset, offset + limit)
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

        const state = await State.findByPk(id, { raw: true });
        if (!state) {
            return res.status(404).json({ success: false, message: "State not found" });
        }

        const [country, cityCount] = await Promise.all([
            state.country_id ? Country.findByPk(state.country_id, { attributes: ["name"], raw: true }) : null,
            City.count({ where: { state_id: id } })
        ]);

        return res.json({
            success: true,
            data: {
                ...state,
                country_name: country ? country.name : null,
                city_count: cityCount
            }
        });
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

        const cityCount = await City.count({ where: { state_id: id } });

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

        const [cities, states, countries] = await Promise.all([
            City.findAll({ raw: true }),
            State.findAll({ attributes: ["id", "name", "country_id"], raw: true }),
            Country.findAll({ attributes: ["id", "name"], raw: true })
        ]);

        const countryMap = new Map();
        countries.forEach((c) => countryMap.set(Number(c.id), c.name));

        const stateMap = new Map();
        states.forEach((s) => stateMap.set(Number(s.id), s));

        let rows = cities.map((ci) => {
            const st = stateMap.get(Number(ci.state_id));
            const cid = st ? st.country_id : null;
            return {
                id: ci.id,
                state_id: ci.state_id,
                name: ci.name,
                code: ci.code,
                description: ci.description,
                status: ci.status,
                state_name: st ? st.name : null,
                country_id: cid,
                country_name: cid ? countryMap.get(Number(cid)) || null : null
            };
        });

        rows.sort((a, b) => {
            const cCmp = String(a.country_name || "").localeCompare(String(b.country_name || ""));
            if (cCmp !== 0) return cCmp;
            const sCmp = String(a.state_name || "").localeCompare(String(b.state_name || ""));
            return sCmp !== 0 ? sCmp : String(a.name || "").localeCompare(String(b.name || ""));
        });

        if (state_id && state_id !== "all") {
            rows = rows.filter((ci) => Number(ci.state_id) === Number(state_id));
        }

        if (country_id && country_id !== "all") {
            rows = rows.filter((ci) => Number(ci.country_id) === Number(country_id));
        }

        if (status && status !== "all") {
            rows = rows.filter((ci) => ci.status === status);
        }

        if (search && search.trim()) {
            const term = search.trim().toLowerCase();
            rows = rows.filter((ci) =>
                String(ci.name || "").toLowerCase().includes(term) ||
                String(ci.state_name || "").toLowerCase().includes(term) ||
                String(ci.country_name || "").toLowerCase().includes(term) ||
                String(ci.code || "").toLowerCase().includes(term) ||
                String(ci.description || "").toLowerCase().includes(term)
            );
        }

        if (all === "true" || all === "1") {
            return res.json({
                success: true,
                total: rows.length,
                data: rows
            });
        }

        const curPage = Math.max(1, parseInt(page, 10) || 1);
        const limit = Math.max(1, Math.min(100, parseInt(pageSize, 10) || 20));
        const offset = (curPage - 1) * limit;
        const total = rows.length;

        return res.json({
            success: true,
            total,
            page: curPage,
            pageSize: limit,
            totalPages: Math.ceil(total / limit),
            data: rows.slice(offset, offset + limit)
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

        const city = await City.findByPk(id, { raw: true });
        if (!city) {
            return res.status(404).json({ success: false, message: "City not found" });
        }

        const state = city.state_id
            ? await State.findByPk(city.state_id, { attributes: ["id", "name", "country_id"], raw: true })
            : null;
        const country = state && state.country_id
            ? await Country.findByPk(state.country_id, { attributes: ["name"], raw: true })
            : null;

        return res.json({
            success: true,
            data: {
                ...city,
                state_name: state ? state.name : null,
                country_id: state ? state.country_id : null,
                country_name: country ? country.name : null
            }
        });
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
