import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const cleanParams = (params = {}) => {
    const cleaned = {};
    if (params.search) cleaned.search = params.search;
    if (params.status && params.status !== "all") cleaned.status = params.status;
    if (params.updated_date) cleaned.updated_date = params.updated_date;
    return cleaned;
};

const GetWebsites = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}websites/list`, {
            params: cleanParams(params),
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetWebsiteById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}websites/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateWebsite = async (payload) => {
    try {
        const response = await axios.post(`${API_BASE_URL}websites/add`, payload, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateWebsite = async (id, payload) => {
    try {
        const response = await axios.put(`${API_BASE_URL}websites/update/${id}`, payload, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetWebsiteContent = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}websites/${id}/content`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const SaveWebsiteSection = async (id, payload) => {
    try {
        const response = await axios.post(`${API_BASE_URL}websites/${id}/content`, payload, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateContentEntry = async (id, configId, payload) => {
    try {
        const response = await axios.put(`${API_BASE_URL}websites/${id}/content/${configId}`, payload, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UploadWebsiteLogo = async (file) => {
    try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("location", "Logo");
        formData.append("compress", "true");
        const response = await axios.post(`${API_BASE_URL}websites/upload-logo`, formData, {
            headers: getAuthHeaders(),
            timeout: 60000,
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UploadWebsiteContentImage = async (file) => {
    try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("location", "Website");
        formData.append("compress", "true");
        const response = await axios.post(`${API_BASE_URL}websites/upload-image`, formData, {
            headers: getAuthHeaders(),
            timeout: 60000,
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

export const websiteService = {
    getWebsites: GetWebsites,
    getWebsite: GetWebsiteById,
    createWebsite: CreateWebsite,
    updateWebsite: UpdateWebsite,
    getWebsiteContent: GetWebsiteContent,
    saveWebsiteSection: SaveWebsiteSection,
    updateContentEntry: UpdateContentEntry,
    uploadLogo: UploadWebsiteLogo,
    uploadContentImage: UploadWebsiteContentImage,
};

export {
    GetWebsites,
    GetWebsiteById,
    CreateWebsite,
    UpdateWebsite,
    GetWebsiteContent,
};

export default websiteService;
