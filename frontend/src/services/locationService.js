import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

// Get Location List
const GetLocations = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}locations/list`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

// Create Location
const CreateLocation = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}locations/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

// Update Location
const UpdateLocation = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}locations/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

// Delete Location
const DeleteLocation = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}locations/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

// Export Service
export const locationService = {
    list: GetLocations,
    create: CreateLocation,
    update: UpdateLocation,
    delete: DeleteLocation,
};

export {
    GetLocations,
    CreateLocation,
    UpdateLocation,
    DeleteLocation,
};

export default locationService;
