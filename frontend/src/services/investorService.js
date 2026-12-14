import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const GetInvestors = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}investors/list`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetInvestorById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}investors/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateInvestor = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}investors/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateInvestor = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}investors/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteInvestor = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}investors/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const investorService = {
    getInvestors: GetInvestors,
    getInvestorById: GetInvestorById,
    createInvestor: CreateInvestor,
    updateInvestor: UpdateInvestor,
    deleteInvestor: DeleteInvestor,
};

export {
    GetInvestors,
    GetInvestorById,
    CreateInvestor,
    UpdateInvestor,
    DeleteInvestor,
};

export default investorService;
