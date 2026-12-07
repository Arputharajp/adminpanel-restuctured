import api, { safeApiRequest } from "./api";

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

const GetDocuments = (params = {}) =>
    safeApiRequest(() => api.get("/documents/list", { params }), "Unable to fetch documents. Please try again.");

const GetDocumentById = (id) =>
    safeApiRequest(() => api.get(`/documents/${id}`), "Unable to fetch document. Please try again.");

const CreateDocument = (data) =>
    safeApiRequest(() => api.post("/documents/add", data), "Unable to create document. Please try again.");

const UpdateDocument = (id, data) =>
    safeApiRequest(() => api.put(`/documents/update/${id}`, data), "Unable to update document. Please try again.");

const DeleteDocument = (id) =>
    safeApiRequest(() => api.delete(`/documents/delete/${id}`), "Unable to delete document. Please try again.");

const GetDocumentMetadata = () =>
    safeApiRequest(() => api.get("/documents/meta"), "Unable to fetch document metadata. Please try again.");

export const documentService = {
    getDocuments: async (params = {}) => (await api.get("/documents/list", { params: cleanParams(params) })).data,
    getDocumentById: async (id) => (await api.get(`/documents/${id}`)).data,
    createDocument: async (data) => (await api.post("/documents/add", data)).data,
    updateDocument: async (id, data) => (await api.put(`/documents/update/${id}`, data)).data,
    deleteDocument: async (id) => (await api.delete(`/documents/delete/${id}`)).data,
    getMetadata: async () => (await api.get("/documents/meta")).data,
    calculateLineTotal: async (params) => (await api.get("/documents/items/calculate", { params })).data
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
