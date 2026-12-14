import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

// Get Location Types
const GetLocationTypes = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}location-types/list`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

// Create Location Type
const CreateLocationType = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}location-types/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

// Update Location Type
const UpdateLocationType = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}location-types/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

// Delete Location Type
const DeleteLocationType = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}location-types/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

// Export Service
export const locationTypeService = {
    list: GetLocationTypes,
    create: CreateLocationType,
    update: UpdateLocationType,
    delete: DeleteLocationType,
};

export {
    GetLocationTypes,
    CreateLocationType,
    UpdateLocationType,
    DeleteLocationType,
};

export default locationTypeService;
