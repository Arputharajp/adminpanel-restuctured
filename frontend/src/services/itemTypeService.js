import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

/**
 * Get all item types
 */
const GetItemTypes = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}item-types/list`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Get item type by ID
 */
const GetItemTypeById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}item-types/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Create item type
 */
const CreateItemType = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}item-types/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Update item type
 */
const UpdateItemType = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}item-types/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Delete item type
 */
const DeleteItemType = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}item-types/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

/**
 * Item Type Service
 */
export const itemTypeService = {
    list: GetItemTypes,
    get: GetItemTypeById,
    create: CreateItemType,
    update: UpdateItemType,
    delete: DeleteItemType,
};

export {
    GetItemTypes,
    GetItemTypeById,
    CreateItemType,
    UpdateItemType,
    DeleteItemType,
};

export default itemTypeService;
