const express = require("express");
const { Op } = require("sequelize");
const Gender = require("../models/Gender");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const { validId, validStatuses, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Get All Genders
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const { status } = req.query || {};
        const where = {};
        if (status && status !== "all") where.status = String(status).trim().toLowerCase();

        const genders = await Gender.findAll({ where, order: [["id", "ASC"]], raw: true });
        return res.status(200).json({
            success: true,
            message: "Genders retrieved successfully",
            totalRecords: genders.length,
            total: genders.length,
            data: genders
        });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error fetching genders", error: err.message });
    }
});

// Get Gender by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid gender ID" });
        }
        const gender = await Gender.findByPk(req.params.id, { raw: true });
        if (!gender) {
            return res.status(404).json({ success: false, message: "Gender not found" });
        }
        return res.status(200).json({ success: true, message: "Gender retrieved successfully", data: gender });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error fetching gender", error: err.message });
    }
});

// Add Gender
router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const name = req.body?.name?.trim();
        const status = req.body?.status || "active";

        if (!name) {
            return res.status(400).json({ success: false, message: "Gender name is required" });
        }
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Status must be active or inactive" });
        }

        const duplicate = await Gender.findOne({ where: { name }, attributes: ["id"], raw: true });
        if (duplicate) {
            return res.status(400).json({ success: false, message: "Gender already exists" });
        }

        const created = await Gender.create({ name, status });
        return res.status(201).json({ success: true, message: "Gender added successfully", data: created });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error adding gender", error: err.message });
    }
});

// Update Gender
router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid gender ID" });
        }
        const existing = await Gender.findByPk(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Gender not found" });
        }

        const name = req.body?.name !== undefined ? req.body.name.trim() : existing.name;
        const status = req.body?.status ?? existing.status;

        if (!name || !validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Valid name and status are required" });
        }

        const duplicate = await Gender.findOne({
            where: { id: { [Op.ne]: id }, name },
            attributes: ["id"],
            raw: true
        });
        if (duplicate) {
            return res.status(400).json({ success: false, message: "Gender already exists" });
        }

        await existing.update({ name, status });
        return res.status(200).json({ success: true, message: "Gender updated successfully", data: existing });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error updating gender", error: err.message });
    }
});

// Delete Gender
router.delete("/delete/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid gender ID" });
        }
        const existing = await Gender.findByPk(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Gender not found" });
        }
        await existing.destroy();
        return res.status(200).json({ success: true, message: "Gender deleted successfully" });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error deleting gender", error: err.message });
    }
});

module.exports = router;
