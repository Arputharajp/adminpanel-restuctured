/**
 * ============================================================================
 * COMPANY MANAGEMENT ROUTES (backend/routes/companyRoutes.js)
 * ============================================================================
 * 
 * Endpoints:
 *   - GET    /api/companies              - List companies (search, filters, pagination)
 *   - GET    /api/companies/admin-users  - List admin users for dropdown
 *   - POST   /api/companies/upload-logo  - Upload company logo to Cloudflare R2
 *   - GET    /api/companies/:id          - Get single company
 *   - POST   /api/companies              - Create new company
 *   - PUT    /api/companies/:id          - Update company
 *   - DELETE /api/companies/:id          - Delete company
 * 
 * Guard:
 *   - Requires authMiddleware and adminOnly
 * ============================================================================
 */

const express = require("express");
const { Op } = require("sequelize");
const Company = require("../models/Company");
const User = require("../models/User");
const { uploadCompanyLogo } = require("../utils/r2Helper");
const authMiddleware = require("../middleware/authMiddleware");
const { validId, uploadNone } = require("../utils/routeHelper");
const { adminOnly } = authMiddleware;
const { companyLogoUpload } = require("../middleware/uploadMiddleware");

const router = express.Router();

async function seedIfEmpty() {
    try {
        const count = await Company.count();
        if (count === 0) {
            const adminUser = await User.findOne({
                where: { role: "admin" },
                attributes: ["id", "name"],
                raw: true
            });

            const adminId = adminUser ? adminUser.id : 1;

            await Company.create({
                name: "Herbs Green Biotech Pvt Ltd",
                website: "https://herbsgreen.com",
                email: "contact@herbsgreen.com",
                mobile: "+91 98765 43210",
                whatsapp: "+91 98765 43210",
                status: "active",
                adminUserId: adminId
            });
            console.log("Seeded initial default company into company table.");
        }
    } catch (error) {
        console.error("Company seedIfEmpty check error:", error.message);
    }
}

// Specific endpoints before parametrized :id
router.get("/admin-users", authMiddleware, adminOnly, async (req, res) => {
    try {
        const users = await User.findAll({
            attributes: ["id", "name", "email", "role", "status"],
            order: [["name", "ASC"]],
            raw: true
        });

        const activeUsers = users
            .filter(u => (u.status || "active").toLowerCase() === "active")
            .map(u => ({
                id: u.id,
                name: u.name,
                email: u.email,
                role: u.role
            }));

        return res.json({
            success: true,
            data: activeUsers
        });
    } catch (error) {
        console.error("Get admin users error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve administrator list"
        });
    }
});

// Upload company logo to Cloudflare R2
router.post("/upload-logo", authMiddleware, adminOnly, companyLogoUpload, async (req, res) => {
    try {
        const file = req.file;
        if (!file) {
            return res.status(400).json({ success: false, message: "Logo file is required." });
        }
        const rawCompress = req.body.compress !== undefined ? req.body.compress : req.query.compress;
        const shouldCompress = rawCompress === undefined ? true : (rawCompress === "true" || rawCompress === true || rawCompress === "1");
        const result = await uploadCompanyLogo(file, file.originalname, shouldCompress);
        return res.status(201).json({ success: true, ...result });
    } catch (error) {
        console.error("R2 company logo upload failed:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Logo upload to Cloudflare R2 failed."
        });
    }
});

// Company CRUD endpoints (GET list is available to all authenticated users for dropdowns/filters)
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query;
        await seedIfEmpty();

        const allRows = await Company.findAll({
            order: [["id", "DESC"]],
            raw: true
        });

        const users = await User.findAll({
            attributes: ["id", "name", "email", "role"],
            raw: true
        });
        const userMap = new Map();
        users.forEach(u => userMap.set(Number(u.id), u));

        let filtered = allRows.map(row => {
            const admin = userMap.get(Number(row.adminUserId));
            return {
                ...row,
                adminUserName: admin ? admin.name : `User #${row.adminUserId}`,
                adminUserEmail: admin ? admin.email : ""
            };
        });

        if (params.search && params.search.trim()) {
            const q = params.search.trim().toLowerCase();
            filtered = filtered.filter(row =>
                (row.name && row.name.toLowerCase().includes(q)) ||
                (row.email && row.email.toLowerCase().includes(q)) ||
                (row.website && row.website.toLowerCase().includes(q)) ||
                (row.mobile && row.mobile.toLowerCase().includes(q)) ||
                (row.whatsapp && row.whatsapp.toLowerCase().includes(q)) ||
                (row.adminUserName && row.adminUserName.toLowerCase().includes(q))
            );
        }

        if (params.status && params.status !== "all") {
            filtered = filtered.filter(row =>
                (row.status || "active").toLowerCase() === params.status.toLowerCase()
            );
        }

        const total = filtered.length;

        if (params.all === "true" || params.pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Companies retrieved successfully",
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
            message: "Companies retrieved successfully",
            totalRecords: total,
            total,
            page,
            pageSize,
            totalPages,
            data: paginatedData
        });
    } catch (error) {
        console.error("List companies error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve companies"
        });
    }
});

