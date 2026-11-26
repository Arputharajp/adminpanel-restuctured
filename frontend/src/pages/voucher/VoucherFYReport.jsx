/**
 * ============================================================================
 * FINANCIAL YEAR VOUCHER REPORT (frontend/src/pages/VoucherFYReport.jsx)
 * ============================================================================
 * 
 * Features:
 *   1. Tab Switcher Navigation:
 *      - Vouchers
 *      - Voucher Heads
 *      - Reports (General multi-criteria statement)
 *      - Financial Year Report (Active tab)
 *   2. Filter Parameters:
 *      - Financial Year: Multi-select dropdown with checkbox & "Select All"
 *      - Date Range: From Date & To Date + Preset dropdown (Current FY, Last FY, All Dates, etc.)
 *      - Company: Multi-select dropdown with checkbox & "Select All"
 *      - Load button: "after clicking the load button only table should be visible"
 *      - Reset Filters button
 *   3. Aggregated Monthly Breakdown Table:
 *      - Month
 *      - Credit Voucher Count
 *      - Debit Voucher Count
 *      - IN: Base Amount, Tax Amount (₹ currency, not %), Total IN
 *      - OUT: Base Amount, Tax Amount (₹ currency, not %), Total OUT
 *      - Collapsible row details to inspect underlying vouchers
 *   4. Summary Metric Cards:
 *      - Active Months
 *      - Total Credit Vouchers & Total Receipts (IN)
 *      - Total Debit Vouchers & Total Payments (OUT)
 *      - Tax Collected / Paid Breakdown (INR)
 *   5. Table Summary Row (tfoot) with grand totals
 *   6. Excel Export Integration (.xlsx) with formatted columns and totals
 * ============================================================================
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Calendar,
  CalendarRange,
  FileSpreadsheet,
  Building2,
  Tag,
  Receipt,
  RotateCcw,
  Play,
  Filter,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  Search,
  CheckSquare,
  Square,
  ArrowDownLeft,
  ArrowUpRight,
  IndianRupee,
  Coins,
  TrendingUp,
  TrendingDown,
  Layers,
  ArrowUpDown,
  BarChart2
} from "lucide-react";

import ExcelExport from "../../components/ExcelExport";
import IncomeExpenseChart from "../../components/IncomeExpenseChart";
import voucherService from "../../services/voucherService";
import {
  findAmountValues,
  formatVoucherDisplayDate,
  formatVoucherCurrency,
  addMoney,
  subMoney,
  mulMoney
} from "../../helper";

// Helper: format Date to YYYY-MM-DD
const formatDateLocal = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

// Date Presets
const getPresetDates = (presetKey) => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0 to 11

  // Indian financial year begins on April 1
  const startFyYear = currentMonth >= 3 ? currentYear : currentYear - 1;

  switch (presetKey) {
    case "current_fy":
      return {
        start: `${startFyYear}-04-01`,
        end: `${startFyYear + 1}-03-31`
      };
    case "last_fy":
      return {
        start: `${startFyYear - 1}-04-01`,
        end: `${startFyYear}-03-31`
      };
    case "three_months": {
      const start = new Date(currentYear, currentMonth - 3, 1);
      return { start: formatDateLocal(start), end: formatDateLocal(now) };
    }
    case "six_months": {
      const start = new Date(currentYear, currentMonth - 6, 1);
      return { start: formatDateLocal(start), end: formatDateLocal(now) };
    }
    case "all_dates":
      return { start: "", end: "" };
    default:
      return null;
  }
};

/**
 * Reusable Multi-Select Dropdown with Checkboxes & Select All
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
        <span
          className={`truncate text-xs sm:text-sm ${selectedIds.length === 0
              ? "text-slate-400"
              : "font-medium text-slate-800 dark:text-slate-200"
            }`}
        >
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

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full min-w-[240px] rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900 animate-fadeIn">
          {/* Search Box */}
          <div className="p-2 border-b border-slate-100 dark:border-slate-800">
            <div className="relative">
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg pl-7 pr-2 py-1.5 outline-none focus:border-emerald-500 text-slate-800 dark:text-slate-200"
                onClick={(e) => e.stopPropagation()}
              />
              <Search
                size={12}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
            </div>
          </div>

          {/* Select All Row */}
          <div
            onClick={handleToggleAll}
            className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer border-b border-slate-100 dark:border-slate-800 transition"
          >
            {isAllSelected ? (
              <CheckSquare size={15} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <Square size={15} className="text-slate-400 shrink-0" />
            )}
            <span>Select All ({options.length})</span>
          </div>

          {/* Items List */}
          <div className="max-h-52 overflow-y-auto p-1 divide-y divide-slate-50 dark:divide-slate-800/40">
            {filtered.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400">
                No matching options
              </div>
            ) : (
              filtered.map((item) => {
                const checked = selectedIds.includes(item.id);
                return (
                  <div
                    key={item.id}
                    onClick={() => handleToggleItem(item.id)}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer text-slate-700 dark:text-slate-300 transition"
                  >
                    {checked ? (
                      <CheckSquare
                        size={15}
                        className="text-emerald-600 dark:text-emerald-400 shrink-0"
                      />
                    ) : (
                      <Square size={15} className="text-slate-400 shrink-0" />
                    )}
                    <span className="truncate flex-1">{item.name}</span>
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

export default function VoucherFYReport() {
  // Dropdown options
  const [metadata, setMetadata] = useState({
    financeYears: [],
    companies: [],
    currencies: []
  });
  const [metaLoading, setMetaLoading] = useState(true);

  // Filters State
  const [selectedFYs, setSelectedFYs] = useState([]); // Financial Year IDs
  const [selectedCompanies, setSelectedCompanies] = useState([]); // Company IDs
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [datePreset, setDatePreset] = useState("all_dates");
  const [sortOrder, setSortOrder] = useState("desc"); // "desc" (latest month first) or "asc" (Apr to Mar)

  // Report Data State
  const [vouchers, setVouchers] = useState([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expandedMonths, setExpandedMonths] = useState(new Set());

  // Format base currency helper (INR)
  const formatINR = (val) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    }).format(Number(val) || 0);
  };

  // Load dropdown metadata on mount
  useEffect(() => {
    let isMounted = true;
    async function fetchMetadata() {
      try {
        setMetaLoading(true);
        const res = await voucherService.getMetadata({
          scope: "filter",
          includeAllFinanceYears: "true"
        });
        if (!isMounted) return;

        const data = res?.data || {};
        const fys = (data.financeYears || []).map((fy) => ({
          id: fy.id,
          name: `${fy.name}${fy.currentYear ? " (Current)" : ""}`,
          rawName: fy.name,
          currentYear: fy.currentYear,
          startDate: fy.startDate,
          endDate: fy.endDate
        }));
        const cos = (data.companies || []).map((c) => ({
          id: c.id,
          name: c.name
        }));

        setMetadata({
          financeYears: fys,
          companies: cos,
          currencies: data.currencies || []
        });

        // Default: Select all financial years and all companies
        setSelectedFYs(fys.map((f) => f.id));
        setSelectedCompanies(cos.map((c) => c.id));
      } catch (err) {
        console.error("Failed to load metadata for Financial Year report:", err);
        if (isMounted) {
          setError("Failed to load financial years and companies metadata.");
        }
      } finally {
        if (isMounted) setMetaLoading(false);
      }
    }

    fetchMetadata();
    return () => {
      isMounted = false;
    };
  }, []);

  // Handle Date Preset change
  const handlePresetChange = (preset) => {
    setDatePreset(preset);
    const range = getPresetDates(preset);
    if (range) {
      setStartDate(range.start);
      setEndDate(range.end);
    }
  };

  // Reset Filters to Default
  const handleResetFilters = () => {
    setSelectedFYs(metadata.financeYears.map((f) => f.id));
    setSelectedCompanies(metadata.companies.map((c) => c.id));
    setStartDate("");
    setEndDate("");
    setDatePreset("all_dates");
    setSortOrder("desc");
    setError("");
  };

  // Load Report Data
  const handleLoadReport = async () => {
    try {
      setLoading(true);
      setError("");

      const params = {
        scope: "all",
        all: "true"
      };

      // Financial Years Multi-select filter
      if (selectedFYs.length > 0 && selectedFYs.length < metadata.financeYears.length) {
        params.financeYearIds = selectedFYs.join(",");
      } else if (selectedFYs.length === 0) {
        params.financeYearIds = "0"; // No FY selected => return empty
      }

      // Companies Multi-select filter
      if (selectedCompanies.length > 0 && selectedCompanies.length < metadata.companies.length) {
        params.companyIds = selectedCompanies.join(",");
      } else if (selectedCompanies.length === 0) {
        params.companyIds = "0";
      }

      // Date Range filters
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const res = await voucherService.getVouchers(params);
      const items = res?.data || [];
      setVouchers(items);
      setHasLoaded(true);
    } catch (err) {
      console.error("Failed to fetch vouchers for Financial Year report:", err);
      setError("Failed to load report data. Please check connection and try again.");
    } finally {
      setLoading(false);
    }
  };

  // Process vouchers into monthly aggregates
  const monthlyData = useMemo(() => {
    if (!vouchers || vouchers.length === 0) return [];

    const monthMap = new Map();

    vouchers.forEach((item) => {
      // Exclude cancelled / rejected if status is soft-deleted
      if (String(item.status || "").toLowerCase() === "cancelled") return;

      const d = new Date(item.date || item.createdAt);
      if (isNaN(d.getTime())) return;

      const y = d.getFullYear();
      const m = d.getMonth(); // 0 to 11
      const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;
      const monthLabel = d.toLocaleDateString("en-IN", {
        month: "long",
        year: "numeric"
      });

      if (!monthMap.has(monthKey)) {
        monthMap.set(monthKey, {
          monthKey,
          monthLabel,
          year: y,
          month: m,
          creditCount: 0,
          debitCount: 0,
          inAmount: 0,
          inTax: 0,
          inTotal: 0,
          outAmount: 0,
          outTax: 0,
          outTotal: 0,
          netTotal: 0,
          vouchers: []
        });
      }

      const grp = monthMap.get(monthKey);
      const isIn = String(item.type || "OUT").toUpperCase() === "IN";
      const rate = Number(item.currencyExchangeRate) > 0 ? Number(item.currencyExchangeRate) : 1;
      const calc = findAmountValues(item.amount || 0, item.discount || 0, item.tax || 0, {
        strict: false
      });

      const baseAmt = mulMoney(item.amount || 0, rate);
      const baseTax = mulMoney(calc.taxAmount || 0, rate);
      const baseTotal = mulMoney(item.total ?? calc.totalAmount, rate);

      if (isIn) {
        grp.creditCount += 1;
        grp.inAmount = addMoney(grp.inAmount, baseAmt);
        grp.inTax = addMoney(grp.inTax, baseTax);
        grp.inTotal = addMoney(grp.inTotal, baseTotal);
      } else {
        grp.debitCount += 1;
        grp.outAmount = addMoney(grp.outAmount, baseAmt);
        grp.outTax = addMoney(grp.outTax, baseTax);
        grp.outTotal = addMoney(grp.outTotal, baseTotal);
      }

      grp.netTotal = subMoney(grp.inTotal, grp.outTotal);
      grp.vouchers.push(item);
    });

    const list = Array.from(monthMap.values());

    // Sort by month
    list.sort((a, b) => {
      if (sortOrder === "asc") {
        return a.monthKey.localeCompare(b.monthKey);
      }
      return b.monthKey.localeCompare(a.monthKey);
    });

    return list;
  }, [vouchers, sortOrder]);

  // Overall Totals Calculation
  const grandTotals = useMemo(() => {
    return monthlyData.reduce(
      (acc, item) => {
        acc.creditCount += item.creditCount;
        acc.debitCount += item.debitCount;
        acc.inAmount = addMoney(acc.inAmount, item.inAmount);
        acc.inTax = addMoney(acc.inTax, item.inTax);
        acc.inTotal = addMoney(acc.inTotal, item.inTotal);
        acc.outAmount = addMoney(acc.outAmount, item.outAmount);
        acc.outTax = addMoney(acc.outTax, item.outTax);
        acc.outTotal = addMoney(acc.outTotal, item.outTotal);
        acc.netTotal = subMoney(acc.inTotal, acc.outTotal);
        return acc;
      },
      {
        creditCount: 0,
        debitCount: 0,
        inAmount: 0,
        inTax: 0,
        inTotal: 0,
        outAmount: 0,
        outTax: 0,
        outTotal: 0,
        netTotal: 0
      }
    );
  }, [monthlyData]);

  // Chart Visualization State
  const [chartMode, setChartMode] = useState("total"); // "total" (incl. Tax) or "base" (excl. Tax)
  const [chartTimeline, setChartTimeline] = useState("monthly"); // "monthly" or "yearly"

  // Prepare chronological chart data (earliest month to latest)
  const chartData = useMemo(() => {
    if (chartTimeline === "yearly") {
      // Group by Financial Year
      const fyMap = new Map();
      vouchers.forEach((v) => {
        const fyId = v.finanaceYearId;
        const fyObj = metadata.financeYears.find((f) => f.id === fyId);
        const fyName = fyObj?.rawName || (fyId ? `FY-${fyId}` : "Unspecified FY");
        if (!fyMap.has(fyName)) {
          fyMap.set(fyName, {
            month: fyName,
            credit: 0,
            debit: 0,
            inAmount: 0,
            outAmount: 0,
            inTotal: 0,
            outTotal: 0,
            creditCount: 0,
            debitCount: 0
          });
        }
        const item = fyMap.get(fyName);
        const isIn = String(v.type || "OUT").toUpperCase() === "IN";
        const rate = Number(v.currencyExchangeRate) > 0 ? Number(v.currencyExchangeRate) : 1;
        const calc = findAmountValues(v.amount || 0, v.discount || 0, v.tax || 0, { strict: false });
        const baseAmt = mulMoney(v.amount || 0, rate);
        const baseTot = mulMoney(v.total ?? calc.totalAmount, rate);

        if (isIn) {
          item.creditCount += 1;
          item.inAmount = addMoney(item.inAmount, baseAmt);
          item.inTotal = addMoney(item.inTotal, baseTot);
          item.credit = addMoney(item.credit, chartMode === "base" ? baseAmt : baseTot);
        } else {
          item.debitCount += 1;
          item.outAmount = addMoney(item.outAmount, baseAmt);
          item.outTotal = addMoney(item.outTotal, baseTot);
          item.debit = addMoney(item.debit, chartMode === "base" ? baseAmt : baseTot);
        }
      });
      return Array.from(fyMap.values()).sort((a, b) => a.month.localeCompare(b.month));
    }

    // Default: Monthly breakdown sorted chronologically for smooth timeline
    return [...monthlyData]
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map((m) => {
        const d = new Date(m.year, m.month, 1);
        const shortLabel = isNaN(d.getTime())
          ? m.monthLabel
          : d.toLocaleDateString("en-IN", { month: "short", year: "numeric" }); // e.g. "Jun 2026"
        return {
          month: shortLabel,
          fullMonth: m.monthLabel,
          credit: chartMode === "base" ? m.inAmount : m.inTotal,
          debit: chartMode === "base" ? m.outAmount : m.outTotal,
          inTotal: m.inTotal,
          outTotal: m.outTotal,
          inAmount: m.inAmount,
          outAmount: m.outAmount,
          inTax: m.inTax,
          outTax: m.outTax,
          creditCount: m.creditCount,
          debitCount: m.debitCount,
          netTotal: m.netTotal
        };
      });
  }, [monthlyData, vouchers, metadata.financeYears, chartMode, chartTimeline]);

  // Toggle row accordion
  const toggleMonthExpand = (key) => {
    setExpandedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Financial Year Report
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
              <CalendarRange size={13} />
              <span>Accounting</span>
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Month-by-month financial year performance with credit &amp; debit voucher counts, monetary tax, and cash flow.
          </p>
        </div>
      </div>

      {/* Tab Switcher Navigation Pills (Vouchers | Voucher Heads | Reports | Financial Year Report) */}
      <div className="flex items-center overflow-x-auto pb-1">
        <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80 shrink-0">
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
          <Link
            to="/reports"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
          >
            <FileSpreadsheet size={14} />
            <span>Reports</span>
          </Link>
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400">
            <Calendar size={14} />
            <span>Financial Year Report</span>
          </div>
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
          1. Financial Year (multi-select dropdown with checkbox & Select All)
          2. Date Range (From Date, To Date + Preset dropdown)
          3. Company (multi-select dropdown with checkbox & Select All)
          4. Load Button + Reset Button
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
            className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200 inline-flex items-center gap-1 transition"
          >
            <RotateCcw size={12} />
            <span>Reset Filters</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Financial Year Filter */}
          <MultiSelectDropdown
            label="1. Financial Year"
            icon={Calendar}
            options={metadata.financeYears}
            selectedIds={selectedFYs}
            onChange={setSelectedFYs}
            placeholder="Select Financial Years"
          />

          {/* 2. Company Filter */}
          <MultiSelectDropdown
            label="2. Company"
            icon={Building2}
            options={metadata.companies}
            selectedIds={selectedCompanies}
            onChange={setSelectedCompanies}
            placeholder="Select Companies"
          />

          {/* 3. Preset Date Shortcuts */}
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              <CalendarRange size={14} className="text-slate-400 shrink-0" />
              <span>3. Date Preset Shortcut</span>
            </label>
            <select
              value={datePreset}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="input text-xs sm:text-sm bg-white dark:bg-slate-900"
            >
              <option value="all_dates">All Dates (Full FY Range)</option>
              <option value="current_fy">Current Financial Year</option>
              <option value="last_fy">Previous Financial Year</option>
              <option value="six_months">Last 6 Months</option>
              <option value="three_months">Last 3 Months</option>
              <option value="custom">Custom Date Range</option>
            </select>
          </div>
        </div>

        {/* Row 2: Custom Date Range & Action Buttons */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 items-end">
          {/* From Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              From Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setDatePreset("custom");
              }}
              className="input text-xs sm:text-sm bg-white dark:bg-slate-900"
            />
          </div>

          {/* To Date */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              To Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setDatePreset("custom");
              }}
              className="input text-xs sm:text-sm bg-white dark:bg-slate-900"
            />
          </div>

          {/* Sort Order */}
          <div>
            <label className="flex items-center gap-1 text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              <ArrowUpDown size={12} className="text-slate-400" />
              <span>Month Ordering</span>
            </label>
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="input text-xs sm:text-sm bg-white dark:bg-slate-900"
            >
              <option value="desc">Newest Month First</option>
              <option value="asc">Chronological (Apr → Mar)</option>
            </select>
          </div>

          {/* Load Button */}
          <div>
            <button
              type="button"
              onClick={handleLoadReport}
              disabled={loading || metaLoading}
              className="btn-primary w-full h-[40px] flex items-center justify-center gap-2 text-sm font-semibold shadow-md shadow-emerald-700/20 active:scale-[0.98] transition"
            >
              {loading ? (
                <>
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Loading Data...</span>
                </>
              ) : (
                <>
                  <Play size={15} className="fill-current" />
                  <span>Load Report</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Before Load: Placeholder Prompt */}
      {!hasLoaded && !loading && (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-12 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 mb-4 shadow-sm">
            <CalendarRange size={28} />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
            Financial Year Report Ready to Generate
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Choose your financial years, company, and date parameters above, then click{" "}
            <span className="font-semibold text-emerald-600 dark:text-emerald-400">"Load Report"</span> to display the monthly accounting statement.
          </p>
        </div>
      )}

      {/* After Load: Summary Metric Cards */}
      {hasLoaded && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {/* Card 1: Active Months */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Total Months
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <Calendar size={16} />
                </div>
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-xl font-bold text-slate-900 dark:text-white">
                  {monthlyData.length}
                </span>
                <span className="text-[11px] text-slate-400">
                  ({grandTotals.creditCount + grandTotals.debitCount} vouchers)
                </span>
              </div>
            </div>

            {/* Card 2: Credit Vouchers (IN) */}
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4 shadow-sm dark:border-emerald-950/50 dark:bg-emerald-950/20">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  Credit Vouchers (IN)
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-400">
                  <ArrowDownLeft size={16} />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400">
                  {formatINR(grandTotals.inTotal)}
                </div>
                <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-500">
                  {grandTotals.creditCount} receipts
                </div>
              </div>
            </div>

            {/* Card 3: Debit Vouchers (OUT) */}
            <div className="rounded-2xl border border-rose-100 bg-rose-50/50 p-4 shadow-sm dark:border-rose-900/40 dark:bg-rose-950/20">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-rose-800 dark:text-rose-300">
                  Debit Vouchers (OUT)
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-400">
                  <ArrowUpRight size={16} />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-lg font-bold text-rose-700 dark:text-rose-400">
                  {formatINR(grandTotals.outTotal)}
                </div>
                <div className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  {grandTotals.debitCount} payments
                </div>
              </div>
            </div>

            {/* Card 4: Total Tax Collected / Paid */}
            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 p-4 shadow-sm dark:border-indigo-950/50 dark:bg-indigo-950/20">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-indigo-800 dark:text-indigo-300">
                  Tax Breakdown
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-400">
                  <Coins size={16} />
                </div>
              </div>
              <div className="mt-2">
                <div className="text-lg font-bold text-indigo-700 dark:text-indigo-400">
                  {formatINR(addMoney(grandTotals.inTax, grandTotals.outTax))}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 space-x-1">
                  <span>IN: {formatINR(grandTotals.inTax)}</span>
                  <span>•</span>
                  <span>OUT: {formatINR(grandTotals.outTax)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Table Container Card */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
            {/* Table Header Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CalendarRange size={16} className="text-emerald-600 dark:text-emerald-400" />
                  <span>Financial Year Monthly Statement ({monthlyData.length} Months)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Aggregated totals per month. Click any row to expand underlying vouchers.
                </p>
              </div>

              {/* Excel Export Component */}
              <ExcelExport
                type="FY_Voucher_Report"
                data={monthlyData}
                columns={[
                  {
                    header: "S.No",
                    accessor: (_r, idx) => (typeof idx === "number" ? idx + 1 : 1)
                  },
                  { header: "Month", key: "monthLabel" },
                  { header: "Credit Count", key: "creditCount" },
                  { header: "Debit Count", key: "debitCount" },
                  { header: "In Amount (Base)", key: "inAmount" },
                  { header: "In Tax (Amount INR)", key: "inTax" },
                  { header: "Total In (INR)", key: "inTotal" },
                  { header: "Out Amount (Base)", key: "outAmount" },
                  { header: "Out Tax (Amount INR)", key: "outTax" },
                  { header: "Total Out (INR)", key: "outTotal" }
                ]}
              />
            </div>

            {/* Monthly Data Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100/70 text-slate-700 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300 uppercase tracking-wider font-bold text-[11px]">
                    <th className="py-3 px-3 text-center w-12">#</th>
                    <th className="py-3 px-4 min-w-[140px]">Month</th>
                    <th className="py-3 px-3 text-center min-w-[100px] text-emerald-800 dark:text-emerald-300">
                      Credit Count
                    </th>
                    <th className="py-3 px-3 text-center min-w-[100px] text-rose-800 dark:text-rose-300">
                      Debit Count
                    </th>
                    <th className="py-3 px-3 text-right min-w-[110px] text-emerald-800 dark:text-emerald-300">
                      In Amount
                    </th>
                    <th className="py-3 px-3 text-right min-w-[110px] text-emerald-800 dark:text-emerald-300">
                      In Tax (₹)
                    </th>
                    <th className="py-3 px-3 text-right min-w-[120px] bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-800 dark:text-emerald-300 font-extrabold">
                      Total In
                    </th>
                    <th className="py-3 px-3 text-right min-w-[110px] text-rose-800 dark:text-rose-300">
                      Out Amount
                    </th>
                    <th className="py-3 px-3 text-right min-w-[110px] text-rose-800 dark:text-rose-300">
                      Out Tax (₹)
                    </th>
                    <th className="py-3 px-3 text-right min-w-[120px] bg-rose-50/50 dark:bg-rose-950/20 text-rose-800 dark:text-rose-300 font-extrabold">
                      Total Out
                    </th>
                    <th className="py-3 px-3 text-center w-12">Details</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {monthlyData.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="py-12 text-center text-slate-400">
                        No voucher activity found for the selected financial years and filters.
                      </td>
                    </tr>
                  ) : (
                    monthlyData.map((row, index) => {
                      const isExpanded = expandedMonths.has(row.monthKey);
                      return (
                        <React.Fragment key={row.monthKey}>
                          <tr
                            onClick={() => toggleMonthExpand(row.monthKey)}
                            className="cursor-pointer transition hover:bg-slate-50/80 dark:hover:bg-slate-800/50"
                          >
                            {/* # */}
                            <td className="py-3 px-3 text-center font-medium text-slate-400">
                              {index + 1}
                            </td>

                            {/* Month */}
                            <td className="py-3 px-4 whitespace-nowrap font-bold text-slate-900 dark:text-slate-100">
                              <div className="flex items-center gap-1.5">
                                <Calendar size={14} className="text-slate-400 shrink-0" />
                                <span>{row.monthLabel}</span>
                              </div>
                            </td>

                            {/* Credit Voucher Count */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                <ArrowDownLeft size={11} />
                                {row.creditCount}
                              </span>
                            </td>

                            {/* Debit Voucher Count */}
                            <td className="py-3 px-3 text-center whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200 dark:border-rose-900">
                                <ArrowUpRight size={11} />
                                {row.debitCount}
                              </span>
                            </td>

                            {/* IN: Base Amount */}
                            <td className="py-3 px-3 text-right font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {formatINR(row.inAmount)}
                            </td>

                            {/* IN: Tax Amount (Monetary ₹) */}
                            <td className="py-3 px-3 text-right font-medium text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                              {row.inTax > 0 ? formatINR(row.inTax) : "₹ 0.00"}
                            </td>

                            {/* IN: Total In */}
                            <td className="py-3 px-3 text-right font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/10 whitespace-nowrap">
                              {formatINR(row.inTotal)}
                            </td>

                            {/* OUT: Base Amount */}
                            <td className="py-3 px-3 text-right font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              {formatINR(row.outAmount)}
                            </td>

                            {/* OUT: Tax Amount (Monetary ₹) */}
                            <td className="py-3 px-3 text-right font-medium text-rose-700 dark:text-rose-400 whitespace-nowrap">
                              {row.outTax > 0 ? formatINR(row.outTax) : "₹ 0.00"}
                            </td>

                            {/* OUT: Total Out */}
                            <td className="py-3 px-3 text-right font-bold text-rose-700 dark:text-rose-400 bg-rose-50/40 dark:bg-rose-950/10 whitespace-nowrap">
                              {formatINR(row.outTotal)}
                            </td>

                            {/* Details Chevron */}
                            <td className="py-3 px-3 text-center text-slate-400">
                              {isExpanded ? (
                                <ChevronUp size={16} className="mx-auto" />
                              ) : (
                                <ChevronDown size={16} className="mx-auto" />
                              )}
                            </td>
                          </tr>

                          {/* Collapsible Row: Nested Vouchers list */}
                          {isExpanded && (
                            <tr className="bg-slate-50/60 dark:bg-slate-800/30">
                              <td colSpan={11} className="p-4">
                                <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-inner dark:border-slate-700 dark:bg-slate-900">
                                  <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-100 dark:border-slate-800">
                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                      Vouchers for {row.monthLabel} ({row.vouchers.length} items)
                                    </span>
                                    <span className="text-[11px] text-slate-400">
                                      Click voucher number to view in Voucher Management
                                    </span>
                                  </div>

                                  <div className="max-h-60 overflow-y-auto">
                                    <table className="w-full text-left text-[11px]">
                                      <thead>
                                        <tr className="text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                          <th className="py-1 px-2">Voucher No</th>
                                          <th className="py-1 px-2">Date</th>
                                          <th className="py-1 px-2 text-center">Type</th>
                                          <th className="py-1 px-2">Head</th>
                                          <th className="py-1 px-2">Incharge</th>
                                          <th className="py-1 px-2 text-right">Base Amount</th>
                                          <th className="py-1 px-2 text-right">Tax (₹)</th>
                                          <th className="py-1 px-2 text-right font-bold">Total</th>
                                        </tr>
                                      </thead>
                                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/40">
                                        {row.vouchers.map((v) => {
                                          const isVIn = String(v.type || "OUT").toUpperCase() === "IN";
                                          const vRate = Number(v.currencyExchangeRate) > 0 ? Number(v.currencyExchangeRate) : 1;
                                          const vCalc = findAmountValues(v.amount || 0, v.discount || 0, v.tax || 0, { strict: false });
                                          const vTaxAmt = mulMoney(vCalc.taxAmount || 0, vRate);
                                          const vTot = mulMoney(v.total ?? vCalc.totalAmount, vRate);

                                          return (
                                            <tr key={v.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                              <td className="py-1.5 px-2 font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                                                <Link to="/vouchers" className="hover:underline">
                                                  {v.name}
                                                </Link>
                                              </td>
                                              <td className="py-1.5 px-2 text-slate-500">
                                                {formatVoucherDisplayDate(v.date || v.createdAt)}
                                              </td>
                                              <td className="py-1.5 px-2 text-center">
                                                <span
                                                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${isVIn
                                                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                                                      : "bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-400"
                                                    }`}
                                                >
                                                  {isVIn ? "IN" : "OUT"}
                                                </span>
                                              </td>
                                              <td className="py-1.5 px-2 text-slate-700 dark:text-slate-300">
                                                {v.headName || "-"}
                                              </td>
                                              <td className="py-1.5 px-2 text-slate-500">
                                                {v.inchargeName || "-"}
                                              </td>
                                              <td className="py-1.5 px-2 text-right text-slate-700 dark:text-slate-300">
                                                {formatINR(mulMoney(v.amount || 0, vRate))}
                                              </td>
                                              <td className="py-1.5 px-2 text-right text-slate-600 dark:text-slate-400">
                                                {vTaxAmt > 0 ? formatINR(vTaxAmt) : "₹ 0.00"}
                                              </td>
                                              <td
                                                className={`py-1.5 px-2 text-right font-bold ${isVIn
                                                    ? "text-emerald-700 dark:text-emerald-400"
                                                    : "text-rose-700 dark:text-rose-400"
                                                  }`}
                                              >
                                                {formatINR(vTot)}
                                              </td>
                                            </tr>
                                          );
                                        })}
                                      </tbody>
                                    </table>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })
                  )}
                </tbody>

                {/* Table Footer: Prominent Grand Totals */}
                {monthlyData.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-slate-300 bg-slate-100 font-extrabold text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-white">
                      <td className="py-3.5 px-3 text-center">∑</td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        Total Summary ({monthlyData.length} Months)
                      </td>
                      <td className="py-3.5 px-3 text-center text-emerald-700 dark:text-emerald-400">
                        {grandTotals.creditCount}
                      </td>
                      <td className="py-3.5 px-3 text-center text-rose-700 dark:text-rose-400">
                        {grandTotals.debitCount}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        {formatINR(grandTotals.inAmount)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-emerald-700 dark:text-emerald-400">
                        {formatINR(grandTotals.inTax)}
                      </td>
                      <td className="py-3.5 px-3 text-right bg-emerald-100/60 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300">
                        {formatINR(grandTotals.inTotal)}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        {formatINR(grandTotals.outAmount)}
                      </td>
                      <td className="py-3.5 px-3 text-right text-rose-700 dark:text-rose-400">
                        {formatINR(grandTotals.outTax)}
                      </td>
                      <td className="py-3.5 px-3 text-right bg-rose-100/60 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300">
                        {formatINR(grandTotals.outTotal)}
                      </td>
                      <td className="py-3.5 px-3"></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          {/* Income & Expense (Credit vs Debit) Bar Chart below Table */}
          {monthlyData.length > 0 && (
            <div className="mt-8 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-400">
                    <BarChart2 size={16} />
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Financial Year Visual Statement
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Monthly Credit (IN) in green · Debit (OUT) in red · Year/Month on X-axis
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Timeline Switcher: Monthly vs Financial Year */}
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setChartTimeline("monthly")}
                      className={`rounded-lg px-3 py-1 font-semibold transition ${chartTimeline === "monthly"
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        }`}
                    >
                      Monthly View
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartTimeline("yearly")}
                      className={`rounded-lg px-3 py-1 font-semibold transition ${chartTimeline === "yearly"
                          ? "bg-emerald-600 text-white shadow-sm"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        }`}
                    >
                      By Financial Year
                    </button>
                  </div>

                  {/* Amount Type Switcher: Total vs Base */}
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setChartMode("total")}
                      className={`rounded-lg px-2.5 py-1 font-semibold transition ${chartMode === "total"
                          ? "bg-slate-900 text-white dark:bg-slate-700"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        }`}
                      title="Plot Total Amount (Base Amount + Tax)"
                    >
                      Total (incl. Tax)
                    </button>
                    <button
                      type="button"
                      onClick={() => setChartMode("base")}
                      className={`rounded-lg px-2.5 py-1 font-semibold transition ${chartMode === "base"
                          ? "bg-slate-900 text-white dark:bg-slate-700"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                        }`}
                      title="Plot Base Amount only"
                    >
                      Base Amount
                    </button>
                  </div>
                </div>
              </div>

              <IncomeExpenseChart
                data={chartData}
                title={chartTimeline === "yearly" ? "Financial Year Comparison" : "Monthly Income vs Expense (Credit vs Debit)"}
                subtitle={
                  chartTimeline === "yearly"
                    ? `Comparison across ${chartData.length} Financial Years · Credit (IN) in Green · Debit (OUT) in Red`
                    : `Monthly comparison across ${chartData.length} Months (${chartMode === "total" ? "Total Amount in ₹" : "Base Amount in ₹"})`
                }
                creditKey="credit"
                debitKey="debit"
                creditName="Credit (IN)"
                debitName="Debit (OUT)"
                creditColor="#16a34a"
                debitColor="#dc2626"
                height={380}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}
