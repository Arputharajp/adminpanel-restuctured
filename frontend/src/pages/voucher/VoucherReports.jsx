/**
 * ============================================================================
 * VOUCHER REPORTS VIEW (frontend/src/pages/VoucherReports.jsx)
 * ============================================================================
 * 
 * Features:
 *   1. Top Filter Components:
 *      - Voucher Head: Multi-select dropdown with side checkbox & "Select All"
 *      - Incharge Name: Multi-select dropdown with side checkbox & "Select All"
 *      - Company: Multi-select dropdown with side checkbox & "Select All"
 *      - From Date & To Date: Date range inputs
 *      - Preset Dropdown: Last Week, Last Month, Three Months, Six Months, This Year, Last Year, Custom
 *      - Order By: Voucher Head, Amount, Date (Ascending / Descending)
 *      - Load Button: "after clicking the load button only table should be visible"
 *   2. Summary Metric Cards:
 *      - Total Records
 *      - Overall Total (Volume)
 *      - Total Receipts (IN)
 *      - Total Payments (OUT)
 *      - Net Cash Flow
 *   3. Overall Total Column in Table:
 *      - Table header has "Overall Total" column
 *      - Prominent table footer (tfoot) with "Overall Total" summary row
 *   4. Full Responsive Pagination:
 *      - Uses unified Pagination component
 *      - Sequential S.No across pages: (currentPage - 1) * pageSize + idx + 1
 *      - Rows per page selector: 10, 25, 50, 100
 *   5. Excel Export integration via ExcelExport component
 * ============================================================================
 */

import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  FileSpreadsheet,
  Tag,
  UserCheck,
  Building2,
  Calendar,
  ArrowUpDown,
  Play,
  RotateCcw,
  CheckSquare,
  Square,
  ChevronDown,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  Scale,
  Receipt,
  AlertCircle,
  Filter,
  IndianRupee,
  Percent
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import voucherService from "../../services/voucherService";
import {
  findAmountValues,
  formatVoucherDisplayDate,
  formatVoucherCurrency,
  addMoney,
  subMoney,
  mulMoney
} from "../../helper";

// Helper: format Date to YYYY-MM-DD in local time
const formatDateLocal = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

// Calculate Date Presets
const getPresetDates = (presetKey) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (presetKey) {
    case "last_week": {
      const start = new Date(today);
      start.setDate(today.getDate() - 7);
      return { start: formatDateLocal(start), end: formatDateLocal(today) };
    }
    case "last_month": {
      // Previous calendar month: 1st day to last day of previous month
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      return { start: formatDateLocal(start), end: formatDateLocal(end) };
    }
    case "three_months": {
      const start = new Date(today.getFullYear(), today.getMonth() - 3, 1);
      return { start: formatDateLocal(start), end: formatDateLocal(today) };
    }
    case "six_months": {
      const start = new Date(today.getFullYear(), today.getMonth() - 6, 1);
      return { start: formatDateLocal(start), end: formatDateLocal(today) };
    }
    case "this_year": {
      const start = new Date(today.getFullYear(), 0, 1);
      return { start: formatDateLocal(start), end: formatDateLocal(today) };
    }
    case "last_year": {
      const start = new Date(today.getFullYear() - 1, 0, 1);
      const end = new Date(today.getFullYear() - 1, 11, 31);
      return { start: formatDateLocal(start), end: formatDateLocal(end) };
    }
    default:
      return null;
  }
};

/**
 * Reusable Multi-Select Dropdown with Checkbox & Select All
 */
