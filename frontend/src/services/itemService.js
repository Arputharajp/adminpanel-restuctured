import api from "./api";

export const itemService = {
    /**
     * Get all items/products with optional search, category filter, status filter, and pagination
     */
    list: async (params = {}) => {
        const response = await api.get("/items", { params });
        return response.data;
    },

    /**
     * Get single item by ID
     */
    get: async (id) => {
        const response = await api.get(`/items/${id}`);
        return response.data;
    },

    /**
     * Create a new item (product)
     */
    create: async (data) => {
        const response = await api.post("/items", data);
        return response.data;
    },

    /**
     * Update an item
     */
    update: async (id, data) => {
        const response = await api.put(`/items/${id}`, data);
        return response.data;
    },

    /**
     * Delete an item
     */
    delete: async (id) => {
        const response = await api.delete(`/items/${id}`);
        return response.data;
    }
};

export default itemService;
