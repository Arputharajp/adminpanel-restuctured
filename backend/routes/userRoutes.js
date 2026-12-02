/**
 * ============================================================================
 * ADMIN USER MANAGEMENT ROUTES (backend/routes/userRoutes.js)
 * ============================================================================
 * 
 * Routes for Administrator User CRUD and Security:
 *   - GET  /api/users                    - List users with search, filter, and pagination
 *   - POST /api/users                    - Create a new user (admin / Accountant)
 *   - PUT  /api/users/:id                - Edit user details (name, email, mobile, role)
 *   - PUT  /api/users/:id/reset-password - Admin reset user password
 *   - PUT  /api/users/:id/toggle-block   - Block or unblock a user account
 * 
 * Guard:
 *   - All routes require valid authMiddleware + adminOnly middleware
 * ============================================================================
 */

const express = require("express");
const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
const User = require("../models/User");
const { createNotification } = require("../utils/notificationHelper");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const { validId, uploadNone } = require("../utils/routeHelper");

const router = express.Router();

// Get All Users (ADMIN ONLY)
router.get("/list", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { search, role, status, page, pageSize, limit, all, pagination } = req.query;

        const users = await User.findAll({
            attributes: [
                "id",
                "name",
                "email",
                "mobile",
                "role",
                "status",
                "allowed_pages",
                "createdDateTime",
                "updatedDateTime",
                "description",
                "userName",
                "branchId"
            ],
            order: [["id", "DESC"]],
            raw: true
        });

        let filtered = users;

        if (search && search.trim()) {
            const q = search.trim().toLowerCase();
            filtered = filtered.filter(u =>
                (u.name && u.name.toLowerCase().includes(q)) ||
                (u.email && u.email.toLowerCase().includes(q)) ||
                (u.mobile && String(u.mobile).toLowerCase().includes(q)) ||
                (u.userName && String(u.userName).toLowerCase().includes(q)) ||
                (u.role && u.role.toLowerCase().includes(q))
            );
        }

        if (role && role !== "all") {
            const r = role.toLowerCase();
            if (r === "admin") {
                filtered = filtered.filter(u => (u.role || "").toLowerCase() === "admin");
            } else if (r === "accountant") {
                filtered = filtered.filter(u => (u.role || "").toLowerCase() === "accountant");
            }
        }

        if (status && status !== "all") {
            const s = status.toLowerCase();
            if (s === "blocked" || s === "deactive" || s === "inactive") {
                filtered = filtered.filter(u => ["blocked", "deactive", "inactive"].includes((u.status || "").toLowerCase()));
            } else if (s === "active") {
                filtered = filtered.filter(u => (u.status || "active").toLowerCase() === "active");
            } else {
                filtered = filtered.filter(u => (u.status || "").toLowerCase() === s);
            }
        }

        const total = filtered.length;

        if (all === "true" || pagination === "false") {
            return res.status(200).json({
                success: true,
                message: "Users retrieved successfully",
                totalRecords: total,
                total,
                users: filtered,
                data: filtered
            });
        }

        const currentPage = Math.max(1, parseInt(page, 10) || 1);
        const size = Math.max(1, parseInt(pageSize || limit, 10) || 10);
        const totalPages = Math.ceil(total / size) || 1;
        const startIndex = (currentPage - 1) * size;
        const paginatedUsers = filtered.slice(startIndex, startIndex + size);

        return res.status(200).json({
            success: true,
            message: "Users retrieved successfully",
            totalRecords: total,
            total,
            page: currentPage,
            pageSize: size,
            totalPages,
            users: paginatedUsers,
            data: paginatedUsers
        });
    } catch (error) {
        console.error("List users error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve user accounts"
        });
    }
});

