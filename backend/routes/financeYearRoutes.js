/**
 * ============================================================================
 * FINANCE YEAR ROUTES (backend/routes/financeYearRoutes.js)
 * ============================================================================
 * 
 * Endpoints for Financial Year Management:
 *   - GET    /api/finance-years                  - List financial years (search, filter, pagination)
 *   - GET    /api/finance-years/:id              - Get single financial year
 *   - POST   /api/finance-years                  - Create a new financial year
 *   - PUT    /api/finance-years/:id              - Update financial year
 *   - PUT    /api/finance-years/:id/current      - Set financial year as current/active
 *   - PUT    /api/finance-years/:id/toggle-closed - Toggle open/closed status
 *   - DELETE /api/finance-years/:id              - Delete financial year
 * ============================================================================
 */

const express = require("express");
const { Op } = require("sequelize");
const FinanceYear = require("../models/FinanceYear");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

async function seedIfEmpty() {
    try {
        const count = await FinanceYear.count();
        if (count === 0) {
            const [legacyYears] = await sequelize.query("SELECT * FROM `year` ORDER BY `id` ASC");
            if (legacyYears && legacyYears.length > 0) {
                const now = new Date();
                for (let i = 0; i < legacyYears.length; i++) {
                    const y = legacyYears[i];
                    const isLast = i === legacyYears.length - 1;
                    const cleanName = y.name.startsWith("FY") ? y.name : `FY ${y.name}`;
                    const code = `FY${y.name.replace(/\s+/g, "")}`;

                    await FinanceYear.create({
                        name: cleanName,
                        code,
                        description: y.description ? y.description.trim() : `Financial Year ${y.name}`,
                        currentYear: isLast ? 1 : 0,
                        closed: isLast ? 0 : 1,
                        status: y.status || "active",
                        createdAt: now,
                        updatedAt: now
                    });
                }
                console.log(`Seeded ${legacyYears.length} financial years into financeyear table.`);
            } else {
                const defaults = [
                    { name: "FY 2023-24", code: "FY23-24", description: "Financial Year 2023-2024", currentYear: 0, closed: 1 },
                    { name: "FY 2024-25", code: "FY24-25", description: "Financial Year 2024-2025", currentYear: 1, closed: 0 },
                    { name: "FY 2025-26", code: "FY25-26", description: "Financial Year 2025-2026", currentYear: 0, closed: 0 }
                ];
                for (const d of defaults) {
                    await FinanceYear.create({
                        ...d,
                        status: "active",
                        createdAt: new Date(),
                        updatedAt: new Date()
                    });
                }
            }
        }
    } catch (e) {
        console.warn("Notice: could not auto-seed financeyear:", e.message);
    }
}

// 1. List financial years with search, filters, pagination
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query;
        await seedIfEmpty();

        const allRows = await FinanceYear.findAll({
            order: [["id", "DESC"]],
            raw: true
        });

        let filtered = allRows;

        if (params.search && params.search.trim()) {
            const q = params.search.trim().toLowerCase();
            filtered = filtered.filter(row =>
                (row.name && row.name.toLowerCase().includes(q)) ||
                (row.code && row.code.toLowerCase().includes(q)) ||
                (row.description && row.description.toLowerCase().includes(q))
            );
        }

        if (params.status && params.status !== "all") {
            filtered = filtered.filter(row =>
                (row.status || "active").toLowerCase() === params.status.toLowerCase()
            );
        }

        if (params.closed && params.closed !== "all") {
            const isClosed = params.closed === "closed" || params.closed === "1" || params.closed === true;
            filtered = filtered.filter(row => Boolean(row.closed) === isClosed);
        }

        const total = filtered.length;

        if (params.all === "true" || params.pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Financial years retrieved successfully",
                totalRecords: total,
                total,
                data: filtered
            });
        }

        const page = Math.max(1, parseInt(params.page, 10) || 1);
        const pageSize = Math.max(1, parseInt(params.pageSize, 10) || 10);
        const totalPages = Math.ceil(total / pageSize) || 1;
        const startIndex = (page - 1) * pageSize;
        const paginatedData = filtered.slice(startIndex, startIndex + pageSize);

        return res.status(200).json({
            success: true,
            message: "Financial years retrieved successfully",
            totalRecords: total,
            total,
            page,
            pageSize,
            totalPages,
            data: paginatedData
        });
    } catch (error) {
        console.error("List finance years error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve financial years"
        });
    }
});

// 2. Get single financial year
router.get("/:id", authMiddleware, async (req, res) => {
    try {
        if (!validId(req.params.id)) {
            return res.status(400).json({ success: false, message: "Invalid financial year ID" });
        }
        const item = await FinanceYear.findByPk(req.params.id, { raw: true });
        if (!item) {
            return res.status(404).json({
                success: false,
                message: "Financial year record not found"
            });
        }
        return res.json({ success: true, data: item });
    } catch (error) {
        console.error("Get finance year error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Financial year not found"
        });
    }
});

