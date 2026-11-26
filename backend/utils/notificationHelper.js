/**
 * ============================================================================
 * NOTIFICATION HELPER (backend/utils/notificationHelper.js)
 * ============================================================================
 */

import sequelize from "../config/database.js";

export async function createNotification({
    userId = null,
    title,
    body,
    type = "system",
    severity = "info",
    link = null
}) {
    try {
        if (!title || !body) return null;
        const [insertId] = await sequelize.query(
            `INSERT INTO notification (userId, title, body, type, severity, link, isRead, createdAt, updatedAt)
             VALUES (?, ?, ?, ?, ?, ?, 0, NOW(), NOW())`,
            { replacements: [userId, title.trim(), body.trim(), type, severity, link] }
        );
        return {
            id: insertId,
            userId,
            title,
            body,
            type,
            severity,
            link,
            isRead: false,
            createdAt: new Date().toISOString()
        };
    } catch (error) {
        console.error("Failed to insert notification:", error.message);
        return null;
    }
}

export async function notifyAdmins({
    title,
    body,
    type = "voucher",
    severity = "info",
    link = null
}) {
    try {
        if (!title || !body) return [];

        const [admins] = await sequelize.query(
            "SELECT id, name, email FROM user WHERE LOWER(role) = 'admin' AND status = 'active'"
        );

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

export default {
    createNotification,
    notifyAdmins
};
