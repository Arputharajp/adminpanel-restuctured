/**
 * ============================================================================
 * ITEM / PRODUCT ROUTES (backend/routes/itemRoutes.js)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const { validId, uploadNone } = require("../utils/routeHelper");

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

// Get All Items
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query;
        let query = `
            SELECT 
                i.id,
                i.name,
                i.description,
                i.image,
                i.category_id,
                c.name AS category_name,
                i.price,
                i.discountPercentage,
                i.taxPercentage,
                i.stockCount,
                i.created_date_time,
                i.created_by,
                i.update_date_time,
                i.updated_by,
                i.status
            FROM item i
            LEFT JOIN category c ON c.id = i.category_id
            WHERE 1=1
        `;
        const queryParams = [];

        if (params.search && params.search.trim()) {
            query += " AND (i.name LIKE ? OR i.description LIKE ? OR c.name LIKE ?)";
            const s = `%${params.search.trim()}%`;
            queryParams.push(s, s, s);
        }

        if (params.category_id && params.category_id !== "all") {
            query += " AND i.category_id = ?";
            queryParams.push(params.category_id);
        }

        if (params.status && params.status !== "all") {
            query += " AND i.status = ?";
            queryParams.push(params.status.trim().toLowerCase());
        }

        query += " ORDER BY i.id DESC";

        const [allRows] = await sequelize.query(query, { replacements: queryParams });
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
        const [rows] = await sequelize.query(
            `SELECT 
                i.*, 
                c.name AS category_name 
             FROM item i 
             LEFT JOIN category c ON c.id = i.category_id 
             WHERE i.id = ?`,
            { replacements: [id] }
        );

        if (!rows || rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Item not found"
            });
        }

        const item = rows[0];
        const pricing = calculatePricing(item.price, item.discountPercentage, item.taxPercentage);

        return res.json({
            success: true,
            data: {
                ...item,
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

        const description = data.description ? data.description.trim() : null;
        const image = data.image ? data.image.trim() : null;
        const category_id = data.category_id ? Number(data.category_id) : null;
        const price = Math.max(0, Number(data.price) || 0);
        const discountPercentage = Math.max(0, Math.min(100, Number(data.discountPercentage) || 0));
        const taxPercentage = Math.max(0, Math.min(100, Number(data.taxPercentage) || 0));
        const stockCount = Math.max(0, parseInt(data.stockCount, 10) || 0);
        const status = data.status === "inactive" ? "inactive" : "active";

        const [insertId] = await sequelize.query(
            `INSERT INTO item (
                name, description, image, category_id, price, 
                discountPercentage, taxPercentage, stockCount, status, 
                created_by, updated_by, created_date_time, update_date_time
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW())`,
            {
                replacements: [
                    name,
                    description,
                    image,
                    category_id,
                    price,
                    discountPercentage,
                    taxPercentage,
                    stockCount,
                    status,
                    userId,
                    userId
                ]
            }
        );

        const pricing = calculatePricing(price, discountPercentage, taxPercentage);

        return res.status(201).json({
            success: true,
            message: "Item created successfully",
            data: {
                id: insertId,
                name,
                description,
                image,
                category_id,
                price,
                discountPercentage,
                taxPercentage,
                stockCount,
                status,
                ...pricing,
                created_by: userId,
                updated_by: userId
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

        const [existing] = await sequelize.query("SELECT * FROM item WHERE id = ?", { replacements: [id] });
        if (!existing || existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Item not found"
            });
        }

        const current = existing[0];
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

        await sequelize.query(
            `UPDATE item 
             SET name = ?, description = ?, image = ?, category_id = ?, price = ?,
                 discountPercentage = ?, taxPercentage = ?, stockCount = ?, status = ?,
                 updated_by = ?, update_date_time = NOW()
             WHERE id = ?`,
            {
                replacements: [
                    name,
                    description,
                    image,
                    category_id,
                    price,
                    discountPercentage,
                    taxPercentage,
                    stockCount,
                    status,
                    userId,
                    id
                ]
            }
        );

        const pricing = calculatePricing(price, discountPercentage, taxPercentage);

        return res.json({
            success: true,
            message: "Item updated successfully",
            data: {
                id: Number(id),
                name,
                description,
                image,
                category_id,
                price,
                discountPercentage,
                taxPercentage,
                stockCount,
                status,
                ...pricing,
                updated_by: userId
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
        const [existing] = await sequelize.query("SELECT * FROM item WHERE id = ?", { replacements: [id] });
        if (!existing || existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Item not found"
            });
        }

        await sequelize.query("DELETE FROM item WHERE id = ?", { replacements: [id] });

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
