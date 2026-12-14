import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const cleanParams = (params = {}) => {
    const cleaned = {};
    if (params.page !== undefined) cleaned.page = params.page;
    if (params.pageSize !== undefined) cleaned.pageSize = params.pageSize;
    if (params.search) cleaned.search = params.search;
    if (params.status && params.status !== "all") cleaned.status = params.status;
    if (params.all) cleaned.all = params.all;
    return cleaned;
};

const GetVoucherHeads = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}voucher-heads/list`, {
            params: cleanParams(params),
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetVoucherHeadById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}voucher-heads/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateVoucherHead = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}voucher-heads/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateVoucherHead = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}voucher-heads/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteVoucherHead = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}voucher-heads/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

export const voucherHeadService = {
    getVoucherHeads: GetVoucherHeads,
    getVoucherHeadById: GetVoucherHeadById,
    createVoucherHead: CreateVoucherHead,
    updateVoucherHead: UpdateVoucherHead,
    deleteVoucherHead: DeleteVoucherHead,
};

export {
    GetVoucherHeads,
    GetVoucherHeadById,
    CreateVoucherHead,
    UpdateVoucherHead,
    DeleteVoucherHead,
};

export default voucherHeadService;
