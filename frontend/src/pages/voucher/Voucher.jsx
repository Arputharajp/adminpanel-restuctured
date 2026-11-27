/**
 * ============================================================================
 * VOUCHERS MANAGEMENT VIEW (frontend/src/pages/Voucher.jsx)
 * ============================================================================
 * 
 * Directly connected to MySQL `voucher` table:
 *   - Type: IN (Receipt / Credit) vs OUT (Payment / Debit)
 *   - Financial amounts: amount, discount, tax, total, paid, balance
 *   - Foreign keys: finanaceYearId, companyBankId, inchargeUserId, createdBy
 *   - Staff login integration:
 *       * Staff views their assigned / created vouchers by default
 *       * One-click toggle between "My Entries" and "All Entries"
 *       * Automatic recording of `createdBy` and `inchargeUserId`
 *   - Real-time search, type filter (IN / OUT), bank filter, FY filter
 *   - Add / Edit / Delete modals with automatic total and balance calculations
 *   - Unified Pagination and sequential S.No
 * ============================================================================
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  Receipt,
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Landmark,
  Scale,
  Tag,
  FileSpreadsheet,
  Calendar,
  Play,
  FileText,
  Paperclip,
  MapPin
} from "lucide-react";
import { createPortal } from "react-dom";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import SecureDocumentViewerModal from "../../components/SecureDocumentViewerModal";
import voucherService from "../../services/voucherService";
import authService from "../../services/authService";
import { formatVoucherDisplayDate, formatVoucherCurrency, getPrivateDocViewUrl } from "../../helper";

export default function Voucher() {
  const navigate = useNavigate();
  const currentUser = authService.getCurrentUser() || {};
  const isAdmin = (currentUser.role || "").toLowerCase() === "admin";
  const isAccountant = !isAdmin;

  const [entries, setEntries] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalIn, setTotalIn] = useState(0);
  const [totalOut, setTotalOut] = useState(0);
  const [netAmount, setNetAmount] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [viewingDoc, setViewingDoc] = useState(null);
  const [appliedFilters, setAppliedFilters] = useState(() => ({
    search: "",
    scope: isAccountant ? "my" : "all",
    typeFilter: "all",
    bankFilter: "all",
    fyFilter: "all",
    headFilter: "all",
    statusFilter: "all",
    startDate: "",
    endDate: ""
  }));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Metadata dropdowns
  const [metadata, setMetadata] = useState({
    banks: [],
    financeYears: [],
    inchargeUsers: [],
    voucherHeads: [],
    types: []
  });

  // Filters & Scope
  const [scope, setScope] = useState(isAccountant ? "my" : "all");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [bankFilter, setBankFilter] = useState("all");
  const [fyFilter, setFyFilter] = useState("all");
  const [headFilter, setHeadFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  // Load dropdown metadata from backend
  useEffect(() => {
    let isMounted = true;
    async function loadMeta() {
      try {
        const res = await voucherService.getMetadata({ scope: "filter" });
        if (isMounted && res?.data) {
          setMetadata(res.data);
        }
      } catch (err) {
        console.error("Failed to load metadata:", err);
      }
    }
    loadMeta();
    return () => {
      isMounted = false;
    };
  }, []);

  const getFilterSnapshot = () => ({
    search,
    scope,
    typeFilter,
    bankFilter,
    fyFilter,
    headFilter,
    statusFilter,
    startDate,
    endDate
  });

  // Fetch vouchers from MySQL voucher table
  const fetchEntries = useCallback(async (page, size, filters) => {
    if (!filters) return;
    setLoading(true);
    setError("");
    try {
      const res = await voucherService.getVouchers({
        page,
        pageSize: size,
        search: filters.search.trim(),
        scope: filters.scope,
        type: filters.typeFilter,
        bankId: filters.bankFilter,
        financeYearId: filters.fyFilter,
        headId: filters.headFilter,
        status: filters.statusFilter,
        startDate: filters.startDate,
        endDate: filters.endDate
      });

      if (res?.success) {
        setEntries(res.data || []);
        setTotalItems(Number(res.total) || 0);
        setTotalIn(Number(res.totalIn) || 0);
        setTotalOut(Number(res.totalOut) || 0);
        setNetAmount(Number(res.netAmount) || 0);
        setHasLoaded(true);
      } else {
        setError(res?.message || "Failed to load vouchers");
      }
    } catch (err) {
      setError(
        err?.response?.data?.message || "Failed to connect to voucher service"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!appliedFilters) return;
    fetchEntries(currentPage, pageSize, appliedFilters);
  }, [appliedFilters, currentPage, pageSize, fetchEntries]);

  // Debounced auto-search on typing in search bar
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedFilters((prev) => {
        if (!prev) return getFilterSnapshot();
        if (prev.search === search) return prev;
        return {
          ...prev,
          search
        };
      });
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  const handleLoadVouchers = () => {
    if (startDate && endDate && startDate > endDate) {
      setError("From date cannot be later than To date.");
      return;
    }
    setError("");
    setAppliedFilters(getFilterSnapshot());
    setCurrentPage(1);
  };

  const handleScopeChange = (nextScope) => {
    if (nextScope === scope && (!appliedFilters || appliedFilters.scope === nextScope)) {
      return;
    }
    setScope(nextScope);
    setError("");
    if (hasLoaded && appliedFilters) {
      setAppliedFilters((prev) => ({
        ...(prev || getFilterSnapshot()),
        scope: nextScope
      }));
      setCurrentPage(1);
    }
  };

  // Open Delete Modal
  const handleOpenDelete = (item) => {
    setSelectedEntry(item);
    setModalError("");
    setShowDeleteModal(true);
  };

  // Submit Delete Entry
  const handleDelete = async () => {
    if (!selectedEntry) return;
    setModalLoading(true);
    setModalError("");
    try {
      const res = await voucherService.deleteVoucher(selectedEntry.id);
      if (res?.success) {
        setShowDeleteModal(false);
        showToast(res.message || "Voucher deleted successfully");
        if (entries.length === 1 && currentPage > 1) {
          setCurrentPage((p) => p - 1);
        } else if (appliedFilters) {
          fetchEntries(currentPage, pageSize, appliedFilters);
        }
      } else {
        setModalError(res?.message || "Failed to delete voucher");
      }
    } catch (err) {
      setModalError(
        err?.response?.data?.message || "Error deleting voucher"
      );
    } finally {
      setModalLoading(false);
    }
  };

  // Format currency helper
  const formatINR = (val) => {
    const num = Number(val) || 0;
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    }).format(num);
  };

  const hasActiveFilters =
    search ||
    typeFilter !== "all" ||
    bankFilter !== "all" ||
    fyFilter !== "all" ||
    headFilter !== "all" ||
    statusFilter !== "all" ||
    startDate ||
    endDate;

  const handleClearFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setBankFilter("all");
    setFyFilter("all");
    setHeadFilter("all");
    setStatusFilter("all");
    setStartDate("");
    setEndDate("");
    setAppliedFilters(null);
    setHasLoaded(false);
    setEntries([]);
    setTotalItems(0);
    setTotalIn(0);
    setTotalOut(0);
    setNetAmount(0);
    setCurrentPage(1);
    setError("");
  };

  const hasPendingChanges = Boolean(
    hasLoaded &&
      appliedFilters &&
      (appliedFilters.search !== search ||
        appliedFilters.scope !== scope ||
        appliedFilters.typeFilter !== typeFilter ||
        appliedFilters.bankFilter !== bankFilter ||
        appliedFilters.fyFilter !== fyFilter ||
        appliedFilters.headFilter !== headFilter ||
        appliedFilters.statusFilter !== statusFilter ||
        appliedFilters.startDate !== startDate ||
        appliedFilters.endDate !== endDate)
  );

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notice && (
        <div className="fixed top-5 right-5 z-[9999] flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-medium text-white shadow-xl animate-fadeIn">
          <CheckCircle2 size={18} />
          <span>{notice}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Vouchers
            </h1>
            {hasLoaded && (
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                {totalItems} vouchers
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Accounting vouchers directly mapped to MySQL database <code className="text-xs font-semibold text-emerald-600">voucher</code> table
          </p>
        </div>

        {/* Action Buttons: Export Excel & New Voucher */}
        <div className="flex items-center gap-2.5">
          <ExcelExport
            type="Voucher"
            fileName="VOUCHER_REPORT"
            data={entries}
            filterSummary={() => {
              const active = appliedFilters || getFilterSnapshot();
              const fyObj = (metadata?.financeYears || []).find(
                (fy) => String(fy.id) === String(active.fyFilter)
              );
              return {
                fromDate: active.startDate || "All",
                toDate: active.endDate || "All",
                status: active.statusFilter && active.statusFilter !== "all" ? String(active.statusFilter).toUpperCase() : "All",
                financialYear: fyObj ? (fyObj.name || fyObj.code) : "All",
                totalLabel: "Total Number of Vouchers",
                totalCount: totalItems || entries.length
              };
            }}
            columns={[
              { header: "Voucher No", key: "name" },
              { header: "Type", key: "type" },
              {
                header: "Date",
                accessor: (r) => {
                  const d = r.date || r.createdAt;
                  return d ? formatVoucherDisplayDate(d) || "-" : "-";
                }
              },
              { header: "Voucher Head", accessor: (r) => r.headName || "-" },
              { header: "Incharge User", accessor: (r) => r.inchargeName || "-" },
              { header: "Bank / Account", accessor: (r) => r.bankName || "-" },
              { header: "Fiscal Year", accessor: (r) => r.fyName || "-" },
              { header: "Currency", accessor: (r) => r.currency || "INR" },
              { header: "Exchange Rate", accessor: (r) => Number(r.currencyExchangeRate) || 1 },
              { header: "Amount", key: "amount" },
              { header: "Discount (%)", key: "discount" },
              { header: "Discount Amount", accessor: (r) => r.discountAmount ?? 0 },
              { header: "Tax (%)", key: "tax" },
              { header: "Tax Amount", accessor: (r) => r.taxAmount ?? 0 },
              { header: "Total", key: "total" },
              { header: "INR Equiv. (Total)", accessor: (r) => r.baseCurrencyTotal ?? r.total },
              { header: "Paid", key: "paid" },
              { header: "Balance", key: "balance" },
              { header: "Status", key: "status" },
              { header: "Notes", key: "description" },
            ]}
            fetchData={async () => {
              const active = appliedFilters || getFilterSnapshot();
              const res = await voucherService.getVouchers({
                scope: active.scope,
                search: active.search,
                type: active.typeFilter !== "all" ? active.typeFilter : undefined,
                companyBankId: active.bankFilter !== "all" ? active.bankFilter : undefined,
                finanaceYearId: active.fyFilter !== "all" ? active.fyFilter : undefined,
                headId: active.headFilter !== "all" ? active.headFilter : undefined,
                status: active.statusFilter !== "all" ? active.statusFilter : undefined,
                startDate: active.startDate || undefined,
                endDate: active.endDate || undefined,
                pageSize: 5000
              });
              return res?.data || entries;
            }}
          />

          {/* State Navigation Button */}
          <button
            type="button"
            onClick={() => navigate("/geo-map/states")}
            className="btn inline-flex items-center gap-2 border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            title="Manage States & Geography"
          >
            <MapPin size={16} className="text-emerald-600 dark:text-emerald-400" />
            <span>State</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/vouchers/add")}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Plus size={16} />
            <span>New Voucher</span>
          </button>
        </div>
      </div>

      {/* Tab Switcher & Scope Toggle Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Navigation Tabs: Vouchers | Voucher Heads | Reports */}
        <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400">
            <Receipt size={14} />
            <span>Vouchers</span>
          </div>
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
          <Link
            to="/financial-year-report"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition"
          >
            <Calendar size={14} />
            <span>Financial Year Report</span>
          </Link>
        </div>

        {/* Scope Toggle: All Vouchers vs My Vouchers */}
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => handleScopeChange("all")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              scope === "all"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            All Vouchers
          </button>
          <button
            type="button"
            onClick={() => handleScopeChange("my")}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              scope === "my"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            My Vouchers {isAccountant && "(Accountant)"}
          </button>
        </div>
      </div>

      {/* Global Error Banner */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={handleLoadVouchers}
            className="ml-auto text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search and Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Keyword Search */}
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleLoadVouchers();
                }
              }}
              placeholder="Search voucher by number (VCH-...), description, bank, incharge staff..."
              className="input pl-10 pr-10 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setAppliedFilters((prev) => ({
                    ...(prev || getFilterSnapshot()),
                    search: ""
                  }));
                  setCurrentPage(1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                title="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Date range filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>From:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="input py-1 text-xs w-36"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <span>To:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="input py-1 text-xs w-36"
              />
            </div>
          </div>
        </div>

        {/* Dropdown Filters & Load Action (positioned below Dates filter) */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="input w-auto py-1.5 text-xs font-medium"
          >
            <option value="all">All Types (IN &amp; OUT)</option>
            <option value="IN">IN (Receipts)</option>
            <option value="OUT">OUT (Payments)</option>
          </select>

          {/* Bank Filter */}
          <select
            value={bankFilter}
            onChange={(e) => setBankFilter(e.target.value)}
            className="input w-auto py-1.5 text-xs font-medium"
          >
            <option value="all">All Bank / Cash Accounts</option>
            {metadata.banks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          {/* Voucher Head Filter */}
          <select
            value={headFilter}
            onChange={(e) => setHeadFilter(e.target.value)}
            className="input w-auto py-1.5 text-xs font-medium"
          >
            <option value="all">All Voucher Heads</option>
            {metadata.voucherHeads.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>

          {/* Financial Year Filter */}
          <select
            value={fyFilter}
            onChange={(e) => setFyFilter(e.target.value)}
            className="input w-auto py-1.5 text-xs font-medium"
          >
            <option value="all">All Financial Years</option>
            {metadata.financeYears.map((fy) => (
              <option key={fy.id} value={fy.id}>
                {fy.name} {fy.currentYear === 1 ? "(Active)" : ""}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input w-auto py-1.5 text-xs font-medium"
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          <div className="ml-auto flex items-center gap-2 shrink-0">
            {(hasActiveFilters || hasLoaded) && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 px-2 py-1.5"
              >
                <X size={14} />
                <span>Reset Filters</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLoadVouchers}
              disabled={loading}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold shadow-sm transition active:scale-95 disabled:opacity-60"
            >
              <Play size={13} className={loading ? "animate-spin" : "fill-white"} />
              <span>{loading ? "Loading..." : "Load"}</span>
            </button>
          </div>
        </div>

        {hasPendingChanges && (
          <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
            Filter selection changed — click Load to update the voucher table.
          </p>
        )}
      </div>

      {!hasLoaded ? (
        loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <RefreshCw size={28} className="mx-auto mb-3 animate-spin text-emerald-600" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Loading vouchers for selected filters...
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-12 text-center dark:border-slate-800 dark:bg-slate-900/50">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 shadow-sm dark:bg-emerald-950/60 dark:text-emerald-400">
              <Receipt size={28} />
            </div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
              Vouchers Ready to Load
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Choose your search text, date range, or dropdown filters above, then click{" "}
              <strong className="text-emerald-600 dark:text-emerald-400">&quot;Load&quot;</strong> to
              display the voucher table for the selected filters.
            </p>
          </div>
        )
      ) : (
        <>
          {/* KPI Financial Metric Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Total Inflow (IN) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Total Receipts (IN &bull; INR)
                  </p>
                  <h3 className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                    {formatINR(totalIn)}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                  <ArrowDownLeft size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Active receipts converted to INR
              </p>
            </div>

            {/* Total Outflow (OUT) */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Total Payments (OUT &bull; INR)
                  </p>
                  <h3 className="text-xl font-bold text-rose-600 dark:text-rose-400 mt-1">
                    {formatINR(totalOut)}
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
                  <h3 className={`text-xl font-bold mt-1 ${netAmount >= 0 ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>
                    {formatINR(netAmount)}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400">
                  <Scale size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Net Cash Flow (INR Equiv. &bull; Active)
              </p>
            </div>

            {/* User Session Attribution */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Logged In User
                  </p>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1 truncate">
                    {currentUser.name || "User"}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400 shrink-0">
                  <UserCheck size={22} />
                </div>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {(currentUser.role || "").toLowerCase() === "admin" ? "Admin" : "Accountant"}
                </span>
                <span className="text-xs text-slate-400">ID #{currentUser.id}</span>
              </div>
            </div>
          </div>

          {/* Vouchers Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold w-14">S.No</th>
                <th className="px-4 py-3 font-semibold">Voucher Details</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Bank / Cash Account</th>
                <th className="px-4 py-3 font-semibold text-right">Amount</th>
                <th className="px-4 py-3 font-semibold text-right">Paid</th>
                <th className="px-4 py-3 font-semibold text-right">Balance</th>
                <th className="px-4 py-3 font-semibold">In-Charge</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading && !entries.length ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <RefreshCw size={24} className="mx-auto mb-2 animate-spin text-emerald-600" />
                    <span>Loading voucher table records from database...</span>
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan="10" className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <Receipt size={36} className="mx-auto mb-2 text-slate-400 opacity-60" />
                    <p className="font-semibold text-slate-700 dark:text-slate-200">
                      No vouchers match your criteria
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Click "New Voucher" above to add a transaction entry to the database.
                    </p>
                  </td>
                </tr>
              ) : (
                entries.map((item, index) => {
                  const sNo = (currentPage - 1) * pageSize + index + 1;
                  const isIN = item.type === "IN";
                  const isOwner = Number(item.createdBy) === Number(currentUser.id) || Number(item.inchargeUserId) === Number(currentUser.id);
                  const canEdit = isAdmin || isOwner;

                  const rawDate = item.date || item.createdAt;
                  const dateStr = rawDate
                    ? formatVoucherDisplayDate(rawDate, "en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric"
                      }) || "—"
                    : "—";

                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      {/* S.No */}
                      <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">
                        {sNo}
                      </td>

                      {/* Voucher Name & FY */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-bold text-xs ${
                              isIN
                                ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
                                : "bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400"
                            }`}
                          >
                            {isIN ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="font-semibold text-slate-900 dark:text-slate-100">
                                {item.name}
                              </p>
                              {item.voucher_document && (
                                <span title="Voucher document attached" className="text-emerald-600 dark:text-emerald-400">
                                  <Paperclip size={13} />
                                </span>
                              )}
                              {item.status === "inactive" && (
                                <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                  Inactive
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                              <span>{dateStr}</span>
                              {item.headName && (
                                <>
                                  <span>•</span>
                                  <span className="font-medium text-emerald-600 dark:text-emerald-400">
                                    {item.headName}
                                  </span>
                                </>
                              )}
                              {item.fyCode && (
                                <>
                                  <span>•</span>
                                  <span className="font-medium text-slate-600 dark:text-slate-400">
                                    {item.fyCode}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Type Badge */}
                      <td className="px-4 py-3">
                        {isIN ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            IN (Receipt)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-bold text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                            OUT (Payment)
                          </span>
                        )}
                      </td>

                      {/* Description */}
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate">
                        {item.description || <span className="text-slate-400 italic">No notes</span>}
                      </td>

                      {/* Bank / Cash Account */}
                      <td className="px-4 py-3 text-xs">
                        <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300">
                          <Landmark size={13} className="text-slate-400 shrink-0" />
                          <span className="max-w-[150px] truncate">{item.bankName || "Cash Account"}</span>
                        </span>
                      </td>

                      {/* Amount */}
                      <td className="px-4 py-3 text-right font-semibold text-slate-900 dark:text-slate-100">
                        {formatVoucherCurrency(item.total, item.currency, item.currencySymbol)}
                      </td>

                      {/* Paid */}
                      <td className="px-4 py-3 text-right text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatVoucherCurrency(item.paid, item.currency, item.currencySymbol)}
                      </td>

                      {/* Balance */}
                      <td className="px-4 py-3 text-right text-xs font-semibold">
                        {item.balance > 0 ? (
                          <span className="text-rose-600 dark:text-rose-400">
                            {formatVoucherCurrency(item.balance, item.currency, item.currencySymbol)}
                          </span>
                        ) : (
                          <span className="text-slate-400">
                            {formatVoucherCurrency(0, item.currency, item.currencySymbol)}
                          </span>
                        )}
                      </td>

                      {/* In-Charge Staff */}
                      <td className="px-4 py-3 text-xs">
                        <div className="flex items-center gap-1.5">
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-slate-200">
                              {item.inchargeName || `User #${item.inchargeUserId}`}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {item.voucher_document && (
                            <button
                              type="button"
                              onClick={() => setViewingDoc({ url: item.voucher_document, title: `Voucher Document (${item.name})` })}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 text-emerald-600 transition hover:bg-emerald-50 dark:border-emerald-900/60 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                              title="View Attached Voucher Document (Private R2 - Website Only)"
                            >
                              <FileText size={14} />
                            </button>
                          )}

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                sessionStorage.setItem("activeEditVoucherId", String(item.id));
                                navigate("/vouchers/edit", { state: { id: item.id, voucher: item } });
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                              title="Edit voucher"
                            >
                              <Pencil size={14} />
                            </button>
                          )}

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => handleOpenDelete(item)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 transition hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                              title="Delete voucher"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Unified Pagination */}
        <div className="border-t border-slate-100 dark:border-slate-800">
          <Pagination
            currentPage={currentPage}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="vouchers"
          />
        </div>
      </div>
        </>
      )}





      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedEntry && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowDeleteModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100">Delete Voucher</h3>
                <p className="text-xs text-slate-400">Confirm database removal</p>
              </div>
            </div>

            {modalError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle size={16} className="shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="mt-4 text-sm text-slate-600 dark:text-slate-300">
              <p>
                Are you sure you want to delete voucher{" "}
                <strong className="text-slate-900 dark:text-slate-100">
                  {selectedEntry.name} (
                  {formatVoucherCurrency(
                    selectedEntry.total,
                    selectedEntry.currency,
                    selectedEntry.currencySymbol
                  )}
                  )
                </strong>
                ?
              </p>
              <p className="mt-2 text-xs text-slate-400">
                This transaction record will be permanently deleted from the MySQL voucher table.
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                className="btn"
                onClick={() => setShowDeleteModal(false)}
                disabled={modalLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={modalLoading}
                className="btn bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-700"
              >
                {modalLoading ? "Deleting..." : "Delete Voucher"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Secure In-App Document Viewer Modal */}
      {viewingDoc && (
        <SecureDocumentViewerModal
          docUrl={viewingDoc.url}
          title={viewingDoc.title}
          onClose={() => setViewingDoc(null)}
        />
      )}
    </div>
  );
}
