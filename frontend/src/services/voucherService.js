import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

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

const GetVouchers = async (params = {}) => {
  try {
    const response = await axios.get(`${API_BASE_URL}vouchers/list`, {
      params: cleanParams(params),
      headers: getAuthHeaders(),
    });
    return response.data;
  } catch (error) {
    return handleError(error);
  }
};

const GetVoucherMetadata = async (params = {}) => {
  try {
    const response = await axios.get(`${API_BASE_URL}vouchers/metadata`, {
      params,
      headers: getAuthHeaders(),
    });
    return response.data;
  } catch (error) {
    return handleError(error);
  }
};

const GetBanks = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}vouchers/banks`, {
      headers: getAuthHeaders(),
    });
    return response.data;
  } catch (error) {
    return handleError(error);
  }
};

const CreateBank = async (data) => {
  try {
    const response = await axios.post(`${API_BASE_URL}vouchers/banks`, data, {
      headers: getAuthHeaders(),
    });
    return response.data;
  } catch (error) {
    return handleError(error);
  }
};

const GetCurrencies = async () => {
  try {
    const response = await axios.get(`${API_BASE_URL}vouchers/currencies`, {
      headers: getAuthHeaders(),
    });
    return response.data;
  } catch (error) {
    return handleError(error);
  }
};

const CreateCurrency = async (data) => {
  try {
    const response = await axios.post(`${API_BASE_URL}vouchers/currencies`, data, {
      headers: getAuthHeaders(),
    });
    return response.data;
  } catch (error) {
    return handleError(error);
  }
};

const GetVoucherById = async (id) => {
  try {
    const response = await axios.get(`${API_BASE_URL}vouchers/${id}`, {
      headers: getAuthHeaders(),
    });
    return response.data;
  } catch (error) {
    return handleError(error);
  }
};

const CreateVoucher = async (data) => {
  try {
    const response = await axios.post(`${API_BASE_URL}vouchers/add`, data, {
      headers: getAuthHeaders(),
    });
    return response.data;
  } catch (error) {
    return handleError(error);
  }
};

const UpdateVoucher = async (id, data) => {
  try {
    const response = await axios.put(`${API_BASE_URL}vouchers/update/${id}`, data, {
      headers: getAuthHeaders(),
    });
    return response.data;
  } catch (error) {
    return handleError(error);
  }
};

const DeleteVoucher = async (id) => {
  try {
    const response = await axios.delete(`${API_BASE_URL}vouchers/delete/${id}`, {
      headers: getAuthHeaders(),
    });
    return response.data;
  } catch (error) {
    return handleError(error);
  }
};

export const voucherService = {
  getVouchers: GetVouchers,
  getMetadata: GetVoucherMetadata,
  getBanks: GetBanks,
  createBank: CreateBank,
  getCurrencies: GetCurrencies,
  createCurrency: CreateCurrency,
  getVoucherById: GetVoucherById,
  createVoucher: CreateVoucher,
  updateVoucher: UpdateVoucher,
  deleteVoucher: DeleteVoucher,
  getEntries(params) { return this.getVouchers(params); },
  getEntryById(id) { return this.getVoucherById(id); },
  createEntry(data) { return this.createVoucher(data); },
  updateEntry(id, data) { return this.updateVoucher(id, data); },
  deleteEntry(id) { return this.deleteVoucher(id); },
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
  DeleteVoucher,
};

export default voucherService;
