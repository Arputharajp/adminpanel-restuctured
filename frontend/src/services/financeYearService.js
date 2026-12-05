import api, { safeApiRequest } from "./api";

const cleanParams = (params = {}) => {
    const cleaned = {};
    if (params.page !== undefined) cleaned.page = params.page;
    if (params.pageSize !== undefined) cleaned.pageSize = params.pageSize;
    if (params.search) cleaned.search = params.search;
    if (params.status && params.status !== "all") cleaned.status = params.status;
    if (params.closed && params.closed !== "all") cleaned.closed = params.closed;
    if (params.all) cleaned.all = params.all;
    return cleaned;
};

const GetFinanceYears = (params = {}) =>
    safeApiRequest(() => api.get("/finance-years/list", { params }), "Unable to fetch financial years. Please try again.");

const GetFinanceYearById = (id) =>
    safeApiRequest(() => api.get(`/finance-years/${id}`), "Unable to fetch financial year. Please try again.");

const CreateFinanceYear = (data) =>
    safeApiRequest(() => api.post("/finance-years/add", data), "Unable to create financial year. Please try again.");

const UpdateFinanceYear = (id, data) =>
    safeApiRequest(() => api.put(`/finance-years/update/${id}`, data), "Unable to update financial year. Please try again.");

const DeleteFinanceYear = (id) =>
    safeApiRequest(() => api.delete(`/finance-years/delete/${id}`), "Unable to delete financial year. Please try again.");

export const financeYearService = {
    getFinanceYears: async (params = {}) => (await api.get("/finance-years/list", { params: cleanParams(params) })).data,
    getFinanceYearById: async (id) => (await api.get(`/finance-years/${id}`)).data,
    createFinanceYear: async (data) => (await api.post("/finance-years/add", data)).data,
    updateFinanceYear: async (id, data) => (await api.put(`/finance-years/update/${id}`, data)).data,
    setCurrentYear: async (id) => (await api.put(`/finance-years/${id}/current`, {})).data,
    toggleClosed: async (id) => (await api.put(`/finance-years/${id}/toggle-closed`, {})).data,
    deleteFinanceYear: async (id) => (await api.delete(`/finance-years/delete/${id}`)).data
};

export {
    GetFinanceYears,
    GetFinanceYearById,
    CreateFinanceYear,
    UpdateFinanceYear,
    DeleteFinanceYear
};

export default financeYearService;
