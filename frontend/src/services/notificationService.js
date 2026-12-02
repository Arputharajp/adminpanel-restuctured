import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// List notifications with filters and pagination
const GetNotifications = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "notifications/list", {
            params,
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Notifications retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetNotifications Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch notifications. Please try again."
        };
    }
};

// Fetch live unread count
const GetUnreadCount = async () => {
    try {
        const response = await axios.get(config.apiUrl + "notifications/unread-count", {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Unread count retrieved",
            ...response.data
        };
    } catch (error) {
        console.error("GetUnreadCount Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch unread count. Please try again."
        };
    }
};

// Mark single notification as read
const MarkAsRead = async (id) => {
    try {
        const response = await axios.put(config.apiUrl + `notifications/${id}/read`, {}, {
            headers: getAuthHeaders()
        });
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("notification-read", { detail: { id } }));
        }
        return {
            status: response.status,
            message: response.data.message || "Notification marked as read",
            ...response.data
        };
    } catch (error) {
        console.error("MarkAsRead Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to mark notification as read."
        };
    }
};

// Mark all notifications as read
const MarkAllAsRead = async () => {
    try {
        const response = await axios.put(config.apiUrl + "notifications/mark-all-read", {}, {
            headers: getAuthHeaders()
        });
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("notifications-cleared"));
        }
        return {
            status: response.status,
            message: response.data.message || "All notifications marked as read",
            ...response.data
        };
    } catch (error) {
        console.error("MarkAllAsRead Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to mark all notifications as read."
        };
    }
};

// Delete a notification
const DeleteNotification = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `notifications/delete/${id}`, {
            headers: getAuthHeaders()
        });
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("notification-deleted", { detail: { id } }));
        }
        return {
            status: response.status,
            message: response.data.message || "Notification deleted",
            ...response.data
        };
    } catch (error) {
        console.error("DeleteNotification Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete notification."
        };
    }
};

export const notificationService = {
    getNotifications: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.unreadOnly !== undefined) query.append("unreadOnly", params.unreadOnly);
        if (params.type && params.type !== "all") query.append("type", params.type);
        if (params.search) query.append("search", params.search.trim());

        const url = config.apiUrl + `notifications/list${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await axios.get(url, { headers: getAuthHeaders() });
        return res.data;
    },
    getUnreadCount: async () => {
        const res = await axios.get(config.apiUrl + "notifications/unread-count", { headers: getAuthHeaders() });
        return res.data;
    },
    markAsRead: async (id) => {
        const res = await axios.put(config.apiUrl + `notifications/${id}/read`, {}, { headers: getAuthHeaders() });
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("notification-read", { detail: { id } }));
        }
        return res.data;
    },
    markAllAsRead: async () => {
        const res = await axios.put(config.apiUrl + "notifications/mark-all-read", {}, { headers: getAuthHeaders() });
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("notifications-cleared"));
        }
        return res.data;
    },
    deleteNotification: async (id) => {
        const res = await axios.delete(config.apiUrl + `notifications/delete/${id}`, { headers: getAuthHeaders() });
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("notification-deleted", { detail: { id } }));
        }
        return res.data;
    },
    clearAllRead: async () => {
        const res = await axios.delete(config.apiUrl + "notifications/clear-read", { headers: getAuthHeaders() });
        if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("notifications-cleared"));
        }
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
