/**
 * ============================================================================
 * COUNTRY MANAGEMENT (frontend/src/pages/geo/CountryList.jsx)
 * ============================================================================
 * 
 * Clean, dedicated Country management view:
 *   - Lists countries from MySQL `country` table
 *   - Search, status filter, Excel export, and pagination
 *   - Add Country (modal)
 *   - Edit Country (modal)
 *   - Delete Country (confirmation dialog with state protection)
 *   - "State" navigation button directly near "+ Add Country" and on each row
 *   - No unrelated tabs, no state/city metrics or clutter.
 * ============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Globe,
  MapPin,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  RotateCcw
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import geoService from "../../services/geoService";
import GeoBreadcrumb from "./GeoBreadcrumb";

export default function CountryList() {
  const navigate = useNavigate();

  // Data state
  const [countries, setCountries] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);

  // Filters & Pagination
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Notifications
  const [notice, setNotice] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };
  const showError = (msg) => {
    setErrorMsg(msg);
    setTimeout(() => setErrorMsg(""), 5000);
  };

  // Fetch countries
  const fetchCountries = useCallback(async () => {
    setLoading(true);
    try {
      const res = await geoService.getCountries({
        page,
        pageSize,
        search: search.trim() || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined
      });
      if (res?.data) {
        setCountries(res.data);
        setTotal(res.total || res.data.length);
      }
    } catch (err) {
      showError(err.response?.data?.message || "Failed to load countries");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, statusFilter]);

  useEffect(() => {
    fetchCountries();
  }, [fetchCountries]);

  // Modal: Add / Edit Country
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState({
    name: "",
    code: "",
    description: "",
    status: "active"
  });
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditTarget(null);
    setForm({ name: "", code: "", description: "", status: "active" });
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditTarget(c);
    setForm({
      name: c.name || "",
      code: c.code !== null && c.code !== undefined ? String(c.code) : "",
      description: c.description || "",
      status: c.status || "active"
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      showError("Country name is required");
      return;
    }
    setSaving(true);
    try {
      if (editTarget) {
        await geoService.updateCountry(editTarget.id, form);
        showToast(`Country "${form.name}" updated successfully`);
      } else {
        await geoService.createCountry(form);
        showToast(`Country "${form.name}" created successfully`);
      }
      setModalOpen(false);
      fetchCountries();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to save country");
    } finally {
      setSaving(false);
    }
  };

  // Modal: Delete confirmation
  const [deleteModal, setDeleteModal] = useState({
    open: false,
    item: null,
    loading: false
  });

  const confirmDelete = (c) => {
    setDeleteModal({ open: true, item: c, loading: false });
  };

  const handleExecuteDelete = async () => {
    if (!deleteModal.item) return;
    setDeleteModal((prev) => ({ ...prev, loading: true }));
    try {
      await geoService.deleteCountry(deleteModal.item.id);
      showToast(`Country "${deleteModal.item.name}" deleted successfully`);
      setDeleteModal({ open: false, item: null, loading: false });
      fetchCountries();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to delete country");
      setDeleteModal((prev) => ({ ...prev, loading: false }));
    }
  };

  // Excel Export Columns
  const exportColumns = useMemo(() => [
    { header: "ID", key: "id", width: 10 },
    { header: "Country Name", key: "name", width: 25 },
    { header: "ISD Code", key: "code", width: 15 },
    { header: "States Count", key: "state_count", width: 15 },
    { header: "Status", key: "status", width: 15 },
    { header: "Description", key: "description", width: 35 }
  ], []);

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Toast Notification */}
      {notice && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-medium text-emerald-800 shadow-xl dark:border-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-300 animate-slide-up">
          <CheckCircle2 size={18} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{notice}</span>
          <button onClick={() => setNotice("")} className="ml-2 text-emerald-500 hover:text-emerald-700">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Error Notification */}
      {errorMsg && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm font-medium text-rose-800 shadow-xl dark:border-rose-800 dark:bg-rose-950/90 dark:text-rose-300 animate-slide-up">
          <AlertCircle size={18} className="text-rose-600 dark:text-rose-400 shrink-0" />
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg("")} className="ml-2 text-rose-500 hover:text-rose-700">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Header & Breadcrumb */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <GeoBreadcrumb currentPage="countries" />

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Countries
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage registered sovereign nations, ISD codes, and their associated administrative states.
          </p>
        </div>
      </div>

      {/* Action & Filter Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Search & Status Filters */}
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search country name or code..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="input pl-10"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="input sm:w-40"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          {(search || statusFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
                setPage(1);
              }}
              className="btn text-xs"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Action Buttons: Refresh, Export Excel, "State" button, Add Country */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchCountries}
            className="btn"
            title="Refresh list"
          >
            <RefreshCw size={15} className={loading ? "animate-spin text-emerald-600" : ""} />
            <span>Refresh</span>
          </button>

          <ExcelExport
            type="Countries"
            data={countries}
            columns={exportColumns}
            filename={`countries-report-${new Date().toISOString().slice(0, 10)}.xlsx`}
            buttonText="Export Excel"
          />

          {/* "State" button near Add Country */}
          <button
            type="button"
            onClick={() => navigate("/geo-map/states")}
            className="btn inline-flex items-center gap-2 border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            title="Open States Management"
          >
            <MapPin size={16} className="text-emerald-600 dark:text-emerald-400" />
            <span>State</span>
          </button>

          {/* Add Country Button */}
          <button
            type="button"
            onClick={openAdd}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Plus size={16} />
            <span>Add Country</span>
          </button>
        </div>
      </div>

      {/* Countries Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-6 py-4">S.No</th>
                <th className="px-6 py-4">Country Name</th>
                <th className="px-6 py-4">ISD Code</th>
                <th className="px-6 py-4">Description</th>
                <th className="px-6 py-4 text-center">States</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    <RefreshCw size={24} className="mx-auto mb-2 animate-spin text-emerald-600" />
                    <p>Loading countries...</p>
                  </td>
                </tr>
              ) : countries.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    <Globe size={32} className="mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                    <p className="font-semibold text-slate-700 dark:text-slate-300">No countries found</p>
                    <p className="text-xs text-slate-400 mt-1">Click "Add Country" above to register a country.</p>
                  </td>
                </tr>
              ) : (
                countries.map((c, index) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-6 py-4 font-mono text-xs text-slate-400">
                      {String((page - 1) * pageSize + index + 1).padStart(2, "0")}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 font-bold dark:bg-emerald-950/60 dark:text-emerald-400">
                          <Globe size={18} />
                        </div>
                        <div>
                          <p
                            onClick={() => navigate(`/geo-map/states?country_id=${c.id}`)}
                            className="font-semibold text-slate-900 hover:text-emerald-600 hover:underline dark:text-slate-100 dark:hover:text-emerald-400 cursor-pointer transition-colors"
                            title={`View states in ${c.name}`}
                          >
                            {c.name}
                          </p>
                          <p className="text-xs text-slate-400">ID #{c.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono font-medium text-slate-700 dark:text-slate-300">
                      +{c.code}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                      {c.description || "—"}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        type="button"
                        onClick={() => navigate(`/geo-map/states?country_id=${c.id}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-900/60 dark:bg-blue-950/40 dark:text-blue-400"
                        title={`View states in ${c.name}`}
                      >
                        <MapPin size={12} />
                        <span>{c.state_count || 0} States</span>
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          c.status === "active"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            c.status === "active" ? "bg-emerald-600" : "bg-slate-400"
                          }`}
                        />
                        {c.status === "active" ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* State Button on row */}
                        <button
                          type="button"
                          onClick={() => navigate(`/geo-map/states?country_id=${c.id}`)}
                          className="btn px-2.5 py-1 text-xs text-blue-600 hover:text-blue-800 dark:text-blue-400"
                          title="View States in this country"
                        >
                          <MapPin size={14} />
                          <span className="hidden sm:inline">State</span>
                        </button>

                        {/* Edit Country */}
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="btn px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                          title="Edit Country"
                        >
                          <Pencil size={14} />
                        </button>

                        {/* Delete Country */}
                        <button
                          type="button"
                          onClick={() => confirmDelete(c)}
                          className="btn px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          title="Delete Country"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <Pagination
            currentPage={page}
            totalPages={Math.ceil(total / pageSize) || 1}
            pageSize={pageSize}
            totalItems={total}
            onPageChange={(p) => setPage(p)}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Add / Edit Country Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400">
                  <Globe size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {editTarget ? "Edit Country" : "Add New Country"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Configure nation name, ISD dialing code, and status.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Country Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. India, United States"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input w-full"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    ISD Code (Numeric) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    placeholder="e.g. 91, 1, 44"
                    value={form.code}
                    onChange={(e) => setForm({ ...form, code: e.target.value })}
                    className="input w-full font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="input w-full"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  Description / Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Primary domestic operating region..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input w-full"
                />
              </div>

              <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="btn"
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary"
                >
                  {saving ? "Saving..." : editTarget ? "Update Country" : "Create Country"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal.open && deleteModal.item && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scale-up">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-400 shrink-0">
                <Trash2 size={22} />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  Delete Country
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Are you sure you want to permanently delete this country?
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {deleteModal.item.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                ISD: +{deleteModal.item.code} • States: {deleteModal.item.state_count || 0}
              </p>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteModal({ open: false, item: null, loading: false })}
                className="btn"
                disabled={deleteModal.loading}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleExecuteDelete}
                disabled={deleteModal.loading}
                className="btn bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-700"
              >
                {deleteModal.loading ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
