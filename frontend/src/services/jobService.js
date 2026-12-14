import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const GetJobs = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}jobs/list`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetJobById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}jobs/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateJob = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}jobs/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateJob = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}jobs/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteJob = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}jobs/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetCompanyJobs = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}company-jobs/list`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const AssignCompanyJobs = async (payload) => {
    try {
        const response = await axios.post(`${API_BASE_URL}company-jobs/add`, payload, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteCompanyJob = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}company-jobs/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

export const jobService = {
    getJobs: GetJobs,
    getJobById: GetJobById,
    createJob: CreateJob,
    updateJob: UpdateJob,
    deleteJob: DeleteJob,
    getCompanyJobs: GetCompanyJobs,
    assignCompanyJobs: AssignCompanyJobs,
    deleteCompanyJob: DeleteCompanyJob,
};

export {
    GetJobs,
    GetJobById,
    CreateJob,
    UpdateJob,
    DeleteJob,
    GetCompanyJobs,
    AssignCompanyJobs,
    DeleteCompanyJob,
};

export default jobService;
