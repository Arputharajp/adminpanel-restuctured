import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// Fetch list of websites with metrics and filters
const GetWebsites = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "websites/list", {
            params,
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Websites retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetWebsites Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch websites. Please try again."
        };
    }
};

// Fetch single website by ID
const GetWebsiteById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `websites/${id}`, {
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Website retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetWebsiteById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch website. Please try again."
        };
    }
};

// Create new website
const CreateWebsite = async (payload) => {
    try {
        const response = await axios.post(config.apiUrl + "websites/add", payload, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Website created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateWebsite Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create website. Please try again."
        };
    }
};

// Update existing website
const UpdateWebsite = async (id, payload) => {
    try {
        const response = await axios.put(config.apiUrl + `websites/update/${id}`, payload, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Website updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateWebsite Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update website. Please try again."
        };
    }
};

// Fetch content sections & key-value pairs for a website
const GetWebsiteContent = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `websites/${id}/content`, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Website content retrieved",
            ...response.data
        };
    } catch (error) {
        console.error("GetWebsiteContent Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch website content. Please try again."
        };
    }
};

export const websiteService = {
    getWebsites: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.updated_date) query.append("updated_date", params.updated_date);

        const queryString = query.toString();
        const url = config.apiUrl + (queryString ? `websites/list?${queryString}` : "websites/list");
        const response = await axios.get(url, { headers: getAuthHeaders() });
        return response.data;
    },
    getWebsite: async (id) => {
        const response = await axios.get(config.apiUrl + `websites/${id}`, { headers: getAuthHeaders() });
        return response.data;
    },
    createWebsite: async (payload) => {
        const response = await axios.post(config.apiUrl + "websites/add", payload, { headers: getAuthHeaders() });
        return response.data;
    },
    updateWebsite: async (id, payload) => {
        const response = await axios.put(config.apiUrl + `websites/update/${id}`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    getWebsiteContent: async (id) => {
        const response = await axios.get(config.apiUrl + `websites/${id}/content`, { headers: getAuthHeaders() });
        return response.data;
    },
    saveWebsiteSection: async (id, payload) => {
        const response = await axios.post(config.apiUrl + `websites/${id}/content`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    updateContentEntry: async (id, configId, payload) => {
        const response = await axios.put(config.apiUrl + `websites/${id}/content/${configId}`, payload, { headers: getAuthHeaders() });
        return response.data;
    },
    uploadLogo: async (file) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("location", "Logo");
        formData.append("compress", "true");

        const response = await axios.post(config.apiUrl + "upload", formData, {
            headers: {
                ...getAuthHeaders(),
                "Content-Type": "multipart/form-data"
            }
        });
        return response.data;
    }
};

export {
    GetWebsites,
    GetWebsiteById,
    CreateWebsite,
    UpdateWebsite,
    GetWebsiteContent
};

export default websiteService;
