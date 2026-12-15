/**
 * ============================================================================
 * ITEM / PRODUCT ROUTES (backend/routes/itemRoutes.js)
 * ============================================================================
 */

const express = require("express");
const { Op } = require("sequelize");
const Item = require("../models/Item");
const Category = require("../models/Category");
const authMiddleware = require("../middleware/authMiddleware");
const { validId, uploadNone } = require("../utils/routeHelper");
const { r2UploadMiddleware } = require("../middleware/uploadMiddleware");
const { uploadProductImage, uploadDocument } = require("../utils/r2Helper");

const router = express.Router();

function calculatePricing(price = 0, discountPercentage = 0, taxPercentage = 0) {
    const p = Math.max(0, Number(price) || 0);
    const discPct = Math.max(0, Number(discountPercentage) || 0);
    const taxPct = Math.max(0, Number(taxPercentage) || 0);

    const discountAmount = p * (discPct / 100);
    const taxableAmount = Math.max(0, p - discountAmount);
    const taxAmount = taxableAmount * (taxPct / 100);
    const finalPrice = taxableAmount + taxAmount;

    return {
        basePrice: Number(p.toFixed(2)),
        discountPercentage: discPct,
        discountAmount: Number(discountAmount.toFixed(2)),
        taxableAmount: Number(taxableAmount.toFixed(2)),
        taxPercentage: taxPct,
        taxAmount: Number(taxAmount.toFixed(2)),
        finalPrice: Number(finalPrice.toFixed(2))
    };
}

// Upload product image/media to Cloudflare R2
router.post("/upload-image", authMiddleware, r2UploadMiddleware, async (req, res) => {
    try {
        const file = req.files?.[0] || req.file;
        if (!file) {
            return res.status(400).json({ success: false, message: "Product image file is required." });
        }
        const customFileName = req.body?.fileName || req.body?.filename || req.query?.fileName || file.originalname;
        const rawCompress = req.body?.compress !== undefined ? req.body.compress : req.query?.compress;
        const shouldCompress = rawCompress === undefined ? true : (rawCompress === "true" || rawCompress === true || rawCompress === "1");
        const result = await uploadProductImage(file, customFileName, shouldCompress);
        return res.status(201).json({ success: true, ...result });
    } catch (error) {
        console.error("R2 product image upload failed:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Product image upload to Cloudflare R2 failed."
        });
    }
});

// Upload product specification/document to Cloudflare R2
router.post("/upload-document", authMiddleware, r2UploadMiddleware, async (req, res) => {
    try {
        const file = req.files?.[0] || req.file;
        if (!file) {
            return res.status(400).json({ success: false, message: "Document file is required." });
        }
        const customFileName = req.body?.fileName || req.body?.filename || req.query?.fileName || file.originalname;
        const rawCompress = req.body?.compress !== undefined ? req.body.compress : req.query?.compress;
        const shouldCompress = rawCompress === undefined ? true : (rawCompress === "true" || rawCompress === true || rawCompress === "1");
        const result = await uploadDocument(file, customFileName, shouldCompress);
        return res.status(201).json({ success: true, ...result });
    } catch (error) {
        console.error("R2 product document upload failed:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Document upload to Cloudflare R2 failed."
        });
    }
});

// Get All Items
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query;
        const where = {};

        if (params.category_id && params.category_id !== "all") {
            where.category_id = Number(params.category_id);
        }

        if (params.status && params.status !== "all") {
            where.status = params.status.trim().toLowerCase();
        }

        const [items, categories] = await Promise.all([
            Item.findAll({ where, order: [["id", "DESC"]], raw: true }),
            Category.findAll({ attributes: ["id", "name"], raw: true })
        ]);

        const catMap = new Map(categories.map((c) => [Number(c.id), c.name]));

        let allRows = items.map((row) => ({
            ...row,
            category_name: row.category_id ? catMap.get(Number(row.category_id)) || null : null
        }));

        if (params.search && params.search.trim()) {
            const q = params.search.trim().toLowerCase();
            allRows = allRows.filter(
                (r) =>
                    (r.name && r.name.toLowerCase().includes(q)) ||
                    (r.description && r.description.toLowerCase().includes(q)) ||
                    (r.category_name && r.category_name.toLowerCase().includes(q))
            );
        }

        const total = allRows.length;
        const enhancedRows = allRows.map((row) => ({
            ...row,
            ...calculatePricing(row.price, row.discountPercentage, row.taxPercentage)
        }));

        if (params.all === "true" || params.pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Items retrieved successfully",
                totalRecords: total,
                total,
                data: enhancedRows
            });
        }

        const page = Math.max(1, parseInt(params.page, 10) || 1);
        const pageSize = Math.max(1, parseInt(params.pageSize, 10) || 10);
        const startIndex = (page - 1) * pageSize;
        const paginatedRows = enhancedRows.slice(startIndex, startIndex + pageSize);

        return res.status(200).json({
            success: true,
            message: "Items retrieved successfully",
            totalRecords: total,
            total,
            page,
            pageSize,
            totalPages: Math.ceil(total / pageSize) || 1,
            data: paginatedRows
        });
    } catch (error) {
        console.error("List items error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve items"
        });
    }
});

