/**
 * ============================================================================
 * CATEGORY ROUTES (backend/routes/categoryRoutes.js)
 * ============================================================================
 */

const express = require("express");
const { Op } = require("sequelize");
const Category = require("../models/Category");
const Item = require("../models/Item");
const authMiddleware = require("../middleware/authMiddleware");
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Get All Categories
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

        const [categories, items] = await Promise.all([
            Category.findAll({ where, order: [["id", "DESC"]], raw: true }),
            Item.findAll({ attributes: ["category_id"], raw: true })
        ]);

        const countMap = new Map();
        for (const it of items) {
            if (it.category_id) {
                const cid = Number(it.category_id);
                countMap.set(cid, (countMap.get(cid) || 0) + 1);
            }
        }

        const allRows = categories.map((c) => ({
            ...c,
            itemCount: countMap.get(Number(c.id)) || 0
        }));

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

        const category = await Category.findByPk(id, { raw: true });
        if (!category) {
            return res.status(404).json({
                success: false,
                message: "Category not found"
            });
        }

        const itemCount = await Item.count({ where: { category_id: id } });

        return res.json({
            success: true,
            data: {
                ...category,
                itemCount
            }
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

        const now = new Date();
        const description = data.description ? data.description.trim() : null;
        const status = data.status === "inactive" ? "inactive" : "active";

        const created = await Category.create({
            name,
            description,
            status,
            created_by: userId,
            updated_by: userId,
            created_date_time: now,
            update_date_time: now
        });

        return res.status(201).json({
            success: true,
            message: "Category created successfully",
            data: created.get({ plain: true })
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

        const existing = await Category.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Category not found"
            });
        }

        const name = data.name !== undefined ? data.name.trim() : existing.name;
        if (!name) {
            return res.status(400).json({
                success: false,
                message: "Category name cannot be empty"
            });
        }

        const description = data.description !== undefined ? data.description : existing.description;
        const status = data.status !== undefined ? (data.status === "inactive" ? "inactive" : "active") : existing.status;

        await Category.update(
            {
                name,
                description,
                status,
                updated_by: userId,
                update_date_time: new Date()
            },
            { where: { id } }
        );

        const updated = await Category.findByPk(id, { raw: true });

        return res.json({
            success: true,
            message: "Category updated successfully",
            data: updated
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

        const existing = await Category.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Category not found"
            });
        }

        await Item.update({ category_id: null }, { where: { category_id: id } });
        await Category.destroy({ where: { id } });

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
