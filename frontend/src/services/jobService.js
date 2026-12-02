import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

const GetJobs = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "jobs/list", {
            params,
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Jobs retrieved successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("GetJobs Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch jobs.",
        };
    }
};

const GetJobById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `jobs/${id}`, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Job retrieved successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("GetJobById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch job.",
        };
    }
};

const CreateJob = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "jobs/add", data, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Job created successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("CreateJob Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create job.",
        };
    }
};

const UpdateJob = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `jobs/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Job updated successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("UpdateJob Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update job.",
        };
    }
};

const DeleteJob = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `jobs/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Job deleted successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("DeleteJob Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete job.",
        };
    }
};

const GetCompanyJobs = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "company-jobs/list", {
            params,
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Company jobs retrieved successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("GetCompanyJobs Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch company jobs.",
        };
    }
};

const AssignCompanyJobs = async (payload) => {
    try {
        const response = await axios.post(config.apiUrl + "company-jobs/add", payload, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Company jobs updated successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("AssignCompanyJobs Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to assign company jobs.",
        };
    }
};

export const jobService = {
    getJobs: async (params = {}) => {
        const res = await axios.get(config.apiUrl + "jobs/list", { params, headers: getAuthHeaders() });
        return res.data;
    },
    getJobById: async (id) => {
        const res = await axios.get(config.apiUrl + `jobs/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    createJob: async (data) => {
        const res = await axios.post(config.apiUrl + "jobs/add", data, { headers: getAuthHeaders() });
        return res.data;
    },
    updateJob: async (id, data) => {
        const res = await axios.put(config.apiUrl + `jobs/update/${id}`, data, { headers: getAuthHeaders() });
        return res.data;
    },
    deleteJob: async (id) => {
        const res = await axios.delete(config.apiUrl + `jobs/delete/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
    getCompanyJobs: async (params = {}) => {
        const res = await axios.get(config.apiUrl + "company-jobs/list", { params, headers: getAuthHeaders() });
        return res.data;
    },
    assignCompanyJobs: async (payload) => {
        const res = await axios.post(config.apiUrl + "company-jobs/add", payload, { headers: getAuthHeaders() });
        return res.data;
    },
    deleteCompanyJob: async (id) => {
        const res = await axios.delete(config.apiUrl + `company-jobs/delete/${id}`, { headers: getAuthHeaders() });
        return res.data;
    },
};

export {
    GetJobs,
    GetJobById,
    CreateJob,
    UpdateJob,
    DeleteJob,
    GetCompanyJobs,
    AssignCompanyJobs,
};

export default jobService;
