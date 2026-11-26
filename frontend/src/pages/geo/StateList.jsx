/**
 * ============================================================================
 * STATE MANAGEMENT (frontend/src/pages/geo/StateList.jsx)
 * ============================================================================
 * 
 * Clean, dedicated State management view:
 *   - Lists states from MySQL `state` table linked to countries
 *   - Filter by Country, search, status filter, Excel export, and pagination
 *   - Add State (modal with country select)
 *   - Edit State (modal)
 *   - Delete State (confirmation dialog with city protection)
 *   - "City" navigation button directly near "+ Add State" and on each row
 *   - Back to Countries navigation button
 *   - No unrelated tabs or metrics clutter.
 * ============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  MapPin,
  Building2,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  AlertCircle,
  CheckCircle2,
  X,
  ArrowLeft,
  RotateCcw,
  Globe
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import geoService from "../../services/geoService";
import GeoBreadcrumb from "./GeoBreadcrumb";

export default function StateList() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCountryId = searchParams.get("country_id") || "all";

  // Data state
  const [states, setStates] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [allCountries, setAllCountries] = useState([]);

  // Filters & Pagination
  const [countryFilter, setCountryFilter] = useState(initialCountryId);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Selected Country object for Breadcrumb
  const selectedCountry = useMemo(() => {
    if (countryFilter === "all") return null;
    return allCountries.find((c) => String(c.id) === String(countryFilter)) || null;
  }, [allCountries, countryFilter]);

  // Sync countryFilter if searchParams change
  useEffect(() => {
    const qCountry = searchParams.get("country_id");
    if (qCountry && qCountry !== countryFilter) {
      setCountryFilter(qCountry);
      setPage(1);
    } else if (!qCountry && countryFilter !== "all" && !searchParams.has("country_id")) {
      setCountryFilter("all");
      setPage(1);
    }
  }, [searchParams]);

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

  // Load countries for filter dropdown
  useEffect(() => {
    async function loadCountries() {
      try {
        const res = await geoService.getCountries({ all: true });
        if (res?.data) setAllCountries(res.data);
      } catch (err) {
        console.error("Failed to load countries:", err);
      }
    }
    loadCountries();
  }, []);

  // Fetch states
  const fetchStates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await geoService.getStates({
        page,
        pageSize,
        country_id: countryFilter !== "all" ? countryFilter : undefined,
        search: search.trim() || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined
      });
      if (res?.data) {
        setStates(res.data);
        setTotal(res.total || res.data.length);
      }
    } catch (err) {
      showError(err.response?.data?.message || "Failed to load states");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, countryFilter, search, statusFilter]);

  useEffect(() => {
    fetchStates();
  }, [fetchStates]);

  // Modal: Add / Edit State
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState({
    country_id: "",
    name: "",
    code: "",
    description: "",
    status: "active"
  });
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditTarget(null);
    setForm({
      country_id: countryFilter !== "all" ? countryFilter : (allCountries[0]?.id || ""),
      name: "",
      code: "",
      description: "",
      status: "active"
    });
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditTarget(s);
    setForm({
      country_id: s.country_id || "",
      name: s.name || "",
      code: s.code !== null && s.code !== undefined ? String(s.code) : "",
      description: s.description || "",
      status: s.status || "active"
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.country_id) {
      showError("Please select a country");
      return;
    }
    if (!form.name.trim()) {
      showError("State name is required");
      return;
    }
    setSaving(true);
    try {
      if (editTarget) {
        await geoService.updateState(editTarget.id, form);
        showToast(`State "${form.name}" updated successfully`);
      } else {
        await geoService.createState(form);
        showToast(`State "${form.name}" created successfully`);
      }
      setModalOpen(false);
      fetchStates();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to save state");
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

  const confirmDelete = (s) => {
    setDeleteModal({ open: true, item: s, loading: false });
  };

  const handleExecuteDelete = async () => {
    if (!deleteModal.item) return;
    setDeleteModal((prev) => ({ ...prev, loading: true }));
    try {
      await geoService.deleteState(deleteModal.item.id);
      showToast(`State "${deleteModal.item.name}" deleted successfully`);
      setDeleteModal({ open: false, item: null, loading: false });
      fetchStates();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to delete state");
      setDeleteModal((prev) => ({ ...prev, loading: false }));
    }
  };

  // Excel Export Columns
  const exportColumns = useMemo(() => [
    { header: "ID", key: "id", width: 10 },
    { header: "State Name", key: "name", width: 25 },
    { header: "Country", key: "country_name", width: 25 },
    { header: "State Code", key: "code", width: 15 },
    { header: "Cities Count", key: "city_count", width: 15 },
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
          <GeoBreadcrumb country={selectedCountry} currentPage="states" />

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            States {selectedCountry ? `in ${selectedCountry.name}` : ""}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage administrative states, provinces, and territories linked to countries.
          </p>
        </div>
      </div>

      {/* Action & Filter Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Country selector, Search, and Status filters */}
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setPage(1);
              if (e.target.value === "all") {
                setSearchParams({});
              } else {
                setSearchParams({ country_id: e.target.value });
              }
            }}
            className="input sm:w-48 font-medium"
          >
            <option value="all">All Countries</option>
            {allCountries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} (+{c.code})
              </option>
            ))}
          </select>

          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search state name or code..."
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
            className="input sm:w-36"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          {(search || statusFilter !== "all" || countryFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
                setCountryFilter("all");
                setPage(1);
                setSearchParams({});
              }}
              className="btn text-xs"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
          )}
        </div>

        {/* Action Buttons: Back to Countries, Refresh, Export Excel, "City" button, Add State */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/geo-map")}
            className="btn text-xs inline-flex items-center gap-1.5"
            title="Back to Countries"
          >
            <ArrowLeft size={14} />
            <span>Countries</span>
          </button>

          <button
            type="button"
            onClick={fetchStates}
            className="btn"
            title="Refresh list"
          >
            <RefreshCw size={15} className={loading ? "animate-spin text-emerald-600" : ""} />
            <span>Refresh</span>
          </button>

          <ExcelExport
            type="States"
            data={states}
            columns={exportColumns}
            filename={`states-report-${new Date().toISOString().slice(0, 10)}.xlsx`}
            buttonText="Export Excel"
          />

          {/* "City" button near Add State */}
          <button
            type="button"
            onClick={() => {
              const url = countryFilter !== "all" ? `/geo-map/cities?country_id=${countryFilter}` : "/geo-map/cities";
              navigate(url);
            }}
            className="btn inline-flex items-center gap-2 border-purple-300 bg-purple-50 text-purple-800 hover:bg-purple-100 dark:border-purple-800 dark:bg-purple-950/60 dark:text-purple-300 dark:hover:bg-purple-900/60"
            title="Open Cities Management"
          >
            <Building2 size={16} className="text-purple-600 dark:text-purple-400" />
            <span>City</span>
          </button>

          {/* Add State Button */}
          <button
            type="button"
            onClick={openAdd}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Plus size={16} />
            <span>Add State</span>
          </button>
        </div>
      </div>

      {/* States Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-6 py-4">S.No</th>
                <th className="px-6 py-4">State Name</th>
                <th className="px-6 py-4">Country</th>
                <th className="px-6 py-4">Code</th>
                <th className="px-6 py-4">Description</th>
                <th className="px-6 py-4 text-center">Cities</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    <RefreshCw size={24} className="mx-auto mb-2 animate-spin text-emerald-600" />
                    <p>Loading states...</p>
                  </td>
                </tr>
              ) : states.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    <MapPin size={32} className="mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                    <p className="font-semibold text-slate-700 dark:text-slate-300">No states found</p>
                    <p className="text-xs text-slate-400 mt-1">Click "Add State" above to register a state.</p>
                  </td>
                </tr>
              ) : (
                states.map((s, index) => (
                  <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-6 py-4 font-mono text-xs text-slate-400">
                      {String((page - 1) * pageSize + index + 1).padStart(2, "0")}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700 font-bold dark:bg-blue-950/60 dark:text-blue-400">
                          <MapPin size={18} />
                        </div>
                        <div>
                          <p
                            onClick={() => navigate(`/geo-map/cities?country_id=${s.country_id}&state_id=${s.id}`)}
                            className="font-semibold text-slate-900 hover:text-amber-600 hover:underline dark:text-slate-100 dark:hover:text-amber-400 cursor-pointer transition-colors"
                            title={`View cities in ${s.name}`}
                          >
                            {s.name}
                          </p>
                          <p className="text-xs text-slate-400">ID #{s.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <Globe size={12} className="text-slate-400" />
                        {s.country_name || "—"}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-mono font-medium text-slate-700 dark:text-slate-300">
                      {s.code || "—"}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                      {s.description || "—"}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <button
                        type="button"
                        onClick={() => navigate(`/geo-map/cities?country_id=${s.country_id}&state_id=${s.id}`)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700 hover:bg-purple-100 dark:border-purple-900/60 dark:bg-purple-950/40 dark:text-purple-400"
                        title={`View cities in ${s.name}`}
                      >
                        <Building2 size={12} />
                        <span>{s.city_count || 0} Cities</span>
                      </button>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          s.status === "active"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            s.status === "active" ? "bg-emerald-600" : "bg-slate-400"
                          }`}
                        />
                        {s.status === "active" ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* City Button on row */}
                        <button
                          type="button"
                          onClick={() => navigate(`/geo-map/cities?country_id=${s.country_id}&state_id=${s.id}`)}
                          className="btn px-2.5 py-1 text-xs text-purple-600 hover:text-purple-800 dark:text-purple-400"
                          title="View Cities in this state"
                        >
                          <Building2 size={14} />
                          <span className="hidden sm:inline">City</span>
                        </button>

                        {/* Edit State */}
                        <button
                          type="button"
                          onClick={() => openEdit(s)}
                          className="btn px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                          title="Edit State"
                        >
                          <Pencil size={14} />
                        </button>

                        {/* Delete State */}
                        <button
                          type="button"
                          onClick={() => confirmDelete(s)}
                          className="btn px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          title="Delete State"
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

      {/* Add / Edit State Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400">
                  <MapPin size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {editTarget ? "Edit State" : "Add New State"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Associate province or administrative state with a country.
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
                  Country <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={form.country_id}
                  onChange={(e) => setForm({ ...form, country_id: e.target.value })}
                  className="input w-full font-medium"
                >
                  <option value="">Select Country</option>
                  {allCountries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (+{c.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  State Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Maharashtra, California"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input w-full"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    State Code (Numeric / GST)
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 27, 24, 6"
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
                  placeholder="e.g. Western region, major shipping hub..."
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
                  {saving ? "Saving..." : editTarget ? "Update State" : "Create State"}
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
                  Delete State
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Are you sure you want to permanently delete this state?
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {deleteModal.item.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Country: {deleteModal.item.country_name || "—"} • Cities: {deleteModal.item.city_count || 0}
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
