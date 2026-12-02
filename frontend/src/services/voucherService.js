import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
  const token = sessionStorage.getItem("token") || localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

// List vouchers with search, filters, pagination, and role scope
const GetVouchers = async (params = {}) => {
  try {
    const response = await axios.get(config.apiUrl + "vouchers/list", {
      params,
      headers: getAuthHeaders()
    });

    if (response.status === 200) {
      return {
        status: 200,
        message: response.data.message || "Vouchers retrieved successfully",
        ...response.data
      };
    }
  } catch (error) {
    console.error("GetVouchers Error:", error.response?.data || error.message);
    return {
      status: error.response?.status || 500,
      message: error.response?.data?.message || "Unable to fetch vouchers. Please try again."
    };
  }
};

// Fetch dropdown metadata options
const GetVoucherMetadata = async (params = {}) => {
  try {
    const response = await axios.get(config.apiUrl + "vouchers/metadata", {
      params,
      headers: getAuthHeaders()
    });

    return {
      status: response.status,
      message: response.data.message || "Metadata retrieved successfully",
      ...response.data
    };
  } catch (error) {
    console.error("GetVoucherMetadata Error:", error.response?.data || error.message);
    return {
      status: error.response?.status || 500,
      message: error.response?.data?.message || "Unable to fetch voucher metadata."
    };
  }
};

// Fetch company bank/cash accounts
const GetBanks = async () => {
  try {
    const response = await axios.get(config.apiUrl + "vouchers/banks", {
      headers: getAuthHeaders()
    });

    return {
      status: response.status,
      message: response.data.message || "Banks retrieved successfully",
      ...response.data
    };
  } catch (error) {
    console.error("GetBanks Error:", error.response?.data || error.message);
    return {
      status: error.response?.status || 500,
      message: error.response?.data?.message || "Unable to fetch banks."
    };
  }
};

// Create new company bank/cash account
const CreateBank = async (data) => {
  try {
    const response = await axios.post(config.apiUrl + "vouchers/banks", data, {
      headers: getAuthHeaders()
    });

    return {
      status: response.status,
      message: response.data.message || "Bank created successfully",
      ...response.data
    };
  } catch (error) {
    console.error("CreateBank Error:", error.response?.data || error.message);
    return {
      status: error.response?.status || 500,
      message: error.response?.data?.message || "Unable to create bank."
    };
  }
};

// Fetch all active currencies
const GetCurrencies = async () => {
  try {
    const response = await axios.get(config.apiUrl + "vouchers/currencies", {
      headers: getAuthHeaders()
    });

    return {
      status: response.status,
      message: response.data.message || "Currencies retrieved successfully",
      ...response.data
    };
  } catch (error) {
    console.error("GetCurrencies Error:", error.response?.data || error.message);
    return {
      status: error.response?.status || 500,
      message: error.response?.data?.message || "Unable to fetch currencies."
    };
  }
};

// Create new currency
const CreateCurrency = async (data) => {
  try {
    const response = await axios.post(config.apiUrl + "vouchers/currencies", data, {
      headers: getAuthHeaders()
    });

    return {
      status: response.status,
      message: response.data.message || "Currency created successfully",
      ...response.data
    };
  } catch (error) {
    console.error("CreateCurrency Error:", error.response?.data || error.message);
    return {
      status: error.response?.status || 500,
      message: error.response?.data?.message || "Unable to create currency."
    };
  }
};

// Get single voucher
const GetVoucherById = async (id) => {
  try {
    const response = await axios.get(config.apiUrl + `vouchers/${id}`, {
      headers: getAuthHeaders()
    });

    return {
      status: response.status,
      message: response.data.message || "Voucher retrieved successfully",
      ...response.data
    };
  } catch (error) {
    console.error("GetVoucherById Error:", error.response?.data || error.message);
    return {
      status: error.response?.status || 500,
      message: error.response?.data?.message || "Unable to fetch voucher."
    };
  }
};

// Create new voucher
const CreateVoucher = async (data) => {
  try {
    const response = await axios.post(config.apiUrl + "vouchers/add", data, {
      headers: getAuthHeaders()
    });

    return {
      status: response.status,
      message: response.data.message || "Voucher created successfully",
      ...response.data
    };
  } catch (error) {
    console.error("CreateVoucher Error:", error.response?.data || error.message);
    return {
      status: error.response?.status || 500,
      message: error.response?.data?.message || "Unable to create voucher."
    };
  }
};

// Update voucher
const UpdateVoucher = async (id, data) => {
  try {
    const response = await axios.put(config.apiUrl + `vouchers/update/${id}`, data, {
      headers: getAuthHeaders()
    });

    return {
      status: response.status,
      message: response.data.message || "Voucher updated successfully",
      ...response.data
    };
  } catch (error) {
    console.error("UpdateVoucher Error:", error.response?.data || error.message);
    return {
      status: error.response?.status || 500,
      message: error.response?.data?.message || "Unable to update voucher."
    };
  }
};

