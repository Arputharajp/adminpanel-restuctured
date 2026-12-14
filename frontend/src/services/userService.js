import axios from "axios";
import { JWT_HOST_API } from "../config";
import authService, { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const cleanParams = (params = {}) => {
    const cleaned = {};
    if (params.page !== undefined) cleaned.page = params.page;
    if (params.pageSize !== undefined) cleaned.pageSize = params.pageSize;
    if (params.search) cleaned.search = params.search;
    if (params.role && params.role !== "all") cleaned.role = params.role;
    if (params.status && params.status !== "all") cleaned.status = params.status;
    if (params.all) cleaned.all = params.all;
    return cleaned;
};

const GetUsers = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}users/list`, {
            params: cleanParams(params),
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateUser = async (userData) => {
    try {
        const response = await axios.post(`${API_BASE_URL}users/add`, userData, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateUser = async (id, userData) => {
    try {
        const response = await axios.put(`${API_BASE_URL}users/update/${id}`, userData, {
            headers: getAuthHeaders(),
        });
        if (response.data?.success && response.data.user && authService.isSelf(id)) {
            authService.setCurrentUser(response.data.user);
        }
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const ResetUserPassword = async (id, newPassword) => {
    try {
        const response = await axios.put(`${API_BASE_URL}users/${id}/reset-password`, { newPassword }, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const ToggleUserBlock = async (id) => {
    try {
        const response = await axios.put(`${API_BASE_URL}users/${id}/toggle-block`, {}, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

export const userService = {
    getUsers: GetUsers,
    addUser: CreateUser,
    editUser: UpdateUser,
    resetUserPassword: ResetUserPassword,
    toggleUserBlock: ToggleUserBlock,
};

export {
    GetUsers,
    CreateUser,
    UpdateUser,
    ResetUserPassword,
    ToggleUserBlock,
};

export default userService;
