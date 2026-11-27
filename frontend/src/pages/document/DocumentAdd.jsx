/**
 * ============================================================================
 * ADD DOCUMENT FULL PAGE (frontend/src/pages/DocumentAdd.jsx)
 * ============================================================================
 * 
 * Dedicated standalone page (NO popup modal) for creating documents:
 *   - Sale, Purchase, Delivery Challan
 *   - Line items builder linked to MySQL `document_item`
 *   - Direct save via documentService.createDocument
 *   - Auto-redirect back to /documents upon success
 * ============================================================================
 */

import { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  FileText,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Building2,
  Calendar,
  Layers,
  Truck,
  ArrowDownLeft,
  ArrowUpRight,
  IndianRupee,
  Info
} from "lucide-react";

import documentService from "../../services/documentService";
import authService from "../../services/authService";
import {
  getLocalDateString,
  formatVoucherCurrency,
  getFinancialYearDateRange,
  isDateInFinancialYear,
  clampDateToFinancialYear
} from "../../helper";

export default function DocumentAdd() {
  const navigate = useNavigate();
  const currentUser = authService.getCurrentUser() || {};
  const isAdmin = (currentUser.role || "").toLowerCase() === "admin";
  const redirectTimerRef = useRef(null);

  // Metadata
  const [metadata, setMetadata] = useState({
    types: [],
    statuses: [],
    companies: [],
    financeYears: [],
    items: [],
    scales: []
  });

  // Form State
  const initialForm = {
    type: "sale",
    document_type: "Tax Invoice",
    document_reference_number: "",
    date: getLocalDateString(),
    company_id: "",
    finance_year_id: "",
    status: "active",
    private_note: "",
    public_note: "",
    document_items: [
      {
        item_id: "",
        scale_id: "",
        description: "",
        price: "",
        quantity: 1,
        discountPercentage: 0,
        taxPercentage: 0,
        inclusive_tax: false
      }
    ]
  };

  const [formData, setFormData] = useState(initialForm);
  const [loading, setLoading] = useState(false);
  const [metaLoading, setMetaLoading] = useState(true);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Clean up redirect timer
  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  // Load Metadata
  useEffect(() => {
    let isMounted = true;
    const fetchMeta = async () => {
      try {
        setMetaLoading(true);
        const res = await documentService.getMetadata();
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

          setFormData((prev) => {
            const nextFyId = prev.finance_year_id || defaultFyId;
            const selectedFy =
              visibleFinanceYears.find((f) => String(f.id) === String(nextFyId)) || activeFy;
            return {
              ...prev,
              finance_year_id: nextFyId,
              date: selectedFy
                ? clampDateToFinancialYear(prev.date || getLocalDateString(), selectedFy)
                : prev.date || getLocalDateString(),
              company_id: prev.company_id || res.data.companies?.[0]?.id || ""
            };
          });
        }
      } catch (err) {
        console.error("Failed to load metadata:", err);
        if (isMounted) setError("Failed to load companies or items metadata.");
      } finally {
        if (isMounted) setMetaLoading(false);
      }
    };

    fetchMeta();
    return () => {
      isMounted = false;
    };
  }, []);

  // Update default document_type when type changes
  const handleTypeChange = (newType) => {
    let defaultDocType = "Tax Invoice";
    if (newType === "purchase") defaultDocType = "Purchase Order";
    else if (newType === "delivery challan") defaultDocType = "Delivery Challan";

    setFormData((prev) => ({
      ...prev,
      type: newType,
      document_type: defaultDocType
    }));
  };

  // Add Item Line
  const handleAddItemLine = () => {
    setFormData((prev) => ({
      ...prev,
      document_items: [
        ...prev.document_items,
        {
          item_id: "",
          scale_id: "",
          description: "",
          price: "",
          quantity: 1,
          discountPercentage: 0,
          taxPercentage: 0,
          inclusive_tax: false
        }
      ]
    }));
  };

  // Remove Item Line
  const handleRemoveItemLine = (index) => {
    setFormData((prev) => {
      if (prev.document_items.length <= 1) return prev;
      return {
        ...prev,
        document_items: prev.document_items.filter((_, i) => i !== index)
      };
    });
  };

  // Handle Item Row Change
  const handleItemRowChange = (index, field, value) => {
    setFormData((prev) => {
      const updated = [...prev.document_items];
      const row = { ...updated[index], [field]: value };

      // Auto-fill price, tax, discount when item is selected
      if (field === "item_id") {
        const catalogItem = metadata.items.find((i) => String(i.id) === String(value));
        if (catalogItem) {
          row.price = catalogItem.price || 0;
          row.discountPercentage = catalogItem.discountPercentage || 0;
          row.taxPercentage = catalogItem.taxPercentage || 0;
          if (!row.description && catalogItem.description) {
            row.description = catalogItem.description;
          }
        }
      }

      updated[index] = row;
      return { ...prev, document_items: updated };
    });
  };

  // Compute Live Totals
  const calculations = useMemo(() => {
    let subtotal = 0;
    let totalDiscount = 0;
    let totalTax = 0;
    let grandTotal = 0;

    formData.document_items.forEach((item) => {
      const price = Math.max(0, Number(item.price) || 0);
      const qty = Math.max(1, Number(item.quantity) || 1);
      const discPct = Math.max(0, Math.min(100, Number(item.discountPercentage) || 0));
      const taxPct = Math.max(0, Math.min(100, Number(item.taxPercentage) || 0));
      const isInclusive = Boolean(item.inclusive_tax);

      const gross = price * qty;
      let lineSub;
      let lineDisc;
      let lineTax;
      let lineTotal;
      if (isInclusive) {
        const divisor = 1 + taxPct / 100;
        lineSub = taxPct > 0 ? gross / divisor : gross;
        lineDisc = lineSub * (discPct / 100);
        const taxable = Math.max(0, lineSub - lineDisc);
        lineTotal = Math.max(0, gross * (1 - discPct / 100));
        lineTax = Math.max(0, lineTotal - taxable);
      } else {
        lineSub = gross;
        lineDisc = lineSub * (discPct / 100);
        const taxable = Math.max(0, lineSub - lineDisc);
        lineTax = taxable * (taxPct / 100);
        lineTotal = taxable + lineTax;
      }

      subtotal += lineSub;
      totalDiscount += lineDisc;
      totalTax += lineTax;
      grandTotal += lineTotal;
    });

    return {
      total_item: formData.document_items.length,
      total_sub: Number(subtotal.toFixed(2)),
      total_discount: Number(totalDiscount.toFixed(2)),
      total_tax: Number(totalTax.toFixed(2)),
      grand_total: Number(grandTotal.toFixed(2))
    };
  }, [formData.document_items]);

  // Handle Financial Year change (clamps date into selected FY, matching Voucher method)
  const handleFinancialYearChange = (nextFyId) => {
    const nextFy = metadata.financeYears.find((fy) => String(fy.id) === String(nextFyId));
    setError("");
    setFormData((prev) => ({
      ...prev,
      finance_year_id: nextFyId,
      date: nextFy ? clampDateToFinancialYear(prev.date, nextFy) : prev.date
    }));
  };

  // Handle Document Date change
  const handleDateChange = (newDate) => {
    setError("");
    setFormData((prev) => ({ ...prev, date: newDate }));
  };

  // Handle Form Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setError("");
      setSuccessMsg("");

      // Validate Financial Year
      if (!formData.finance_year_id) {
        setError("Financial Year is required.");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      // Validate Document Date against selected Financial Year
      if (!formData.date) {
        setError("Document Date is required.");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      const selectedFy = metadata.financeYears.find(
        (fy) => String(fy.id) === String(formData.finance_year_id)
      );
      if (selectedFy && !isDateInFinancialYear(formData.date, selectedFy)) {
        const fyRange = getFinancialYearDateRange(selectedFy);
        setError(
          `Document Date (${formData.date}) must fall within the selected Financial Year ${selectedFy.name || ""}${
            fyRange ? ` (${fyRange.startDate} to ${fyRange.endDate})` : ""
          }`
        );
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      // Validate at least one item selected
      const validItems = formData.document_items.filter((item) => item.item_id);
      if (validItems.length === 0) {
        setError("Please add at least one line item with a selected product.");
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }

      setLoading(true);

      const payload = {
        type: formData.type,
        document_type: formData.document_type || "Tax Invoice",
        document_reference_number: formData.document_reference_number.trim() || undefined,
        document_date: formData.date,
        date: formData.date,
        company_id: formData.company_id || undefined,
        finance_year_id: formData.finance_year_id || undefined,
        status: formData.status,
        private_note: formData.private_note.trim() || undefined,
        public_note: formData.public_note.trim() || undefined,
        document_items: validItems.map((item) => ({
          item_id: item.item_id,
          scale_id: item.scale_id ? Number(item.scale_id) : undefined,
          description: item.description?.trim() || undefined,
          price: Number(item.price) || 0,
          quantity: Number(item.quantity) || 1,
          discountPercentage: Number(item.discountPercentage) || 0,
          taxPercentage: Number(item.taxPercentage) || 0,
          inclusive_tax: Boolean(item.inclusive_tax)
        }))
      };

      const res = await documentService.createDocument(payload);

      if (res?.success) {
        const ref = res.data?.document_reference_number || "Document";
        setSuccessMsg(`Document ${ref} created successfully! Redirecting...`);
        redirectTimerRef.current = setTimeout(() => {
          navigate("/documents");
        }, 1200);
      }
    } catch (err) {
      console.error("Save document error:", err);
      setError(err?.response?.data?.message || err.message || "Failed to create document.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setLoading(false);
    }
  };

  // Reset form
  const handleReset = () => {
    if (window.confirm("Are you sure you want to reset this form? All entered line items will be cleared.")) {
      const activeFy =
        metadata.financeYears.find((f) => Number(f.currentYear) === 1) ||
        metadata.financeYears[0] ||
        null;
      setFormData({
        ...initialForm,
        finance_year_id: activeFy?.id || "",
        date: activeFy ? clampDateToFinancialYear(getLocalDateString(), activeFy) : getLocalDateString(),
        company_id: metadata.companies[0]?.id || ""
      });
      setError("");
      setSuccessMsg("");
    }
  };

  return (
    <div className="space-y-6 w-full px-1 sm:px-2">
      {/* 1. Header with Breadcrumb & Action Buttons */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate("/documents")}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition"
          >
            <ArrowLeft size={14} />
            <span>Back to Documents</span>
          </button>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
              <FileText size={22} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                New Document
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Create a sale invoice, purchase order, or delivery challan with itemized lines
              </p>
            </div>
          </div>
        </div>

        {/* Top Action Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 transition"
          >
            <RotateCcw size={14} />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 shadow-emerald-600/20 disabled:opacity-50 transition"
          >
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
            <span>{loading ? "Saving..." : "Save Document"}</span>
          </button>
        </div>
      </div>

      {/* Global Notice / Error */}
      {successMsg && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. Form Container */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Card 1: Document Details */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Document Details
              </h2>
              <p className="text-xs text-slate-500">
                Select document classification, company, and fiscal period
              </p>
            </div>

            {/* Type Segmented Buttons */}
            <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleTypeChange("sale")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  formData.type === "sale"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <ArrowDownLeft size={13} />
                <span>Sale</span>
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("purchase")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  formData.type === "purchase"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <ArrowUpRight size={13} />
                <span>Purchase</span>
              </button>
              <button
                type="button"
                onClick={() => handleTypeChange("delivery challan")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                  formData.type === "delivery challan"
                    ? "bg-amber-600 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                <Truck size={13} />
                <span>Delivery Challan</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {/* Title / Sub-type */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Invoice / Challan Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.document_type}
                onChange={(e) => setFormData((prev) => ({ ...prev, document_type: e.target.value }))}
                placeholder="e.g. Tax Invoice, Commercial Invoice"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {/* Reference Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Reference Number
              </label>
              <input
                type="text"
                value={formData.document_reference_number}
                onChange={(e) => setFormData((prev) => ({ ...prev, document_reference_number: e.target.value }))}
                placeholder="Leave blank for auto-generation (e.g. SAL-2026-0001)"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-mono font-medium text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            {/* Date with Financial Year clamping & range validation */}
            {(() => {
              const selectedFy = metadata.financeYears.find(
                (fy) => String(fy.id) === String(formData.finance_year_id)
              );
              const fyRange = getFinancialYearDateRange(selectedFy);
              const dateMatchesFy =
                !selectedFy || !formData.date || isDateInFinancialYear(formData.date, selectedFy);
              return (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Document Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    min={fyRange?.startDate || undefined}
                    max={fyRange?.endDate || undefined}
                    value={formData.date}
                    onChange={(e) => handleDateChange(e.target.value)}
                    className={`w-full rounded-xl border bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800 outline-none transition focus:bg-white dark:bg-slate-800 dark:text-slate-100 ${
                      !dateMatchesFy
                        ? "border-rose-400 focus:border-rose-500"
                        : "border-slate-200 focus:border-emerald-500 dark:border-slate-700"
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
                      : "Document transaction date"}
                  </p>
                </div>
              );
            })()}

            {/* Company Selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Company <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={formData.company_id}
                onChange={(e) => setFormData((prev) => ({ ...prev, company_id: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="">Select Company</option>
                {metadata.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Financial Year Selection (Matches Voucher method: shows Active tag & clamps date) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Financial Year <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={formData.finance_year_id}
                onChange={(e) => handleFinancialYearChange(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="">Select Financial Year</option>
                {metadata.financeYears.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} {f.code ? `(${f.code})` : ""} {Number(f.currentYear) === 1 ? "(Active)" : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData((prev) => ({ ...prev, status: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </div>

        {/* Card 2: Line Items Builder */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Document Line Items
                </h2>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  {formData.document_items.length} items
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Add catalog products, set quantities, discounts, and tax rates
              </p>
            </div>

            <button
              type="button"
              onClick={handleAddItemLine}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-400 transition"
            >
              <Plus size={14} />
              <span>Add Item</span>
            </button>
          </div>

          {/* Line Items Responsive Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase tracking-wider text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-3 min-w-[220px]">Product / Item</th>
                  <th className="py-3 px-3 min-w-[160px]">Description</th>
                  <th className="py-3 px-3 w-28">Price (₹)</th>
                  <th className="py-3 px-3 w-28">Scale</th>
                  <th className="py-3 px-3 w-20">Qty</th>
                  <th className="py-3 px-3 w-24">Disc %</th>
                  <th className="py-3 px-3 w-24">Tax %</th>
                  <th className="py-3 px-2 w-20 text-center">Incl. Tax</th>
                  <th className="py-3 px-3 w-28 text-right">GST Amount (₹)</th>
                  <th className="py-3 px-3 w-32 text-right">Net Total (₹)</th>
                  <th className="py-3 px-2 w-10 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {formData.document_items.map((row, idx) => {
                  const price = Math.max(0, Number(row.price) || 0);
                  const qty = Math.max(1, Number(row.quantity) || 1);
                  const discPct = Math.max(0, Math.min(100, Number(row.discountPercentage) || 0));
                  const taxPct = Math.max(0, Math.min(100, Number(row.taxPercentage) || 0));
                  const isInclusive = Boolean(row.inclusive_tax);
                  const gross = price * qty;
                  let tax;
                  let rowTotal;
                  if (isInclusive) {
                    const base = taxPct > 0 ? gross / (1 + taxPct / 100) : gross;
                    const taxable = Math.max(0, base * (1 - discPct / 100));
                    rowTotal = Math.max(0, gross * (1 - discPct / 100));
                    tax = Math.max(0, rowTotal - taxable);
                  } else {
                    const disc = gross * (discPct / 100);
                    const taxable = Math.max(0, gross - disc);
                    tax = taxable * (taxPct / 100);
                    rowTotal = taxable + tax;
                  }

                  return (
                    <tr key={idx} className="bg-white dark:bg-slate-900 hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition">
                      {/* Product Dropdown */}
                      <td className="p-2.5">
                        <select
                          required
                          value={row.item_id}
                          onChange={(e) => handleItemRowChange(idx, "item_id", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 font-medium"
                        >
                          <option value="">Select Product...</option>
                          {metadata.items.map((it) => (
                            <option key={it.id} value={it.id}>
                              {it.name} (₹{it.price})
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Description */}
                      <td className="p-2.5">
                        <input
                          type="text"
                          value={row.description}
                          onChange={(e) => handleItemRowChange(idx, "description", e.target.value)}
                          placeholder="Line notes or spec"
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                        />
                      </td>

                      {/* Price */}
                      <td className="p-2.5">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={row.price}
                          onChange={(e) => handleItemRowChange(idx, "price", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 font-medium"
                        />
                      </td>

                      {/* Scale Dropdown */}
                      <td className="p-2.5">
                        <select
                          value={row.scale_id || ""}
                          onChange={(e) => handleItemRowChange(idx, "scale_id", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 font-medium capitalize"
                        >
                          <option value="">Select Scale</option>
                          {metadata.scales?.map((sc) => (
                            <option key={sc.id} value={sc.id}>
                              {sc.name}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Quantity */}
                      <td className="p-2.5">
                        <input
                          type="number"
                          min="1"
                          value={row.quantity}
                          onChange={(e) => handleItemRowChange(idx, "quantity", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-center font-medium"
                        />
                      </td>

                      {/* Discount % */}
                      <td className="p-2.5">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          value={row.discountPercentage}
                          onChange={(e) => handleItemRowChange(idx, "discountPercentage", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-center"
                        />
                      </td>

                      {/* Tax % */}
                      <td className="p-2.5">
                        <input
                          type="number"
                          min="0"
                          max="100"
                          step="0.1"
                          value={row.taxPercentage}
                          onChange={(e) => handleItemRowChange(idx, "taxPercentage", e.target.value)}
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 text-center"
                        />
                      </td>

                      {/* Inclusive Tax Checkbox */}
                      <td className="p-2.5 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(row.inclusive_tax)}
                          onChange={(e) => handleItemRowChange(idx, "inclusive_tax", e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          title="Inclusive Tax"
                        />
                      </td>

                      {/* GST Amount (UI only) */}
                      <td className="p-2.5 text-right font-medium text-slate-700 dark:text-slate-300">
                        ₹{tax.toFixed(2)}
                      </td>

                      {/* Row Total */}
                      <td className="p-2.5 text-right font-bold text-slate-900 dark:text-slate-100">
                        ₹{rowTotal.toFixed(2)}
                      </td>

                      {/* Remove Button */}
                      <td className="p-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveItemLine(idx)}
                          disabled={formData.document_items.length <= 1}
                          className="rounded-lg p-1 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-20 transition"
                        >
                          <Trash2 size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Live Calculations Summary Box */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-slate-50 p-5 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <Info size={14} className="text-emerald-600" />
              <span>
                Total Lines: <strong className="text-slate-800 dark:text-slate-200">{calculations.total_item}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-6 text-xs">
              <div>
                <span className="text-slate-400">Subtotal:</span>{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {formatVoucherCurrency(calculations.total_sub)}
                </span>
              </div>

              <div>
                <span className="text-slate-400">Discount:</span>{" "}
                <span className="font-semibold text-rose-600 dark:text-rose-400">
                  - {formatVoucherCurrency(calculations.total_discount)}
                </span>
              </div>

              <div>
                <span className="text-slate-400">Tax:</span>{" "}
                <span className="font-semibold text-blue-600 dark:text-blue-400">
                  + {formatVoucherCurrency(calculations.total_tax)}
                </span>
              </div>

              <div className="text-base font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5 pl-3 border-l border-slate-300 dark:border-slate-700">
                <span className="text-xs uppercase text-slate-500 font-semibold">Grand Total:</span>
                <span>{formatVoucherCurrency(calculations.grand_total)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Notes & Instructions */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 border-b border-slate-100 pb-3 dark:border-slate-800">
            Notes &amp; Remarks
          </h2>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Public Note (Printed on Invoice / Challan)
              </label>
              <textarea
                rows={3}
                value={formData.public_note}
                onChange={(e) => setFormData((prev) => ({ ...prev, public_note: e.target.value }))}
                placeholder="Terms and conditions, transport details, vehicle number, dispatch notes..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Private Internal Note
              </label>
              <textarea
                rows={3}
                value={formData.private_note}
                onChange={(e) => setFormData((prev) => ({ ...prev, private_note: e.target.value }))}
                placeholder="Internal verification notes, reference codes, staff remarks..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Bottom Actions Bar */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate("/documents")}
            className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 shadow-emerald-600/20 disabled:opacity-50 transition"
          >
            {loading ? <RefreshCw size={14} className="animate-spin" /> : <Save size={14} />}
            <span>{loading ? "Saving Document..." : "Save Document"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
