import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// List voucher heads with search, status, and pagination
const GetVoucherHeads = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "voucher-heads/list", {
            params,
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Voucher heads retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetVoucherHeads Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch voucher heads. Please try again."
        };
    }
};

// Get single voucher head
const GetVoucherHeadById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `voucher-heads/${id}`, {
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Voucher head retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetVoucherHeadById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch voucher head. Please try again."
        };
    }
};

// Create a new voucher head
const CreateVoucherHead = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "voucher-heads/add", data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Voucher head created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateVoucherHead Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create voucher head. Please try again."
        };
    }
};

// Update an existing voucher head
const UpdateVoucherHead = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `voucher-heads/update/${id}`, data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Voucher head updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateVoucherHead Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update voucher head. Please try again."
        };
    }
};

// Delete a voucher head
const DeleteVoucherHead = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `voucher-heads/delete/${id}`, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Voucher head deleted successfully",
            ...response.data
        };
    } catch (error) {
        console.error("DeleteVoucherHead Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete voucher head. Please try again."
        };
    }
};

export const voucherHeadService = {
    getVoucherHeads: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = config.apiUrl + `voucher-heads/list${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await axios.get(url, { headers: getAuthHeaders() });
        return res.data;
    },
    getVoucherHeadById: async (id) => {
        const res = await axios.get(config.apiUrl + `voucher-heads/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    createVoucherHead: async (data) => {
        const res = await axios.post(config.apiUrl + "voucher-heads/add", data, { headers: getAuthHeaders() });
        return res.data;
    },
    updateVoucherHead: async (id, data) => {
        const res = await axios.put(config.apiUrl + `voucher-heads/update/${id}`, data, { headers: getAuthHeaders() });
        return res.data;
    },
    deleteVoucherHead: async (id) => {
        const res = await axios.delete(config.apiUrl + `voucher-heads/delete/${id}`, { headers: getAuthHeaders() });
        return res.data;
    }
};

export {
    GetVoucherHeads,
    GetVoucherHeadById,
    CreateVoucherHead,
    UpdateVoucherHead,
    DeleteVoucherHead
};

export default voucherHeadService;
