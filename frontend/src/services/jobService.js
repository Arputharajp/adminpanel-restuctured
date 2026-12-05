import api, { safeApiRequest } from "./api";

const GetJobs = (params = {}) =>
    safeApiRequest(() => api.get("/jobs/list", { params }), "Unable to fetch jobs.");

const GetJobById = (id) =>
    safeApiRequest(() => api.get(`/jobs/${id}`), "Unable to fetch job.");

const CreateJob = (data) =>
    safeApiRequest(() => api.post("/jobs/add", data), "Unable to create job.");

const UpdateJob = (id, data) =>
    safeApiRequest(() => api.put(`/jobs/update/${id}`, data), "Unable to update job.");

const DeleteJob = (id) =>
    safeApiRequest(() => api.delete(`/jobs/delete/${id}`), "Unable to delete job.");

const GetCompanyJobs = (params = {}) =>
    safeApiRequest(() => api.get("/company-jobs/list", { params }), "Unable to fetch company jobs.");

const AssignCompanyJobs = (payload) =>
    safeApiRequest(() => api.post("/company-jobs/add", payload), "Unable to assign company jobs.");

export const jobService = {
    getJobs: async (params = {}) => (await api.get("/jobs/list", { params })).data,
    getJobById: async (id) => (await api.get(`/jobs/${id}`)).data,
    createJob: async (data) => (await api.post("/jobs/add", data)).data,
    updateJob: async (id, data) => (await api.put(`/jobs/update/${id}`, data)).data,
    deleteJob: async (id) => (await api.delete(`/jobs/delete/${id}`)).data,
    getCompanyJobs: async (params = {}) => (await api.get("/company-jobs/list", { params })).data,
    assignCompanyJobs: async (payload) => (await api.post("/company-jobs/add", payload)).data,
    deleteCompanyJob: async (id) => (await api.delete(`/company-jobs/delete/${id}`)).data
};

export {
    GetJobs,
    GetJobById,
    CreateJob,
    UpdateJob,
    DeleteJob,
    GetCompanyJobs,
    AssignCompanyJobs
};

export default jobService;
