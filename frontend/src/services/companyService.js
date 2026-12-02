import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// Fetch companies with search, status filter, and pagination
const GetCompanies = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "companies/list", {
            params,
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Companies retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetCompanies Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch companies. Please try again."
        };
    }
};

// Get single company details
const GetCompanyById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `companies/${id}`, {
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Company retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetCompanyById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch company. Please try again."
        };
    }
};

// Create a new company
const CreateCompany = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "companies/add", data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Company created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateCompany Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create company. Please try again."
        };
    }
};

// Update an existing company
const UpdateCompany = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `companies/update/${id}`, data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Company updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateCompany Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update company. Please try again."
        };
    }
};

// Delete a company
const DeleteCompany = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `companies/delete/${id}`, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Company deleted successfully",
            ...response.data
        };
    } catch (error) {
        console.error("DeleteCompany Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete company. Please try again."
        };
    }
};

// Get list of admin users for dropdown
const GetAdminUsers = async () => {
    try {
        const response = await axios.get(config.apiUrl + "companies/admin-users", {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Admin users retrieved successfully",
            ...response.data
        };
    } catch (error) {
        console.error("GetAdminUsers Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch admin users. Please try again."
        };
    }
};

// Upload company logo to Cloudflare R2
const UploadCompanyLogo = async (file, compress = true) => {
    try {
        const body = new FormData();
        body.append("logo", file);
        body.append("compress", String(compress !== false));
        const response = await axios.post(
            config.apiUrl + `companies/upload-logo?compress=${compress !== false}`,
            body,
            {
                headers: { ...getAuthHeaders(), "Content-Type": "multipart/form-data" },
                timeout: 60000
            }
        );

        return {
            status: response.status,
            message: response.data.message || "Logo uploaded successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UploadCompanyLogo Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to upload company logo. Please try again."
        };
    }
};

export const companyService = {
    getCompanies: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = config.apiUrl + `companies/list${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await axios.get(url, { headers: getAuthHeaders() });
        return res.data;
    },
    getCompanyById: async (id) => {
        const res = await axios.get(config.apiUrl + `companies/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    createCompany: async (data) => {
        const res = await axios.post(config.apiUrl + "companies/add", data, { headers: getAuthHeaders() });
        return res.data;
    },
    updateCompany: async (id, data) => {
        const res = await axios.put(config.apiUrl + `companies/update/${id}`, data, { headers: getAuthHeaders() });
        return res.data;
    },
    deleteCompany: async (id) => {
        const res = await axios.delete(config.apiUrl + `companies/delete/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    getAdminUsers: async () => {
        const res = await axios.get(config.apiUrl + "companies/admin-users", { headers: getAuthHeaders() });
        return res.data;
    },
    uploadLogo: async (file, compress = true) => {
        const body = new FormData();
        body.append("logo", file);
        body.append("compress", String(compress !== false));
        const res = await axios.post(config.apiUrl + `companies/upload-logo?compress=${compress !== false}`, body, {
            headers: { ...getAuthHeaders(), "Content-Type": "multipart/form-data" },
            timeout: 60000
        });
        return res.data;
    }
};

export {
    GetCompanies,
    GetCompanyById,
    CreateCompany,
    UpdateCompany,
    DeleteCompany,
    GetAdminUsers,
    UploadCompanyLogo
};

export default companyService;
