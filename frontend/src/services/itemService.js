import api, { safeApiRequest } from "./api";

const GetItems = (params = {}) =>
    safeApiRequest(() => api.get("/items/list", { params }), "Unable to fetch items. Please try again.");

const GetItemById = (id) =>
    safeApiRequest(() => api.get(`/items/${id}`), "Unable to fetch item. Please try again.");

const CreateItem = (data) =>
    safeApiRequest(() => api.post("/items/add", data), "Unable to create item. Please try again.");

const UpdateItem = (id, data) =>
    safeApiRequest(() => api.put(`/items/update/${id}`, data), "Unable to update item. Please try again.");

const DeleteItem = (id) =>
    safeApiRequest(() => api.delete(`/items/delete/${id}`), "Unable to delete item. Please try again.");

export const itemService = {
    list: async (params = {}) => (await api.get("/items/list", { params })).data,
    get: async (id) => (await api.get(`/items/${id}`)).data,
    create: async (data) => (await api.post("/items/add", data)).data,
    update: async (id, data) => (await api.put(`/items/update/${id}`, data)).data,
    delete: async (id) => (await api.delete(`/items/delete/${id}`)).data
};

export {
    GetItems,
    GetItemById,
    CreateItem,
    UpdateItem,
    DeleteItem
};

export default itemService;
