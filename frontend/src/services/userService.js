/**
 * ============================================================================
 * USER MANAGEMENT API SERVICE (frontend/src/services/userService.js)
 * ============================================================================
 * 
 * Client service interacting with /api/users endpoints:
 *   - getUsers(params)
 *   - addUser(userData)
 *   - editUser(id, userData)
 *   - resetUserPassword(id, newPassword)
 *   - toggleUserBlock(id)
 * ============================================================================
 */

import api from "./api";
import authService from "./authService";

export const userService = {
    // 1. Fetch users with backend search, role, status filters, and pagination
    getUsers: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.role && params.role !== "all") query.append("role", params.role);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = `/users${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await api.get(url);
        return res.data;
    },

    // 2. Add new user
    addUser: async (userData) => {
        const res = await api.post("/users", userData);
        return res.data;
    },

    // 3. Edit existing user (automatically synchronizes auth session if self is modified)
    editUser: async (id, userData) => {
        const res = await api.put(`/users/${id}`, userData);
        if (res.data?.success && res.data.user && authService.isSelf(id)) {
            authService.setCurrentUser(res.data.user);
        }
        return res.data;
    },

    // 4. Admin reset password
    resetUserPassword: async (id, newPassword) => {
        const res = await api.put(`/users/${id}/reset-password`, { newPassword });
        return res.data;
    },

    // 5. Toggle block / unblock status
    toggleUserBlock: async (id) => {
        const res = await api.put(`/users/${id}/toggle-block`, {});
        return res.data;
    },
};

export default userService;
