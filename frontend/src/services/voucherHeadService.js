/**
 * ============================================================================
 * VOUCHER HEAD API SERVICE (frontend/src/services/voucherHeadService.js)
 * ============================================================================
 */

import api from "./api";

export const voucherHeadService = {
    // 1. List voucher heads with search, status, and pagination
    getVoucherHeads: async (params = {}) => {
        const query = new URLSearchParams();
        if (params.page !== undefined) query.append("page", params.page);
        if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
        if (params.search) query.append("search", params.search);
        if (params.status && params.status !== "all") query.append("status", params.status);
        if (params.all) query.append("all", params.all);

        const url = `/voucher-heads${query.toString() ? `?${query.toString()}` : ""}`;
        const res = await api.get(url);
        return res.data;
    },

    // 2. Get single voucher head
    getVoucherHeadById: async (id) => {
        const res = await api.get(`/voucher-heads/${id}`);
        return res.data;
    },

    // 3. Create a new voucher head
    createVoucherHead: async (data) => {
        const res = await api.post("/voucher-heads", data);
        return res.data;
    },

    // 4. Update an existing voucher head
    updateVoucherHead: async (id, data) => {
        const res = await api.put(`/voucher-heads/${id}`, data);
        return res.data;
    },

    // 5. Delete a voucher head
    deleteVoucherHead: async (id) => {
        const res = await api.delete(`/voucher-heads/${id}`);
        return res.data;
    }
};

export default voucherHeadService;

