const express = require("express");
const CompanyUser = require("../models/CompanyUser");
const Company = require("../models/Company");
const User = require("../models/User");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const { validId, validStatuses, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Get All Company Users
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const { companyId, userId, status } = req.query || {};
        const where = {};

        if (companyId && companyId !== "all") where.companyId = Number(companyId);
        if (userId && userId !== "all") where.userId = Number(userId);
        if (status && status !== "all") where.status = String(status).trim().toLowerCase();

        const rows = await CompanyUser.findAll({ where, order: [["id", "DESC"]], raw: true });
        return res.status(200).json({
            success: true,
            message: "Company users retrieved successfully",
            totalRecords: rows.length,
            total: rows.length,
            data: rows
        });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error fetching company users", error: err.message });
    }
});

// Get Company User by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid company user ID" });
        }
        const row = await CompanyUser.findByPk(req.params.id, { raw: true });
        if (!row) {
            return res.status(404).json({ success: false, message: "Company user not found" });
        }
        return res.status(200).json({ success: true, message: "Company user retrieved successfully", data: row });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error fetching company user", error: err.message });
    }
});

// Add Company User
router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const companyId = req.body?.companyId;
        const userId = req.body?.userId;
        const status = req.body?.status || "active";

        if (!validId(companyId) || !validId(userId)) {
            return res.status(400).json({ success: false, message: "Valid companyId and userId are required" });
        }
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Status must be active or inactive" });
        }

        const [company, user] = await Promise.all([
            Company.findByPk(companyId, { attributes: ["id"], raw: true }),
            User.findByPk(userId, { attributes: ["id"], raw: true })
        ]);
        if (!company || !user) {
            return res.status(400).json({ success: false, message: "Company or user not found" });
        }

        const duplicate = await CompanyUser.findOne({ where: { companyId, userId }, attributes: ["id"], raw: true });
        if (duplicate) {
            return res.status(400).json({ success: false, message: "User is already assigned to this company" });
        }

        const created = await CompanyUser.create({ companyId, userId, status });
        return res.status(201).json({ success: true, message: "Company user added successfully", data: created });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error adding company user", error: err.message });
    }
});

// Update Company User
router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid company user ID" });
        }
        const existing = await CompanyUser.findByPk(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Company user not found" });
        }

        const companyId = req.body?.companyId ?? existing.companyId;
        const userId = req.body?.userId ?? existing.userId;
        const status = req.body?.status ?? existing.status;

        if (!validId(companyId) || !validId(userId) || !validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Valid companyId, userId, and status are required" });
        }

        await existing.update({ companyId, userId, status });
        return res.status(200).json({ success: true, message: "Company user updated successfully", data: existing });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error updating company user", error: err.message });
    }
});

// Delete Company User
router.delete("/delete/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid company user ID" });
        }
        const existing = await CompanyUser.findByPk(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Company user not found" });
        }
        await existing.destroy();
        return res.status(200).json({ success: true, message: "Company user deleted successfully" });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error deleting company user", error: err.message });
    }
});

module.exports = router;