// Add User (ADMIN ONLY)
router.post("/add", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { name, email, mobile, password, role, status, allowed_pages } = req.body || {};
        const adminUser = req.user;

        if (!name || !name.trim()) {
            return res.status(400).json({ success: false, message: "User full name is required" });
        }

        if (!email || !email.trim()) {
            return res.status(400).json({ success: false, message: "Email address is required" });
        }

        if (!password || password.length < 4) {
            return res.status(400).json({ success: false, message: "Password must be at least 4 characters long" });
        }

        const cleanEmail = email.trim().toLowerCase();

        const existing = await User.findOne({ where: { email: cleanEmail }, attributes: ["id"], raw: true });
        if (existing) {
            return res.status(400).json({ success: false, message: "A user with this email address already exists" });
        }

        const hashedPassword = await bcrypt.hash(String(password).trim(), 10);
        const now = new Date();
        const normalizedRole = role && String(role).trim().toLowerCase() === "admin" ? "admin" : "Accountant";
        const serializedAllowedPages =
            normalizedRole !== "admin" && Array.isArray(allowed_pages)
                ? JSON.stringify(allowed_pages.map((p) => String(p).trim()).filter(Boolean))
                : null;

        const createdRecord = await User.create({
            name: name.trim(),
            email: cleanEmail,
            mobile: mobile ? String(mobile).trim() : "-",
            password: hashedPassword,
            role: normalizedRole,
            status: status && String(status).toLowerCase() === "inactive" ? "inactive" : "active",
            allowed_pages: serializedAllowedPages,
            description: "-",
            userName: cleanEmail,
            branchId: 1,
            createdDateTime: now,
            updatedDateTime: now
        });

        const createdUser = await User.findByPk(createdRecord.id, {
            attributes: [
                "id",
                "name",
                "email",
                "mobile",
                "role",
                "status",
                "allowed_pages",
                "createdDateTime",
                "updatedDateTime"
            ],
            raw: true
        });

        try {
            await createNotification({
                title: `New User Created: ${createdUser.name}`,
                body: `Account for ${createdUser.name} (${createdUser.email}) with role ${createdUser.role} was created by ${adminUser?.name || "Administrator"}.`,
                type: "system",
                severity: "info",
                link: "/users"
            });
        } catch (notifErr) {
            console.error("User creation notification notice:", notifErr.message);
        }

        return res.status(201).json({
            success: true,
            message: "User created successfully",
            user: createdUser
        });
    } catch (error) {
        console.error("Add user error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to create user account"
        });
    }
});

// Update User (ADMIN ONLY)
router.put("/update/:id", authMiddleware, adminOnly, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid user ID" });
        }
        const { name, email, mobile, role, status, allowed_pages } = req.body || {};
        const currentUser = req.user;

        const user = await User.findByPk(id, { raw: true });
        if (!user) {
            return res.status(404).json({ success: false, message: "User not found" });
        }

        if (!name || !name.trim()) {
            return res.status(400).json({ success: false, message: "Name is required" });
        }

        if (!email || !email.trim()) {
            return res.status(400).json({ success: false, message: "Email is required" });
        }

        const cleanEmail = email.trim().toLowerCase();

        const conflict = await User.findOne({
            where: {
                email: cleanEmail,
                id: { [Op.ne]: Number(id) }
            },
            attributes: ["id"],
            raw: true
        });

        if (conflict) {
            return res.status(400).json({ success: false, message: "This email address is already in use by another user" });
        }

        const isSelf = Boolean(
            currentUser && (
                Number(id) === Number(currentUser.id) ||
                (currentUser.email && user.email && currentUser.email.toLowerCase() === user.email.toLowerCase())
            )
        );

        if (isSelf && role !== undefined) {
            const requestedRole = String(role).trim().toLowerCase();
            const currentRole = String(user.role || "").trim().toLowerCase();
            if (requestedRole !== currentRole) {
                return res.status(400).json({ success: false, message: "You cannot change your own role." });
            }
        }

        if (isSelf && status !== undefined && String(status).toLowerCase() === "inactive") {
            return res.status(400).json({ success: false, message: "You cannot block or deactivate your own administrator account." });
        }

        const updatePayload = {
            name: name.trim(),
            email: cleanEmail,
            updatedDateTime: new Date()
        };

        if (mobile !== undefined) updatePayload.mobile = String(mobile).trim();
        if (!isSelf && role !== undefined) {
            updatePayload.role = String(role).trim().toLowerCase() === "admin" ? "admin" : "Accountant";
        }
        if (!isSelf && status !== undefined) {
            updatePayload.status = String(status).toLowerCase() === "inactive" ? "inactive" : "active";
        }
        const effectiveRole = updatePayload.role || user.role;
        if (String(effectiveRole || "").toLowerCase() === "admin") {
            updatePayload.allowed_pages = null;
        } else if (allowed_pages !== undefined) {
            updatePayload.allowed_pages = Array.isArray(allowed_pages)
                ? JSON.stringify(allowed_pages.map((p) => String(p).trim()).filter(Boolean))
                : null;
        }

        await User.update(updatePayload, { where: { id } });

        const updated = await User.findByPk(id, {
            attributes: [
                "id",
                "name",
                "email",
                "mobile",
                "role",
                "status",
                "allowed_pages",
                "createdDateTime",
                "updatedDateTime"
            ],
            raw: true
        });

        return res.json({
            success: true,
            message: "User updated successfully",
            user: updated,
            isSelf
        });
    } catch (error) {
        console.error("Edit user error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to update user account"
        });
    }
});

