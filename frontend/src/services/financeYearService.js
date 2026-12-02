import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// Fetch financial years with search, filters, pagination
const GetFinanceYears = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "finance-years/list", {
            params,
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Financial years retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetFinanceYears Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch financial years. Please try again."
        };
    }
};

// Get single financial year
const GetFinanceYearById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `finance-years/${id}`, {
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Financial year retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetFinanceYearById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch financial year. Please try again."
        };
    }
};

// Create a new financial year
const CreateFinanceYear = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "finance-years/add", data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Financial year created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateFinanceYear Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create financial year. Please try again."
        };
    }
};

// Update an existing financial year
const UpdateFinanceYear = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `finance-years/update/${id}`, data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Financial year updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateFinanceYear Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update financial year. Please try again."
        };
    }
};

// Delete financial year
const DeleteFinanceYear = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `finance-years/delete/${id}`, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Financial year deleted successfully",
            ...response.data
        };
    } catch (error) {
        console.error("DeleteFinanceYear Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete financial year. Please try again."
        };
    }
};

export const financeYearService = {
    getFinanceYears: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.closed && params.closed !== "all") query.append("closed", params.closed);
        if (params.all) query.append("all", params.all);

        const url = config.apiUrl + `finance-years/list${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await axios.get(url, { headers: getAuthHeaders() });
        return res.data;
    },
    getFinanceYearById: async (id) => {
        const res = await axios.get(config.apiUrl + `finance-years/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    createFinanceYear: async (data) => {
        const res = await axios.post(config.apiUrl + "finance-years/add", data, { headers: getAuthHeaders() });
        return res.data;
    },
    updateFinanceYear: async (id, data) => {
        const res = await axios.put(config.apiUrl + `finance-years/update/${id}`, data, { headers: getAuthHeaders() });
        return res.data;
    },
    setCurrentYear: async (id) => {
        const res = await axios.put(config.apiUrl + `finance-years/${id}/current`, {}, { headers: getAuthHeaders() });
        return res.data;
    },
    toggleClosed: async (id) => {
        const res = await axios.put(config.apiUrl + `finance-years/${id}/toggle-closed`, {}, { headers: getAuthHeaders() });
        return res.data;
    },
    deleteFinanceYear: async (id) => {
        const res = await axios.delete(config.apiUrl + `finance-years/delete/${id}`, { headers: getAuthHeaders() });
        return res.data;
    }
};

export {
    GetFinanceYears,
    GetFinanceYearById,
    CreateFinanceYear,
    UpdateFinanceYear,
    DeleteFinanceYear
};

export default financeYearService;
