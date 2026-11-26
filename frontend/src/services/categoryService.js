import api from "./api";

export const categoryService = {
    /**
     * Get all categories with optional search, status filtering, and pagination
     */
    list: async (params = {}) => {
        const response = await api.get("/categories", { params });
        return response.data;
    },

    /**
     * Get single category by ID
     */
    get: async (id) => {
        const response = await api.get(`/categories/${id}`);
        return response.data;
    },

    /**
     * Create a new category
     */
    create: async (data) => {
        const response = await api.post("/categories", data);
        return response.data;
    },

    /**
     * Update an existing category
     */
    update: async (id, data) => {
        const response = await api.put(`/categories/${id}`, data);
        return response.data;
    },

    /**
     * Delete a category
     */
    delete: async (id) => {
        const response = await api.delete(`/categories/${id}`);
        return response.data;
    }
};

export default categoryService;
