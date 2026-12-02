/**
 * ============================================================================
 * NOTIFICATION ROUTES (backend/routes/notificationRoutes.js)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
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

// GET /api/notifications/list
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const userId = req.user?.id || null;
        const params = req.query;
        let query = "SELECT * FROM notification WHERE (userId IS NULL OR userId = ?)";
        const queryParams = [userId];

        if (params.unreadOnly === "true" || params.unreadOnly === true) {
            query += " AND isRead = 0";
        }

        if (params.type && params.type !== "all") {
            query += " AND type = ?";
            queryParams.push(params.type);
        }

        if (params.search && params.search.trim()) {
            query += " AND (title LIKE ? OR body LIKE ?)";
            const s = `%${params.search.trim()}%`;
            queryParams.push(s, s);
        }

        query += " ORDER BY createdAt DESC";

        const [rows] = await sequelize.query(query, { replacements: queryParams });

        const [[{ unreadCount }]] = await sequelize.query(
            "SELECT COUNT(*) as unreadCount FROM notification WHERE (userId IS NULL OR userId = ?) AND isRead = 0",
            { replacements: [userId] }
        );

        const mapped = rows.map((r) => ({
            id: r.id,
            userId: r.userId,
            title: r.title,
            body: r.body,
            type: r.type,
            severity: r.severity,
            link: r.link,
            unread: r.isRead === 0,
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
        const [[{ unreadCount }]] = await sequelize.query(
            "SELECT COUNT(*) as unreadCount FROM notification WHERE (userId IS NULL OR userId = ?) AND isRead = 0",
            { replacements: [userId] }
        );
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
        await sequelize.query(
            "UPDATE notification SET isRead = 1, updatedAt = NOW() WHERE (userId IS NULL OR userId = ?) AND isRead = 0",
            { replacements: [userId] }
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
        await sequelize.query(
            "DELETE FROM notification WHERE (userId IS NULL OR userId = ?) AND isRead = 1",
            { replacements: [userId] }
        );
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
        const userId = req.user?.id || null;
        await sequelize.query(
            "UPDATE notification SET isRead = 1, updatedAt = NOW() WHERE id = ? AND (userId IS NULL OR userId = ?)",
            { replacements: [id, userId] }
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
        await sequelize.query(
            "DELETE FROM notification WHERE id = ? AND (userId IS NULL OR userId = ?)",
            { replacements: [id, userId] }
        );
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
