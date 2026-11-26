/**
 * ============================================================================
 * DOCUMENT API SERVICE (frontend/src/services/documentService.js)
 * ============================================================================
 * 
 * Direct API client for documents and document items connected to MySQL backend.
 * ============================================================================
 */

import api from "./api";

export const documentService = {
  // 1. List documents with filters, search, and pagination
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

    const url = `/documents${query.toString() ? `?${query.toString()}` : ""}`;
    const res = await api.get(url);
    return res.data;
  },

  // 2. Fetch single document by ID with linked document_items[]
  getDocumentById: async (id) => {
    const res = await api.get(`/documents/${id}`);
    return res.data;
  },

  // 3. Create document with nested document_items[]
  createDocument: async (data) => {
    const res = await api.post("/documents", data);
    return res.data;
  },

  // 4. Update document with nested document_items[]
  updateDocument: async (id, data) => {
    const res = await api.put(`/documents/${id}`, data);
    return res.data;
  },

  // 5. Delete document and its linked items
  deleteDocument: async (id) => {
    const res = await api.delete(`/documents/${id}`);
    return res.data;
  },

  // 6. Fetch dropdown metadata (types, companies, finance years, items)
  getMetadata: async () => {
    const res = await api.get("/documents/meta");
    return res.data;
  },

  // 7. Calculate line total
  calculateLineTotal: async (params) => {
    const res = await api.get("/documents/items/calculate", { params });
    return res.data;
  }
};

export default documentService;