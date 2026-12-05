import api, { safeApiRequest } from "./api";

const cleanParams = (params = {}) => {
  const cleaned = {};
  if (params.page !== undefined) cleaned.page = params.page;
  if (params.pageSize !== undefined) cleaned.pageSize = params.pageSize;
  if (params.search) cleaned.search = params.search;
  if (params.type && params.type !== "all") cleaned.type = params.type;

  const bankId = params.bankId || params.companyBankId;
  if (bankId && bankId !== "all") cleaned.bankId = bankId;

  const fyId = params.financeYearId || params.finanaceYearId;
  if (fyId && fyId !== "all") cleaned.financeYearId = fyId;
  if (params.financeYearIds) cleaned.financeYearIds = Array.isArray(params.financeYearIds) ? params.financeYearIds.join(",") : params.financeYearIds;

  const headId = params.headId || params.voucherHeadId;
  if (headId && headId !== "all") cleaned.headId = headId;

  if (params.status && params.status !== "all") cleaned.status = params.status;

  if (params.userId && params.userId !== "all") cleaned.userId = params.userId;
  if (params.inchargeUserId && params.inchargeUserId !== "all") cleaned.inchargeUserId = params.inchargeUserId;
  if (params.inchargeUserIds) cleaned.inchargeUserIds = Array.isArray(params.inchargeUserIds) ? params.inchargeUserIds.join(",") : params.inchargeUserIds;
  if (params.headIds) cleaned.headIds = Array.isArray(params.headIds) ? params.headIds.join(",") : params.headIds;
  if (params.companyIds) cleaned.companyIds = Array.isArray(params.companyIds) ? params.companyIds.join(",") : params.companyIds;
  if (params.bankIds) cleaned.bankIds = Array.isArray(params.bankIds) ? params.bankIds.join(",") : params.bankIds;
  if (params.orderBy) cleaned.orderBy = params.orderBy;
  if (params.orderDir) cleaned.orderDir = params.orderDir;
  if (params.all) cleaned.all = "true";

  if (params.branchId && params.branchId !== "all") cleaned.branchId = params.branchId;
  if (params.scope) cleaned.scope = params.scope;
  if (params.startDate) cleaned.startDate = params.startDate;
  if (params.endDate) cleaned.endDate = params.endDate;
  return cleaned;
};

const GetVouchers = (params = {}) =>
  safeApiRequest(() => api.get("/vouchers/list", { params }), "Unable to fetch vouchers. Please try again.");

const GetVoucherMetadata = (params = {}) =>
  safeApiRequest(() => api.get("/vouchers/metadata", { params }), "Unable to fetch voucher metadata.");

const GetBanks = () =>
  safeApiRequest(() => api.get("/vouchers/banks"), "Unable to fetch banks.");

const CreateBank = (data) =>
  safeApiRequest(() => api.post("/vouchers/banks", data), "Unable to create bank.");

const GetCurrencies = () =>
  safeApiRequest(() => api.get("/vouchers/currencies"), "Unable to fetch currencies.");

const CreateCurrency = (data) =>
  safeApiRequest(() => api.post("/vouchers/currencies", data), "Unable to create currency.");

const GetVoucherById = (id) =>
  safeApiRequest(() => api.get(`/vouchers/${id}`), "Unable to fetch voucher.");

const CreateVoucher = (data) =>
  safeApiRequest(() => api.post("/vouchers/add", data), "Unable to create voucher.");

const UpdateVoucher = (id, data) =>
  safeApiRequest(() => api.put(`/vouchers/update/${id}`, data), "Unable to update voucher.");

const DeleteVoucher = (id) =>
  safeApiRequest(() => api.delete(`/vouchers/delete/${id}`), "Unable to delete voucher.");

export const voucherService = {
  getVouchers: async (params = {}) => (await api.get("/vouchers/list", { params: cleanParams(params) })).data,
  getMetadata: async (params = {}) => (await api.get("/vouchers/metadata", { params })).data,
  getBanks: async () => (await api.get("/vouchers/banks")).data,
  createBank: async (data) => (await api.post("/vouchers/banks", data)).data,
  getCurrencies: async () => (await api.get("/vouchers/currencies")).data,
  createCurrency: async (data) => (await api.post("/vouchers/currencies", data)).data,
  getVoucherById: async (id) => (await api.get(`/vouchers/${id}`)).data,
  createVoucher: async (data) => (await api.post("/vouchers/add", data)).data,
  updateVoucher: async (id, data) => (await api.put(`/vouchers/update/${id}`, data)).data,
  deleteVoucher: async (id) => (await api.delete(`/vouchers/delete/${id}`)).data,
  getEntries(params) { return this.getVouchers(params); },
  getEntryById(id) { return this.getVoucherById(id); },
  createEntry(data) { return this.createVoucher(data); },
  updateEntry(id, data) { return this.updateVoucher(id, data); },
  deleteEntry(id) { return this.deleteVoucher(id); }
};

export {
  GetVouchers,
  GetVoucherMetadata,
  GetBanks,
  CreateBank,
  GetCurrencies,
  CreateCurrency,
  GetVoucherById,
  CreateVoucher,
  UpdateVoucher,
  DeleteVoucher
};

export default voucherService;
