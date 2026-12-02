import axios from "axios";
import config from "../config";
import authService from "./authService";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// Fetch users with search, role, status filters, and pagination
const GetUsers = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "users/list", {
            params,
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Users retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetUsers Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch users. Please try again."
        };
    }
};

// Add new user
const CreateUser = async (userData) => {
    try {
        const response = await axios.post(config.apiUrl + "users/add", userData, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "User created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateUser Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create user. Please try again."
        };
    }
};

// Edit existing user
const UpdateUser = async (id, userData) => {
    try {
        const response = await axios.put(config.apiUrl + `users/update/${id}`, userData, {
            headers: getAuthHeaders()
        });
        if (response.data?.success && response.data.user && authService.isSelf(id)) {
            authService.setCurrentUser(response.data.user);
        }
        return {
            status: response.status,
            message: response.data.message || "User updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateUser Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update user. Please try again."
        };
    }
};

// Admin reset user password
const ResetUserPassword = async (id, newPassword) => {
    try {
        const response = await axios.put(
            config.apiUrl + `users/${id}/reset-password`,
            { newPassword },
            { headers: getAuthHeaders() }
        );
        return {
            status: response.status,
            message: response.data.message || "Password reset successfully",
            ...response.data
        };
    } catch (error) {
        console.error("ResetUserPassword Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to reset password. Please try again."
        };
    }
};

// Toggle block / unblock status
const ToggleUserBlock = async (id) => {
    try {
        const response = await axios.put(
            config.apiUrl + `users/${id}/toggle-block`,
            {},
            { headers: getAuthHeaders() }
        );
        return {
            status: response.status,
            message: response.data.message || "User status updated",
            ...response.data
        };
    } catch (error) {
        console.error("ToggleUserBlock Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update user status. Please try again."
        };
    }
};

export const userService = {
    getUsers: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.role && params.role !== "all") query.append("role", params.role);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = config.apiUrl + `users/list${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await axios.get(url, { headers: getAuthHeaders() });
        return res.data;
    },
    addUser: async (userData) => {
        const res = await axios.post(config.apiUrl + "users/add", userData, { headers: getAuthHeaders() });
        return res.data;
    },
    editUser: async (id, userData) => {
        const res = await axios.put(config.apiUrl + `users/update/${id}`, userData, { headers: getAuthHeaders() });
        if (res.data?.success && res.data.user && authService.isSelf(id)) {
            authService.setCurrentUser(res.data.user);
        }
        return res.data;
    },
    resetUserPassword: async (id, newPassword) => {
        const res = await axios.put(config.apiUrl + `users/${id}/reset-password`, { newPassword }, { headers: getAuthHeaders() });
        return res.data;
    },
    toggleUserBlock: async (id) => {
        const res = await axios.put(config.apiUrl + `users/${id}/toggle-block`, {}, { headers: getAuthHeaders() });
        return res.data;
    }
};

export {
    GetUsers,
    CreateUser,
    UpdateUser,
    ResetUserPassword,
    ToggleUserBlock
};

export default userService;
