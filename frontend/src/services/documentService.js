import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const cleanParams = (params = {}) => {
    const cleaned = {};
    if (params.page !== undefined) cleaned.page = params.page;
    if (params.limit !== undefined) cleaned.limit = params.limit;
    if (params.search) cleaned.search = params.search;
    if (params.type && params.type !== "all") cleaned.type = params.type;
    if (params.document_type && params.document_type !== "all") cleaned.document_type = params.document_type;
    if (params.company_id && params.company_id !== "all") cleaned.company_id = params.company_id;
    if (params.company_ids) {
        const val = Array.isArray(params.company_ids) ? params.company_ids.join(",") : String(params.company_ids).trim();
        if (val) cleaned.company_ids = val;
    }
    if (params.finance_year_id && params.finance_year_id !== "all") cleaned.finance_year_id = params.finance_year_id;
    if (params.status && params.status !== "all") cleaned.status = params.status;
    if (params.from_date) cleaned.from_date = params.from_date;
    if (params.to_date) cleaned.to_date = params.to_date;
    if (params.all) cleaned.all = "true";
    if (params.includeItems) cleaned.includeItems = "true";
    return cleaned;
};

const GetDocuments = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}documents/list`, {
            params: cleanParams(params),
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetDocumentById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}documents/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateDocument = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}documents/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateDocument = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}documents/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteDocument = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}documents/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetDocumentMetadata = async () => {
    try {
        const response = await axios.get(`${API_BASE_URL}documents/meta`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CalculateLineTotal = async (params) => {
    try {
        const response = await axios.get(`${API_BASE_URL}documents/items/calculate`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

export const documentService = {
    getDocuments: GetDocuments,
    getDocumentById: GetDocumentById,
    createDocument: CreateDocument,
    updateDocument: UpdateDocument,
    deleteDocument: DeleteDocument,
    getMetadata: GetDocumentMetadata,
    calculateLineTotal: CalculateLineTotal,
};

export {
    GetDocuments,
    GetDocumentById,
    CreateDocument,
    UpdateDocument,
    DeleteDocument,
    GetDocumentMetadata,
};

export default documentService;
