import api, { safeApiRequest } from "./api";

const GetInvestors = (params = {}) =>
    safeApiRequest(() => api.get("/investors/list", { params }), "Unable to fetch investors.");

const GetInvestorById = (id) =>
    safeApiRequest(() => api.get(`/investors/${id}`), "Unable to fetch investor.");

const CreateInvestor = (data) =>
    safeApiRequest(() => api.post("/investors/add", data), "Unable to create investor.");

const UpdateInvestor = (id, data) =>
    safeApiRequest(() => api.put(`/investors/update/${id}`, data), "Unable to update investor.");

const DeleteInvestor = (id) =>
    safeApiRequest(() => api.delete(`/investors/delete/${id}`), "Unable to delete investor.");

const investorService = {
    getInvestors: GetInvestors,
    getInvestorById: GetInvestorById,
    createInvestor: CreateInvestor,
    updateInvestor: UpdateInvestor,
    deleteInvestor: DeleteInvestor
};

export default investorService;
