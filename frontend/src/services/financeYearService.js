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
    if (params.closed && params.closed !== "all") cleaned.closed = params.closed;
    if (params.all) cleaned.all = params.all;
    return cleaned;
};

const GetFinanceYears = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}finance-years/list`, {
            params: cleanParams(params),
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetFinanceYearById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}finance-years/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateFinanceYear = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}finance-years/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateFinanceYear = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}finance-years/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const SetCurrentFinanceYear = async (id) => {
    try {
        const response = await axios.put(`${API_BASE_URL}finance-years/${id}/current`, {}, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const ToggleClosedFinanceYear = async (id) => {
    try {
        const response = await axios.put(`${API_BASE_URL}finance-years/${id}/toggle-closed`, {}, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteFinanceYear = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}finance-years/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

export const financeYearService = {
    getFinanceYears: GetFinanceYears,
    getFinanceYearById: GetFinanceYearById,
    createFinanceYear: CreateFinanceYear,
    updateFinanceYear: UpdateFinanceYear,
    setCurrentYear: SetCurrentFinanceYear,
    toggleClosed: ToggleClosedFinanceYear,
    deleteFinanceYear: DeleteFinanceYear,
};

export {
    GetFinanceYears,
    GetFinanceYearById,
    CreateFinanceYear,
    UpdateFinanceYear,
    DeleteFinanceYear,
};

export default financeYearService;
