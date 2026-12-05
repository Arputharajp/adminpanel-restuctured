import api, { safeApiRequest } from "./api";

const cleanParams = (params = {}) => {
    const cleaned = {};
    if (params.search) cleaned.search = params.search;
    if (params.status && params.status !== "all") cleaned.status = params.status;
    if (params.updated_date) cleaned.updated_date = params.updated_date;
    return cleaned;
};

const GetWebsites = (params = {}) =>
    safeApiRequest(() => api.get("/websites/list", { params }), "Unable to fetch websites. Please try again.");

const GetWebsiteById = (id) =>
    safeApiRequest(() => api.get(`/websites/${id}`), "Unable to fetch website. Please try again.");

const CreateWebsite = (payload) =>
    safeApiRequest(() => api.post("/websites/add", payload), "Unable to create website. Please try again.");

const UpdateWebsite = (id, payload) =>
    safeApiRequest(() => api.put(`/websites/update/${id}`, payload), "Unable to update website. Please try again.");

const GetWebsiteContent = (id) =>
    safeApiRequest(() => api.get(`/websites/${id}/content`), "Unable to fetch website content. Please try again.");

export const websiteService = {
    getWebsites: async (params = {}) => (await api.get("/websites/list", { params: cleanParams(params) })).data,
    getWebsite: async (id) => (await api.get(`/websites/${id}`)).data,
    createWebsite: async (payload) => (await api.post("/websites/add", payload)).data,
    updateWebsite: async (id, payload) => (await api.put(`/websites/update/${id}`, payload)).data,
    getWebsiteContent: async (id) => (await api.get(`/websites/${id}/content`)).data,
    saveWebsiteSection: async (id, payload) => (await api.post(`/websites/${id}/content`, payload)).data,
    updateContentEntry: async (id, configId, payload) => (await api.put(`/websites/${id}/content/${configId}`, payload)).data,
    uploadLogo: async (file) => {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("location", "Logo");
        formData.append("compress", "true");
        return (await api.post("/upload", formData, {
            headers: { "Content-Type": "multipart/form-data" }
        })).data;
    }
};

export {
    GetWebsites,
    GetWebsiteById,
    CreateWebsite,
    UpdateWebsite,
    GetWebsiteContent
};

export default websiteService;