// Delete voucher
const DeleteVoucher = async (id) => {
  try {
    const response = await axios.delete(config.apiUrl + `vouchers/delete/${id}`, {
      headers: getAuthHeaders()
    });

    return {
      status: response.status,
      message: response.data.message || "Voucher deleted successfully",
      ...response.data
    };
  } catch (error) {
    console.error("DeleteVoucher Error:", error.response?.data || error.message);
    return {
      status: error.response?.status || 500,
      message: error.response?.data?.message || "Unable to delete voucher."
    };
  }
};

export const voucherService = {
  getVouchers: async (params = {}) => {
    const query = new URLSearchParams();
    if (params.page !== undefined) query.append("page", params.page);
    if (params.pageSize !== undefined) query.append("pageSize", params.pageSize);
    if (params.search) query.append("search", params.search);
    if (params.type && params.type !== "all") query.append("type", params.type);

    const bankId = params.bankId || params.companyBankId;
    if (bankId && bankId !== "all") query.append("bankId", bankId);

    const fyId = params.financeYearId || params.finanaceYearId;
    if (fyId && fyId !== "all") query.append("financeYearId", fyId);
    if (params.financeYearIds) query.append("financeYearIds", Array.isArray(params.financeYearIds) ? params.financeYearIds.join(",") : params.financeYearIds);

    const headId = params.headId || params.voucherHeadId;
    if (headId && headId !== "all") query.append("headId", headId);

    if (params.status && params.status !== "all") query.append("status", params.status);

    if (params.userId && params.userId !== "all") query.append("userId", params.userId);
    if (params.inchargeUserId && params.inchargeUserId !== "all") query.append("inchargeUserId", params.inchargeUserId);
    if (params.inchargeUserIds) query.append("inchargeUserIds", Array.isArray(params.inchargeUserIds) ? params.inchargeUserIds.join(",") : params.inchargeUserIds);
    if (params.headIds) query.append("headIds", Array.isArray(params.headIds) ? params.headIds.join(",") : params.headIds);
    if (params.companyIds) query.append("companyIds", Array.isArray(params.companyIds) ? params.companyIds.join(",") : params.companyIds);
    if (params.bankIds) query.append("bankIds", Array.isArray(params.bankIds) ? params.bankIds.join(",") : params.bankIds);
    if (params.orderBy) query.append("orderBy", params.orderBy);
    if (params.orderDir) query.append("orderDir", params.orderDir);
    if (params.all) query.append("all", "true");

    if (params.branchId && params.branchId !== "all") query.append("branchId", params.branchId);
    if (params.scope) query.append("scope", params.scope);
    if (params.startDate) query.append("startDate", params.startDate);
    if (params.endDate) query.append("endDate", params.endDate);

    const url = config.apiUrl + `vouchers/list${query.toString() ? `?${query.toString()}` : ""}`;
    const res = await axios.get(url, { headers: getAuthHeaders() });
    return res.data;
  },
  getMetadata: async (params = {}) => {
    const res = await axios.get(config.apiUrl + "vouchers/metadata", { params, headers: getAuthHeaders() });
    return res.data;
  },
  getBanks: async () => {
    const res = await axios.get(config.apiUrl + "vouchers/banks", { headers: getAuthHeaders() });
    return res.data;
  },
  createBank: async (data) => {
    const res = await axios.post(config.apiUrl + "vouchers/banks", data, { headers: getAuthHeaders() });
    return res.data;
  },
  getCurrencies: async () => {
    const res = await axios.get(config.apiUrl + "vouchers/currencies", { headers: getAuthHeaders() });
    return res.data;
  },
  createCurrency: async (data) => {
    const res = await axios.post(config.apiUrl + "vouchers/currencies", data, { headers: getAuthHeaders() });
    return res.data;
  },
  getVoucherById: async (id) => {
    const res = await axios.get(config.apiUrl + `vouchers/${id}`, { headers: getAuthHeaders() });
    return res.data;
  },
  createVoucher: async (data) => {
    const res = await axios.post(config.apiUrl + "vouchers/add", data, { headers: getAuthHeaders() });
    return res.data;
  },
  updateVoucher: async (id, data) => {
    const res = await axios.put(config.apiUrl + `vouchers/update/${id}`, data, { headers: getAuthHeaders() });
    return res.data;
  },
  deleteVoucher: async (id) => {
    const res = await axios.delete(config.apiUrl + `vouchers/delete/${id}`, { headers: getAuthHeaders() });
    return res.data;
  },
  getEntries: function (params) {
    return this.getVouchers(params);
  },
  getEntryById: function (id) {
    return this.getVoucherById(id);
  },
  createEntry: function (data) {
    return this.createVoucher(data);
  },
  updateEntry: function (id, data) {
    return this.updateVoucher(id, data);
  },
  deleteEntry: function (id) {
    return this.deleteVoucher(id);
  }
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
