/**
 * ============================================================================
 * NOTIFICATION ROUTES (backend/routes/notificationRoutes.js)
 * ============================================================================
 */

const express = require("express");
const { Op } = require("sequelize");
const Notification = require("../models/Notification");
const authMiddleware = require("../middleware/authMiddleware");
const { validId } = require("../utils/routeHelper");

const router = express.Router();

function formatRelativeTime(date) {
    if (!date) return "Recently";
    const now = new Date();
    const diffMs = now - new Date(date);
    const diffSec = Math.floor(diffMs / 1000);
    if (diffSec < 45) return "Just now";
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHours = Math.floor(diffMin / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short"
    });
}

function userScope(userId) {
    return { [Op.or]: [{ userId: null }, { userId }] };
}

// GET /api/notifications/list
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const userId = req.user?.id || null;
        const params = req.query;

        const conditions = [userScope(userId)];

        if (params.unreadOnly === "true" || params.unreadOnly === true) {
            conditions.push({ isRead: false });
        }

        if (params.type && params.type !== "all") {
            conditions.push({ type: params.type });
        }

        if (params.search && params.search.trim()) {
            const s = `%${params.search.trim()}%`;
            conditions.push({
                [Op.or]: [{ title: { [Op.like]: s } }, { body: { [Op.like]: s } }]
            });
        }

        const [rows, unreadCount] = await Promise.all([
            Notification.findAll({
                where: { [Op.and]: conditions },
                order: [["createdAt", "DESC"]],
                raw: true
            }),
            Notification.count({
                where: {
                    [Op.and]: [userScope(userId), { isRead: false }]
                }
            })
        ]);

        const mapped = rows.map((r) => ({
            id: r.id,
            userId: r.userId,
            title: r.title,
            body: r.body,
            type: r.type,
            severity: r.severity,
            link: r.link,
            unread: !r.isRead,
            isRead: Boolean(r.isRead),
            createdAt: r.createdAt,
            time: formatRelativeTime(r.createdAt)
        }));

        const page = Math.max(1, parseInt(params.page, 10) || 1);
        const pageSize = Math.max(1, parseInt(params.pageSize, 10) || 20);
        const total = mapped.length;
        const totalPages = Math.ceil(total / pageSize) || 1;
        const paginatedData = mapped.slice((page - 1) * pageSize, page * pageSize);

        return res.status(200).json({
            success: true,
            total,
            unreadCount: Number(unreadCount || 0),
            page,
            pageSize,
            totalPages,
            data: paginatedData
        });
    } catch (error) {
        console.error("List notifications error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve notifications"
        });
    }
});

// GET /api/notifications/unread-count
router.get("/unread-count", authMiddleware, async (req, res) => {
    try {
        const userId = req.user?.id || null;
        const unreadCount = await Notification.count({
            where: { [Op.and]: [userScope(userId), { isRead: false }] }
        });
        return res.status(200).json({
            success: true,
            unreadCount: Number(unreadCount || 0)
        });
    } catch (error) {
        console.error("Get unread count error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve unread notification count"
        });
    }
});

// PUT /api/notifications/mark-all-read
router.put("/mark-all-read", authMiddleware, async (req, res) => {
    try {
        const userId = req.user?.id || null;
        await Notification.update(
            { isRead: true, updatedAt: new Date() },
            { where: { [Op.and]: [userScope(userId), { isRead: false }] } }
        );
        return res.status(200).json({
            success: true,
            message: "All notifications marked as read"
        });
    } catch (error) {
        console.error("Mark all notifications read error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to mark notifications as read"
        });
    }
});

// DELETE /api/notifications/clear-read
router.delete("/clear-read", authMiddleware, async (req, res) => {
    try {
        const userId = req.user?.id || null;
        await Notification.destroy({
            where: { [Op.and]: [userScope(userId), { isRead: true }] }
        });
        return res.status(200).json({
            success: true,
            message: "All read notifications cleared"
        });
    } catch (error) {
        console.error("Clear read notifications error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to clear read notifications"
        });
    }
});

// PUT /api/notifications/:id/read
router.put("/:id/read", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid notification ID" });
        }
        const userId = req.user?.id || null;
        await Notification.update(
            { isRead: true, updatedAt: new Date() },
            { where: { [Op.and]: [{ id }, userScope(userId)] } }
        );
        return res.status(200).json({
            success: true,
            message: "Notification marked as read"
        });
    } catch (error) {
        console.error("Mark notification read error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to update notification"
        });
    }
});

// DELETE /api/notifications/delete/:id
router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid notification ID" });
        }
        const userId = req.user?.id || null;
        await Notification.destroy({
            where: { [Op.and]: [{ id }, userScope(userId)] }
        });
        return res.status(200).json({
            success: true,
            message: "Notification removed"
        });
    } catch (error) {
        console.error("Delete notification error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to remove notification"
        });
    }
});

module.exports = router;
