/**
 * ============================================================================
 * FINANCE YEAR API SERVICE (frontend/src/services/financeYearService.js)
 * ============================================================================
 * 
 * Client service interacting with /api/finance-years backend endpoints:
 *   - getFinanceYears(params)
 *   - getFinanceYearById(id)
 *   - createFinanceYear(data)
 *   - updateFinanceYear(id, data)
 *   - setCurrentYear(id)
 *   - toggleClosed(id)
 *   - deleteFinanceYear(id)
 * ============================================================================
 */

import api from "./api";

export const financeYearService = {
    // 1. Fetch financial years with search, filters, pagination
    getFinanceYears: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.closed && params.closed !== "all") query.append("closed", params.closed);
        if (params.all) query.append("all", params.all);

        const url = `/finance-years${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await api.get(url);
        return res.data;
    },

    // 2. Get single financial year
    getFinanceYearById: async (id) => {
        const res = await api.get(`/finance-years/${id}`);
        return res.data;
    },

    // 3. Create a new financial year
    createFinanceYear: async (data) => {
        const res = await api.post("/finance-years", data);
        return res.data;
    },

    // 4. Update an existing financial year
    updateFinanceYear: async (id, data) => {
        const res = await api.put(`/finance-years/${id}`, data);
        return res.data;
    },

    // 5. Set financial year as current active fiscal year
    setCurrentYear: async (id) => {
        const res = await api.put(`/finance-years/${id}/current`);
        return res.data;
    },

    // 6. Toggle closed/locked status
    toggleClosed: async (id) => {
        const res = await api.put(`/finance-years/${id}/toggle-closed`);
        return res.data;
    },

    // 7. Delete financial year
    deleteFinanceYear: async (id) => {
        const res = await api.delete(`/finance-years/${id}`);
        return res.data;
    },
};

export default financeYearService;

