import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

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

const GetNotifications = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}notifications/list`, {
            params: cleanParams(params),
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetUnreadCount = async () => {
    try {
        const response = await axios.get(`${API_BASE_URL}notifications/unread-count`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const MarkAsRead = async (id) => {
    try {
        const response = await axios.put(`${API_BASE_URL}notifications/${id}/read`, {}, {
            headers: getAuthHeaders(),
        });
        emitEvent("notification-read", { id });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const MarkAllAsRead = async () => {
    try {
        const response = await axios.put(`${API_BASE_URL}notifications/mark-all-read`, {}, {
            headers: getAuthHeaders(),
        });
        emitEvent("notifications-cleared");
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteNotification = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}notifications/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        emitEvent("notification-deleted", { id });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const ClearAllRead = async () => {
    try {
        const response = await axios.delete(`${API_BASE_URL}notifications/clear-read`, {
            headers: getAuthHeaders(),
        });
        emitEvent("notifications-cleared");
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

export const notificationService = {
    getNotifications: GetNotifications,
    getUnreadCount: GetUnreadCount,
    markAsRead: MarkAsRead,
    markAllAsRead: MarkAllAsRead,
    deleteNotification: DeleteNotification,
    clearAllRead: ClearAllRead,
};

export {
    GetNotifications,
    GetUnreadCount,
    MarkAsRead,
    MarkAllAsRead,
    DeleteNotification,
};

export default notificationService;
