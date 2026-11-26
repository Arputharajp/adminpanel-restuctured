/**
 * ============================================================================
 * VOUCHER HEADS MANAGEMENT VIEW (frontend/src/pages/VoucherHeads.jsx)
 * ============================================================================
 * 
 * Manages database voucher heads (`voucherhead` / `expensehead` table in MySQL):
 *   - Salary, Office Rent, Maintenance, Advertisement, Project component, etc.
 *   - Sequential S.No across pagination
 *   - Search & Status filtering
 *   - Add, Edit, Delete modals
 *   - Unified Pagination
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Tag,
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Receipt,
  FileSpreadsheet,
  Calendar
} from "lucide-react";
import { createPortal } from "react-dom";

import Pagination from "../components/Pagination";
import ExcelExport from "../components/ExcelExport";
import voucherHeadService from "../services/voucherHeadService";
import authService from "../services/authService";

export default function VoucherHeads() {
  const currentUser = authService.getCurrentUser() || {};
  const isAdmin =
    (currentUser.role || "").toLowerCase() === "admin" ||
    (currentUser.role || "").toLowerCase() === "superadmin";

  const [heads, setHeads] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedHead, setSelectedHead] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    status: "active"
  });

  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const fetchHeads = async (
    page = currentPage,
    size = pageSize,
    query = search,
    status = statusFilter
  ) => {
    setLoading(true);
    setError("");
    try {
      const res = await voucherHeadService.getVoucherHeads({
        page,
        pageSize: size,
        search: query.trim(),
        status
      });

      if (res?.success) {
        setHeads(res.data || []);
        setTotalItems(res.total ?? (res.data || []).length);
      } else {
        setError(res?.message || "Failed to load voucher heads");
      }
    } catch (err) {
      setError(
        err?.response?.data?.message || "Failed to connect to voucher head service"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchHeads(currentPage, pageSize, search, statusFilter);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, statusFilter, currentPage, pageSize]);

  const handleSearchChange = (val) => {
    setSearch(val);
    setCurrentPage(1);
  };

  const handleStatusChange = (val) => {
    setStatusFilter(val);
    setCurrentPage(1);
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setFormData({
      name: "",
      description: "",
      status: "active"
    });
    setModalError("");
    setShowAddModal(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (item) => {
    setSelectedHead(item);
    setFormData({
      name: item.name || "",
      description: item.description || "",
      status: item.status || "active"
    });
    setModalError("");
    setShowEditModal(true);
  };

  // Open Delete Modal
  const handleOpenDelete = (item) => {
    setSelectedHead(item);
    setModalError("");
    setShowDeleteModal(true);
  };

  // Submit Add
  const handleCreate = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setModalError("Voucher head name is required");
      return;
    }

    setModalLoading(true);
    setModalError("");
    try {
      const res = await voucherHeadService.createVoucherHead({
        name: formData.name.trim(),
        description: formData.description.trim(),
        status: formData.status
      });

      if (res?.success) {
        setShowAddModal(false);
        showToast(res.message || "Voucher head created successfully");
        fetchHeads();
      } else {
        setModalError(res?.message || "Failed to create voucher head");
      }
    } catch (err) {
      setModalError(
        err?.response?.data?.message || "Error creating voucher head"
      );
    } finally {
      setModalLoading(false);
    }
  };

  // Submit Edit
  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!selectedHead) return;
    if (!formData.name.trim()) {
      setModalError("Voucher head name is required");
      return;
    }

    setModalLoading(true);
    setModalError("");
    try {
      const res = await voucherHeadService.updateVoucherHead(selectedHead.id, {
        name: formData.name.trim(),
        description: formData.description.trim(),
        status: formData.status
      });

      if (res?.success) {
        setShowEditModal(false);
        showToast(res.message || "Voucher head updated successfully");
        fetchHeads();
      } else {
        setModalError(res?.message || "Failed to update voucher head");
      }
    } catch (err) {
      setModalError(
        err?.response?.data?.message || "Error updating voucher head"
      );
    } finally {
      setModalLoading(false);
    }
  };

  // Submit Delete
  const handleDelete = async () => {
    if (!selectedHead) return;
    setModalLoading(true);
    setModalError("");
    try {
      const res = await voucherHeadService.deleteVoucherHead(selectedHead.id);
      if (res?.success) {
        setShowDeleteModal(false);
        showToast(res.message || "Voucher head deleted successfully");
        fetchHeads();
      } else {
        setModalError(res?.message || "Failed to delete voucher head");
      }
    } catch (err) {
      setModalError(
        err?.response?.data?.message || "Error deleting voucher head"
      );
    } finally {
      setModalLoading(false);
    }
  };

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
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Voucher Heads
            </h1>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {totalItems} heads
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Accounting voucher and expense categories
          </p>
        </div>

        {/* Action Buttons: Export Excel & Add Voucher Head */}
        <div className="flex items-center gap-2.5">
          <ExcelExport
            type="VoucherHeads"
            data={heads}
            columns={[
              { header: "Voucher Head Name", key: "name" },
              { header: "Description", key: "description" },
              { header: "Status", key: "status" },
              {
                header: "Created Date",
                accessor: (r) => (r.createdDateTime ? new Date(r.createdDateTime).toLocaleDateString("en-IN") : "-")
              },
            ]}
            fetchData={async () => {
              const res = await voucherHeadService.getVoucherHeads({
                search,
                status: statusFilter !== "all" ? statusFilter : undefined,
                pageSize: 5000,
              });
              return res?.data || heads;
            }}
          />

          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="btn-primary inline-flex items-center gap-2"
            >
              <Plus size={16} />
              <span>Add Voucher Head</span>
            </button>
          )}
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
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400">
            <Tag size={14} />
            <span>Voucher Heads</span>
          </div>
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
      </div>

      {/* Global Error Banner */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchHeads()}
            className="ml-auto text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search & Filters */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search voucher heads by name or description..."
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

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="input w-auto py-1.5 text-xs font-medium"
            >
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold w-14">S.No</th>
                <th className="px-4 py-3 font-semibold">Voucher Head Name</th>
                <th className="px-4 py-3 font-semibold">Description</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                {isAdmin && <th className="px-4 py-3 font-semibold text-right">Actions</th>}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading && !heads.length ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <RefreshCw size={24} className="mx-auto mb-2 animate-spin text-emerald-600" />
                    <span>Loading voucher heads from database...</span>
                  </td>
                </tr>
              ) : heads.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <Tag size={32} className="mx-auto mb-2 text-slate-400 opacity-60" />
                    <p className="font-semibold text-slate-700 dark:text-slate-200">
                      No voucher heads match your query
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Try clearing search filters or click "Add Voucher Head".
                    </p>
                  </td>
                </tr>
              ) : (
                heads.map((item, index) => {
                  const sNo = (currentPage - 1) * pageSize + index + 1;
                  const isActive = (item.status || "active").toLowerCase() === "active";

                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      {/* S.No */}
                      <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">
                        {sNo}
                      </td>

                      {/* Head Name */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 font-bold text-xs">
                            <Tag size={16} />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {item.name}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              ID #{item.id}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Description */}
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {item.description ? item.description : <span className="text-slate-400 italic">No description</span>}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <CheckCircle2 size={12} /> Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            <XCircle size={12} /> Inactive
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                              title="Edit voucher head"
                            >
                              <Pencil size={14} />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleOpenDelete(item)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 transition hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                              title="Delete voucher head"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="border-t border-slate-100 dark:border-slate-800">
          <Pagination
            currentPage={currentPage}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="heads"
          />
        </div>
      </div>

      {/* Add Voucher Head Modal */}
      {showAddModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Tag size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100">Add Voucher Head</h3>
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

            {modalError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle size={16} className="shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Voucher Head Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Electricity, Shipping, Stationeries"
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Optional details or account notes"
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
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

              <div className="mt-6 flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="btn-primary"
                >
                  {modalLoading ? "Creating..." : "Create Voucher Head"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Edit Voucher Head Modal */}
      {showEditModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowEditModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <Pencil size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100">Edit Voucher Head</h3>
                  <p className="text-xs text-slate-400">ID #{selectedHead?.id}</p>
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

            {modalError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle size={16} className="shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleUpdate} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Voucher Head Name *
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
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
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

              <div className="mt-6 flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="btn-primary"
                >
                  {modalLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedHead && typeof document !== "undefined" && createPortal(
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
                <h3 className="font-bold text-slate-900 dark:text-slate-100">Delete Voucher Head</h3>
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
                Are you sure you want to delete{" "}
                <strong className="text-slate-900 dark:text-slate-100">
                  "{selectedHead.name}"
                </strong>
                ?
              </p>
              <p className="mt-2 text-xs text-slate-400">
                If there are existing voucher or expense entries referencing this head, deletion will be blocked to protect historical records.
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
                {modalLoading ? "Deleting..." : "Delete Voucher Head"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

