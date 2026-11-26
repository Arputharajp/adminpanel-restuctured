/**
 * ============================================================================
 * COMPANY API SERVICE (frontend/src/services/companyService.js)
 * ============================================================================
 * 
 * Client service interacting with /api/companies backend endpoints:
 *   - getCompanies(params)
 *   - getCompanyById(id)
 *   - createCompany(data)
 *   - updateCompany(id, data)
 *   - deleteCompany(id)
 *   - getAdminUsers()
 * ============================================================================
 */

import api from "./api";

export const companyService = {
    // 1. Fetch companies with search, status filter, and pagination
    getCompanies: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = `/companies${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await api.get(url);
        return res.data;
    },

    // 2. Get single company details
    getCompanyById: async (id) => {
        const res = await api.get(`/companies/${id}`);
        return res.data;
    },

    // 3. Create a new company
    createCompany: async (data) => {
        const res = await api.post("/companies", data);
        return res.data;
    },

    // 4. Update an existing company
    updateCompany: async (id, data) => {
        const res = await api.put(`/companies/${id}`, data);
        return res.data;
    },

    // 5. Delete a company
    deleteCompany: async (id) => {
        const res = await api.delete(`/companies/${id}`);
        return res.data;
    },

    // 6. Get list of admin users for dropdown
    getAdminUsers: async () => {
        const res = await api.get("/companies/admin-users");
        return res.data;
    },

    // 7. Upload company logo to Cloudflare R2
    uploadLogo: async (file, compress = true) => {
        const body = new FormData();
        body.append("logo", file);
        body.append("compress", String(compress !== false));
        const res = await api.post(`/companies/upload-logo?compress=${compress !== false}`, body, {
            headers: { "Content-Type": "multipart/form-data" },
            timeout: 60000,
        });
        return res.data;
    }
};

export default companyService;

