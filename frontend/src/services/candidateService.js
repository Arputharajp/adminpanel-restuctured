import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

const GetCandidates = async (params = {}) => {
    try {
        const response = await axios.get(config.apiUrl + "candidates/list", {
            params,
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Candidates retrieved successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("GetCandidates Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch candidates.",
        };
    }
};

const GetCandidateById = async (id) => {
    try {
        const response = await axios.get(config.apiUrl + `candidates/${id}`, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Candidate retrieved successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("GetCandidateById Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch candidate.",
        };
    }
};

const GetGenders = async () => {
    try {
        const response = await axios.get(config.apiUrl + "candidates/genders", {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("GetGenders Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            data: [],
            message: error.response?.data?.message || "Unable to fetch genders.",
        };
    }
};

const CreateCandidate = async (data) => {
    try {
        const response = await axios.post(config.apiUrl + "candidates/add", data, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Candidate created successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("CreateCandidate Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create candidate.",
        };
    }
};

const UpdateCandidate = async (id, data) => {
    try {
        const response = await axios.put(config.apiUrl + `candidates/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Candidate updated successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("UpdateCandidate Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to update candidate.",
        };
    }
};

const DeleteCandidate = async (id) => {
    try {
        const response = await axios.delete(config.apiUrl + `candidates/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return {
            status: response.status,
            message: response.data.message || "Candidate deleted successfully",
            ...response.data,
        };
    } catch (error) {
        console.error("DeleteCandidate Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to delete candidate.",
        };
    }
};

const UploadResume = async (file) => {
    try {
        const formData = new FormData();
        formData.append("resume", file);
        const response = await axios.post(config.apiUrl + "candidates/upload-resume", formData, {
            headers: {
                ...getAuthHeaders(),
                "Content-Type": "multipart/form-data",
            },
        });
        return {
            status: response.status,
            ...response.data,
        };
    } catch (error) {
        console.error("UploadResume Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            success: false,
            message: error.response?.data?.message || "Unable to upload resume.",
        };
    }
};

const ViewResume = async (resumeValue) => {
    if (!resumeValue) return;
    const str = String(resumeValue).trim();
    if (/^https?:\/\//i.test(str) && !str.includes("/candidates/resume/view")) {
        window.open(str, "_blank", "noopener,noreferrer");
        return;
    }

    let key = str;
    const keyMatch = str.match(/[?&]key=([^&]+)/i);
    if (keyMatch) {
        try {
            key = decodeURIComponent(keyMatch[1]).trim();
        } catch {
            key = keyMatch[1].trim();
        }
    }

    const res = await axios.post(
        config.apiUrl + "candidates/resume/ticket",
        { key },
        { headers: getAuthHeaders() }
    );
    const ticket = res?.data?.ticket;
    if (!ticket) {
        throw new Error(res?.data?.message || "Unable to generate resume access ticket.");
    }

    const baseApi = String(config.apiUrl || "/api/").replace(/\/api\/?$/, "");
    const viewUrl = `${baseApi}/api/candidates/resume/view?key=${encodeURIComponent(key)}&ticket=${encodeURIComponent(ticket)}`;
    window.open(viewUrl, "_blank", "noopener,noreferrer");
};

const candidateService = {
    getCandidates: GetCandidates,
    getCandidateById: GetCandidateById,
    getGenders: GetGenders,
    createCandidate: CreateCandidate,
    updateCandidate: UpdateCandidate,
    deleteCandidate: DeleteCandidate,
    uploadResume: UploadResume,
    viewResume: ViewResume,
};

export default candidateService;
