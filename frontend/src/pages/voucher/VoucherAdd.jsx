/**
 * ============================================================================
 * ADD VOUCHER DEDICATED FORM PAGE (frontend/src/pages/VoucherAdd.jsx)
 * ============================================================================
 * 
 * Separate full-page form (NO popup modal) for creating vouchers in MySQL.
 * Directly saves to the `voucher` table with staff attribution.
 * ============================================================================
 */

import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Receipt,
  Save,
  RotateCcw,
  AlertCircle,
  ArrowUpRight,
  ArrowDownLeft,
  Calendar,
  UserCheck,
  CreditCard,
  IndianRupee,
  FileText,
  CheckCircle2,
  Plus,
  X,
  Landmark,
  Tag,
  Coins,
  Upload,
  Paperclip,
  Trash2,
  ShieldCheck
} from "lucide-react";

import voucherService from "../../services/voucherService";
import voucherHeadService from "../../services/voucherHeadService";
import authService from "../../services/authService";
import { uploadToR2IfNeeded } from "../../services/productImageServices";
import {
  previewVoucherAmounts,
  getLocalDateString,
  calculateVoucherAmounts,
  sanitizeDecimalInput,
  VOUCHER_CURRENCY_OPTIONS,
  getVoucherCurrencySymbol,
  formatVoucherCurrency,
  validateAndBuildVoucherPayload,
  getFinancialYearDateRange,
  isDateInFinancialYear,
  clampDateToFinancialYear
} from "../../helper";

