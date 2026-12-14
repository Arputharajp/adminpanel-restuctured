import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

/**
 * Get all categories
 */
const GetCategories = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}categories/list`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Get category by ID
 */
const GetCategoryById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}categories/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Create category
 */
const CreateCategory = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}categories/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Update category
 */
const UpdateCategory = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}categories/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Delete category
 */
const DeleteCategory = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}categories/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Category service
 */
export const categoryService = {
    list: GetCategories,
    get: GetCategoryById,
    create: CreateCategory,
    update: UpdateCategory,
    delete: DeleteCategory,
};

export {
    GetCategories,
    GetCategoryById,
    CreateCategory,
    UpdateCategory,
    DeleteCategory,
};

export default categoryService;
