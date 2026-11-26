/**
 * ============================================================================
 * VOUCHER API SERVICE (frontend/src/services/voucherService.js)
 * ============================================================================
 * 
 * Direct API client for vouchers connected to the MySQL `voucher` table.
 * ============================================================================
 */

import api from "./api";

export const voucherService = {
  // 1. List vouchers with search, filters, pagination, and role scope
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

    const url = `/vouchers${query.toString() ? `?${query.toString()}` : ""}`;
    const res = await api.get(url);
    return res.data;
  },

  // 2. Fetch dropdown metadata options
  getMetadata: async (params = {}) => {
    const res = await api.get("/vouchers/metadata", { params });
    return res.data;
  },

  // 2b. Fetch company bank/cash accounts
  getBanks: async () => {
    const res = await api.get("/vouchers/banks");
    return res.data;
  },

  // 2c. Create new company bank/cash account
  createBank: async (data) => {
    const res = await api.post("/vouchers/banks", data);
    return res.data;
  },

  // 2d. Fetch all active currencies from database currency table
  getCurrencies: async () => {
    const res = await api.get("/vouchers/currencies");
    return res.data;
  },

  // 2e. Create new currency in database currency table
  createCurrency: async (data) => {
    const res = await api.post("/vouchers/currencies", data);
    return res.data;
  },

  // 3. Get single voucher
  getVoucherById: async (id) => {
    const res = await api.get(`/vouchers/${id}`);
    return res.data;
  },

  // 4. Create new voucher
  createVoucher: async (data) => {
    const res = await api.post("/vouchers", data);
    return res.data;
  },

  // 5. Update voucher
  updateVoucher: async (id, data) => {
    const res = await api.put(`/vouchers/${id}`, data);
    return res.data;
  },

  // 6. Delete voucher
  deleteVoucher: async (id) => {
    const res = await api.delete(`/vouchers/${id}`);
    return res.data;
  },

  // Aliases for backward compatibility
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

export default voucherService;

