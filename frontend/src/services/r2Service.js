import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const GetBuckets = async () => {
    try {
        const response = await axios.get(`${API_BASE_URL}r2/buckets`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetSummary = async () => {
    try {
        const response = await axios.get(`${API_BASE_URL}r2/summary`, {
            headers: getAuthHeaders(),
            timeout: 30000,
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetFiles = async (bucket = "all", prefix = "") => {
    try {
        const response = await axios.get(`${API_BASE_URL}r2/files`, {
            params: { bucket, ...(prefix ? { prefix } : {}) },
            headers: getAuthHeaders(),
            timeout: 30000,
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const UploadImages = async (bucket, files = []) => {
    try {
        const formData = new FormData();
        formData.append("bucket", bucket);
        Array.from(files).slice(0, 10).forEach((file) => {
            formData.append("files", file);
        });
        const response = await axios.post(`${API_BASE_URL}r2/upload`, formData, {
            headers: getAuthHeaders(),
            timeout: 120000,
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const DeleteFile = async (bucket, key) => {
    try {
        const response = await axios.delete(`${API_BASE_URL}r2/file`, {
            params: { bucket, key },
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const ResolveFullUrl = (file) => {
    const raw = String(file?.url || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    if (typeof window !== "undefined") {
        const baseApi = String(API_BASE_URL || "/api/").replace(/\/api\/?$/, "");
        if (baseApi.startsWith("http")) {
            return `${baseApi}${raw.startsWith("/") ? "" : "/"}${raw}`;
        }
        return `${window.location.origin}${raw.startsWith("/") ? "" : "/"}${raw}`;
    }
    return raw;
};

const OpenFileLink = async (file) => {
    const raw = String(file?.url || "").trim();
    if (!raw) return;

    if (/^https?:\/\//i.test(raw)) {
        window.open(raw, "_blank", "noopener,noreferrer");
        return;
    }

    if (raw.includes("/candidates/resume/view")) {
        const res = await axios.post(
            `${API_BASE_URL}candidates/resume/ticket`,
            { key: file.key },
            { headers: getAuthHeaders() }
        );
        const ticket = res?.data?.ticket;
        if (ticket) {
            const baseApi = String(API_BASE_URL || "/api/").replace(/\/api\/?$/, "");
            window.open(`${baseApi}/api/candidates/resume/view?key=${encodeURIComponent(file.key)}&ticket=${encodeURIComponent(ticket)}`, "_blank", "noopener,noreferrer");
            return;
        }
    }

    if (raw.includes("/api/docs/view/")) {
        const res = await axios.post(
            `${API_BASE_URL}docs/ticket`,
            { key: file.key },
            { headers: getAuthHeaders() }
        );
        if (res?.data?.viewUrl) {
            const baseApi = String(API_BASE_URL || "/api/").replace(/\/api\/?$/, "");
            const viewUrl = res.data.viewUrl;
            const full = viewUrl.startsWith("http") ? viewUrl : `${baseApi}${viewUrl}`;
            window.open(full, "_blank");
            return;
        }
    }

    window.open(ResolveFullUrl(file), "_blank", "noopener,noreferrer");
};

export const r2Service = {
    getBuckets: GetBuckets,
    getSummary: GetSummary,
    getFiles: GetFiles,
    uploadImages: UploadImages,
    deleteFile: DeleteFile,
    resolveFullUrl: ResolveFullUrl,
    openFileLink: OpenFileLink,
};

export {
    GetBuckets,
    GetSummary,
    GetFiles,
    UploadImages,
    DeleteFile,
    ResolveFullUrl,
    OpenFileLink,
};

export default r2Service;
