import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Briefcase,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  Building2,
  MapPin,
  Calendar,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import jobService from "../../services/jobService";
import geoService from "../../services/geoService";
import companyService from "../../services/companyService";

export default function Jobs() {
  const navigate = useNavigate();

  const [jobs, setJobs] = useState([]);
  const [companyJobs, setCompanyJobs] = useState([]);
  const [countries, setCountries] = useState([]);
  const [companies, setCompanies] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [countryFilter, setCountryFilter] = useState("all");
  const [companyFilter, setCompanyFilter] = useState("all");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [jobsRes, cjRes, countryRes, compRes] = await Promise.all([
        jobService.getJobs({ all: "true" }),
        jobService.getCompanyJobs({ all: "true" }),
        geoService.getCountries({ all: true }),
        companyService.getCompanies({ all: true }),
      ]);
      setJobs(jobsRes?.data || []);
      setCompanyJobs(cjRes?.data || []);
      setCountries(countryRes?.data || countryRes?.countries || []);
      setCompanies(compRes?.data || compRes?.companies || []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load jobs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const companiesByJob = useMemo(() => {
    const map = new Map();
    for (const cj of companyJobs) {
      const key = String(cj.job_id);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push({
        id: cj.company_id,
        name: cj.company_name || `Company #${cj.company_id}`,
        status: cj.status,
      });
    }
    return map;
  }, [companyJobs]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j) => {
      const normStatus = String(j.status || "active").toLowerCase();
      if (statusFilter !== "all" && normStatus !== statusFilter) {
        return false;
      }
      if (countryFilter !== "all" && String(j.country_id) !== String(countryFilter)) {
        return false;
      }
      const linked = companiesByJob.get(String(j.id)) || [];
      if (
        companyFilter !== "all" &&
        !linked.some((c) => String(c.id) === String(companyFilter))
      ) {
        return false;
      }
      if (q) {
        const companyNames = linked.map((c) => c.name.toLowerCase()).join(" ");
        const match =
          String(j.title || "").toLowerCase().includes(q) ||
          String(j.description || "").toLowerCase().includes(q) ||
          String(j.education || "").toLowerCase().includes(q) ||
          String(j.country_name || "").toLowerCase().includes(q) ||
          companyNames.includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [jobs, companiesByJob, search, statusFilter, countryFilter, companyFilter]);

  const hasActiveFilters = Boolean(
    search.trim() || countryFilter !== "all" || companyFilter !== "all" || statusFilter !== "all"
  );

  const resetFilters = () => {
    setSearch("");
    setCountryFilter("all");
    setCompanyFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const totalItems = filteredJobs.length;
  const paginatedJobs = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredJobs.slice(start, start + pageSize);
  }, [filteredJobs, currentPage, pageSize]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await jobService.deleteJob(deleteTarget.id);
      if (res?.success) {
        setNotice(`Job "${deleteTarget.title}" deleted successfully.`);
        setTimeout(() => setNotice(""), 3500);
        setDeleteTarget(null);
        loadData();
      } else {
        setError(res?.message || "Failed to delete job.");
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to delete job.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
            <Briefcase size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Jobs &amp; Company Postings
              </h1>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                {totalItems} jobs
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage job openings, eligibility, closing dates, and posted companies
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="btn inline-flex items-center gap-1.5"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>

          <ExcelExport
            type="Jobs"
            fileName="JOB_REPORT"
            data={filteredJobs}
            columns={[
              { header: "S.No", key: "sno" },
              { header: "Job Title", key: "title" },
              { header: "Country", accessor: (r) => r.country_name || "-" },
              { header: "Openings", accessor: (r) => Number(r.opening_count) || 1 },
              { header: "Min Experience (Yrs)", accessor: (r) => Number(r.min_experience) || 0 },
              { header: "Education", accessor: (r) => r.education || "-" },
              { header: "Closing Date", accessor: (r) => r.closing_date || "-" },
              {
                header: "Posted Companies",
                accessor: (r) =>
                  (companiesByJob.get(String(r.id)) || []).map((c) => c.name).join(", ") || "-",
              },
              { header: "Status", accessor: (r) => String(r.status || "active").toUpperCase() },
            ]}
          />

          <button
            type="button"
            onClick={() => navigate("/jobs/add")}
            className="btn-primary inline-flex items-center gap-1.5"
          >
            <Plus size={16} />
            <span>New Job</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300">
          <CheckCircle2 size={15} />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
          <AlertCircle size={15} />
          <span>{error}</span>
        </div>
      )}

      {/* Filters */}
      <div className="card space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search job title, education, company..."
              className="input pl-9 pr-8 text-xs"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCurrentPage(1);
                }}
                title="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="input text-xs"
          >
            <option value="all">All Countries</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="input text-xs"
          >
            <option value="all">All Companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="input text-xs"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {hasActiveFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700"
            >
              <X size={14} />
              <span>Clear Filters</span>
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="card overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase tracking-wider text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="py-3 px-3 w-14">S.No</th>
                <th className="py-3 px-3 min-w-[200px]">Job Title</th>
                <th className="py-3 px-3 text-center">Openings</th>
                <th className="py-3 px-3 text-center">Min Exp</th>
                <th className="py-3 px-3">Country</th>
                <th className="py-3 px-3">Closing Date</th>
                <th className="py-3 px-3 min-w-[200px]">Posted Companies</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    Loading jobs...
                  </td>
                </tr>
              ) : paginatedJobs.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    No jobs found. Click <strong>New Job</strong> to create one.
                  </td>
                </tr>
              ) : (
                paginatedJobs.map((job, idx) => {
                  const linked = companiesByJob.get(String(job.id)) || [];
                  return (
                    <tr
                      key={job.id}
                      className="bg-white hover:bg-slate-50/70 dark:bg-slate-900 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="py-3 px-3 font-medium text-slate-500">
                        {(currentPage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">{job.title}</p>
                        {job.education && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{job.education}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-slate-700 dark:text-slate-300">
                        {job.opening_count}
                      </td>
                      <td className="py-3 px-3 text-center text-slate-600 dark:text-slate-300">
                        {job.min_experience} yrs
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                          <MapPin size={12} className="text-slate-400" />
                          {job.country_name || "-"}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                          <Calendar size={12} className="text-slate-400" />
                          {job.closing_date || "-"}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        {linked.length === 0 ? (
                          <span className="text-slate-400">Unassigned</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {linked.map((c) => (
                              <span
                                key={c.id}
                                className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50"
                              >
                                <Building2 size={11} />
                                {c.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            job.status === "active"
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                          }`}
                        >
                          {String(job.status || "active").toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/jobs/edit/${job.id}`)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 transition"
                            title="Edit Job & Posted Companies"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(job)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:text-rose-400 dark:hover:bg-rose-950/40 transition"
                            title="Delete Job"
                          >
                            <Trash2 size={13} />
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

        {!loading && paginatedJobs.length > 0 && (
          <div className="border-t border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <Pagination
              currentPage={currentPage}
              totalPages={Math.max(1, Math.ceil(totalItems / pageSize))}
              pageSize={pageSize}
              totalItems={totalItems}
              onPageChange={setCurrentPage}
              onPageSizeChange={(s) => {
                setPageSize(s);
                setCurrentPage(1);
              }}
              itemLabel="jobs"
            />
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Delete Job</h3>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Are you sure you want to delete <strong>{deleteTarget.title}</strong> and its company job postings?
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="btn">
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
