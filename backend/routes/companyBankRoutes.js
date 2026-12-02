const express = require("express");
const { Op } = require("sequelize");
const CompanyBank = require("../models/CompanyBank");
const Company = require("../models/Company");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const { validId, validStatuses, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Get All Company Banks
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const { search, status, companyId } = req.query || {};
        const where = {};

        if (status && status !== "all") where.status = String(status).trim().toLowerCase();
        if (companyId && companyId !== "all") where.companyId = Number(companyId);
        if (search && String(search).trim()) {
            const s = `%${String(search).trim()}%`;
            where[Op.or] = [{ name: { [Op.like]: s } }, { description: { [Op.like]: s } }];
        }

        const banks = await CompanyBank.findAll({ where, order: [["id", "ASC"]], raw: true });
        return res.status(200).json({
            success: true,
            message: "Company banks retrieved successfully",
            totalRecords: banks.length,
            total: banks.length,
            data: banks
        });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error fetching company banks", error: err.message });
    }
});

// Get Company Bank by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid company bank ID" });
        }
        const bank = await CompanyBank.findByPk(req.params.id, { raw: true });
        if (!bank) {
            return res.status(404).json({ success: false, message: "Company bank not found" });
        }
        return res.status(200).json({ success: true, message: "Company bank retrieved successfully", data: bank });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error fetching company bank", error: err.message });
    }
});

// Add Company Bank
router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const name = req.body?.name?.trim();
        const description = req.body?.description?.trim() || null;
        const companyId = req.body?.companyId ? Number(req.body.companyId) : null;
        const status = req.body?.status || "active";

        if (!name || !companyId) {
            return res.status(400).json({ success: false, message: "Bank name and companyId are required" });
        }
        if (!validId(companyId)) {
            return res.status(400).json({ success: false, message: "Invalid companyId" });
        }
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Status must be active or inactive" });
        }

        const company = await Company.findByPk(companyId, { attributes: ["id"], raw: true });
        if (!company) {
            return res.status(400).json({ success: false, message: "Company not found" });
        }

        const duplicate = await CompanyBank.findOne({ where: { name }, attributes: ["id"], raw: true });
        if (duplicate) {
            return res.status(400).json({ success: false, message: "Company bank name already exists" });
        }

        const now = new Date();
        const bank = await CompanyBank.create({
            name,
            description,
            companyId,
            status,
            createdBy: req.user?.id || null,
            updatedBy: req.user?.id || null,
            createdAt: now,
            updatedAt: now
        });

        return res.status(201).json({ success: true, message: "Company bank added successfully", data: bank });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error adding company bank", error: err.message });
    }
});

// Update Company Bank
router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid company bank ID" });
        }
        const existing = await CompanyBank.findByPk(id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Company bank not found" });
        }

        const name = req.body?.name !== undefined ? req.body.name.trim() : existing.name;
        const description = req.body?.description !== undefined ? req.body.description?.trim() || null : existing.description;
        const companyId = req.body?.companyId ?? existing.companyId;
        const status = req.body?.status ?? existing.status;

        if (!name || !validId(companyId) || !validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Valid name, companyId, and status are required" });
        }

        const duplicate = await CompanyBank.findOne({
            where: { id: { [Op.ne]: id }, name },
            attributes: ["id"],
            raw: true
        });
        if (duplicate) {
            return res.status(400).json({ success: false, message: "Company bank name already exists" });
        }

        await existing.update({
            name,
            description,
            companyId,
            status,
            updatedBy: req.user?.id || null,
            updatedAt: new Date()
        });

        return res.status(200).json({ success: true, message: "Company bank updated successfully", data: existing });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error updating company bank", error: err.message });
    }
});

// Delete Company Bank
router.delete("/delete/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid company bank ID" });
        }
        const existing = await CompanyBank.findByPk(req.params.id);
        if (!existing) {
            return res.status(404).json({ success: false, message: "Company bank not found" });
        }
        await existing.destroy();
        return res.status(200).json({ success: true, message: "Company bank deleted successfully" });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Error deleting company bank", error: err.message });
    }
});

module.exports = router;
