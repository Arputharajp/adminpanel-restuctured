import api, { safeApiRequest } from "./api";
import authService from "./authService";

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

const GetUsers = (params = {}) =>
    safeApiRequest(() => api.get("/users/list", { params }), "Unable to fetch users. Please try again.");

const CreateUser = (userData) =>
    safeApiRequest(() => api.post("/users/add", userData), "Unable to create user. Please try again.");

const UpdateUser = (id, userData) =>
    safeApiRequest(async () => {
        const res = await api.put(`/users/update/${id}`, userData);
        if (res.data?.success && res.data.user && authService.isSelf(id)) {
            authService.setCurrentUser(res.data.user);
        }
        return res;
    }, "Unable to update user. Please try again.");

const ResetUserPassword = (id, newPassword) =>
    safeApiRequest(() => api.put(`/users/${id}/reset-password`, { newPassword }), "Unable to reset password. Please try again.");

const ToggleUserBlock = (id) =>
    safeApiRequest(() => api.put(`/users/${id}/toggle-block`, {}), "Unable to update user status. Please try again.");

export const userService = {
    getUsers: async (params = {}) => (await api.get("/users/list", { params: cleanParams(params) })).data,
    addUser: async (userData) => (await api.post("/users/add", userData)).data,
    editUser: async (id, userData) => {
        const res = await api.put(`/users/update/${id}`, userData);
        if (res.data?.success && res.data.user && authService.isSelf(id)) {
            authService.setCurrentUser(res.data.user);
        }
        return res.data;
    },
    resetUserPassword: async (id, newPassword) => (await api.put(`/users/${id}/reset-password`, { newPassword })).data,
    toggleUserBlock: async (id) => (await api.put(`/users/${id}/toggle-block`, {})).data
};

export {
    GetUsers,
    CreateUser,
    UpdateUser,
    ResetUserPassword,
    ToggleUserBlock
};

export default userService;
