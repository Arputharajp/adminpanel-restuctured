/**
 * ============================================================================
 * FINANCIAL YEAR MANAGEMENT PAGE (frontend/src/pages/FinanceYear.jsx)
 * ============================================================================
 * 
 * Powered by MySQL `financeyear` table:
 *   - List financial years with server-side search, filtering, and pagination
 *   - S.No sequential numbering across all pages
 *   - Create new Financial Year (name, code, description, currentYear, closed, status)
 *   - Edit Financial Year details
 *   - Set Active / Current Financial Year
 *   - Lock / Unlock (Close / Open) Financial Year
 *   - Delete Financial Year (protected: cannot delete active fiscal year)
 *   - Modern Tailwind CSS & dark mode support
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  CalendarRange,
  Plus,
  CirclePlus,
  Search,
  Pencil,
  Trash2,
  Lock,
  Unlock,
  CheckCircle2,
  AlertCircle,
  X,
  RefreshCw,
  Star,
  Check,
  Tag,
  FileText,
  ShieldCheck,
  Info
} from "lucide-react";

import Pagination from "../components/Pagination";
import ExcelExport from "../components/ExcelExport";
import financeYearService from "../services/financeYearService";
import authService from "../services/authService";

export default function FinanceYear() {
  const currentUser = authService.getCurrentUser() || {};
  const isAdmin = (currentUser.role || "").toLowerCase() === "admin";

  const [financeYears, setFinanceYears] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filters & Search
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [closedFilter, setClosedFilter] = useState("all");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    code: "",
    description: "",
    currentYear: false,
    closed: false,
    status: "active",
  });

  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  // Flash notification helper
  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  // Fetch financial years from backend API
  const fetchFinanceYears = async (
    page = currentPage,
    size = pageSize,
    query = search,
    status = statusFilter,
    closed = closedFilter
  ) => {
    setLoading(true);
    setError("");
    try {
      const res = await financeYearService.getFinanceYears({
        page,
        pageSize: size,
        search: query.trim(),
        status,
        closed,
      });

      if (res?.success) {
        setFinanceYears(res.data || []);
        setTotalItems(res.total ?? (res.data || []).length);
      } else {
        setError(res?.message || "Failed to load financial years");
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
        "Failed to connect to financial year service"
      );
    } finally {
      setLoading(false);
    }
  };

  // Debounced query on filter, search, or pagination changes
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchFinanceYears(currentPage, pageSize, search, statusFilter, closedFilter);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, statusFilter, closedFilter, currentPage, pageSize]);

  // Input change handlers (reset page to 1)
  const handleSearchChange = (val) => {
    setSearch(val);
    setCurrentPage(1);
  };

  const handleStatusChange = (val) => {
    setStatusFilter(val);
    setCurrentPage(1);
  };

  const handleClosedChange = (val) => {
    setClosedFilter(val);
    setCurrentPage(1);
  };

  // --- Handlers: Add Financial Year ---
  const handleOpenAdd = () => {
    // Generate suggested fiscal year based on current year (e.g. FY 2026-27)
    const currentYearNum = new Date().getFullYear();
    const nextYearShort = String((currentYearNum + 1) % 100).padStart(2, "0");
    const currentYearShort = String(currentYearNum % 100).padStart(2, "0");
    const suggestedName = `FY ${currentYearNum}-${nextYearShort}`;
    const suggestedCode = `FY${currentYearShort}-${nextYearShort}`;

    setFormData({
      name: suggestedName,
      code: suggestedCode,
      description: `Financial Year ${currentYearNum}-${currentYearNum + 1}`,
      currentYear: false,
      closed: false,
      status: "active",
    });
    setModalError("");
    setShowAddModal(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setModalError("");

    if (!formData.name.trim() || !formData.code.trim()) {
      setModalError("Year Name and Code are required");
      return;
    }

    setModalLoading(true);
    try {
      const res = await financeYearService.createFinanceYear({
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        description: formData.description.trim(),
        currentYear: formData.currentYear ? 1 : 0,
        closed: formData.closed ? 1 : 0,
        status: formData.status,
      });

      if (res?.success) {
        setShowAddModal(false);
        showToast(res.message || "Financial year created successfully!");
        fetchFinanceYears();
      } else {
        setModalError(res?.message || "Failed to create financial year");
      }
    } catch (err) {
      setModalError(
        err?.response?.data?.message || "Error creating financial year"
      );
    } finally {
      setModalLoading(false);
    }
  };

  // --- Handlers: Edit Financial Year ---
  const handleOpenEdit = (item) => {
    setSelectedItem(item);
    setFormData({
      name: item.name || "",
      code: item.code || "",
      description: item.description && item.description !== "-" ? item.description : "",
      currentYear: Boolean(item.currentYear),
      closed: Boolean(item.closed),
      status: item.status || "active",
    });
    setModalError("");
    setShowEditModal(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setModalError("");

    if (!formData.name.trim() || !formData.code.trim()) {
      setModalError("Year Name and Code are required");
      return;
    }

    setModalLoading(true);
    try {
      const res = await financeYearService.updateFinanceYear(selectedItem.id, {
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        description: formData.description.trim(),
        currentYear: formData.currentYear ? 1 : 0,
        closed: formData.closed ? 1 : 0,
        status: formData.status,
      });

      if (res?.success) {
        setShowEditModal(false);
        showToast(res.message || "Financial year updated successfully!");
        fetchFinanceYears();
      } else {
        setModalError(res?.message || "Failed to update financial year");
      }
    } catch (err) {
      setModalError(
        err?.response?.data?.message || "Error updating financial year"
      );
    } finally {
      setModalLoading(false);
    }
  };

  // --- Handlers: Set as Current Year ---
  const handleSetCurrent = async (item) => {
    if (item.currentYear) return;
    try {
      const res = await financeYearService.setCurrentYear(item.id);
      if (res?.success) {
        showToast(res.message || `Set "${item.name}" as current financial year`);
        fetchFinanceYears();
      }
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to change current year");
    }
  };

  // --- Handlers: Toggle Closed / Open ---
  const handleToggleClosed = async (item) => {
    try {
      const res = await financeYearService.toggleClosed(item.id);
      if (res?.success) {
        showToast(res.message || "Status updated successfully");
        fetchFinanceYears();
      }
    } catch (err) {
      showToast(err?.response?.data?.message || "Failed to toggle closed status");
    }
  };

  // --- Handlers: Delete Financial Year ---
  const handleOpenDelete = (item) => {
    setSelectedItem(item);
    setShowDeleteModal(true);
  };

  const handleDelete = async () => {
    if (!selectedItem) return;
    setModalLoading(true);
    try {
      const res = await financeYearService.deleteFinanceYear(selectedItem.id);
      if (res?.success) {
        setShowDeleteModal(false);
        showToast(res.message || "Financial year deleted successfully");
        fetchFinanceYears();
      } else {
        setModalError(res?.message || "Failed to delete financial year");
      }
    } catch (err) {
      setModalError(
        err?.response?.data?.message || "Failed to delete financial year"
      );
    } finally {
      setModalLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification Banner */}
      {notice && (
        <div className="fixed top-5 right-5 z-[9999] flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-xl shadow-emerald-900/10 dark:border-emerald-900/40 dark:bg-emerald-950 dark:text-emerald-200 animate-slideLeft">
          <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
              Financial Years
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Configure fiscal accounting periods, designate current active years, and lock closed cycles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fetchFinanceYears()}
            disabled={loading}
            className="btn h-9 px-3 py-1.5 text-sm font-medium"
            title="Refresh list"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <ExcelExport
            type="FinancialYears"
            data={financeYears}
            columns={[
              { header: "Year Name", key: "name" },
              { header: "Code", key: "code" },
              { header: "Description", key: "description" },
              {
                header: "Current Active",
                accessor: (r) => (Number(r.currentYear) === 1 ? "Active FY" : "No")
              },
              {
                header: "Lock Status",
                accessor: (r) => (Number(r.closed) === 1 ? "Locked / Closed" : "Open")
              },
              { header: "Status", key: "status" },
              {
                header: "Created Date",
                accessor: (r) => (r.createdDateTime ? new Date(r.createdDateTime).toLocaleDateString("en-IN") : "-")
              },
            ]}
            fetchData={async () => {
              const res = await financeYearService.getFinanceYears({
                search,
                status: statusFilter !== "all" ? statusFilter : undefined,
                pageSize: 5000,
              });
              return res?.data || financeYears;
            }}
          />

          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="btn-primary h-9 px-3.5 py-1.5 text-sm font-medium"
            >
              <CirclePlus size={17} />
              <span>Add Financial Year</span>
            </button>
          )}
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search by name, code, or description..."
              className="input pl-10 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Filter dropdowns */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <label htmlFor="fy-status-filter">Status:</label>
              <select
                id="fy-status-filter"
                value={statusFilter}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="input w-auto py-1.5 text-xs"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <label htmlFor="fy-closed-filter">Lock State:</label>
              <select
                id="fy-closed-filter"
                value={closedFilter}
                onChange={(e) => handleClosedChange(e.target.value)}
                className="input w-auto py-1.5 text-xs"
              >
                <option value="all">All Periods</option>
                <option value="open">Open Only</option>
                <option value="closed">Closed Only</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold w-14">S.No</th>
                <th className="px-4 py-3 font-semibold">Financial Year</th>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Current Year</th>
                <th className="px-4 py-3 font-semibold">Period Lock</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading && !financeYears.length ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <RefreshCw size={24} className="mx-auto mb-2 animate-spin text-emerald-600" />
                    <span>Loading financial years from database...</span>
                  </td>
                </tr>
              ) : financeYears.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <CalendarRange size={32} className="mx-auto mb-2 text-slate-400 opacity-60" />
                    <p className="font-semibold">No financial years match your criteria</p>
                    <p className="mt-1 text-xs">Try clearing search filters or click "Add Financial Year".</p>
                  </td>
                </tr>
              ) : (
                financeYears.map((item, index) => {
                  const isCurrent = Boolean(item.currentYear);
                  const isClosed = Boolean(item.closed);
                  const isActive = (item.status || "active").toLowerCase() === "active";
                  const sNo = (currentPage - 1) * pageSize + index + 1;

                  return (
                    <tr
                      key={item.id}
                      className={`transition ${isCurrent
                          ? "bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40"
                          : "hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                        }`}
                    >
                      {/* S.No */}
                      <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">
                        {sNo}
                      </td>

                      {/* Name with icon & Active tag */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${isCurrent
                                ? "bg-emerald-600 text-white shadow-sm shadow-emerald-600/30"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                              }`}
                          >
                            <CalendarRange size={16} />
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-slate-900 dark:text-slate-100">
                              {item.name}
                            </span>
                            {isCurrent && (
                              <span className="ml-2 inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300">
                                <Star size={10} className="fill-emerald-600 text-emerald-600" />
                                Current FY
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Code */}
                      <td className="px-4 py-3">
                        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {item.code}
                        </span>
                      </td>

                      {/* Description */}
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 max-w-xs truncate">
                        {item.description && item.description !== "-" ? item.description : "—"}
                      </td>

                      {/* Current Year designation toggle */}
                      <td className="px-4 py-3">
                        {isCurrent ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 size={14} className="text-emerald-600" />
                            Active
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSetCurrent(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 transition hover:border-emerald-500 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-emerald-600 dark:hover:bg-emerald-950/40"
                            title="Set as the active financial year"
                          >
                            <Star size={12} />
                            Set Current
                          </button>
                        )}
                      </td>

                      {/* Lock Status (Open / Closed) */}
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleClosed(item)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${isClosed
                              ? "bg-rose-100 text-rose-800 hover:bg-rose-200 dark:bg-rose-950/60 dark:text-rose-300"
                              : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300"
                            }`}
                          title={isClosed ? "Click to unlock this fiscal year" : "Click to lock this fiscal year"}
                        >
                          {isClosed ? (
                            <>
                              <Lock size={11} /> Locked
                            </>
                          ) : (
                            <>
                              <Unlock size={11} /> Open
                            </>
                          )}
                        </button>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${isActive
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                              : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                        >
                          {item.status || "active"}
                        </span>
                      </td>

                      {/* Action buttons */}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Edit Button */}
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="Edit details"
                          >
                            <Pencil size={14} />
                          </button>

                          {/* Delete Button (disabled if active year) */}
                          <button
                            type="button"
                            disabled={isCurrent}
                            onClick={() => handleOpenDelete(item)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-rose-600 transition hover:bg-rose-50 hover:text-rose-700 dark:border-slate-700 dark:text-rose-400 dark:hover:bg-rose-950/40 disabled:opacity-30 disabled:cursor-not-allowed"
                            title={isCurrent ? "Cannot delete the active financial year" : "Delete financial year"}
                          >
                            <Trash2 size={14} />
                          </button>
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
            itemLabel="financial years"
          />
        </div>
      </div>

      {/* ====================================================================
          1. ADD FINANCIAL YEAR MODAL
      ==================================================================== */}
      {showAddModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowAddModal(false)}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp overflow-hidden"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <CalendarRange size={20} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Add Financial Year
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Create a new fiscal accounting year in MySQL financeyear table
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                onClick={() => setShowAddModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            {/* Error banner */}
            {modalError && (
              <div className="mt-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                <AlertCircle size={15} className="shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                    Year Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. FY 2026-27"
                    className="input text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                    Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="e.g. FY26-27"
                    className="input text-sm uppercase font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="e.g. Financial Year 2026-2027"
                  className="input text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="input text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                <div className="flex flex-col justify-end space-y-2 pt-1">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.currentYear}
                      onChange={(e) => setFormData({ ...formData, currentYear: e.target.checked })}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                    />
                    <span>Set as Active / Current Year</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.closed}
                      onChange={(e) => setFormData({ ...formData, closed: e.target.checked })}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                    />
                    <span>Period Closed / Locked</span>
                  </label>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-6 flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowAddModal(false)}
                  disabled={modalLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="btn-primary"
                >
                  {modalLoading ? "Saving..." : "Create Financial Year"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ====================================================================
          2. EDIT FINANCIAL YEAR MODAL
      ==================================================================== */}
      {showEditModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowEditModal(false)}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp overflow-hidden"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Pencil size={18} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Edit Financial Year
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Update record #{selectedItem?.id}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                onClick={() => setShowEditModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            {/* Error banner */}
            {modalError && (
              <div className="mt-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                <AlertCircle size={15} className="shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleUpdate} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                    Year Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="input text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                    Code <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    className="input text-sm uppercase font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="input text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>

                <div className="flex flex-col justify-end space-y-2 pt-1">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.currentYear}
                      onChange={(e) => setFormData({ ...formData, currentYear: e.target.checked })}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                    />
                    <span>Set as Active / Current Year</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.closed}
                      onChange={(e) => setFormData({ ...formData, closed: e.target.checked })}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-4 w-4"
                    />
                    <span>Period Closed / Locked</span>
                  </label>
                </div>
              </div>

              {/* Actions */}
              <div className="mt-6 flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowEditModal(false)}
                  disabled={modalLoading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="btn-primary"
                >
                  {modalLoading ? "Saving..." : "Update Financial Year"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ====================================================================
          3. DELETE FINANCIAL YEAR MODAL
      ==================================================================== */}
      {showDeleteModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowDeleteModal(false)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp overflow-hidden"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Delete Financial Year
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  This action permanently removes the record from the database.
                </p>
              </div>
            </div>

            {modalError && (
              <div className="mt-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                <AlertCircle size={15} className="shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
              <p>
                Are you sure you want to delete{" "}
                <strong className="text-slate-900 dark:text-slate-100">
                  {selectedItem?.name} ({selectedItem?.code})
                </strong>
                ?
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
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
                className="btn bg-rose-600 text-white hover:bg-rose-700"
              >
                {modalLoading ? "Deleting..." : "Delete Record"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

