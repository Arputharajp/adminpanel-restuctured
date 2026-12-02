import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// List documents with filters, search, and pagination
const GetDocuments = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "documents/list", {
            params,
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Documents retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetDocuments Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch documents. Please try again."
        };
    }
};

// Fetch single document by ID
const GetDocumentById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `documents/${id}`, {
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Document retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetDocumentById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch document. Please try again."
        };
    }
};

// Create document
const CreateDocument = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "documents/add", data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Document created successfully",
            ...response.data
        };
    } catch (error) {
        console.error("CreateDocument Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create document. Please try again."
        };
    }
};

// Update document
const UpdateDocument = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `documents/update/${id}`, data, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Document updated successfully",
            ...response.data
        };
    } catch (error) {
        console.error("UpdateDocument Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update document. Please try again."
        };
    }
};

// Delete document
const DeleteDocument = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `documents/delete/${id}`, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Document deleted successfully",
            ...response.data
        };
    } catch (error) {
        console.error("DeleteDocument Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete document. Please try again."
        };
    }
};

// Fetch dropdown metadata
const GetDocumentMetadata = async () => {
    try {
        const response = await axios.get(config.apiUrl + "documents/meta", {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Metadata retrieved successfully",
            ...response.data
        };
    } catch (error) {
        console.error("GetDocumentMetadata Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch document metadata. Please try again."
        };
    }
};

export const documentService = {
    getDocuments: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.limit !== undefined) query.append("limit", params.limit);
        if (params.search) query.append("search", params.search);
        if (params.type && params.type !== "all") query.append("type", params.type);
        if (params.document_type && params.document_type !== "all") query.append("document_type", params.document_type);
        if (params.company_id && params.company_id !== "all") query.append("company_id", params.company_id);
        if (params.finance_year_id && params.finance_year_id !== "all") query.append("finance_year_id", params.finance_year_id);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.from_date) query.append("from_date", params.from_date);
        if (params.to_date) query.append("to_date", params.to_date);
        if (params.all) query.append("all", "true");
        if (params.includeItems) query.append("includeItems", "true");

        const url = config.apiUrl + `documents/list${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await axios.get(url, { headers: getAuthHeaders() });
        return res.data;
    },
    getDocumentById: async (id) => {
        const res = await axios.get(config.apiUrl + `documents/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    createDocument: async (data) => {
        const res = await axios.post(config.apiUrl + "documents/add", data, { headers: getAuthHeaders() });
        return res.data;
    },
    updateDocument: async (id, data) => {
        const res = await axios.put(config.apiUrl + `documents/update/${id}`, data, { headers: getAuthHeaders() });
        return res.data;
    },
    deleteDocument: async (id) => {
        const res = await axios.delete(config.apiUrl + `documents/delete/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    getMetadata: async () => {
        const res = await axios.get(config.apiUrl + "documents/meta", { headers: getAuthHeaders() });
        return res.data;
    },
    calculateLineTotal: async (params) => {
        const res = await axios.get(config.apiUrl + "documents/items/calculate", {
            params,
            headers: getAuthHeaders()
        });
        return res.data;
    }
};

export {
    GetDocuments,
    GetDocumentById,
    CreateDocument,
    UpdateDocument,
    DeleteDocument,
    GetDocumentMetadata
};

export default documentService;
