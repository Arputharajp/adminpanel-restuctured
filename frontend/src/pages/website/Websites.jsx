/**
 * ============================================================================
 * WEBSITES MANAGEMENT LIST VIEW (frontend/src/pages/Websites.jsx)
 * ============================================================================
 * 
 * Multi-storefront & connected domains manager:
 *   - Styled with standard Herbs Green Admin Panel theme
 *   - Metric summary cards (Total, Inactive, Custom Domains, Active Storefronts)
 *   - Search and status filter (Active, Inactive, All)
 *   - Standard ExcelExport & Pagination components
 *   - Content & Edit actions (Strictly NO Delete Button)
 * ============================================================================
 */

import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Globe,
  Plus,
  RefreshCw,
  Search,
  X,
  ExternalLink,
  Pencil,
  FileText,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Power,
  RotateCcw,
  Play
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import Website from "../../components/Website";
import websiteService from "../../services/websiteService";
import authService from "../../services/authService";

export default function Websites() {
  const navigate = useNavigate();
  const currentUser = authService.getCurrentUser() || {};
  const isAdmin = (currentUser.role || "").toLowerCase() === "admin";

  // Data state
  const [websites, setWebsites] = useState([]);
  const [metrics, setMetrics] = useState({
    totalWebsites: 0,
    activeSites: 0,
    inactiveSites: 0,
    customDomains: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filter state
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // 'all', 'active', 'inactive'
  const [dateFilter, setDateFilter] = useState("");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal state (Add / Edit website dialog)
  const [showModal, setShowModal] = useState(false);
  const [modalTargetWebsite, setModalTargetWebsite] = useState(null);

  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  const handleOpenAddModal = () => {
    setModalTargetWebsite(null);
    setShowModal(true);
  };

  const handleOpenEditModal = (site) => {
    setModalTargetWebsite(site);
    setShowModal(true);
  };

  const handleModalSuccess = (savedData, message) => {
    showToast(message || "Website saved successfully");
    fetchWebsites();
  };

  // Fetch websites from API
  const fetchWebsites = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await websiteService.getWebsites({
        search: search.trim() || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        updated_date: dateFilter || undefined
      });

      if (res?.success) {
        setWebsites(res.data || []);
        if (res.metrics) {
          setMetrics(res.metrics);
        }
      } else {
        setError(res?.message || "Failed to load websites");
      }
    } catch (err) {
      console.error("Failed to load websites:", err);
      setError(err.response?.data?.message || err.message || "Failed to load websites");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWebsites();
  }, [statusFilter]);

  const handleApplyFilter = () => {
    setCurrentPage(1);
    fetchWebsites();
  };

  const handleResetFilter = () => {
    setSearch("");
    setStatusFilter("all");
    setDateFilter("");
    setCurrentPage(1);
    websiteService.getWebsites().then((res) => {
      if (res?.success) {
        setWebsites(res.data || []);
        if (res.metrics) setMetrics(res.metrics);
      }
    });
  };

  // Filtered & Paginated list
  const totalItems = websites.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const paginatedWebsites = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return websites.slice(start, start + pageSize);
  }, [websites, currentPage, pageSize]);

  // Excel Export
  const excelColumns = [
    { header: "S.No", key: "_sno" },
    { header: "Website Name", key: "website_name" },
    { header: "Domain", key: "domain" },
    { header: "Description", key: "description" },
    { header: "Status", key: "status" },
    { header: "API Key", key: "api_key" },
    {
      header: "Updated Date",
      accessor: (r) => (r.updated_date_time ? new Date(r.updated_date_time).toLocaleDateString("en-IN") : "-")
    }
  ];

  const excelData = useMemo(() => {
    return websites.map((item, index) => ({
      ...item,
      _sno: index + 1
    }));
  }, [websites]);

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
              Websites
            </h1>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {metrics.totalWebsites} total
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage connected storefronts, custom domains, descriptions, and active status
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchWebsites}
            disabled={loading}
            className="btn"
            title="Refresh list"
          >
            <RefreshCw size={15} className={loading ? "animate-spin text-emerald-600" : ""} />
            <span>Refresh</span>
          </button>

          <ExcelExport
            type="Websites"
            data={excelData}
            columns={excelColumns}
            filename={`websites-report-${new Date().toISOString().slice(0, 10)}.xlsx`}
            buttonText="Export Excel"
          />

          <button
            type="button"
            onClick={handleOpenAddModal}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Plus size={16} />
            <span>New Website</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Card 1: Total Websites */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Total Websites
              </p>
              <h3 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                {metrics.totalWebsites}
              </h3>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Globe size={22} />
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Registered domains &amp; portals
          </p>
        </div>

        {/* Card 2: Inactive Sites */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
                Inactive Sites
              </p>
              <h3 className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {metrics.inactiveSites} Sites
              </h3>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <Power size={22} />
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Temporarily paused or inactive
          </p>
        </div>

        {/* Card 3: Custom Domains */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                Custom Domains
              </p>
              <h3 className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                {metrics.customDomains} Verified
              </h3>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
              <ShieldCheck size={22} />
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            SSL &amp; DNS active
          </p>
        </div>

        {/* Card 4: Active Storefronts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
                Active Storefronts
              </p>
              <h3 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {metrics.activeSites} Online
              </h3>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <CheckCircle2 size={22} />
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Active &amp; serving traffic
          </p>
        </div>
      </div>

      {/* Global Error Banner */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchWebsites}
            className="ml-auto text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Search box */}
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleApplyFilter()}
              placeholder="Search website name, domain (e.g. store.herbsgreen.in), or description..."
              className="input pl-10 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => { setSearch(""); handleResetFilter(); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Status filter dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input w-auto py-1.5 text-xs font-medium"
            >
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>

          {/* Updated date input */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Updated:</span>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="input w-auto py-1.5 text-xs font-medium"
            />
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {(search || dateFilter || statusFilter !== "all") && (
              <button
                type="button"
                onClick={handleResetFilter}
                className="btn text-xs py-1.5 px-2.5 inline-flex items-center gap-1 text-rose-600 hover:text-rose-700"
              >
                <RotateCcw size={13} />
                <span>Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleApplyFilter}
              disabled={loading}
              className="btn-primary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold shadow-sm"
            >
              <Play size={12} className={loading ? "animate-spin" : "fill-white"} />
              <span>{loading ? "Loading..." : "Load"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Data Table Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {loading && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-slate-500">
            <RefreshCw size={26} className="animate-spin text-emerald-600" />
            <p className="text-sm font-semibold">Loading websites from database...</p>
          </div>
        )}

        {!loading && paginatedWebsites.length === 0 && (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800">
              <Globe size={24} />
            </div>
            <h3 className="mt-3 text-base font-bold text-slate-800 dark:text-slate-200">
              No websites found
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm">
              No registered storefronts or portals match the selected filters.
            </p>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="mt-4 btn-primary text-xs py-2 px-3.5 inline-flex items-center gap-1.5"
            >
              <Plus size={14} />
              <span>Add First Website</span>
            </button>
          </div>
        )}

        {!loading && paginatedWebsites.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold w-14">S.No</th>
                  <th className="px-4 py-3 font-semibold min-w-[220px]">Website Name</th>
                  <th className="px-4 py-3 font-semibold min-w-[180px]">Domain</th>
                  <th className="px-4 py-3 font-semibold min-w-[220px]">Description</th>
                  <th className="px-4 py-3 font-semibold w-28">Status</th>
                  <th className="px-4 py-3 font-semibold text-right w-44">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {paginatedWebsites.map((site, index) => {
                  const sNo = String((currentPage - 1) * pageSize + index + 1).padStart(2, "0");
                  const isActive = site.status === "active";
                  const initials = site.website_name
                    ? site.website_name
                      .split(" ")
                      .map((w) => w[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()
                    : "HG";

                  return (
                    <tr
                      key={site.id}
                      className="hover:bg-slate-50 transition dark:hover:bg-slate-800/50"
                    >
                      {/* S.No */}
                      <td className="px-4 py-3 font-mono text-xs text-slate-400">
                        {sNo}
                      </td>

                      {/* Website Name & Badge */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {site.logo ? (
                            <img
                              src={site.logo}
                              alt={site.website_name}
                              className="h-8 w-8 rounded-lg object-contain bg-slate-100 dark:bg-slate-800 p-0.5 border border-slate-200 dark:border-slate-700"
                              onError={(e) => { e.target.style.display = 'none'; }}
                            />
                          ) : (
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 font-bold text-xs">
                              {initials}
                            </div>
                          )}
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900 dark:text-slate-100 truncate block">
                              {site.website_name}
                            </span>
                            {site.api_key && (
                              <span className="font-mono text-[10px] text-slate-400 truncate block max-w-xs">
                                {site.api_key}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Domain */}
                      <td className="px-4 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                        {site.domain ? (
                          <a
                            href={site.domain.startsWith("http") ? site.domain : `https://${site.domain}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 hover:underline"
                          >
                            <span>{site.domain.replace(/^https?:\/\//i, "")}</span>
                            <ExternalLink size={12} className="opacity-70" />
                          </a>
                        ) : (
                          <span className="text-slate-400 italic">Not set</span>
                        )}
                      </td>

                      {/* Description */}
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 max-w-xs truncate">
                        {site.description || <span className="text-slate-400 italic">—</span>}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${isActive
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60"
                            }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-emerald-600" : "bg-amber-600"
                              }`}
                          />
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      {/* Actions: Content & Edit (Strictly NO Delete Button) */}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/websites/${site.id}/content`)}
                            className="btn text-xs py-1 px-2.5 inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"
                            title="Manage Website Content"
                          >
                            <FileText size={13} />
                            <span>Content</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(site)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="Edit Website"
                          >
                            <Pencil size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {!loading && paginatedWebsites.length > 0 && (
          <div className="border-t border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              pageSize={pageSize}
              totalItems={totalItems}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
            />
          </div>
        )}
      </div>

      {/* Website Add / Edit Modal */}
      <Website
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSuccess={handleModalSuccess}
        website={modalTargetWebsite}
      />
    </div>
  );
}