// 3. Create new financial year (Admin only)
router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { name, code, description, currentYear, closed, status } = req.body || {};
        const userId = req.user?.id || null;

        if (!name || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Financial year name is required (e.g. FY 2024-25)"
            });
        }

        if (!code || !code.trim()) {
            return res.status(400).json({
                success: false,
                message: "Financial year code is required (e.g. FY24-25)"
            });
        }

        const cleanName = name.trim();
        const cleanCode = code.trim().toUpperCase();

        const existingName = await FinanceYear.findOne({ where: { name: cleanName }, raw: true });
        if (existingName) {
            return res.status(400).json({
                success: false,
                message: "A financial year with this name already exists"
            });
        }

        const existingCode = await FinanceYear.findOne({ where: { code: cleanCode }, raw: true });
        if (existingCode) {
            return res.status(400).json({
                success: false,
                message: "A financial year with this code already exists"
            });
        }

        const isCurrent = currentYear === 1 || currentYear === true || currentYear === "1" ? 1 : 0;
        if (isCurrent === 1) {
            await sequelize.query("UPDATE `financeyear` SET `currentYear` = 0");
        }

        const now = new Date();
        const created = await FinanceYear.create({
            name: cleanName,
            code: cleanCode,
            description: description ? description.trim() : "-",
            currentYear: isCurrent,
            closed: closed === 1 || closed === true || closed === "1" ? 1 : 0,
            status: status ? String(status).toLowerCase() : "active",
            createdBy: userId,
            updatedBy: userId,
            createdAt: now,
            updatedAt: now
        });

        const item = created.get ? created.get({ plain: true }) : created;

        return res.status(201).json({
            success: true,
            message: "Financial year created successfully",
            data: item
        });
    } catch (error) {
        console.error("Create finance year error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to create financial year"
        });
    }
});

// 4. Update financial year (Admin only)
router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid financial year ID" });
        }
        const userId = req.user?.id || null;
        const existing = await FinanceYear.findByPk(id, { raw: true });
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Financial year not found"
            });
        }

        const { name, code, description, currentYear, closed, status } = req.body || {};

        const updatePayload = { updatedAt: new Date() };
        if (userId) updatePayload.updatedBy = userId;

        if (name && name.trim()) {
            const cleanName = name.trim();
            const conflict = await FinanceYear.findOne({
                where: {
                    name: cleanName,
                    id: { [Op.ne]: Number(id) }
                },
                raw: true
            });
            if (conflict) {
                return res.status(400).json({
                    success: false,
                    message: "Another financial year already uses this name"
                });
            }
            updatePayload.name = cleanName;
        }

        if (code && code.trim()) {
            const cleanCode = code.trim().toUpperCase();
            const conflict = await FinanceYear.findOne({
                where: {
                    code: cleanCode,
                    id: { [Op.ne]: Number(id) }
                },
                raw: true
            });
            if (conflict) {
                return res.status(400).json({
                    success: false,
                    message: "Another financial year already uses this code"
                });
            }
            updatePayload.code = cleanCode;
        }

        if (description !== undefined) updatePayload.description = String(description).trim();
        if (status !== undefined) updatePayload.status = String(status).toLowerCase();
        if (closed !== undefined) updatePayload.closed = closed === 1 || closed === true || closed === "1" ? 1 : 0;

        if (currentYear !== undefined) {
            const isCurrent = currentYear === 1 || currentYear === true || currentYear === "1" ? 1 : 0;
            if (isCurrent === 1) {
                await sequelize.query("UPDATE `financeyear` SET `currentYear` = 0");
            }
            updatePayload.currentYear = isCurrent;
        }

        await FinanceYear.update(updatePayload, { where: { id } });
        const item = await FinanceYear.findByPk(id, { raw: true });

        return res.json({
            success: true,
            message: "Financial year updated successfully",
            data: item
        });
    } catch (error) {
        console.error("Update finance year error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to update financial year"
        });
    }
});

// 5. Set financial year as current (Admin only)
router.put("/:id/current", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const target = await FinanceYear.findByPk(id, { raw: true });
        if (!target) {
            return res.status(404).json({
                success: false,
                message: "Financial year not found"
            });
        }

        await sequelize.query("UPDATE `financeyear` SET `currentYear` = 0");
        await FinanceYear.update({
            currentYear: 1,
            updatedAt: new Date()
        }, { where: { id } });

        const item = await FinanceYear.findByPk(id, { raw: true });
        return res.json({
            success: true,
            message: `"${item.name}" set as active financial year`,
            data: item
        });
    } catch (error) {
        console.error("Set current year error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to set current financial year"
        });
    }
});

// 6. Toggle closed status (Admin only)
router.put("/:id/toggle-closed", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const target = await FinanceYear.findByPk(id, { raw: true });
        if (!target) {
            return res.status(404).json({
                success: false,
                message: "Financial year not found"
            });
        }

        const nextClosed = target.closed ? 0 : 1;
        await FinanceYear.update({
            closed: nextClosed,
            updatedAt: new Date()
        }, { where: { id } });

        const result = {
            id: target.id,
            name: target.name,
            closed: nextClosed
        };

        return res.json({
            success: true,
            message: result.closed
                ? `Financial year "${result.name}" is now closed/locked`
                : `Financial year "${result.name}" is now open`,
            data: result
        });
    } catch (error) {
        console.error("Toggle closed error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to toggle closed status"
        });
    }
});

// 7. Delete financial year (Admin only)
router.delete("/delete/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid financial year ID" });
        }
        const target = await FinanceYear.findByPk(id, { raw: true });
        if (!target) {
            return res.status(404).json({
                success: false,
                message: "Financial year not found"
            });
        }

        if (target.currentYear) {
            return res.status(400).json({
                success: false,
                message: "Cannot delete the active/current financial year. Set another year as current first."
            });
        }

        await FinanceYear.destroy({ where: { id } });
        return res.json({ success: true, message: `Financial year ${target.name} deleted successfully` });
    } catch (error) {
        console.error("Delete finance year error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to delete financial year"
        });
    }
});

module.exports = router;