export default function VoucherAdd() {
  const navigate = useNavigate();
  const currentUser = authService.getCurrentUser() || {};
  const isAdmin = (currentUser.role || "").toLowerCase() === "admin";
  const redirectTimerRef = useRef(null);

  const [formData, setFormData] = useState({
    type: "OUT",
    name: "",
    date: getLocalDateString(),
    description: "",
    currency: "INR",
    currencyId: null,
    amount: "",
    discount: "0",
    discountAmount: "0",
    discountMode: "percent",
    tax: "0",
    taxAmount: "0",
    taxMode: "percent",
    total: 0,
    paid: "",
    balance: 0,
    hasCustomPaid: false,
    companyBankId: "",
    voucherHeadId: "",
    finanaceYearId: "",
    inchargeUserId: currentUser.id || "",
    voucher_document: "",
    status: "active"
  });

  const [voucherDocFile, setVoucherDocFile] = useState(null);
  const [compressVoucherDoc, setCompressVoucherDoc] = useState(true);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const [metadata, setMetadata] = useState({
    banks: [],
    financeYears: [],
    inchargeUsers: [],
    voucherHeads: [],
    currencies: []
  });

  const [loading, setLoading] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);
  const [metaLoading, setMetaLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  // Quick Add Bank / Cash Account Modal State
  const [showAddBankModal, setShowAddBankModal] = useState(false);
  const [newBankData, setNewBankData] = useState({ name: "", description: "" });
  const [newBankLoading, setNewBankLoading] = useState(false);
  const [newBankError, setNewBankError] = useState("");

  // Quick Add Voucher Head Modal State
  const [showAddHeadModal, setShowAddHeadModal] = useState(false);
  const [newHeadData, setNewHeadData] = useState({ name: "", description: "" });
  const [newHeadLoading, setNewHeadLoading] = useState(false);
  const [newHeadError, setNewHeadError] = useState("");

  // Quick Add Currency Modal State (connected to DB currency table)
  const [showAddCurrencyModal, setShowAddCurrencyModal] = useState(false);
  const [newCurrencyData, setNewCurrencyData] = useState({ name: "", code: "", symbol: "", exchangeRate: "1.0" });
  const [newCurrencyLoading, setNewCurrencyLoading] = useState(false);
  const [newCurrencyError, setNewCurrencyError] = useState("");

  const handleCreateCurrency = async (e) => {
    e.preventDefault();
    if (!newCurrencyData.name.trim() || !newCurrencyData.code.trim()) {
      setNewCurrencyError("Please provide both Currency Name and Currency Code");
      return;
    }
    setNewCurrencyLoading(true);
    setNewCurrencyError("");
    try {
      const res = await voucherService.createCurrency({
        name: newCurrencyData.name.trim(),
        code: newCurrencyData.code.trim().toUpperCase(),
        symbol: newCurrencyData.symbol.trim() || newCurrencyData.code.trim().toUpperCase(),
        exchangeRate: parseFloat(newCurrencyData.exchangeRate) || 1.0
      });
      if (res?.data) {
        const created = res.data;
        setMetadata((prev) => ({
          ...prev,
          currencies: [...(prev.currencies || []), created]
        }));
        setFormData((prev) => ({
          ...prev,
          currency: created.code,
          currencyId: created.id
        }));
        setShowAddCurrencyModal(false);
        setNewCurrencyData({ name: "", code: "", symbol: "", exchangeRate: "1.0" });
      }
    } catch (err) {
      console.error("Create currency error:", err);
      setNewCurrencyError(err.response?.data?.message || err.message || "Failed to create currency");
    } finally {
      setNewCurrencyLoading(false);
    }
  };

  const handleCreateHead = async (e) => {
    e.preventDefault();
    if (!newHeadData.name.trim()) {
      setNewHeadError("Please enter a voucher head name");
      return;
    }
    setNewHeadLoading(true);
    setNewHeadError("");
    try {
      const res = await voucherHeadService.createVoucherHead({
        name: newHeadData.name.trim(),
        description: newHeadData.description.trim()
      });
      if (res?.data) {
        const created = res.data;
        setMetadata((prev) => ({
          ...prev,
          voucherHeads: [...prev.voucherHeads, created]
        }));
        setFormData((prev) => ({
          ...prev,
          voucherHeadId: created.id
        }));
        setShowAddHeadModal(false);
        setNewHeadData({ name: "", description: "" });
      }
    } catch (err) {
      console.error("Failed to add voucher head:", err);
      setNewHeadError(err.response?.data?.message || err.message || "Failed to create voucher head");
    } finally {
      setNewHeadLoading(false);
    }
  };

  const handleCreateBank = async (e) => {
    e.preventDefault();
    if (!newBankData.name.trim()) {
      setNewBankError("Please enter an account or bank name");
      return;
    }
    setNewBankLoading(true);
    setNewBankError("");
    try {
      const res = await voucherService.createBank({
        name: newBankData.name.trim(),
        description: newBankData.description.trim()
      });
      if (res?.data) {
        const created = res.data;
        setMetadata((prev) => ({
          ...prev,
          banks: [...prev.banks, created]
        }));
        setFormData((prev) => ({
          ...prev,
          companyBankId: created.id
        }));
        setShowAddBankModal(false);
        setNewBankData({ name: "", description: "" });
      }
    } catch (err) {
      console.error("Failed to add bank account:", err);
      setNewBankError(err.response?.data?.message || err.message || "Failed to create account");
    } finally {
      setNewBankLoading(false);
    }
  };

  // Load dropdown metadata from backend
  useEffect(() => {
    let isMounted = true;
    async function loadMeta() {
      setMetaLoading(true);
      try {
        const res = await voucherService.getMetadata({ scope: "form" });
        if (isMounted && res?.data) {
          const rawFinanceYears = res.data.financeYears || [];
          const visibleFinanceYears = isAdmin
            ? rawFinanceYears
            : rawFinanceYears.filter((f) => Number(f.currentYear) === 1);
          const filteredMeta = {
            ...res.data,
            financeYears: visibleFinanceYears
          };
          setMetadata(filteredMeta);
          const activeFy =
            visibleFinanceYears.find((f) => Number(f.currentYear) === 1) ||
            visibleFinanceYears[0] ||
            null;
          const defaultFyId = activeFy?.id || "";
          const defaultBankId = res.data.banks[0]?.id || "";
          const baseCurrency = res.data.currencies?.find((c) => c.isBaseCurrency) || res.data.currencies?.[0];
          const hasCurrentUser = res.data.inchargeUsers.some(
            (u) => Number(u.id) === Number(currentUser.id)
          );
          const defaultInchargeId = hasCurrentUser
            ? currentUser.id
            : res.data.inchargeUsers[0]?.id || "";

          setFormData((prev) => {
            const nextFyId = prev.finanaceYearId || defaultFyId;
            const selectedFy =
              visibleFinanceYears.find((f) => String(f.id) === String(nextFyId)) || activeFy;
            return {
              ...prev,
              finanaceYearId: nextFyId,
              date: selectedFy
                ? clampDateToFinancialYear(prev.date || getLocalDateString(), selectedFy)
                : prev.date || getLocalDateString(),
              companyBankId: prev.companyBankId || defaultBankId,
              inchargeUserId: defaultInchargeId || "",
              currency: prev.currencyId ? prev.currency : baseCurrency?.code || prev.currency || "INR",
              currencyId: prev.currencyId || baseCurrency?.id || null
            };
          });
        }
      } catch (err) {
        console.error("Failed to load metadata:", err);
        if (isMounted) {
          setError("Failed to load metadata dropdowns. Please ensure backend is running.");
        }
      } finally {
        if (isMounted) setMetaLoading(false);
      }
    }
    loadMeta();
    return () => {
      isMounted = false;
    };
  }, []);

  // Default fallback currency options
  const CURRENCY_OPTIONS = VOUCHER_CURRENCY_OPTIONS;

  const getCurrencySymbol = (code = formData.currency || "INR") =>
    getVoucherCurrencySymbol(code, metadata.currencies);

  // Format currency helper
  const formatCurrency = (val, curr = formData.currency || "INR") =>
    formatVoucherCurrency(val, curr, "", metadata.currencies);

  // Dynamic calculation for amount, discount, discountAmount, tax, taxAmount, total, paid, balance
  // Powered by centralized calculateVoucherAmounts / findAmountValues helper formula
  const handleAmountChange = (field, value) => {
    const cleanValue = sanitizeDecimalInput(value);
    setFormData((prev) => calculateVoucherAmounts(prev, field, cleanValue));
    setError("");
  };

  const handleMarkFullPaid = () => {
    setFormData((prev) => ({
      ...prev,
      hasCustomPaid: false,
      paid: prev.total > 0 ? prev.total.toString() : "0",
      balance: 0
    }));
  };

  const handleReset = () => {
    const activeFy =
      metadata.financeYears.find((f) => Number(f.currentYear) === 1) ||
      metadata.financeYears[0] ||
      null;
    const baseCur = metadata.currencies?.find((c) => c.isBaseCurrency) || metadata.currencies?.[0];
    const hasCurrentUser = metadata.inchargeUsers.some(
      (u) => Number(u.id) === Number(currentUser.id)
    );
    const defaultInchargeId = hasCurrentUser
      ? currentUser.id
      : metadata.inchargeUsers[0]?.id || "";

    setFormData({
      type: "OUT",
      name: "",
      date: activeFy
        ? clampDateToFinancialYear(getLocalDateString(), activeFy)
        : getLocalDateString(),
      description: "",
      currency: baseCur?.code || "INR",
      currencyId: baseCur?.id || null,
      amount: "",
      discount: "0",
      discountAmount: "0",
      discountMode: "percent",
      tax: "0",
      taxAmount: "0",
      taxMode: "percent",
      total: 0,
      paid: "",
      balance: 0,
      hasCustomPaid: false,
      companyBankId: metadata.banks[0]?.id || "",
      voucherHeadId: "",
      finanaceYearId: activeFy?.id || metadata.financeYears[0]?.id || "",
      inchargeUserId: defaultInchargeId,
      voucher_document: "",
      status: "active"
    });
    setVoucherDocFile(null);
    setCompressVoucherDoc(true);
    setError("");
    setSuccessMsg("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || isRedirecting || uploadingDoc) return;
    setError("");

    // 1. Upload voucher document to Cloudflare R2 herbsgreen-storage-voucher if selected
    let docUrl = formData.voucher_document || null;
    if (voucherDocFile) {
      setUploadingDoc(true);
      try {
        const uploadedUrl = await uploadToR2IfNeeded(voucherDocFile, "Voucher", voucherDocFile.name, compressVoucherDoc);
        docUrl = uploadedUrl;
      } catch (uploadErr) {
        setError(uploadErr.message || "Failed to upload voucher document to Cloudflare R2.");
        setUploadingDoc(false);
        return;
      } finally {
        setUploadingDoc(false);
      }
    }

    const { error: validationError, payload } = validateAndBuildVoucherPayload(
      { ...formData, voucher_document: docUrl },
      {
        requireName: false,
        financeYears: metadata.financeYears,
        isAdmin
      }
    );
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const res = await voucherService.createVoucher({
        ...payload,
        voucher_document: docUrl,
        date: payload.date || getLocalDateString()
      });
      if (res?.success) {
        setIsRedirecting(true);
        setSuccessMsg(`Voucher ${res.data?.name || ""} created successfully!`);
        redirectTimerRef.current = setTimeout(() => {
          navigate("/vouchers");
        }, 800);
      } else {
        setError(res?.message || "Failed to create voucher entry.");
      }
    } catch (err) {
      console.error("Create voucher error:", err);
      setError(
        err.response?.data?.message || err.message || "An unexpected error occurred while saving voucher."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12 animate-fadeIn">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/vouchers")}
            className="group flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Back to Vouchers"
          >
            <ArrowLeft size={18} className="transition group-hover:-translate-x-0.5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                <Receipt size={16} />
              </span>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Record New Voucher
              </h1>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Logged by: <span className="font-semibold text-emerald-600">{currentUser.name || "User"}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/vouchers")}
            className="btn"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="voucher-add-form"
            disabled={loading || metaLoading || isRedirecting}
            className="btn-primary flex items-center gap-2"
          >
            <Save size={16} />
            <span>{loading ? "Saving Voucher..." : "Save Voucher"}</span>
          </button>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800 shadow-sm dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300 animate-shake">
          <AlertCircle size={18} className="shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Success Alert */}
      {successMsg && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      <form id="voucher-add-form" onSubmit={handleSubmit} className="space-y-6">
        {/* Card 1: Voucher Nature Selection */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2">
            <span>1. Voucher Nature & Transaction Direction</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setFormData((prev) => ({ ...prev, type: "OUT" }))}
              className={`flex items-start gap-4 p-4 rounded-xl border-2 text-left transition ${formData.type === "OUT"
                  ? "border-rose-500 bg-rose-50/70 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 shadow-sm"
                  : "border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 text-slate-600 dark:text-slate-400"
                }`}
            >
              <div className={`p-2.5 rounded-xl shrink-0 ${formData.type === "OUT" ? "bg-rose-500 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-600"}`}>
                <ArrowUpRight size={22} />
              </div>
              <div>
                <span className="block text-sm font-bold">OUT (Payment / Expense / Debit)</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 block">
                  Money going out for vendor payments, bills, staff salary, office rent, TA, or petty cash expenses.
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setFormData((prev) => ({ ...prev, type: "IN" }))}
              className={`flex items-start gap-4 p-4 rounded-xl border-2 text-left transition ${formData.type === "IN"
                  ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 shadow-sm"
                  : "border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 text-slate-600 dark:text-slate-400"
                }`}
            >
              <div className={`p-2.5 rounded-xl shrink-0 ${formData.type === "IN" ? "bg-emerald-500 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-600"}`}>
                <ArrowDownLeft size={22} />
              </div>
              <div>
                <span className="block text-sm font-bold">IN (Receipt / Income / Credit)</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 mt-1 block">
                  Money coming in from customer payments, sales receipts, refunds, or owner capital infusions.
                </span>
              </div>
            </button>
          </div>
        </div>

        {/* Card 2: Particulars, Narration & Remarks */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2">
            <FileText size={16} className="text-slate-400" />
            <span>2. Particulars, Narration & Remarks</span>
          </h2>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Description / Voucher Narration
              </label>
              <span className="text-[11px] text-slate-400">{formData.description.length}/250</span>
            </div>
            <textarea
              rows={3}
              maxLength={250}
              value={formData.description}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="e.g. Paid office internet and electricity bill for month of March; or client token advance."
              className="input text-sm"
            />
            <p className="mt-1 text-[11px] text-slate-400">Detailed memo for audit trail and ledger verification</p>
          </div>
        </div>

        {/* Card 3: Accounting Details & In-Charge */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2">
            <span>3. Accounting Accounts & Personnel</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Voucher Number */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                <Receipt size={14} className="text-slate-400" />
                <span>Voucher Number / Reference</span>
              </label>
              <input
                type="text"
                maxLength={250}
                value={formData.name}
                onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Auto-generated (e.g. VCH-2026-0001)"
                className="input text-sm"
              />
              <p className="mt-1 text-[11px] text-slate-400">Leave blank to auto-generate sequentially</p>
            </div>

            {/* Bank / Cash Account */}
            <div>
              <div className="flex items-center justify-between mb-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                  <CreditCard size={14} className="text-slate-400 shrink-0" />
                  <span className="truncate">Bank / Cash Mode *</span>
                </label>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewBankError("");
                      setNewBankData({ name: "", description: "" });
                      setShowAddBankModal(true);
                    }}
                    className="shrink-0 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 ml-1"
                  >
                    <Plus size={11} />
                    <span>Add</span>
                  </button>
                )}
              </div>
              <select
                value={formData.companyBankId}
                onChange={(e) => setFormData((prev) => ({ ...prev, companyBankId: e.target.value }))}
                required
                className="input text-sm"
              >
                <option value="">Select Account</option>
                {metadata.banks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">Account from which funds flow</p>
            </div>

            {/* Financial Year */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                <Calendar size={14} className="text-slate-400" />
                <span>Financial Year *</span>
              </label>
              <select
                value={formData.finanaceYearId}
                onChange={(e) => {
                  const nextFyId = e.target.value;
                  const nextFy = metadata.financeYears.find((fy) => String(fy.id) === String(nextFyId));
                  setError("");
                  setFormData((prev) => ({
                    ...prev,
                    finanaceYearId: nextFyId,
                    date: nextFy ? clampDateToFinancialYear(prev.date, nextFy) : prev.date
                  }));
                }}
                required
                className="input text-sm"
              >
                <option value="">Select Financial Year</option>
                {metadata.financeYears.map((fy) => (
                  <option key={fy.id} value={fy.id}>
                    {fy.name} {fy.currentYear === 1 ? "(Active)" : ""}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">
                {isAdmin ? "Accounting fiscal period" : "Active financial year only"}
              </p>
            </div>

            {/* Voucher Date */}
            {(() => {
              const selectedFy = metadata.financeYears.find(
                (fy) => String(fy.id) === String(formData.finanaceYearId)
              );
              const fyRange = getFinancialYearDateRange(selectedFy);
              const dateMatchesFy =
                !selectedFy || !formData.date || isDateInFinancialYear(formData.date, selectedFy);
              return (
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    <Calendar size={14} className="text-slate-400" />
                    <span>Voucher Date *</span>
                  </label>
                  <input
                    type="date"
                    required
                    min={fyRange?.startDate || undefined}
                    max={fyRange?.endDate || undefined}
                    value={formData.date}
                    onChange={(e) => {
                      setError("");
                      setFormData((prev) => ({ ...prev, date: e.target.value }));
                    }}
                    className={`input text-sm ${
                      !dateMatchesFy ? "border-rose-400 focus:border-rose-500" : ""
                    }`}
                  />
                  <p
                    className={`mt-1 text-[11px] ${
                      !dateMatchesFy ? "font-semibold text-rose-600" : "text-slate-400"
                    }`}
                  >
                    {!dateMatchesFy && fyRange
                      ? `Date must be between ${fyRange.startDate} and ${fyRange.endDate}`
                      : fyRange
                      ? `Valid: ${fyRange.startDate} to ${fyRange.endDate}`
                      : "Date of transaction"}
                  </p>
                </div>
              );
            })()}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5 pt-5 border-t border-slate-100 dark:border-slate-800">
            {/* Voucher Head */}
            <div>
              <div className="flex items-center justify-between mb-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                  <Tag size={14} className="text-slate-400 shrink-0" />
                  <span className="truncate">Voucher Head</span>
                </label>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewHeadError("");
                      setNewHeadData({ name: "", description: "" });
                      setShowAddHeadModal(true);
                    }}
                    className="shrink-0 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 ml-1"
                  >
                    <Plus size={11} />
                    <span>Add</span>
                  </button>
                )}
              </div>
              <select
                value={formData.voucherHeadId}
                onChange={(e) => setFormData((prev) => ({ ...prev, voucherHeadId: e.target.value }))}
                className="input text-sm"
              >
                <option value="">Select Voucher Head (Optional)</option>
                {metadata.voucherHeads.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">Expense or income category</p>
            </div>

            {/* Accountant / In-Charge */}
            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                <UserCheck size={14} className="text-slate-400" />
                <span>Handled By / In-Charge *</span>
              </label>
              <select
                value={formData.inchargeUserId}
                onChange={(e) => setFormData((prev) => ({ ...prev, inchargeUserId: e.target.value }))}
                required
                className="input text-sm"
              >
                <option value="">Select In-Charge</option>
                {metadata.inchargeUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {(u.role || "").toLowerCase().includes("admin") ? "Admin" : "Accountant"} ({u.email})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">Personnel responsible for handling the transaction</p>
            </div>

            {/* Voucher Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Voucher Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
                className="input text-sm"
              >
                <option value="active">Active (Confirmed)</option>
                <option value="inactive">Inactive</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-400">Operational status</p>
            </div>
          </div>
        </div>

        {/* Card 4: Financial Calculations */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <IndianRupee size={16} className="text-slate-400" />
              <span>4. Financial Amounts & Settlement Breakdown</span>
            </h2>

            <button
              type="button"
              onClick={handleMarkFullPaid}
              className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 underline dark:text-emerald-400"
            >
              Mark Fully Settled (Paid = Total)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {/* Currency Name (Loaded from DB currency table) */}
            <div>
              <div className="flex items-center justify-between mb-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 truncate">
                  <Coins size={14} className="text-slate-400 shrink-0" />
                  <span className="truncate">Currency Name *</span>
                </label>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewCurrencyError("");
                      setNewCurrencyData({ name: "", code: "", symbol: "", exchangeRate: "1.0" });
                      setShowAddCurrencyModal(true);
                    }}
                    className="shrink-0 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5 ml-1"
                  >
                    <Plus size={11} />
                    <span>Add</span>
                  </button>
                )}
              </div>
              <select
                value={formData.currency}
                onChange={(e) => {
                  const selectedCode = e.target.value;
                  const match = (metadata.currencies || []).find((c) => (c.code || c.value) === selectedCode);
                  setFormData((prev) => ({
                    ...prev,
                    currency: selectedCode,
                    currencyId: match?.id || null
                  }));
                }}
                className="input text-sm font-medium"
                required
              >
                {(metadata.currencies && metadata.currencies.length > 0
                  ? metadata.currencies
                  : CURRENCY_OPTIONS
                ).map((c) => (
                  <option key={c.id || c.code} value={c.code || c.value}>
                    {c.code || c.value} — {c.name} ({c.symbol || c.code})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-slate-400">Database currency table</p>
            </div>

            {/* Base Amount */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Base Amount ({getCurrencySymbol(formData.currency)}) *
              </label>
              <input
                type="text"
                inputMode="decimal"
                required
                value={formData.amount}
                onChange={(e) => handleAmountChange("amount", e.target.value)}
                placeholder="0.00"
                className="input text-base font-bold text-slate-900 dark:text-slate-100"
              />
              <p className="mt-1 text-[11px] text-slate-400">Principal transaction amount</p>
            </div>

            {/* Discount (%) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Discount (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={formData.discount}
                onChange={(e) => handleAmountChange("discount", e.target.value)}
                placeholder="0.00"
                className="input text-sm"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                {(() => {
                  const calc = previewVoucherAmounts(formData);
                  return `Deduction: ${formatCurrency(calc.discountAmount, formData.currency)}`;
                })()}
              </p>
            </div>

            {/* Discount Amount */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Discount Amount ({getCurrencySymbol(formData.currency)})
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={formData.discountAmount}
                onChange={(e) => handleAmountChange("discountAmount", e.target.value)}
                placeholder="0.00"
                className="input text-sm font-medium"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                {(() => {
                  const rawDisc = Number(formData.discount) || 0;
                  const discDisplay = rawDisc === 0
                    ? "0"
                    : rawDisc >= 0.0001
                      ? String(Number(rawDisc.toFixed(4)))
                      : String(formData.discount || rawDisc).slice(0, 14).replace(/\.?0+$/, "");
                  return `Calculated rate: ${discDisplay}%`;
                })()}
              </p>
            </div>

            {/* Tax / GST (%) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Tax / GST (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={formData.tax}
                onChange={(e) => handleAmountChange("tax", e.target.value)}
                placeholder="0.00"
                className="input text-sm"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                {(() => {
                  const calc = previewVoucherAmounts(formData);
                  return `Tax addition: ${formatCurrency(calc.taxAmount, formData.currency)}`;
                })()}
              </p>
            </div>

            {/* Tax / GST Amount */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Tax / GST Amount ({getCurrencySymbol(formData.currency)})
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={formData.taxAmount}
                onChange={(e) => handleAmountChange("taxAmount", e.target.value)}
                placeholder="0.00"
                className="input text-sm font-medium"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                {(() => {
                  const rawTax = Number(formData.tax) || 0;
                  const taxDisplay = rawTax === 0
                    ? "0"
                    : rawTax >= 0.0001
                      ? String(Number(rawTax.toFixed(4)))
                      : String(formData.tax || rawTax).slice(0, 14).replace(/\.?0+$/, "");
                  return `Calculated rate: ${taxDisplay}%`;
                })()}
              </p>
            </div>
          </div>

          {/* Real-time Summary Cards */}
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
            {/* Total Payable */}
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-700 dark:bg-slate-900">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Net Total {formData.type === "OUT" ? "Payable" : "Receivable"}
              </span>
              <div className="mt-1 text-lg font-black text-slate-900 dark:text-slate-100">
                {formatCurrency(formData.total, formData.currency)}
              </div>
              <span className="text-[11px] text-slate-400">
                {(() => {
                  const calc = previewVoucherAmounts(formData);
                  return `Actual (${formatCurrency(calc.actualAmount, formData.currency)}) + Tax (${formatCurrency(calc.taxAmount, formData.currency)})`;
                })()}
              </span>
            </div>

            {/* Paid Amount Input */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 mb-1">
                Amount Paid / Settled ({getCurrencySymbol(formData.currency)})
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={formData.paid}
                onChange={(e) => handleAmountChange("paid", e.target.value)}
                placeholder={formData.hasCustomPaid ? "0.00" : (formData.total ? formData.total.toString() : "0.00")}
                className="input text-base font-bold text-emerald-700 dark:text-emerald-300 bg-white dark:bg-slate-900"
              />
              <span className="mt-1 block text-[11px] text-emerald-600/80">Funds transferred immediately</span>
            </div>

            {/* Balance Due Card */}
            <div className={`rounded-xl border p-3.5 ${formData.balance !== 0
                ? "border-rose-200 bg-rose-50/60 dark:border-rose-900/60 dark:bg-rose-950/20"
                : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900"
              }`}>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                {formData.balance < 0 ? "Overpayment Error" : "Balance Due / Outstanding"}
              </span>
              <div className={`mt-1 text-lg font-black ${formData.balance !== 0 ? "text-rose-600" : "text-slate-900 dark:text-slate-100"}`}>
                {formatCurrency(formData.balance, formData.currency)}
              </div>
              <span className={`text-[11px] ${formData.balance < 0 ? "text-rose-600 font-semibold" : "text-slate-400"}`}>
                {formData.balance < 0
                  ? "Exceeds net total — reduce Paid amount"
                  : formData.balance > 0
                    ? "Pending future settlement"
                    : "Fully settled (Zero balance)"}
              </span>
            </div>
          </div>
        </div>

        {/* Card 5: Voucher Document */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Paperclip size={16} className="text-slate-400" />
              <span>5. Voucher Document</span>
            </h2>

            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-medium text-slate-600 dark:text-slate-300">
                <ShieldCheck size={12} className="text-emerald-500" />
                R2 Private Storage (herbsgreen-storage-voucher)
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {/* Compression Checkbox */}
            <div className="flex items-start gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <input
                type="checkbox"
                id="compressVoucherDoc"
                checked={compressVoucherDoc}
                onChange={(e) => setCompressVoucherDoc(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 dark:border-slate-700 dark:bg-slate-900 cursor-pointer"
              />
              <label htmlFor="compressVoucherDoc" className="cursor-pointer text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200 block">
                  Compress document / image on upload
                </span>
                <span className="text-slate-500 dark:text-slate-400 block mt-0.5">
                  {compressVoucherDoc
                    ? "Automatically optimizes image and PDF files before uploading to Cloudflare R2."
                    : "Upload original full-resolution file without compression."}
                </span>
              </label>
            </div>

            {/* Document File Selector */}
            {voucherDocFile ? (
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                    <FileText size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {voucherDocFile.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {(voucherDocFile.size / 1024).toFixed(1)} KB • {voucherDocFile.type || "Document"} • Target: herbsgreen-storage-voucher/Voucher/
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setVoucherDocFile(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 transition"
                  title="Remove selected file"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50/50 p-6 text-center transition hover:border-emerald-500 hover:bg-emerald-50/20 dark:border-slate-700 dark:bg-slate-800/30 dark:hover:border-emerald-500 cursor-pointer">
                <Upload size={28} className="text-slate-400 mb-2" />
                <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Click to select voucher document or invoice receipt
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Supported: PDF, JPG, PNG, WEBP (Max 25MB) • Saved as private document
                </p>
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setVoucherDocFile(file);
                  }}
                  className="hidden"
                />
              </label>
            )}
          </div>
        </div>

        {/* Bottom Actions Bar */}
        <div className="flex items-center justify-between pt-4">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <RotateCcw size={14} />
            <span>Reset Form</span>
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/vouchers")}
              className="btn"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || metaLoading || isRedirecting}
              className="btn-primary flex items-center gap-2 shadow-sm"
            >
              <Save size={16} />
              <span>{loading ? "Saving Voucher..." : "Save Voucher"}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Quick Add Bank / Cash Account Modal */}
      {showAddBankModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <Landmark size={20} className="text-emerald-600" />
                <h3 className="font-bold text-base">Add Bank / Cash Account</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddBankModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            {newBankError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertCircle size={15} className="shrink-0" />
                <span>{newBankError}</span>
              </div>
            )}

            <form onSubmit={handleCreateBank} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Account / Bank Name *
                </label>
                <input
                  type="text"
                  required
                  value={newBankData.name}
                  onChange={(e) => setNewBankData({ ...newBankData, name: e.target.value })}
                  placeholder="e.g. Canara Bank, Petty Cash Counter, UPI..."
                  className="input text-sm"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Account Details / Notes (Optional)
                </label>
                <input
                  type="text"
                  value={newBankData.description}
                  onChange={(e) => setNewBankData({ ...newBankData, description: e.target.value })}
                  placeholder="e.g. Current A/C 9876543210, Operations"
                  className="input text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddBankModal(false)}
                  className="btn text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newBankLoading}
                  className="btn-primary text-xs flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>{newBankLoading ? "Saving..." : "Save Account"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Add Voucher Head Modal */}
      {showAddHeadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <Tag size={20} className="text-emerald-600" />
                <h3 className="font-bold text-base">Add Voucher Head</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddHeadModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            {newHeadError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertCircle size={15} className="shrink-0" />
                <span>{newHeadError}</span>
              </div>
            )}

            <form onSubmit={handleCreateHead} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Voucher Head Name *
                </label>
                <input
                  type="text"
                  required
                  value={newHeadData.name}
                  onChange={(e) => setNewHeadData({ ...newHeadData, name: e.target.value })}
                  placeholder="e.g. Office Expenses, Vendor Payment, Travel..."
                  className="input text-sm"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Description / Notes (Optional)
                </label>
                <input
                  type="text"
                  value={newHeadData.description}
                  onChange={(e) => setNewHeadData({ ...newHeadData, description: e.target.value })}
                  placeholder="e.g. Daily office operations, stationery, electricity"
                  className="input text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddHeadModal(false)}
                  className="btn text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newHeadLoading}
                  className="btn-primary text-xs flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>{newHeadLoading ? "Saving..." : "Save Head"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Add Currency Modal (Connected to DB currency table) */}
      {showAddCurrencyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <Coins size={20} className="text-emerald-600" />
                <h3 className="font-bold text-base">Add New Currency</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddCurrencyModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            {newCurrencyError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                <AlertCircle size={15} className="shrink-0" />
                <span>{newCurrencyError}</span>
              </div>
            )}

            <form onSubmit={handleCreateCurrency} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Currency Name *
                </label>
                <input
                  type="text"
                  required
                  value={newCurrencyData.name}
                  onChange={(e) => setNewCurrencyData({ ...newCurrencyData, name: e.target.value })}
                  placeholder="e.g. Japanese Yen, Canadian Dollar..."
                  className="input text-sm"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Currency Code *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={newCurrencyData.code}
                    onChange={(e) => setNewCurrencyData({ ...newCurrencyData, code: e.target.value.toUpperCase() })}
                    placeholder="e.g. JPY, CAD"
                    className="input text-sm font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Currency Symbol *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={10}
                    value={newCurrencyData.symbol}
                    onChange={(e) => setNewCurrencyData({ ...newCurrencyData, symbol: e.target.value })}
                    placeholder="e.g. ¥, C$, $"
                    className="input text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Exchange Rate vs Base (Optional)
                </label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={newCurrencyData.exchangeRate}
                  onChange={(e) => setNewCurrencyData({ ...newCurrencyData, exchangeRate: sanitizeDecimalInput(e.target.value) })}
                  placeholder="1.00"
                  className="input text-sm"
                />
                <p className="mt-1 text-[11px] text-slate-400">Conversion multiplier against base currency</p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCurrencyModal(false)}
                  className="btn text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newCurrencyLoading}
                  className="btn-primary text-xs flex items-center gap-1.5"
                >
                  <Plus size={14} />
                  <span>{newCurrencyLoading ? "Saving..." : "Save Currency"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

