const express = require("express");
const { Op } = require("sequelize");
const Scale = require("../models/Scale");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const { validId, validStatuses, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Get All Scales
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const { status, search } = req.query || {};
        const where = {};
        if (status && status !== "all") where.status = String(status).trim().toLowerCase();
        if (search && String(search).trim()) {
            where.name = { [Op.like]: `%${String(search).trim()}%` };
        }

        const scales = await Scale.findAll({ where, order: [["id", "ASC"]], raw: true });
        return res.status(200).json({
            success: true,
            message: "Scales retrieved successfully",
            totalRecords: scales.length,
            total: scales.length,
            data: scales
        });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error fetching scales", error: err.message });
    }
});

// Get Scale by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid scale ID" });
        }
        const scale = await Scale.findByPk(req.params.id, { raw: true });
        if (!scale) {
            return res.status(404).json({ success: false, message: "Scale not found" });
        }
        return res.status(200).json({ success: true, message: "Scale retrieved successfully", data: scale });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error fetching scale", error: err.message });
    }
});

// Add Scale
router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const name = req.body?.name?.trim();
        const status = req.body?.status || "active";

        if (!name) {
            return res.status(400).json({ success: false, message: "Scale name is required" });
        }
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Status must be active or inactive" });
        }

        const duplicate = await Scale.findOne({ where: { name }, attributes: ["id"], raw: true });
        if (duplicate) {
            return res.status(400).json({ success: false, message: "Scale already exists" });
        }

        const created = await Scale.create({ name, status });
        return res.status(201).json({ success: true, message: "Scale added successfully", data: created });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error adding scale", error: err.message });
    }
});

// Update Scale
router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid scale ID" });
        }
        const existing = await Scale.findByPk(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Scale not found" });
        }

        const name = req.body?.name !== undefined ? req.body.name.trim() : existing.name;
        const status = req.body?.status ?? existing.status;

        if (!name || !validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Valid name and status are required" });
        }

        const duplicate = await Scale.findOne({
            where: { id: { [Op.ne]: id }, name },
            attributes: ["id"],
            raw: true
        });
        if (duplicate) {
            return res.status(400).json({ success: false, message: "Scale already exists" });
        }

        await existing.update({ name, status });
        return res.status(200).json({ success: true, message: "Scale updated successfully", data: existing });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error updating scale", error: err.message });
    }
});

// Delete Scale
router.delete("/delete/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid scale ID" });
        }
        const existing = await Scale.findByPk(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Scale not found" });
        }
        await existing.destroy();
        return res.status(200).json({ success: true, message: "Scale deleted successfully" });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error deleting scale", error: err.message });
    }
});

module.exports = router;
