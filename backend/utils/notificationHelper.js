/**
 * ============================================================================
 * NOTIFICATION HELPER (backend/utils/notificationHelper.js)
 * ============================================================================
 */

const { Op } = require("sequelize");
const Notification = require("../models/Notification");
const User = require("../models/User");

async function createNotification({
    userId = null,
    title,
    body,
    type = "system",
    severity = "info",
    link = null
}) {
    try {
        if (!title || !body) return null;
        const now = new Date();
        const created = await Notification.create({
            userId,
            title: title.trim(),
            body: body.trim(),
            type,
            severity,
            link,
            isRead: false,
            createdAt: now,
            updatedAt: now
        });
        return created.get({ plain: true });
    } catch (error) {
        console.error("Failed to insert notification:", error.message);
        return null;
    }
}

async function notifyAdmins({
    title,
    body,
    type = "voucher",
    severity = "info",
    link = null
}) {
    try {
        if (!title || !body) return [];

        const admins = await User.findAll({
            where: {
                status: "active",
                role: { [Op.in]: ["admin", "Admin", "ADMIN"] }
            },
            attributes: ["id", "name", "email"],
            raw: true
        });

        if (!admins || admins.length === 0) {
            const fallback = await createNotification({
                userId: null,
                title,
                body,
                type,
                severity,
                link
            });
            return fallback ? [fallback] : [];
        }

        const createdList = [];
        for (const admin of admins) {
            const res = await createNotification({
                userId: admin.id,
                title,
                body,
                type,
                severity,
                link
            });
            if (res) createdList.push(res);
        }
        return createdList;
    } catch (error) {
        console.error("Failed to notify admins:", error.message);
        return [];
    }
}

module.exports = {
    createNotification,
    notifyAdmins
};