// Get Item by ID
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid item ID" });
        }

        const item = await Item.findByPk(id, { raw: true });
        if (!item) {
            return res.status(404).json({
                success: false,
                message: "Item not found"
            });
        }

        let category_name = null;
        if (item.category_id) {
            const cat = await Category.findByPk(item.category_id, { attributes: ["name"], raw: true });
            category_name = cat?.name || null;
        }

        const pricing = calculatePricing(item.price, item.discountPercentage, item.taxPercentage);

        return res.json({
            success: true,
            data: {
                ...item,
                category_name,
                ...pricing
            }
        });
    } catch (error) {
        console.error("Get item error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Item not found"
        });
    }
});

// Add Item
router.post("/add", authMiddleware, uploadNone, async (req, res) => {
    try {
        const data = req.body || {};
        const userId = req.user?.id || null;
        const name = (data.name || "").trim();
        if (!name) {
            return res.status(400).json({
                success: false,
                message: "Item name is required"
            });
        }

        const now = new Date();
        const description = data.description ? data.description.trim() : null;
        const image = data.image ? data.image.trim() : null;
        const category_id = data.category_id ? Number(data.category_id) : null;
        const price = Math.max(0, Number(data.price) || 0);
        const discountPercentage = Math.max(0, Math.min(100, Number(data.discountPercentage) || 0));
        const taxPercentage = Math.max(0, Math.min(100, Number(data.taxPercentage) || 0));
        const stockCount = Math.max(0, parseInt(data.stockCount, 10) || 0);
        const status = data.status === "inactive" ? "inactive" : "active";

        const created = await Item.create({
            name,
            description,
            image,
            category_id,
            price,
            discountPercentage,
            taxPercentage,
            stockCount,
            status,
            created_by: userId,
            updated_by: userId,
            created_date_time: now,
            update_date_time: now
        });

        const pricing = calculatePricing(price, discountPercentage, taxPercentage);

        return res.status(201).json({
            success: true,
            message: "Item created successfully",
            data: {
                ...created.get({ plain: true }),
                ...pricing
            }
        });
    } catch (error) {
        console.error("Create item error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to create item"
        });
    }
});

// Update Item
router.put("/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid item ID" });
        }
        const data = req.body || {};
        const userId = req.user?.id || null;

        const current = await Item.findByPk(id, { raw: true });
        if (!current) {
            return res.status(404).json({
                success: false,
                message: "Item not found"
            });
        }

        const name = data.name !== undefined ? data.name.trim() : current.name;
        if (!name) {
            return res.status(400).json({
                success: false,
                message: "Item name cannot be empty"
            });
        }

        const description = data.description !== undefined ? data.description : current.description;
        const image = data.image !== undefined ? data.image : current.image;
        const category_id = data.category_id !== undefined ? (data.category_id ? Number(data.category_id) : null) : current.category_id;
        const price = data.price !== undefined ? Math.max(0, Number(data.price) || 0) : current.price;
        const discountPercentage = data.discountPercentage !== undefined ? Math.max(0, Math.min(100, Number(data.discountPercentage) || 0)) : current.discountPercentage;
        const taxPercentage = data.taxPercentage !== undefined ? Math.max(0, Math.min(100, Number(data.taxPercentage) || 0)) : current.taxPercentage;
        const stockCount = data.stockCount !== undefined ? Math.max(0, parseInt(data.stockCount, 10) || 0) : current.stockCount;
        const status = data.status !== undefined ? (data.status === "inactive" ? "inactive" : "active") : current.status;

        await Item.update(
            {
                name,
                description,
                image,
                category_id,
                price,
                discountPercentage,
                taxPercentage,
                stockCount,
                status,
                updated_by: userId,
                update_date_time: new Date()
            },
            { where: { id } }
        );

        const pricing = calculatePricing(price, discountPercentage, taxPercentage);
        const updated = await Item.findByPk(id, { raw: true });

        return res.json({
            success: true,
            message: "Item updated successfully",
            data: {
                ...updated,
                ...pricing
            }
        });
    } catch (error) {
        console.error("Update item error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to update item"
        });
    }
});

// Delete Item
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid item ID" });
        }

        const existing = await Item.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Item not found"
            });
        }

        await Item.destroy({ where: { id } });

        return res.json({
            success: true,
            message: "Item deleted successfully"
        });
    } catch (error) {
        console.error("Delete item error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to delete item"
        });
    }
});

module.exports = router;
