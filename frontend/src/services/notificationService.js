import api, { safeApiRequest } from "./api";

const cleanParams = (params = {}) => {
    const cleaned = {};
    if (params.page !== undefined) cleaned.page = params.page;
    if (params.pageSize !== undefined) cleaned.pageSize = params.pageSize;
    if (params.unreadOnly !== undefined) cleaned.unreadOnly = params.unreadOnly;
    if (params.type && params.type !== "all") cleaned.type = params.type;
    if (params.search) cleaned.search = params.search.trim();
    return cleaned;
};

const emitEvent = (name, detail) => {
    if (typeof window !== "undefined") {
        window.dispatchEvent(detail !== undefined ? new CustomEvent(name, { detail }) : new CustomEvent(name));
    }
};

const GetNotifications = (params = {}) =>
    safeApiRequest(() => api.get("/notifications/list", { params }), "Unable to fetch notifications. Please try again.");

const GetUnreadCount = () =>
    safeApiRequest(() => api.get("/notifications/unread-count"), "Unable to fetch unread count. Please try again.");

const MarkAsRead = (id) =>
    safeApiRequest(async () => {
        const res = await api.put(`/notifications/${id}/read`, {});
        emitEvent("notification-read", { id });
        return res;
    }, "Unable to mark notification as read.");

const MarkAllAsRead = () =>
    safeApiRequest(async () => {
        const res = await api.put("/notifications/mark-all-read", {});
        emitEvent("notifications-cleared");
        return res;
    }, "Unable to mark all notifications as read.");

const DeleteNotification = (id) =>
    safeApiRequest(async () => {
        const res = await api.delete(`/notifications/delete/${id}`);
        emitEvent("notification-deleted", { id });
        return res;
    }, "Unable to delete notification.");

export const notificationService = {
    getNotifications: async (params = {}) => (await api.get("/notifications/list", { params: cleanParams(params) })).data,
    getUnreadCount: async () => (await api.get("/notifications/unread-count")).data,
    markAsRead: async (id) => {
        const res = await api.put(`/notifications/${id}/read`, {});
        emitEvent("notification-read", { id });
        return res.data;
    },
    markAllAsRead: async () => {
        const res = await api.put("/notifications/mark-all-read", {});
        emitEvent("notifications-cleared");
        return res.data;
    },
    deleteNotification: async (id) => {
        const res = await api.delete(`/notifications/delete/${id}`);
        emitEvent("notification-deleted", { id });
        return res.data;
    },
    clearAllRead: async () => {
        const res = await api.delete("/notifications/clear-read");
        emitEvent("notifications-cleared");
        return res.data;
    }
};

export {
    GetNotifications,
    GetUnreadCount,
    MarkAsRead,
    MarkAllAsRead,
    DeleteNotification
};

export default notificationService;