function MultiSelectDropdown({
  label,
  icon: Icon,
  options = [],
  selectedIds = [],
  onChange,
  placeholder = "Select options"
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  // Close when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const filtered = options.filter((item) =>
    (item.name || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  const isAllSelected = options.length > 0 && selectedIds.length === options.length;
  const isPartiallySelected = selectedIds.length > 0 && selectedIds.length < options.length;

  const handleToggleAll = () => {
    if (isAllSelected) {
      onChange([]);
    } else {
      onChange(options.map((item) => item.id));
    }
  };

  const handleToggleItem = (id) => {
    if (selectedIds.includes(id)) {
      onChange(selectedIds.filter((item) => item !== id));
    } else {
      onChange([...selectedIds, id]);
    }
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange([]);
  };

  // Button summary text
  const getSummaryText = () => {
    if (options.length === 0) return "None available";
    if (isAllSelected) return `All Selected (${options.length})`;
    if (selectedIds.length === 0) return placeholder;
    if (selectedIds.length === 1) {
      const found = options.find((o) => o.id === selectedIds[0]);
      return found ? found.name : "1 Selected";
    }
    return `${selectedIds.length} Selected`;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
        {Icon && <Icon size={14} className="text-slate-400 shrink-0" />}
        <span className="truncate">{label}</span>
      </label>

      {/* Dropdown Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="input text-sm flex items-center justify-between w-full text-left bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 hover:border-slate-400 dark:hover:border-slate-600 transition"
      >
        <span className={`truncate text-xs sm:text-sm ${selectedIds.length === 0 ? "text-slate-400" : "font-medium text-slate-800 dark:text-slate-200"}`}>
          {getSummaryText()}
        </span>
        <div className="flex items-center gap-1 shrink-0 ml-1">
          {selectedIds.length > 0 && (
            <span
              onClick={handleClear}
              className="text-[10px] bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-500 rounded px-1.5 py-0.5 cursor-pointer"
              title="Clear selection"
            >
              Clear
            </span>
          )}
          <ChevronDown
            size={16}
            className={`text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </div>
      </button>

      {/* Floating Menu */}
      {isOpen && (
        <div className="absolute z-50 mt-1.5 w-full min-w-[240px] max-w-sm rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-800 dark:bg-slate-900 animate-in fade-in zoom-in-95 duration-100">
          {/* Search box if many options */}
          {options.length > 5 && (
            <div className="relative mb-2">
              <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-2 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          )}

          {/* Select All Row */}
          <div
            onClick={handleToggleAll}
            className="flex items-center gap-2.5 px-2.5 py-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer border-b border-slate-100 dark:border-slate-800 mb-1"
          >
            <div className="text-emerald-600 dark:text-emerald-400">
              {isAllSelected ? (
                <CheckSquare size={16} className="text-emerald-600" />
              ) : isPartiallySelected ? (
                <div className="w-4 h-4 rounded border-2 border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 flex items-center justify-center">
                  <div className="w-2 h-0.5 bg-emerald-600 rounded" />
                </div>
              ) : (
                <Square size={16} className="text-slate-400" />
              )}
            </div>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Select All ({options.length})
            </span>
          </div>

          {/* Option Items List */}
          <div className="max-h-56 overflow-y-auto space-y-0.5 pr-1">
            {filtered.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400">
                No matching options found
              </div>
            ) : (
              filtered.map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => handleToggleItem(item.id)}
                    className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition ${
                      checked
                        ? "bg-emerald-50/70 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
                        : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    <div className="shrink-0 text-emerald-600 dark:text-emerald-400">
                      {checked ? (
                        <CheckSquare size={15} className="text-emerald-600" />
                      ) : (
                        <Square size={15} className="text-slate-400" />
                      )}
                    </div>
                    <span className="text-xs truncate">{item.name}</span>
                    {item.role && (
                      <span className="ml-auto text-[10px] text-slate-400 uppercase">
                        {item.role}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function VoucherReports() {
  // Metadata options
  const [metadata, setMetadata] = useState({
    voucherHeads: [],
    inchargeUsers: [],
    companies: [],
    banks: [],
    financeYears: []
  });
  const [metaLoading, setMetaLoading] = useState(true);

  // Filters state
  const [selectedHeads, setSelectedHeads] = useState([]);
  const [selectedIncharges, setSelectedIncharges] = useState([]);
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [datePreset, setDatePreset] = useState("custom");
  const [orderBy, setOrderBy] = useState("date"); // 'head', 'amount', 'date'
  const [orderDir, setOrderDir] = useState("desc"); // 'asc', 'desc'

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Report execution state:
  // "after clicking the load button only table should be visible"
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Report Results
  const [entries, setEntries] = useState([]);
  const [summary, setSummary] = useState({
    totalCount: 0,
    totalIn: 0,
    totalOut: 0,
    totalAmount: 0,
    totalVolume: 0,
    totalPaid: 0,
    totalBalance: 0,
    netFlow: 0
  });

  // Load Metadata on mount
  useEffect(() => {
    let isMounted = true;
    const fetchMetadata = async () => {
      try {
        setMetaLoading(true);
        const metaRes = await voucherService.getMetadata({ scope: "filter" });
        const meta = metaRes?.data || metaRes;
        if (isMounted && meta) {
          setMetadata({
            voucherHeads: meta.voucherHeads || [],
            inchargeUsers: meta.inchargeUsers || [],
            companies: meta.companies || [],
            banks: meta.banks || [],
            financeYears: meta.financeYears || [],
            currencies: meta.currencies || []
          });

          // Default selection: select all by default so clicking Load immediately shows full report if user wishes
          if (meta.voucherHeads) setSelectedHeads(meta.voucherHeads.map((h) => h.id));
          if (meta.inchargeUsers) setSelectedIncharges(meta.inchargeUsers.map((u) => u.id));
          if (meta.companies) setSelectedCompanies(meta.companies.map((c) => c.id));
        }
      } catch (err) {
        console.error("Failed to load metadata for reports:", err);
        if (isMounted) setError("Failed to load filter options. Ensure backend is running.");
      } finally {
        if (isMounted) setMetaLoading(false);
      }
    };
    fetchMetadata();
    return () => {
      isMounted = false;
    };
  }, []);

  // Handle Preset Date selection
  const handlePresetChange = (preset) => {
    setDatePreset(preset);
    if (preset === "custom") return;
    const range = getPresetDates(preset);
    if (range) {
      setStartDate(range.start);
      setEndDate(range.end);
    }
  };

  // Format base INR summary & native voucher row currency helpers
  const formatINR = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    }).format(Number(val) || 0);
  };

  const formatRowCurrency = (val, item) =>
    formatVoucherCurrency(val, item?.currency || "INR", item?.currencySymbol || "", metadata.currencies);

  // Build query params from current filters
  const buildFilterParams = (page = 1, size = pageSize) => {
    const params = {
      scope: "all",
      page,
      pageSize: size,
      orderBy,
      orderDir
    };

    // Multi-select filters
    if (selectedHeads.length > 0 && selectedHeads.length < metadata.voucherHeads.length) {
      params.headIds = selectedHeads.join(",");
    } else if (selectedHeads.length === 0) {
      params.headIds = "0";
    }

    if (selectedIncharges.length > 0 && selectedIncharges.length < metadata.inchargeUsers.length) {
      params.inchargeUserIds = selectedIncharges.join(",");
    } else if (selectedIncharges.length === 0) {
      params.inchargeUserIds = "0";
    }

    if (selectedCompanies.length > 0 && selectedCompanies.length < metadata.companies.length) {
      params.companyIds = selectedCompanies.join(",");
    } else if (selectedCompanies.length === 0) {
      params.companyIds = "0";
    }

    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;

    return params;
  };

  // Fetch report data
  const loadReportData = async (targetPage = 1, targetPageSize = pageSize) => {
    try {
      setLoading(true);
      setError("");

      const params = buildFilterParams(targetPage, targetPageSize);
      const res = await voucherService.getVouchers(params);

      const items = res?.data || [];
      const totIn = Number(res?.totalIn) || 0;
      const totOut = Number(res?.totalOut) || 0;
      const totAmt = Number(res?.totalAmount) || 0;
      const totDisc = Number(res?.totalDiscount) || 0;
      const totTax = Number(res?.totalTax) || 0;
      const totVol = Number(res?.totalVolume) || 0;
      const totPaid = Number(res?.totalPaid) || 0;
      const totBal = Number(res?.totalBalance) || 0;

      setEntries(items);
      setSummary({
        totalCount: Number(res?.total) || items.length,
        totalIn: totIn,
        totalOut: totOut,
        totalAmount: totAmt,
        totalDiscount: totDisc,
        totalTax: totTax,
        totalVolume: totVol,
        totalPaid: totPaid,
        totalBalance: totBal,
        netFlow: res?.netAmount !== undefined ? Number(res.netAmount) || 0 : subMoney(totIn, totOut)
      });

      setCurrentPage(targetPage);
      setPageSize(targetPageSize);
      setHasLoaded(true);
    } catch (err) {
      console.error("Failed to load report data:", err);
      setError("Failed to fetch report data. Please verify your network connection.");
    } finally {
      setLoading(false);
    }
  };

  // Initial Load Trigger
  const handleLoadReport = () => {
    loadReportData(1, pageSize);
  };

  // Page change handler
  const handlePageChange = (newPage) => {
    loadReportData(newPage, pageSize);
  };

  // Page size change handler
  const handlePageSizeChange = (newSize) => {
    loadReportData(1, newSize);
  };

  // Reset Filters
  const handleResetFilters = () => {
    setSelectedHeads(metadata.voucherHeads.map((h) => h.id));
    setSelectedIncharges(metadata.inchargeUsers.map((u) => u.id));
    setSelectedCompanies(metadata.companies.map((c) => c.id));
    setStartDate("");
    setEndDate("");
    setDatePreset("custom");
    setOrderBy("date");
    setOrderDir("desc");
    setHasLoaded(false);
    setEntries([]);
    setCurrentPage(1);
    setError("");
  };

  // Calculate current page totals (Page only, active rows converted to INR Equiv., separating IN vs OUT)
  const pageTotals = entries.reduce(
    (acc, item) => {
      if (String(item.status || "active").toLowerCase() === "inactive") {
        return acc;
      }
      const isIn = String(item.type || "OUT").toUpperCase() === "IN";
      const signFn = isIn ? addMoney : subMoney;
      const rate = Number(item.currencyExchangeRate) > 0 ? item.currencyExchangeRate : 1;
      const calc = findAmountValues(item.amount || 0, item.discount || 0, item.tax || 0, { strict: false });

      const baseAmt = mulMoney(item.amount || 0, rate);
      const baseDisc = mulMoney(calc.discountAmount, rate);
      const baseTax = mulMoney(calc.taxAmount, rate);
      const baseTotal = mulMoney(item.total ?? calc.totalAmount, rate);

      acc.activeCount += 1;
      acc.baseAmount = signFn(acc.baseAmount, baseAmt);
      acc.discountAmount = addMoney(acc.discountAmount, baseDisc);
      acc.taxAmount = addMoney(acc.taxAmount, baseTax);
      acc.netTotal = signFn(acc.netTotal, baseTotal);
      if (isIn) {
        acc.inTotal = addMoney(acc.inTotal, baseTotal);
      } else {
        acc.outTotal = addMoney(acc.outTotal, baseTotal);
      }
      return acc;
    },
    { activeCount: 0, baseAmount: 0, discountAmount: 0, taxAmount: 0, inTotal: 0, outTotal: 0, netTotal: 0 }
  );

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Voucher Reports &amp; Statements
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              <FileSpreadsheet size={13} />
              <span>Accounting</span>
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Generate and export custom accounting reports with multi-criteria filters.
          </p>
        </div>
      </div>

      {/* Tab Switcher Navigation Pills */}
      <div className="flex items-center">
        <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
          <Link
            to="/vouchers"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
          >
            <Receipt size={14} />
            <span>Vouchers</span>
          </Link>
          <Link
            to="/voucher-heads"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
          >
            <Tag size={14} />
            <span>Voucher Heads</span>
          </Link>
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400">
            <FileSpreadsheet size={14} />
            <span>Reports</span>
          </div>
          <Link
            to="/financial-year-report"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
          >
            <Calendar size={14} />
            <span>Financial Year Report</span>
          </Link>
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800 shadow-sm dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* =========================================================================
          TOP FILTER CARD
          1. Voucher Head (dropdown + side checkbox + select all)
          2. Incharge Name (same checkbox + select all)
          3. Company (same checkbox + select all)
          4. From Date
          5. To Date + Presets dropdown
          6. Order By (Voucher Head, Amount, Date) + Direction + Load Button
          ========================================================================= */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              Filter Parameters
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 inline-flex items-center gap-1"
          >
            <RotateCcw size={12} />
            <span>Reset Filters</span>
          </button>
        </div>

        {/* Row 1: 3 Multi-Select Checkbox Dropdowns */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Voucher Head */}
          <MultiSelectDropdown
            label="1. Voucher Head"
            icon={Tag}
            options={metadata.voucherHeads}
            selectedIds={selectedHeads}
            onChange={setSelectedHeads}
            placeholder="Select Voucher Heads"
          />

          {/* 2. Incharge Name */}
          <MultiSelectDropdown
            label="2. Accountant In-Charge Name"
            icon={UserCheck}
            options={metadata.inchargeUsers}
            selectedIds={selectedIncharges}
            onChange={setSelectedIncharges}
            placeholder="Select In-Charge Accountant"
          />

          {/* 3. Company */}
          <MultiSelectDropdown
            label="3. Company"
            icon={Building2}
            options={metadata.companies}
            selectedIds={selectedCompanies}
            onChange={setSelectedCompanies}
            placeholder="Select Company"
          />
        </div>

        {/* Row 2: Date Filters & Order By */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          {/* 4. From Date */}
          <div className="lg:col-span-3">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              <Calendar size={14} className="text-slate-400" />
              <span>4. From Date</span>
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setDatePreset("custom");
              }}
              className="input text-sm w-full"
            />
          </div>

          {/* 5. To Date + Presets */}
          <div className="lg:col-span-4">
            <div className="flex items-center justify-between mb-1.5">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                <Calendar size={14} className="text-slate-400" />
                <span>5. To Date &amp; Preset</span>
              </label>
              <select
                value={datePreset}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-md px-2 py-0.5 cursor-pointer focus:outline-none"
              >
                <option value="custom">Custom Date</option>
                <option value="last_week">Last Week</option>
                <option value="last_month">Last Month</option>
                <option value="three_months">3 Months</option>
                <option value="six_months">6 Months</option>
                <option value="this_year">This Year</option>
                <option value="last_year">Last Year</option>
              </select>
            </div>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setDatePreset("custom");
              }}
              className="input text-sm w-full"
            />
          </div>

          {/* 6. Order By Field & Direction */}
          <div className="lg:col-span-3">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              <ArrowUpDown size={14} className="text-slate-400" />
              <span>6. Order By &amp; Sort</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={orderBy}
                onChange={(e) => setOrderBy(e.target.value)}
                className="input text-sm px-2"
              >
                <option value="date">Date</option>
                <option value="head">Voucher Head</option>
                <option value="amount">Amount</option>
              </select>

              <select
                value={orderDir}
                onChange={(e) => setOrderDir(e.target.value)}
                className="input text-sm px-2"
              >
                <option value="desc">Descending</option>
                <option value="asc">Ascending</option>
              </select>
            </div>
          </div>

          {/* Load Button */}
          <div className="lg:col-span-2 flex items-end">
            <button
              type="button"
              onClick={handleLoadReport}
              disabled={loading || metaLoading}
              className="w-full btn-primary h-[42px] flex items-center justify-center gap-2 font-bold shadow-md hover:shadow-lg transition active:scale-95"
            >
              <Play size={16} className={loading ? "animate-spin" : "fill-white"} />
              <span>{loading ? "Loading..." : "Load"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          REPORT VISIBILITY CONDITION:
          "after clicking the load button only table should be visible"
          ========================================================================= */}
      {!hasLoaded ? (
        /* Empty / Not Loaded State Prompt */
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-12 text-center dark:border-slate-800 dark:bg-slate-900/50">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 mb-4 shadow-sm">
            <FileSpreadsheet size={28} />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
            Report Ready to Generate
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Choose your desired Voucher Heads, In-Charge Staff, Company, Date Range, and Sorting preferences above, then click the green <strong className="text-emerald-600 dark:text-emerald-400">"Load"</strong> button to display the statement.
          </p>
        </div>
      ) : (
        /* Report Results & Table (Visible ONLY after clicking Load) */
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Summary Metric KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {/* Total Records */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Total Records
                  </p>
                  <h3 className="text-2xl font-bold text-slate-800 dark:text-white mt-1">
                    {summary.totalCount}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  <Receipt size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Matching report criteria
              </p>
            </div>

            {/* Overall Total (Volume) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Overall Total (INR)
                  </p>
                  <h3 className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">
                    {formatINR(summary.totalVolume)}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <IndianRupee size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Active volume (IN + OUT, INR equiv.)
              </p>
            </div>

            {/* Total Receipts (IN) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Receipts (IN &bull; INR)
                  </p>
                  <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                    {formatINR(summary.totalIn)}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <ArrowDownLeft size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Active inflows converted to INR
              </p>
            </div>

            {/* Total Payments (OUT) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Payments (OUT &bull; INR)
                  </p>
                  <h3 className="text-2xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                    {formatINR(summary.totalOut)}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                  <ArrowUpRight size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Active payouts converted to INR
              </p>
            </div>

            {/* Net Flow Balance */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Receipts minus Payments
                  </p>
                  <h3
                    className={`text-2xl font-bold mt-1 ${
                      summary.netFlow >= 0
                        ? "text-emerald-700 dark:text-emerald-300"
                        : "text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {formatINR(summary.netFlow)}
                  </h3>
                </div>
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                    summary.netFlow >= 0
                      ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                      : "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                  }`}
                >
                  <Scale size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Net Cash Flow (INR Equiv. &bull; Active)
              </p>
            </div>
          </div>

          {/* Table Container & Action Header */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-5 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Report Statement ({summary.totalCount} Records)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Ordered by {orderBy.toUpperCase()} ({orderDir.toUpperCase()})
                </p>
              </div>

              {/* Excel Export Button */}
              <ExcelExport
                type="Voucher_Report"
                data={entries}
                columns={[
                  {
                    header: "S.No",
                    accessor: (_r, idx) => (typeof idx === "number" ? idx + 1 : 1)
                  },
                  {
                    header: "Date",
                    accessor: (r) => {
                      const d = r.date || r.createdAt;
                      return d ? new Date(d).toLocaleDateString("en-IN") : "-";
                    }
                  },
                  { header: "Voucher No", key: "name" },
                  { header: "Type", key: "type" },
                  { header: "Incharge", accessor: (r) => r.inchargeName || "-" },
                  { header: "Voucher Head", accessor: (r) => r.headName || "-" },
                  { header: "Description", accessor: (r) => r.description || "-" },
                  { header: "Currency", accessor: (r) => r.currency || "INR" },
                  { header: "Exchange Rate", accessor: (r) => Number(r.currencyExchangeRate) || 1 },
                  { header: "Base Amount", key: "amount" },
                  {
                    header: "Discount (%)",
                    accessor: (r) => `${Number(r.discount || 0)}%`
                  },
                  {
                    header: "Discount Amount",
                    accessor: (r) => findAmountValues(r.amount, r.discount, r.tax, { strict: false }).discountAmount
                  },
                  {
                    header: "Tax (%)",
                    accessor: (r) => `${Number(r.tax || 0)}%`
                  },
                  {
                    header: "Tax Amount",
                    accessor: (r) => findAmountValues(r.amount, r.discount, r.tax, { strict: false }).taxAmount
                  },
                  { header: "Net Amount", key: "total" },
                  {
                    header: "INR Equiv. (Total)",
                    accessor: (r) => r.baseCurrencyTotal ?? mulMoney(r.total || 0, Number(r.currencyExchangeRate) || 1)
                  }
                ]}
                fetchData={async () => {
                  const exportParams = buildFilterParams(1, 5000);
                  exportParams.all = "true";
                  const res = await voucherService.getVouchers(exportParams);
                  return res?.data || entries;
                }}
              />
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 uppercase text-[11px] font-bold tracking-wider border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-3 px-4 w-12 text-center">S.No</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Voucher No</th>
                    <th className="py-3 px-4 text-center">Type</th>
                    <th className="py-3 px-4">Incharge</th>
                    <th className="py-3 px-4">Voucher Head</th>
                    <th className="py-3 px-4">Description</th>
                    <th className="py-3 px-4 text-right">Base Amount</th>
                    <th className="py-3 px-4 text-right">Discount</th>
                    <th className="py-3 px-4 text-right">Tax</th>
                    <th className="py-3 px-4 text-right font-extrabold text-slate-900 dark:text-white bg-slate-100/50 dark:bg-slate-800/50">
                      Net Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {entries.length === 0 ? (
                    <tr>
                      <td colSpan="11" className="py-12 text-center text-slate-400">
                        No vouchers matched your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    entries.map((item, idx) => (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                      >
                        {/* 1. S.No */}
                        <td className="py-3 px-4 text-center font-medium text-slate-400">
                          {(currentPage - 1) * pageSize + idx + 1}
                        </td>

                        {/* 2. Date */}
                        <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.date || item.createdAt
                            ? formatVoucherDisplayDate(item.date || item.createdAt) || "-"
                            : "-"}
                        </td>

                        {/* 3. Voucher No */}
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                          {item.name || `VCH-${item.id}`}
                        </td>

                        {/* 4. Type Badge */}
                        <td className="py-3 px-4 text-center whitespace-nowrap">
                          {item.type === "IN" ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                              <ArrowDownLeft size={11} />
                              <span>IN</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                              <ArrowUpRight size={11} />
                              <span>OUT</span>
                            </span>
                          )}
                        </td>

                        {/* 5. Incharge */}
                        <td className="py-3 px-4 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {item.inchargeName || "-"}
                        </td>

                        {/* 6. Voucher Head */}
                        <td className="py-3 px-4">
                          {item.headName ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                              <Tag size={10} />
                              <span>{item.headName}</span>
                            </span>
                          ) : (
                            <span className="text-slate-400 italic">None</span>
                          )}
                        </td>

                        {/* 7. Description */}
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-xs truncate" title={item.description || ""}>
                          {item.description || <span className="text-slate-400 italic">No notes</span>}
                        </td>

                        {/* 8. Base Amount */}
                        <td className="py-3 px-4 text-right font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {formatRowCurrency(item.amount, item)}
                        </td>

                        {/* 9. Discount */}
                        <td className="py-3 px-4 text-right font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {(() => {
                            const rawDisc = Number(item.discount || 0);
                            const discNum = rawDisc > 0 && rawDisc < 0.01 ? Number(rawDisc.toFixed(6)) : Number(rawDisc.toFixed(2));
                            const calc = findAmountValues(item.amount, item.discount, item.tax, { strict: false });
                            return (
                              <div title={calc.discountAmount > 0 ? `Discount deduction: ${formatRowCurrency(calc.discountAmount, item)}` : ""}>
                                <div>{discNum}%</div>
                                {calc.discountAmount > 0 && (
                                  <div className="text-[10px] text-rose-500 dark:text-rose-400 font-semibold">
                                    -{formatRowCurrency(calc.discountAmount, item)}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        {/* 10. Tax */}
                        <td className="py-3 px-4 text-right font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {(() => {
                            const rawTax = Number(item.tax || 0);
                            const taxNum = rawTax > 0 && rawTax < 0.01 ? Number(rawTax.toFixed(6)) : Number(rawTax.toFixed(2));
                            const calc = findAmountValues(item.amount, item.discount, item.tax, { strict: false });
                            return (
                              <div title={calc.taxAmount > 0 ? `Tax addition: ${formatRowCurrency(calc.taxAmount, item)}` : ""}>
                                <div>{taxNum}%</div>
                                {calc.taxAmount > 0 && (
                                  <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold">
                                    +{formatRowCurrency(calc.taxAmount, item)}
                                  </div>
                                )}
                              </div>
                            );
                          })()}
                        </td>

                        {/* 11. Amount (Net Total) */}
                        <td className="py-3 px-4 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap bg-slate-50/60 dark:bg-slate-800/30">
                          <div>{formatRowCurrency(item.total, item)}</div>
                          {(item.currency || "INR").toUpperCase() !== "INR" && (
                            <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500">
                              &asymp; {formatINR(item.baseCurrencyTotal ?? mulMoney(item.total || 0, Number(item.currencyExchangeRate) || 1))}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>

                {/* Overall Total for the Page Only */}
                {entries.length > 0 && (
                  <tfoot className="border-t-2 border-slate-300 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-800/90 text-slate-900 dark:text-white font-bold">
                    <tr>
                      <td colSpan="7" className="py-3.5 px-4 text-right uppercase tracking-wider text-xs">
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                            (Page {currentPage} &bull; {pageTotals.activeCount} Active of {entries.length} {entries.length === 1 ? "Record" : "Records"})
                          </span>
                          <span className="font-extrabold text-slate-900 dark:text-white">
                            PAGE NET TOTAL (INR EQUIV.):
                          </span>
                        </div>
                      </td>
                      {/* 8. Net Base Amount (IN - OUT in INR) for this page */}
                      <td
                        className={`py-3.5 px-4 text-right font-bold whitespace-nowrap ${
                          pageTotals.baseAmount < 0
                            ? "text-rose-700 dark:text-rose-400"
                            : pageTotals.baseAmount > 0
                            ? "text-emerald-700 dark:text-emerald-400"
                            : ""
                        }`}
                        title="Net Base Amount (IN - OUT, INR Equiv., Active only)"
                      >
                        {formatINR(pageTotals.baseAmount)}
                      </td>
                      {/* 9. Monetary Discount Total (INR Equiv.) */}
                      <td className="py-3.5 px-4 text-right font-bold text-rose-600 dark:text-rose-400 whitespace-nowrap" title="Total Monetary Discount (INR Equiv., Active only)">
                        {formatINR(pageTotals.discountAmount)}
                      </td>
                      {/* 10. Monetary Tax Total (INR Equiv.) */}
                      <td className="py-3.5 px-4 text-right font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap" title="Total Monetary Tax (INR Equiv., Active only)">
                        {formatINR(pageTotals.taxAmount)}
                      </td>
                      {/* 11. Net Amount (IN - OUT in INR Equiv.) */}
                      <td
                        className={`py-3.5 px-4 text-right font-extrabold whitespace-nowrap text-sm ${
                          pageTotals.netTotal < 0
                            ? "text-rose-700 dark:text-rose-300 bg-rose-100/70 dark:bg-rose-950/50"
                            : "text-emerald-700 dark:text-emerald-300 bg-emerald-100/60 dark:bg-emerald-950/50"
                        }`}
                        title={`Active IN: ${formatINR(pageTotals.inTotal)} | Active OUT: ${formatINR(pageTotals.outTotal)}`}
                      >
                        <div>{formatINR(pageTotals.netTotal)}</div>
                        <div
                          className={`text-[10px] font-semibold ${
                            pageTotals.netTotal < 0
                              ? "text-rose-600/90 dark:text-rose-400/90"
                              : "text-slate-500 dark:text-slate-400"
                          }`}
                        >
                          IN {formatINR(pageTotals.inTotal)} / OUT {formatINR(pageTotals.outTotal)}
                        </div>
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Unified Pagination */}
            <div className="border-t border-slate-100 dark:border-slate-800">
              <Pagination
                currentPage={currentPage}
                totalItems={summary.totalCount}
                pageSize={pageSize}
                onPageChange={handlePageChange}
                onPageSizeChange={handlePageSizeChange}
                pageSizeOptions={[10, 25, 50, 100]}
                itemLabel="vouchers"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
