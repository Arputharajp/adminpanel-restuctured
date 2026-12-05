import api, { safeApiRequest } from "./api";

const cleanParams = (params = {}) => {
    const cleaned = {};
    if (params.page !== undefined) cleaned.page = params.page;
    if (params.pageSize !== undefined) cleaned.pageSize = params.pageSize;
    if (params.search) cleaned.search = params.search;
    if (params.status && params.status !== "all") cleaned.status = params.status;
    if (params.all) cleaned.all = params.all;
    return cleaned;
};

const GetVoucherHeads = (params = {}) =>
    safeApiRequest(() => api.get("/voucher-heads/list", { params }), "Unable to fetch voucher heads. Please try again.");

const GetVoucherHeadById = (id) =>
    safeApiRequest(() => api.get(`/voucher-heads/${id}`), "Unable to fetch voucher head. Please try again.");

const CreateVoucherHead = (data) =>
    safeApiRequest(() => api.post("/voucher-heads/add", data), "Unable to create voucher head. Please try again.");

const UpdateVoucherHead = (id, data) =>
    safeApiRequest(() => api.put(`/voucher-heads/update/${id}`, data), "Unable to update voucher head. Please try again.");

const DeleteVoucherHead = (id) =>
    safeApiRequest(() => api.delete(`/voucher-heads/delete/${id}`), "Unable to delete voucher head. Please try again.");

export const voucherHeadService = {
    getVoucherHeads: async (params = {}) => (await api.get("/voucher-heads/list", { params: cleanParams(params) })).data,
    getVoucherHeadById: async (id) => (await api.get(`/voucher-heads/${id}`)).data,
    createVoucherHead: async (data) => (await api.post("/voucher-heads/add", data)).data,
    updateVoucherHead: async (id, data) => (await api.put(`/voucher-heads/update/${id}`, data)).data,
    deleteVoucherHead: async (id) => (await api.delete(`/voucher-heads/delete/${id}`)).data
};

export {
    GetVoucherHeads,
    GetVoucherHeadById,
    CreateVoucherHead,
    UpdateVoucherHead,
    DeleteVoucherHead
};

export default voucherHeadService;
