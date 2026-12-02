const express = require("express");
const { Op } = require("sequelize");
const Currency = require("../models/Currency");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const { validId, validStatuses, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Get All Currencies
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const { search, status } = req.query || {};
        const where = {};

        if (status && status !== "all") where.status = String(status).trim().toLowerCase();
        if (search && String(search).trim()) {
            const s = `%${String(search).trim()}%`;
            where[Op.or] = [{ name: { [Op.like]: s } }, { code: { [Op.like]: s } }];
        }

        const currencies = await Currency.findAll({
            where,
            order: [["isBaseCurrency", "DESC"], ["name", "ASC"]],
            raw: true
        });

        return res.status(200).json({
            success: true,
            message: "Currencies retrieved successfully",
            totalRecords: currencies.length,
            total: currencies.length,
            data: currencies
        });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error fetching currencies", error: err.message });
    }
});

// Get Currency by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid currency ID" });
        }
        const currency = await Currency.findByPk(req.params.id, { raw: true });
        if (!currency) {
            return res.status(404).json({ success: false, message: "Currency not found" });
        }
        return res.status(200).json({ success: true, message: "Currency retrieved successfully", data: currency });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error fetching currency", error: err.message });
    }
});

// Add Currency
router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const name = req.body?.name?.trim();
        const code = req.body?.code?.trim().toUpperCase();
        const symbol = req.body?.symbol?.trim() || code;
        const exchangeRate = req.body?.exchangeRate !== undefined ? Number(req.body.exchangeRate) : 1.0;
        const decimalPlaces = req.body?.decimalPlaces !== undefined ? Number(req.body.decimalPlaces) : 2;
        const isBaseCurrency = Boolean(req.body?.isBaseCurrency);
        const status = req.body?.status || "active";

        if (!name || !code) {
            return res.status(400).json({ success: false, message: "Currency name and code are required" });
        }
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Status must be active or inactive" });
        }

        const duplicate = await Currency.findOne({
            where: { [Op.or]: [{ name }, { code }] },
            attributes: ["id"],
            raw: true
        });
        if (duplicate) {
            return res.status(400).json({ success: false, message: "Currency name or code already exists" });
        }

        const now = new Date();
        const created = await Currency.create({
            name,
            code,
            symbol,
            countryId: req.body?.countryId ? Number(req.body.countryId) : null,
            exchangeRate,
            decimalPlaces,
            isBaseCurrency,
            status,
            created: now,
            modified: now
        });

        return res.status(201).json({ success: true, message: "Currency added successfully", data: created });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error adding currency", error: err.message });
    }
});

// Update Currency
router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid currency ID" });
        }
        const existing = await Currency.findByPk(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Currency not found" });
        }

        const name = req.body?.name !== undefined ? req.body.name.trim() : existing.name;
        const code = req.body?.code !== undefined ? req.body.code.trim().toUpperCase() : existing.code;
        const symbol = req.body?.symbol !== undefined ? req.body.symbol.trim() : existing.symbol;
        const status = req.body?.status ?? existing.status;

        if (!name || !code || !validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Valid name, code, and status are required" });
        }

        const duplicate = await Currency.findOne({
            where: { id: { [Op.ne]: id }, [Op.or]: [{ name }, { code }] },
            attributes: ["id"],
            raw: true
        });
        if (duplicate) {
            return res.status(400).json({ success: false, message: "Currency name or code already exists" });
        }

        await existing.update({
            name,
            code,
            symbol,
            exchangeRate: req.body?.exchangeRate !== undefined ? Number(req.body.exchangeRate) : existing.exchangeRate,
            decimalPlaces: req.body?.decimalPlaces !== undefined ? Number(req.body.decimalPlaces) : existing.decimalPlaces,
            isBaseCurrency: req.body?.isBaseCurrency !== undefined ? Boolean(req.body.isBaseCurrency) : existing.isBaseCurrency,
            status,
            modified: new Date()
        });

        return res.status(200).json({ success: true, message: "Currency updated successfully", data: existing });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error updating currency", error: err.message });
    }
});

// Delete Currency
router.delete("/delete/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid currency ID" });
        }
        const existing = await Currency.findByPk(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Currency not found" });
        }
        await existing.destroy();
        return res.status(200).json({ success: true, message: "Currency deleted successfully" });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error deleting currency", error: err.message });
    }
});

module.exports = router;
