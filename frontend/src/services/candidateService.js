import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const GetCandidates = async (params = {}) => {
    try {
        const response = await axios.get(`${API_BASE_URL}candidates/list`, {
            params,
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetCandidateById = async (id) => {
    try {
        const response = await axios.get(`${API_BASE_URL}candidates/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetGenders = async () => {
    try {
        const response = await axios.get(`${API_BASE_URL}candidates/genders`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        const errRes = handleError(error);
        return errRes.status >= 400 ? { data: [], ...errRes } : errRes;
    }
};

const CreateCandidate = async (data) => {
    try {
        const response = await axios.post(`${API_BASE_URL}candidates/add`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UpdateCandidate = async (id, data) => {
    try {
        const response = await axios.put(`${API_BASE_URL}candidates/update/${id}`, data, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteCandidate = async (id) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}candidates/delete/${id}`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UploadResume = async (file) => {
    try {
        const formData = new FormData();
        formData.append("resume", file);
        const response = await axios.post(`${API_BASE_URL}candidates/upload-resume`, formData, {
            headers: getAuthHeaders(),
            timeout: 60000,
        });
        return response.data;
    } catch (error) {
        return handleError(error);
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
        `${API_BASE_URL}candidates/resume/ticket`,
        { key },
        { headers: getAuthHeaders() }
    );
    const ticket = res?.data?.ticket;
    if (!ticket) {
        throw new Error(res?.data?.message || "Unable to generate resume access ticket.");
    }

    const baseApi = String(API_BASE_URL || "/api/").replace(/\/api\/?$/, "");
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

export {
    GetCandidates,
    GetCandidateById,
    GetGenders,
    CreateCandidate,
    UpdateCandidate,
    DeleteCandidate,
    UploadResume,
    ViewResume,
};

export default candidateService;
