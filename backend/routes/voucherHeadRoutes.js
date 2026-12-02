/**
 * ============================================================================
 * VOUCHER HEAD ROUTES (backend/routes/voucherHeadRoutes.js)
 * ============================================================================
 */

const express = require("express");
const { Op } = require("sequelize");
const VoucherHead = require("../models/VoucherHead");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Get All Voucher Heads
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query;
        const where = {};

        if (params.search && params.search.trim()) {
            const s = `%${params.search.trim()}%`;
            where[Op.or] = [
                { name: { [Op.like]: s } },
                { description: { [Op.like]: s } }
            ];
        }

        if (params.status && params.status !== "all") {
            where.status = params.status.trim().toLowerCase();
        }

        const allRows = await VoucherHead.findAll({
            where,
            order: [["id", "ASC"]],
            raw: true
        });

        const total = allRows.length;

        if (params.all === "true" || params.pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Voucher heads retrieved successfully",
                totalRecords: total,
                total,
                data: allRows
            });
        }

        const page = Math.max(1, parseInt(params.page, 10) || 1);
        const pageSize = Math.max(1, parseInt(params.pageSize, 10) || 10);
        const totalPages = Math.ceil(total / pageSize) || 1;
        const startIndex = (page - 1) * pageSize;
        const paginatedData = allRows.slice(startIndex, startIndex + pageSize);

        return res.status(200).json({
            success: true,
            message: "Voucher heads retrieved successfully",
            totalRecords: total,
            total,
            page,
            pageSize,
            totalPages,
            data: paginatedData
        });
    } catch (error) {
        console.error("List voucher heads error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve voucher heads"
        });
    }
});

// Get Voucher Head by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid voucher head ID" });
        }

        const head = await VoucherHead.findByPk(id, { raw: true });
        if (!head) {
            return res.status(404).json({
                success: false,
                message: "Voucher head not found"
            });
        }
        return res.json({
            success: true,
            data: head
        });
    } catch (error) {
        console.error("Get voucher head error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Voucher head not found"
        });
    }
});

// Add Voucher Head
router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const data = req.body || {};
        const userId = req.user?.id || null;
        if (!data.name || !data.name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Voucher Head name is required"
            });
        }

        const cleanName = data.name.trim();
        const existing = await VoucherHead.findOne({ where: { name: cleanName }, attributes: ["id"], raw: true });
        if (existing) {
            return res.status(400).json({
                success: false,
                message: `A voucher head with name "${cleanName}" already exists`
            });
        }

        const now = new Date();
        const desc = data.description ? data.description.trim() : "";
        const status = data.status && data.status.toLowerCase() === "inactive" ? "inactive" : "active";

        const created = await VoucherHead.create({
            name: cleanName,
            description: desc,
            status,
            createdBy: userId,
            updatedBy: userId,
            createdAt: now,
            updatedAt: now
        });

        return res.status(201).json({
            success: true,
            message: `Voucher head "${cleanName}" created successfully`,
            data: created.get({ plain: true })
        });
    } catch (error) {
        console.error("Create voucher head error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to create voucher head"
        });
    }
});

// Update Voucher Head
router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid voucher head ID" });
        }
        const data = req.body || {};
        const userId = req.user?.id || null;

        const current = await VoucherHead.findByPk(id, { raw: true });
        if (!current) {
            return res.status(404).json({
                success: false,
                message: "Voucher head not found"
            });
        }

        let nextName = current.name;
        let nextDesc = current.description || "";
        let nextStatus = current.status || "active";

        if (data.name !== undefined) {
            const cleanName = String(data.name).trim();
            if (!cleanName) {
                return res.status(400).json({
                    success: false,
                    message: "Voucher Head name cannot be empty"
                });
            }

            const conflict = await VoucherHead.findOne({
                where: { name: cleanName, id: { [Op.ne]: Number(id) } },
                attributes: ["id"],
                raw: true
            });

            if (conflict) {
                return res.status(400).json({
                    success: false,
                    message: `Another voucher head named "${cleanName}" already exists`
                });
            }
            nextName = cleanName;
        }

        if (data.description !== undefined) {
            nextDesc = String(data.description).trim();
        }

        if (data.status !== undefined) {
            nextStatus = String(data.status).toLowerCase() === "inactive" ? "inactive" : "active";
        }

        await VoucherHead.update(
            {
                name: nextName,
                description: nextDesc,
                status: nextStatus,
                updatedBy: userId,
                updatedAt: new Date()
            },
            { where: { id } }
        );

        const updated = await VoucherHead.findByPk(id, { raw: true });

        return res.json({
            success: true,
            message: `Voucher head "${nextName}" updated successfully`,
            data: updated
        });
    } catch (error) {
        console.error("Update voucher head error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to update voucher head"
        });
    }
});

// Delete Voucher Head
router.delete("/delete/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid voucher head ID" });
        }

        const target = await VoucherHead.findByPk(id, { raw: true });
        if (!target) {
            return res.status(404).json({
                success: false,
                message: "Voucher head not found"
            });
        }

        await VoucherHead.destroy({ where: { id } });

        return res.json({
            success: true,
            message: `Voucher head "${target.name}" deleted successfully`
        });
    } catch (error) {
        console.error("Delete voucher head error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to delete voucher head"
        });
    }
});

module.exports = router;
