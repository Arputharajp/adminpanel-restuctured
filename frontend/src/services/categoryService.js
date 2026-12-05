import api, { safeApiRequest } from "./api";

const GetCategories = (params = {}) =>
    safeApiRequest(() => api.get("/categories/list", { params }), "Unable to fetch categories. Please try again.");

const GetCategoryById = (id) =>
    safeApiRequest(() => api.get(`/categories/${id}`), "Unable to fetch category. Please try again.");

const CreateCategory = (data) =>
    safeApiRequest(() => api.post("/categories/add", data), "Unable to create category. Please try again.");

const UpdateCategory = (id, data) =>
    safeApiRequest(() => api.put(`/categories/update/${id}`, data), "Unable to update category. Please try again.");

const DeleteCategory = (id) =>
    safeApiRequest(() => api.delete(`/categories/delete/${id}`), "Unable to delete category. Please try again.");

export const categoryService = {
    list: async (params = {}) => (await api.get("/categories/list", { params })).data,
    get: async (id) => (await api.get(`/categories/${id}`)).data,
    create: async (data) => (await api.post("/categories/add", data)).data,
    update: async (id, data) => (await api.put(`/categories/update/${id}`, data)).data,
    delete: async (id) => (await api.delete(`/categories/delete/${id}`)).data
};

export {
    GetCategories,
    GetCategoryById,
    CreateCategory,
    UpdateCategory,
    DeleteCategory
};

export default categoryService;
