import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

const GetInvestors = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "investors/list", {
            params,
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("GetInvestors Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to fetch investors.",
        };
    }
};

const GetInvestorById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `investors/${id}`, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("GetInvestorById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to fetch investor.",
        };
    }
};

const CreateInvestor = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "investors/add", data, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("CreateInvestor Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to create investor.",
        };
    }
};

const UpdateInvestor = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `investors/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("UpdateInvestor Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to update investor.",
        };
    }
};

const DeleteInvestor = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `investors/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("DeleteInvestor Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to delete investor.",
        };
    }
};

const investorService = {
    getInvestors: GetInvestors,
    getInvestorById: GetInvestorById,
    createInvestor: CreateInvestor,
    updateInvestor: UpdateInvestor,
    deleteInvestor: DeleteInvestor,
};

export default investorService;