// 4. Reset user password (ADMIN ONLY)
router.put("/:id/reset-password", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const { newPassword } = req.body || {};
        const adminUser = req.user;

        if (!newPassword || newPassword.length < 4) {
            return res.status(400).json({
                success: false,
                message: "New password must be at least 4 characters long"
            });
        }

        const user = await User.findByPk(id, {
            attributes: ["id", "name", "email", "role"],
            raw: true
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const hashedPassword = await bcrypt.hash(String(newPassword).trim(), 10);
        await User.update({
            password: hashedPassword,
            updatedDateTime: new Date()
        }, { where: { id } });

        try {
            await createNotification({
                title: `Password Reset: ${user.name}`,
                body: `Password for ${user.name} (${user.email}) was reset by ${adminUser?.name || "Administrator"}.`,
                type: "system",
                severity: "info",
                link: "/users"
            });
        } catch (notifErr) {
            console.error("Admin reset password notification notice:", notifErr.message);
        }

        return res.json({
            success: true,
            message: `Password reset successfully for user: ${user.name}`
        });
    } catch (error) {
        console.error("Reset user password error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to reset user password"
        });
    }
});

// 5. Toggle user block / active status (ADMIN ONLY)
router.put("/:id/toggle-block", authMiddleware, adminOnly, async (req, res) => {
    try {
        const { id } = req.params;
        const adminUser = req.user;

        if (adminUser && Number(id) === Number(adminUser.id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot block your own administrator account"
            });
        }

        const user = await User.findByPk(id, { raw: true });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const currentStatus = (user.status || "active").toLowerCase();
        const isBlocked = ["blocked", "deactive", "inactive"].includes(currentStatus);
        const nextStatus = isBlocked ? "active" : "inactive";

        await User.update({
            status: nextStatus,
            updatedDateTime: new Date()
        }, { where: { id } });

        try {
            await createNotification({
                title: `User ${nextStatus === "inactive" ? "Account Suspended" : "Account Reactivated"}: ${user.name}`,
                body: `Account for ${user.name} (${user.email || user.userName}) was ${nextStatus === "inactive" ? "deactivated" : "activated"} by ${adminUser?.name || "Administrator"}.`,
                type: "system",
                severity: nextStatus === "inactive" ? "warning" : "info",
                link: "/users"
            });
        } catch (notifErr) {
            console.error("Toggle block notification notice:", notifErr.message);
        }

        return res.json({
            success: true,
            message: nextStatus === "inactive"
                ? `User "${user.name}" has been deactivated`
                : `User "${user.name}" has been activated`,
            newStatus: nextStatus
        });
    } catch (error) {
        console.error("Toggle user block error:", error);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to change user status"
        });
    }
});

module.exports = router;
