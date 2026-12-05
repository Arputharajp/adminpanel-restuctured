import api, { API_BASE_URL, safeApiRequest } from "./api";

const GetCandidates = (params = {}) =>
    safeApiRequest(() => api.get("/candidates/list", { params }), "Unable to fetch candidates.");

const GetCandidateById = (id) =>
    safeApiRequest(() => api.get(`/candidates/${id}`), "Unable to fetch candidate.");

const GetGenders = async () => {
    const res = await safeApiRequest(() => api.get("/candidates/genders"), "Unable to fetch genders.");
    return res.status >= 400 ? { data: [], ...res } : res;
};

const CreateCandidate = (data) =>
    safeApiRequest(() => api.post("/candidates/add", data), "Unable to create candidate.");

const UpdateCandidate = (id, data) =>
    safeApiRequest(() => api.put(`/candidates/update/${id}`, data), "Unable to update candidate.");

const DeleteCandidate = (id) =>
    safeApiRequest(() => api.delete(`/candidates/delete/${id}`), "Unable to delete candidate.");

const UploadResume = (file) => {
    const formData = new FormData();
    formData.append("resume", file);
    return safeApiRequest(
        () => api.post("/candidates/upload-resume", formData, { headers: { "Content-Type": "multipart/form-data" } }),
        "Unable to upload resume."
    );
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

    const res = await api.post("/candidates/resume/ticket", { key });
    const ticket = res?.data?.ticket;
    if (!ticket) {
        throw new Error(res?.data?.message || "Unable to generate resume access ticket.");
    }

    const baseApi = String(API_BASE_URL || "/api").replace(/\/api\/?$/, "");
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
    viewResume: ViewResume
};

export default candidateService;
