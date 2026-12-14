import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

/**
 * Get all items
 */
const GetItems = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}items/list`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Get item by ID
 */
const GetItemById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}items/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Create item
 */
const CreateItem = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}items/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Update item
 */
const UpdateItem = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}items/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Delete item
 */
const DeleteItem = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}items/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Item service
 */
export const itemService = {
    list: GetItems,
    get: GetItemById,
    create: CreateItem,
    update: UpdateItem,
    delete: DeleteItem,
};

export {
    GetItems,
    GetItemById,
    CreateItem,
    UpdateItem,
    DeleteItem,
};

export default itemService;
