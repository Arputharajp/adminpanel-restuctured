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

const GetCompanies = (params = {}) =>
    safeApiRequest(() => api.get("/companies/list", { params }), "Unable to fetch companies. Please try again.");

const GetCompanyById = (id) =>
    safeApiRequest(() => api.get(`/companies/${id}`), "Unable to fetch company. Please try again.");

const CreateCompany = (data) =>
    safeApiRequest(() => api.post("/companies/add", data), "Unable to create company. Please try again.");

const UpdateCompany = (id, data) =>
    safeApiRequest(() => api.put(`/companies/update/${id}`, data), "Unable to update company. Please try again.");

const DeleteCompany = (id) =>
    safeApiRequest(() => api.delete(`/companies/delete/${id}`), "Unable to delete company. Please try again.");

const GetAdminUsers = () =>
    safeApiRequest(() => api.get("/companies/admin-users"), "Unable to fetch admin users. Please try again.");

const UploadCompanyLogo = (file, compress = true) => {
    const body = new FormData();
    body.append("logo", file);
    body.append("compress", String(compress !== false));
    return safeApiRequest(
        () => api.post(`/companies/upload-logo?compress=${compress !== false}`, body, {
            headers: { "Content-Type": "multipart/form-data" },
            timeout: 60000
        }),
        "Unable to upload company logo. Please try again."
    );
};

export const companyService = {
    getCompanies: async (params = {}) => (await api.get("/companies/list", { params: cleanParams(params) })).data,
    getCompanyById: async (id) => (await api.get(`/companies/${id}`)).data,
    createCompany: async (data) => (await api.post("/companies/add", data)).data,
    updateCompany: async (id, data) => (await api.put(`/companies/update/${id}`, data)).data,
    deleteCompany: async (id) => (await api.delete(`/companies/delete/${id}`)).data,
    getAdminUsers: async () => (await api.get("/companies/admin-users")).data,
    uploadLogo: async (file, compress = true) => {
        const body = new FormData();
        body.append("logo", file);
        body.append("compress", String(compress !== false));
        return (await api.post(`/companies/upload-logo?compress=${compress !== false}`, body, {
            headers: { "Content-Type": "multipart/form-data" },
            timeout: 60000
        })).data;
    }
};

export {
    GetCompanies,
    GetCompanyById,
    CreateCompany,
    UpdateCompany,
    DeleteCompany,
    GetAdminUsers,
    UploadCompanyLogo
};

export default companyService;