router.get("/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid company ID" });
        }
        const company = await Company.findByPk(id, { raw: true });
        if (!company) {
            return res.status(404).json({
                success: false,
                message: "Company record not found"
            });
        }

        let adminUserName = `User #${company.adminUserId}`;
        let adminUserEmail = "";
        if (company.adminUserId) {
            const admin = await User.findByPk(company.adminUserId, {
                attributes: ["id", "name", "email"],
                raw: true
            });
            if (admin) {
                adminUserName = admin.name;
                adminUserEmail = admin.email;
            }
        }

        return res.json({
            success: true,
            data: {
                ...company,
                adminUserName,
                adminUserEmail
            }
        });
    } catch (error) {
        console.error("Get company error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Company not found"
        });
    }
});

router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const data = req.body || {};
        const currentUserId = req.user?.id;

        if (!data.name || !data.name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Company name is required"
            });
        }

        const cleanName = data.name.trim();

        const existing = await Company.findOne({ where: { name: cleanName }, raw: true });
        if (existing) {
            return res.status(400).json({
                success: false,
                message: `Company with name "${cleanName}" already exists`
            });
        }

        let adminUserId = data.adminUserId ? Number(data.adminUserId) : null;
        if (!adminUserId) {
            adminUserId = currentUserId ? Number(currentUserId) : 1;
        }

        const adminUser = await User.findByPk(adminUserId, { raw: true });
        if (!adminUser) {
            const firstAdmin = await User.findOne({ where: { role: "admin" }, attributes: ["id"], raw: true });
            adminUserId = firstAdmin ? firstAdmin.id : 1;
        }

        const result = await Company.create({
            name: cleanName,
            logo: data.logo ? String(data.logo).trim() : null,
            website: data.website ? String(data.website).trim() : null,
            email: data.email ? String(data.email).trim().toLowerCase() : null,
            mobile: data.mobile ? String(data.mobile).trim() : null,
            whatsapp: data.whatsapp ? String(data.whatsapp).trim() : null,
            status: data.status && data.status.toLowerCase() === "inactive" ? "inactive" : "active",
            adminUserId
        });

        const createdRecord = result.get ? result.get({ plain: true }) : result;

        return res.status(201).json({
            success: true,
            message: `Company "${cleanName}" created successfully`,
            data: createdRecord
        });
    } catch (error) {
        console.error("Create company error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to create company"
        });
    }
});

router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid company ID" });
        }
        const data = req.body || {};

        const target = await Company.findByPk(id, { raw: true });
        if (!target) {
            return res.status(404).json({
                success: false,
                message: "Company not found"
            });
        }

        const updatePayload = {};

        if (data.name !== undefined) {
            const cleanName = String(data.name).trim();
            if (!cleanName) {
                return res.status(400).json({
                    success: false,
                    message: "Company name cannot be empty"
                });
            }

            const conflict = await Company.findOne({
                where: {
                    name: cleanName,
                    id: { [Op.ne]: Number(id) }
                },
                raw: true
            });

            if (conflict) {
                return res.status(400).json({
                    success: false,
                    message: `Another company with name "${cleanName}" already exists`
                });
            }
            updatePayload.name = cleanName;
        }

        if (data.logo !== undefined) updatePayload.logo = data.logo ? String(data.logo).trim() : null;
        if (data.website !== undefined) updatePayload.website = data.website ? String(data.website).trim() : null;
        if (data.email !== undefined) updatePayload.email = data.email ? String(data.email).trim().toLowerCase() : null;
        if (data.mobile !== undefined) updatePayload.mobile = data.mobile ? String(data.mobile).trim() : null;
        if (data.whatsapp !== undefined) updatePayload.whatsapp = data.whatsapp ? String(data.whatsapp).trim() : null;
        if (data.status !== undefined) updatePayload.status = String(data.status).toLowerCase() === "inactive" ? "inactive" : "active";

        if (data.adminUserId !== undefined) {
            const nextAdminId = Number(data.adminUserId);
            const userExists = await User.findByPk(nextAdminId, { raw: true });
            if (userExists) {
                updatePayload.adminUserId = nextAdminId;
            }
        }

        await Company.update(updatePayload, { where: { id } });
        const updated = await Company.findByPk(id, { raw: true });

        return res.json({
            success: true,
            message: `Company "${updated.name}" updated successfully`,
            data: updated
        });
    } catch (error) {
        console.error("Update company error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to update company"
        });
    }
});

router.delete("/delete/:id", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid company ID" });
        }
        const target = await Company.findByPk(id, { raw: true });
        if (!target) {
            return res.status(404).json({
                success: false,
                message: "Company not found"
            });
        }

        await Company.destroy({ where: { id } });
        return res.json({
            success: true,
            message: `Company "${target.name}" deleted successfully`
        });
    } catch (error) {
        console.error("Delete company error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to delete company"
        });
    }
});

module.exports = router;
