/**
 * ============================================================================
 * CATEGORY ROUTES (backend/routes/categoryRoutes.js)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Get All Categories
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query;
        let query = `
            SELECT 
                c.id,
                c.name,
                c.description,
                c.created_date_time,
                c.created_by,
                c.update_date_time,
                c.updated_by,
                c.status,
                COUNT(i.id) AS itemCount
            FROM category c
            LEFT JOIN item i ON i.category_id = c.id
            WHERE 1=1
        `;
        const queryParams = [];

        if (params.search && params.search.trim()) {
            query += " AND (c.name LIKE ? OR c.description LIKE ?)";
            const s = `%${params.search.trim()}%`;
            queryParams.push(s, s);
        }

        if (params.status && params.status !== "all") {
            query += " AND c.status = ?";
            queryParams.push(params.status.trim().toLowerCase());
        }

        query += " GROUP BY c.id ORDER BY c.id DESC";

        const [allRows] = await sequelize.query(query, { replacements: queryParams });
        const total = allRows.length;

        if (params.all === "true" || params.pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Categories retrieved successfully",
                totalRecords: total,
                total,
                data: allRows
            });
        }

        const page = Math.max(1, parseInt(params.page, 10) || 1);
        const pageSize = Math.max(1, parseInt(params.pageSize, 10) || 10);
        const startIndex = (page - 1) * pageSize;
        const paginatedRows = allRows.slice(startIndex, startIndex + pageSize);

        return res.status(200).json({
            success: true,
            message: "Categories retrieved successfully",
            totalRecords: total,
            total,
            page,
            pageSize,
            totalPages: Math.ceil(total / pageSize) || 1,
            data: paginatedRows
        });
    } catch (error) {
        console.error("List categories error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve categories"
        });
    }
});

// Get Category by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid category ID" });
        }
        const [rows] = await sequelize.query(
            `SELECT c.*, COUNT(i.id) AS itemCount 
             FROM category c 
             LEFT JOIN item i ON i.category_id = c.id 
             WHERE c.id = ? 
             GROUP BY c.id`,
            { replacements: [id] }
        );
        if (!rows || rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Category not found"
            });
        }
        return res.json({
            success: true,
            data: rows[0]
        });
    } catch (error) {
        console.error("Get category error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Category not found"
        });
    }
});

// Add Category
router.post("/add", authMiddleware, uploadNone, async (req, res) => {
    try {
        const data = req.body || {};
        const userId = req.user?.id || null;
        const name = (data.name || "").trim();
        if (!name) {
            return res.status(400).json({
                success: false,
                message: "Category name is required"
            });
        }

        const description = data.description ? data.description.trim() : null;
        const status = data.status === "inactive" ? "inactive" : "active";

        const [insertId] = await sequelize.query(
            `INSERT INTO category (name, description, status, created_by, updated_by, created_date_time, update_date_time)
             VALUES (?, ?, ?, ?, ?, NOW(), NOW())`,
            { replacements: [name, description, status, userId, userId] }
        );

        return res.status(201).json({
            success: true,
            message: "Category created successfully",
            data: {
                id: insertId,
                name,
                description,
                status,
                created_by: userId,
                updated_by: userId
            }
        });
    } catch (error) {
        console.error("Create category error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to create category"
        });
    }
});

// Update Category
router.put("/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid category ID" });
        }
        const data = req.body || {};
        const userId = req.user?.id || null;

        const [existing] = await sequelize.query("SELECT * FROM category WHERE id = ?", { replacements: [id] });
        if (!existing || existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Category not found"
            });
        }

        const name = data.name !== undefined ? data.name.trim() : existing[0].name;
        if (!name) {
            return res.status(400).json({
                success: false,
                message: "Category name cannot be empty"
            });
        }

        const description = data.description !== undefined ? data.description : existing[0].description;
        const status = data.status !== undefined ? (data.status === "inactive" ? "inactive" : "active") : existing[0].status;

        await sequelize.query(
            `UPDATE category 
             SET name = ?, description = ?, status = ?, updated_by = ?, update_date_time = NOW()
             WHERE id = ?`,
            { replacements: [name, description, status, userId, id] }
        );

        return res.json({
            success: true,
            message: "Category updated successfully",
            data: {
                id: Number(id),
                name,
                description,
                status,
                updated_by: userId
            }
        });
    } catch (error) {
        console.error("Update category error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to update category"
        });
    }
});

// Delete Category
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid category ID" });
        }
        const [existing] = await sequelize.query("SELECT * FROM category WHERE id = ?", { replacements: [id] });
        if (!existing || existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Category not found"
            });
        }

        await sequelize.query("UPDATE item SET category_id = NULL WHERE category_id = ?", { replacements: [id] });
        await sequelize.query("DELETE FROM category WHERE id = ?", { replacements: [id] });

        return res.json({
            success: true,
            message: "Category deleted successfully"
        });
    } catch (error) {
        console.error("Delete category error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to delete category"
        });
    }
});

module.exports = router;
