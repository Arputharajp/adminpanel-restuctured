/**
 * ============================================================================
 * VOUCHER HEAD ROUTES (backend/routes/voucherHeadRoutes.js)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;

const router = express.Router();

// Accountant and Admin can view voucher heads
router.get("/", authMiddleware, async (req, res) => {
    try {
        const params = req.query;
        let query = "SELECT * FROM voucherhead WHERE 1=1";
        const queryParams = [];

        if (params.search && params.search.trim()) {
            query += " AND (name LIKE ? OR description LIKE ?)";
            const s = `%${params.search.trim()}%`;
            queryParams.push(s, s);
        }

        if (params.status && params.status !== "all") {
            query += " AND status = ?";
            queryParams.push(params.status.trim().toLowerCase());
        }

        query += " ORDER BY id ASC";

        const [allRows] = await sequelize.query(query, { replacements: queryParams });
        const total = allRows.length;

        if (params.all === "true" || params.pagination === "false") {
            return res.json({
                success: true,
                total,
                data: allRows
            });
        }

        const page = Math.max(1, parseInt(params.page, 10) || 1);
        const pageSize = Math.max(1, parseInt(params.pageSize, 10) || 10);
        const totalPages = Math.ceil(total / pageSize) || 1;
        const startIndex = (page - 1) * pageSize;
        const paginatedData = allRows.slice(startIndex, startIndex + pageSize);

        return res.json({
            success: true,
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

router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const [rows] = await sequelize.query("SELECT * FROM voucherhead WHERE id = ?", { replacements: [id] });
        if (!rows || rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Voucher head not found"
            });
        }
        return res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error("Get voucher head error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Voucher head not found"
        });
    }
});

// Only Admins can create, modify or delete voucher heads
router.post("/", authMiddleware, adminOnly, async (req, res) => {
    try {
        const data = req.body || {};
        const userId = req.user?.id;
        if (!data.name || !data.name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Voucher Head name is required"
            });
        }

        const cleanName = data.name.trim();

        const [existing] = await sequelize.query("SELECT id FROM voucherhead WHERE name = ?", { replacements: [cleanName] });
        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: `A voucher head with name "${cleanName}" already exists`
            });
        }

        const desc = data.description ? data.description.trim() : "";
        const status = data.status && data.status.toLowerCase() === "inactive" ? "inactive" : "active";

        const [insertId] = await sequelize.query(
            "INSERT INTO voucherhead (name, description, status, createdBy, updatedBy) VALUES (?, ?, ?, ?, ?)",
            { replacements: [cleanName, desc, status, userId || null, userId || null] }
        );

        const [created] = await sequelize.query("SELECT * FROM voucherhead WHERE id = ?", { replacements: [insertId] });

        return res.status(201).json({
            success: true,
            message: `Voucher head "${cleanName}" created successfully`,
            data: created[0]
        });
    } catch (error) {
        console.error("Create voucher head error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to create voucher head"
        });
    }
});

router.put("/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const data = req.body || {};
        const userId = req.user?.id;

        const [target] = await sequelize.query("SELECT * FROM voucherhead WHERE id = ?", { replacements: [id] });
        if (!target || target.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Voucher head not found"
            });
        }

        const current = target[0];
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

            const [conflict] = await sequelize.query(
                "SELECT id FROM voucherhead WHERE name = ? AND id != ?",
                { replacements: [cleanName, id] }
            );

            if (conflict.length > 0) {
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

        await sequelize.query(
            "UPDATE voucherhead SET name = ?, description = ?, status = ?, updatedBy = ?, updatedAt = NOW() WHERE id = ?",
            { replacements: [nextName, nextDesc, nextStatus, userId || null, id] }
        );

        const [updated] = await sequelize.query("SELECT * FROM voucherhead WHERE id = ?", { replacements: [id] });

        return res.json({
            success: true,
            message: `Voucher head "${nextName}" updated successfully`,
            data: updated[0]
        });
    } catch (error) {
        console.error("Update voucher head error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to update voucher head"
        });
    }
});

router.delete("/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const [target] = await sequelize.query("SELECT * FROM voucherhead WHERE id = ?", { replacements: [id] });
        if (!target || target.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Voucher head not found"
            });
        }

        await sequelize.query("DELETE FROM voucherhead WHERE id = ?", { replacements: [id] });

        return res.json({
            success: true,
            message: `Voucher head "${target[0].name}" deleted successfully`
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
