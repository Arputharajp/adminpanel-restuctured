import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// Get all items/products with optional filters and pagination
const GetItems = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "items/list", {
            params,
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Items retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetItems Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch items. Please try again."
        };
    }
};

// Get single item by ID
const GetItemById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `items/${id}`, {
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Item retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetItemById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch item. Please try again."
        };
    }
};

// Create a new item
const CreateItem = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "items/add", data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Item created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateItem Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create item. Please try again."
        };
    }
};

// Update an item
const UpdateItem = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `items/update/${id}`, data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Item updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateItem Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update item. Please try again."
        };
    }
};

// Delete an item
const DeleteItem = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `items/delete/${id}`, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Item deleted successfully",
            ...response.data
        };
    } catch (error) {
        console.error("DeleteItem Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete item. Please try again."
        };
    }
};

export const itemService = {
    list: async (params = {}) => {
        const response = await axios.get(config.apiUrl + "items/list", {
            params,
            headers: getAuthHeaders()
        });
        return response.data;
    },
    get: async (id) => {
        const response = await axios.get(config.apiUrl + `items/${id}`, {
            headers: getAuthHeaders()
        });
        return response.data;
    },
    create: async (data) => {
        const response = await axios.post(config.apiUrl + "items/add", data, {
            headers: getAuthHeaders()
        });
        return response.data;
    },
    update: async (id, data) => {
        const response = await axios.put(config.apiUrl + `items/update/${id}`, data, {
            headers: getAuthHeaders()
        });
        return response.data;
    },
    delete: async (id) => {
        const response = await axios.delete(config.apiUrl + `items/delete/${id}`, {
            headers: getAuthHeaders()
        });
        return response.data;
    }
};

export {
    GetItems,
    GetItemById,
    CreateItem,
    UpdateItem,
    DeleteItem
};

export default itemService;
