/**
 * ============================================================================
 * VOUCHER HEAD ROUTES (backend/routes/voucherHeadRoutes.js)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Get All Voucher Heads
router.get("/list", authMiddleware, async (req, res) => {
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

// Add Voucher Head
router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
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

// Update Voucher Head
router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid voucher head ID" });
        }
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

// Delete Voucher Head
router.delete("/delete/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid voucher head ID" });
        }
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
