import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// Get all categories with optional filters and pagination
const GetCategories = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "categories/list", {
            params,
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Categories retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetCategories Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch categories. Please try again."
        };
    }
};

// Get single category by ID
const GetCategoryById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `categories/${id}`, {
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Category retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetCategoryById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch category. Please try again."
        };
    }
};

// Create a new category
const CreateCategory = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "categories/add", data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Category created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateCategory Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create category. Please try again."
        };
    }
};

// Update an existing category
const UpdateCategory = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `categories/update/${id}`, data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Category updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateCategory Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update category. Please try again."
        };
    }
};

// Delete a category
const DeleteCategory = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `categories/delete/${id}`, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Category deleted successfully",
            ...response.data
        };
    } catch (error) {
        console.error("DeleteCategory Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete category. Please try again."
        };
    }
};

export const categoryService = {
    list: async (params = {}) => {
        const response = await axios.get(config.apiUrl + "categories/list", {
            params,
            headers: getAuthHeaders()
        });
        return response.data;
    },
    get: async (id) => {
        const response = await axios.get(config.apiUrl + `categories/${id}`, {
            headers: getAuthHeaders()
        });
        return response.data;
    },
    create: async (data) => {
        const response = await axios.post(config.apiUrl + "categories/add", data, {
            headers: getAuthHeaders()
        });
        return response.data;
    },
    update: async (id, data) => {
        const response = await axios.put(config.apiUrl + `categories/update/${id}`, data, {
            headers: getAuthHeaders()
        });
        return response.data;
    },
    delete: async (id) => {
        const response = await axios.delete(config.apiUrl + `categories/delete/${id}`, {
            headers: getAuthHeaders()
        });
        return response.data;
    }
};

export {
    GetCategories,
    GetCategoryById,
    CreateCategory,
    UpdateCategory,
    DeleteCategory
};

export default categoryService;
