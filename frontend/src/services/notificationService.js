/**
 * ============================================================================
 * NOTIFICATION API SERVICE (frontend/src/services/notificationService.js)
 * ============================================================================
 * 
 * Direct API client for real system notifications:
 *   - Fetches live notifications from MySQL database
 *   - Tracks unread counts and read/unread statuses
 *   - Syncs mark-as-read across all tabs and components
 * ============================================================================
 */

import api from "./api";

export const notificationService = {
  // 1. List notifications with filters (unreadOnly, type, page, pageSize, search)
  getNotifications: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.page !== undefined) query.append("page", params.page);
    if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
    if (params.unreadOnly !== undefined) query.append("unreadOnly", params.unreadOnly);
    if (params.type && params.type !== "all") query.append("type", params.type);
    if (params.search) query.append("search", params.search.trim());

    const url = `/notifications${query.toString() ? `?${query.toString()}` : ""}`;
    const res = await api.get(url);
    return res.data;
  },

  // 2. Fetch live unread count
  getUnreadCount: async () => {
    const res = await api.get("/notifications/unread-count");
    return res.data;
  },

  // 3. Mark single notification as read
  markAsRead: async (id) => {
    const res = await api.put(`/notifications/${id}/read`);
    // Broadcast event for live header badge sync
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("notification-read", { detail: { id } }));
    }
    return res.data;
  },

  // 4. Mark all notifications as read
  markAllAsRead: async () => {
    const res = await api.put("/notifications/mark-all-read");
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("notifications-cleared"));
    }
    return res.data;
  },

  // 5. Delete a notification
  deleteNotification: async (id) => {
    const res = await api.delete(`/notifications/${id}`);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("notification-deleted", { detail: { id } }));
    }
    return res.data;
  },

  // 6. Clear all read notifications
  clearAllRead: async () => {
    const res = await api.delete("/notifications/clear-read");
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("notifications-cleared"));
    }
    return res.data;
  }
};

export default notificationService;

