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

const GetCompanies = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}companies/list`, {
            params: cleanParams(params),
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetCompanyById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}companies/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateCompany = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}companies/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateCompany = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}companies/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteCompany = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}companies/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetAdminUsers = async () => {
    try {
        const response = await axios.get(`${API_BASE_URL}companies/admin-users`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UploadCompanyLogo = async (file, compress = true) => {
    try {
        const body = new FormData();
        body.append("logo", file);
        body.append("compress", String(compress !== false));
        const response = await axios.post(`${API_BASE_URL}companies/upload-logo?compress=${compress !== false}`, body, {
            headers: getAuthHeaders(),
            timeout: 60000,
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

export const companyService = {
    getCompanies: GetCompanies,
    getCompanyById: GetCompanyById,
    createCompany: CreateCompany,
    updateCompany: UpdateCompany,
    deleteCompany: DeleteCompany,
    getAdminUsers: GetAdminUsers,
    uploadLogo: UploadCompanyLogo,
};

export {
    GetCompanies,
    GetCompanyById,
    CreateCompany,
    UpdateCompany,
    DeleteCompany,
    GetAdminUsers,
    UploadCompanyLogo,
};

export default companyService;
