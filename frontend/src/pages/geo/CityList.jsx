/**
 * ============================================================================
 * CITY MANAGEMENT (frontend/src/pages/geo/CityList.jsx)
 * ============================================================================
 * 
 * Clean, dedicated City management view:
 *   - Lists cities from MySQL `city` table linked to states and countries
 *   - Filter by Country and State, search, status filter, Excel export, and pagination
 *   - Add City (modal with cascaded state select)
 *   - Edit City (modal)
 *   - Delete City (confirmation dialog)
 *   - Back to States navigation button
 *   - No unrelated tabs or metrics clutter.
 * ============================================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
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
  RotateCcw
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import geoService from "../../services/geoService";
import GeoBreadcrumb from "./GeoBreadcrumb";

export default function CityList() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialCountryId = searchParams.get("country_id") || "all";
  const initialStateId = searchParams.get("state_id") || "all";

  // Data state
  const [cities, setCities] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [allCountries, setAllCountries] = useState([]);
  const [allStates, setAllStates] = useState([]);

  // Filters & Pagination
  const [countryFilter, setCountryFilter] = useState(initialCountryId);
  const [stateFilter, setStateFilter] = useState(initialStateId);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedCity, setSelectedCity] = useState(null);

  // Active City resolver (from state or URL city_id)
  const activeCity = useMemo(() => {
    if (selectedCity) return selectedCity;
    const qCity = searchParams.get("city_id");
    if (qCity) {
      return cities.find((ci) => String(ci.id) === String(qCity)) || null;
    }
    return null;
  }, [selectedCity, cities, searchParams]);

  // Selected Country and State objects for Breadcrumb
  const selectedCountry = useMemo(() => {
    if (countryFilter !== "all") {
      return allCountries.find((c) => String(c.id) === String(countryFilter)) || null;
    }
    if (stateFilter !== "all") {
      const st = allStates.find((s) => String(s.id) === String(stateFilter));
      if (st?.country_id) {
        return allCountries.find((c) => String(c.id) === String(st.country_id)) || null;
      }
    }
    return null;
  }, [allCountries, allStates, countryFilter, stateFilter]);

  const selectedState = useMemo(() => {
    if (stateFilter !== "all") {
      return allStates.find((s) => String(s.id) === String(stateFilter)) || null;
    }
    return null;
  }, [allStates, stateFilter]);

  // Fallbacks inferred from active city if needed
  const effectiveCountry = selectedCountry || (activeCity?.country_id ? { id: activeCity.country_id, name: activeCity.country_name } : null);
  const effectiveState = selectedState || (activeCity?.state_id ? { id: activeCity.state_id, name: activeCity.state_name, country_id: activeCity.country_id } : null);

  // Sync state with URL search params
  useEffect(() => {
    const qCountry = searchParams.get("country_id") || "all";
    const qState = searchParams.get("state_id") || "all";
    if (qCountry !== countryFilter) setCountryFilter(qCountry);
    if (qState !== stateFilter) setStateFilter(qState);
    if (!searchParams.has("city_id") && selectedCity) {
      setSelectedCity(null);
    }
  }, [searchParams]);

  const handleSelectCity = (ci) => {
    setSelectedCity(ci);
    const params = {};
    const cId = ci.country_id || (countryFilter !== "all" ? countryFilter : undefined);
    const sId = ci.state_id || (stateFilter !== "all" ? stateFilter : undefined);
    if (cId) params.country_id = cId;
    if (sId) params.state_id = sId;
    params.city_id = ci.id;
    setSearchParams(params);
  };

  const handleClearCity = () => {
    setSelectedCity(null);
    const params = {};
    if (countryFilter !== "all") params.country_id = countryFilter;
    if (stateFilter !== "all") params.state_id = stateFilter;
    setSearchParams(params);
  };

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

  // Load countries and states for dropdowns
  useEffect(() => {
    async function loadRefs() {
      try {
        const [cRes, sRes] = await Promise.all([
          geoService.getCountries({ all: true }),
          geoService.getStates({ all: true })
        ]);
        if (cRes?.data) setAllCountries(cRes.data);
        if (sRes?.data) setAllStates(sRes.data);
      } catch (err) {
        console.error("Failed to load geo references:", err);
      }
    }
    loadRefs();
  }, []);

  // Fetch cities
  const fetchCities = useCallback(async () => {
    setLoading(true);
    try {
      const res = await geoService.getCities({
        page,
        pageSize,
        country_id: countryFilter !== "all" ? countryFilter : undefined,
        state_id: stateFilter !== "all" ? stateFilter : undefined,
        search: search.trim() || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined
      });
      if (res?.data) {
        setCities(res.data);
        setTotal(res.total || res.data.length);
      }
    } catch (err) {
      showError(err.response?.data?.message || "Failed to load cities");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, countryFilter, stateFilter, search, statusFilter]);

  useEffect(() => {
    fetchCities();
  }, [fetchCities]);

  // Modal: Add / Edit City
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [form, setForm] = useState({
    country_id: "",
    state_id: "",
    name: "",
    code: "",
    description: "",
    status: "active"
  });
  const [saving, setSaving] = useState(false);

  const openAdd = () => {
    setEditTarget(null);
    const defaultCountry = countryFilter !== "all" ? countryFilter : (allCountries[0]?.id || "");
    const matchedStates = allStates.filter((s) => !defaultCountry || String(s.country_id) === String(defaultCountry));
    const defaultState = stateFilter !== "all" ? stateFilter : (matchedStates[0]?.id || "");
    setForm({
      country_id: defaultCountry,
      state_id: defaultState,
      name: "",
      code: "",
      description: "",
      status: "active"
    });
    setModalOpen(true);
  };

  const openEdit = (ci) => {
    setEditTarget(ci);
    setForm({
      country_id: ci.country_id || "",
      state_id: ci.state_id || "",
      name: ci.name || "",
      code: ci.code !== null && ci.code !== undefined ? String(ci.code) : "",
      description: ci.description || "",
      status: ci.status || "active"
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.state_id) {
      showError("Please select a state");
      return;
    }
    if (!form.name.trim()) {
      showError("City name is required");
      return;
    }
    setSaving(true);
    try {
      if (editTarget) {
        await geoService.updateCity(editTarget.id, form);
        showToast(`City "${form.name}" updated successfully`);
      } else {
        await geoService.createCity(form);
        showToast(`City "${form.name}" created successfully`);
      }
      setModalOpen(false);
      fetchCities();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to save city");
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

  const confirmDelete = (ci) => {
    setDeleteModal({ open: true, item: ci, loading: false });
  };

  const handleExecuteDelete = async () => {
    if (!deleteModal.item) return;
    setDeleteModal((prev) => ({ ...prev, loading: true }));
    try {
      await geoService.deleteCity(deleteModal.item.id);
      showToast(`City "${deleteModal.item.name}" deleted successfully`);
      setDeleteModal({ open: false, item: null, loading: false });
      fetchCities();
    } catch (err) {
      showError(err.response?.data?.message || "Failed to delete city");
      setDeleteModal((prev) => ({ ...prev, loading: false }));
    }
  };

  // Filtered states for form
  const modalStateOptions = useMemo(() => {
    if (!form.country_id) return allStates;
    return allStates.filter((s) => String(s.country_id) === String(form.country_id));
  }, [allStates, form.country_id]);

  // Excel Export Columns
  const exportColumns = useMemo(() => [
    { header: "ID", key: "id", width: 10 },
    { header: "City Name", key: "name", width: 25 },
    { header: "State", key: "state_name", width: 25 },
    { header: "Country", key: "country_name", width: 25 },
    { header: "Postal/Code", key: "code", width: 15 },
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
          <GeoBreadcrumb
            country={effectiveCountry}
            state={effectiveState}
            city={activeCity}
            currentPage="cities"
            onClearCity={handleClearCity}
          />

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Cities {effectiveState ? `in ${effectiveState.name}` : effectiveCountry ? `in ${effectiveCountry.name}` : ""}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage operational cities and districts linked to administrative states and countries.
          </p>
        </div>
      </div>

      {/* Selected City Spotlight Card (eg. Trichy) */}
      {activeCity && (
        <div className="rounded-2xl border border-purple-200/90 bg-gradient-to-r from-purple-50/90 via-white to-purple-50/50 p-5 shadow-sm dark:border-purple-900/60 dark:from-purple-950/40 dark:via-slate-900 dark:to-purple-950/20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-100 text-purple-700 font-bold dark:bg-purple-900/60 dark:text-purple-300 shadow-sm shrink-0">
                <Building2 size={24} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {activeCity.name}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      activeCity.status === "active"
                        ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        activeCity.status === "active" ? "bg-emerald-600" : "bg-slate-400"
                      }`}
                    />
                    {activeCity.status === "active" ? "Active" : "Inactive"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {activeCity.country_name || "Country"} → {activeCity.state_name || "State"} → {activeCity.name}
                  </span>
                  {activeCity.code ? ` • Code: #${activeCity.code}` : ""}
                  {activeCity.description ? ` • ${activeCity.description}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openEdit(activeCity)}
                className="btn btn-secondary px-3 py-1.5 text-xs"
                title="Edit this city"
              >
                <Pencil size={14} />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => confirmDelete(activeCity)}
                className="btn px-3 py-1.5 text-xs text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                title="Delete this city"
              >
                <Trash2 size={14} />
                <span>Delete</span>
              </button>
              <button
                type="button"
                onClick={handleClearCity}
                className="btn btn-primary px-3 py-1.5 text-xs"
                title="Deselect city and view all cities"
              >
                <X size={14} />
                <span>View All Cities</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Action & Filter Toolbar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Country & State selectors, Search, Status */}
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setStateFilter("all");
              setPage(1);
              if (e.target.value === "all") {
                setSearchParams({});
              } else {
                setSearchParams({ country_id: e.target.value });
              }
            }}
            className="input sm:w-44 font-medium"
          >
            <option value="all">All Countries</option>
            {allCountries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setPage(1);
              const params = {};
              if (countryFilter !== "all") params.country_id = countryFilter;
              if (e.target.value !== "all") params.state_id = e.target.value;
              setSearchParams(params);
            }}
            className="input sm:w-44 font-medium"
          >
            <option value="all">All States</option>
            {allStates
              .filter((s) => countryFilter === "all" || String(s.country_id) === String(countryFilter))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>

          <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search city, code..."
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

          {(search || statusFilter !== "all" || countryFilter !== "all" || stateFilter !== "all") && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
                setCountryFilter("all");
                setStateFilter("all");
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

        {/* Action Buttons: Back to States, Refresh, Export Excel, Add City */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              const url = countryFilter !== "all" ? `/geo-map/states?country_id=${countryFilter}` : "/geo-map/states";
              navigate(url);
            }}
            className="btn text-xs inline-flex items-center gap-1.5"
            title="Back to States"
          >
            <ArrowLeft size={14} />
            <span>States</span>
          </button>

          <button
            type="button"
            onClick={fetchCities}
            className="btn"
            title="Refresh list"
          >
            <RefreshCw size={15} className={loading ? "animate-spin text-emerald-600" : ""} />
            <span>Refresh</span>
          </button>

          <ExcelExport
            type="Cities"
            data={cities}
            columns={exportColumns}
            filename={`cities-report-${new Date().toISOString().slice(0, 10)}.xlsx`}
            buttonText="Export Excel"
          />

          {/* Add City Button */}
          <button
            type="button"
            onClick={openAdd}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Plus size={16} />
            <span>Add City</span>
          </button>
        </div>
      </div>

      {/* Cities Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/75 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              <tr>
                <th className="px-6 py-4">S.No</th>
                <th className="px-6 py-4">City Name</th>
                <th className="px-6 py-4">State</th>
                <th className="px-6 py-4">Country</th>
                <th className="px-6 py-4">Postal / Code</th>
                <th className="px-6 py-4">Description</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    <RefreshCw size={24} className="mx-auto mb-2 animate-spin text-emerald-600" />
                    <p>Loading cities...</p>
                  </td>
                </tr>
              ) : cities.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-12 text-center text-slate-400">
                    <Building2 size={32} className="mx-auto mb-2 text-slate-300 dark:text-slate-600" />
                    <p className="font-semibold text-slate-700 dark:text-slate-300">No cities found</p>
                    <p className="text-xs text-slate-400 mt-1">Click "Add City" above to register a city.</p>
                  </td>
                </tr>
              ) : (
                cities.map((ci, index) => (
                  <tr
                    key={ci.id}
                    className={`transition-colors ${
                      activeCity?.id === ci.id
                        ? "bg-purple-50/80 dark:bg-purple-950/40 ring-1 ring-inset ring-purple-300 dark:ring-purple-800"
                        : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <td className="px-6 py-4 font-mono text-xs text-slate-400">
                      {String((page - 1) * pageSize + index + 1).padStart(2, "0")}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-700 font-bold dark:bg-purple-950/60 dark:text-purple-400">
                          <Building2 size={18} />
                        </div>
                        <div>
                          <p
                            onClick={() => handleSelectCity(ci)}
                            className="font-semibold text-slate-900 hover:text-purple-600 hover:underline dark:text-slate-100 dark:hover:text-purple-400 cursor-pointer transition-colors"
                            title={`Select ${ci.name} to view breadcrumb hierarchy`}
                          >
                            {ci.name}
                          </p>
                          <p className="text-xs text-slate-400">ID #{ci.id}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-800 dark:text-slate-200">
                      {ci.state_name || "—"}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-400">
                      {ci.country_name || "—"}
                    </td>
                    <td className="px-6 py-4 font-mono font-medium text-slate-700 dark:text-slate-300">
                      {ci.code || "—"}
                    </td>
                    <td className="px-6 py-4 text-slate-600 dark:text-slate-400 max-w-xs truncate">
                      {ci.description || "—"}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          ci.status === "active"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            ci.status === "active" ? "bg-emerald-600" : "bg-slate-400"
                          }`}
                        />
                        {ci.status === "active" ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Select City Button */}
                        <button
                          type="button"
                          onClick={() => (activeCity?.id === ci.id ? handleClearCity() : handleSelectCity(ci))}
                          className={`btn px-2.5 py-1 text-xs transition-colors ${
                            activeCity?.id === ci.id
                              ? "bg-purple-100 text-purple-800 font-bold dark:bg-purple-900/60 dark:text-purple-300 ring-1 ring-purple-300"
                              : "text-purple-600 hover:bg-purple-50 dark:text-purple-400 dark:hover:bg-purple-950/40"
                          }`}
                          title={activeCity?.id === ci.id ? "Deselect city" : "Select city for breadcrumb hierarchy"}
                        >
                          <Building2 size={13} />
                          <span>{activeCity?.id === ci.id ? "Selected" : "Select"}</span>
                        </button>

                        {/* Edit City */}
                        <button
                          type="button"
                          onClick={() => openEdit(ci)}
                          className="btn px-2.5 py-1 text-xs text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                          title="Edit City"
                        >
                          <Pencil size={14} />
                        </button>

                        {/* Delete City */}
                        <button
                          type="button"
                          onClick={() => confirmDelete(ci)}
                          className="btn px-2.5 py-1 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          title="Delete City"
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

      {/* Add / Edit City Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scale-up">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-400">
                  <Building2 size={20} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    {editTarget ? "Edit City" : "Add New City"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Add municipal district or delivery city.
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
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    Country
                  </label>
                  <select
                    value={form.country_id}
                    onChange={(e) => {
                      const cId = e.target.value;
                      const matched = allStates.filter((s) => String(s.country_id) === String(cId));
                      setForm({
                        ...form,
                        country_id: cId,
                        state_id: matched[0]?.id || ""
                      });
                    }}
                    className="input w-full font-medium"
                  >
                    <option value="">Select Country</option>
                    {allCountries.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    State <span className="text-rose-500">*</span>
                  </label>
                  <select
                    required
                    value={form.state_id}
                    onChange={(e) => {
                      const sId = e.target.value;
                      const found = allStates.find((s) => String(s.id) === String(sId));
                      setForm({
                        ...form,
                        state_id: sId,
                        country_id: found?.country_id || form.country_id
                      });
                    }}
                    className="input w-full font-medium"
                  >
                    <option value="">Select State</option>
                    {modalStateOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                  City Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mumbai, Pune, Los Angeles"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="input w-full"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1.5">
                    Postal / City Code (Numeric)
                  </label>
                  <input
                    type="number"
                    placeholder="e.g. 400001, 90001"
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
                  Description / Landmark
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Metro city, main distribution center..."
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
                  {saving ? "Saving..." : editTarget ? "Update City" : "Create City"}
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
                  Delete City
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Are you sure you want to permanently delete this city?
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {deleteModal.item.name}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                State: {deleteModal.item.state_name || "—"} • Country: {deleteModal.item.country_name || "—"}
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
