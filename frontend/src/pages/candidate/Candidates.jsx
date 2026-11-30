import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  MapPin,
  Briefcase,
  Mail,
  Phone,
  AlertCircle,
  CheckCircle2,
  X,
  ExternalLink,
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import candidateService from "../../services/candidateService";
import geoService from "../../services/geoService";
import jobService from "../../services/jobService";

export default function Candidates() {
  const navigate = useNavigate();

  const [candidates, setCandidates] = useState([]);
  const [countries, setCountries] = useState([]);
  const [jobs, setJobs] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [countryFilter, setCountryFilter] = useState("all");
  const [jobFilter, setJobFilter] = useState("all");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [candRes, countryRes, jobsRes] = await Promise.all([
        candidateService.getCandidates({ all: "true" }),
        geoService.getCountries({ all: true }),
        jobService.getJobs({ all: "true" }),
      ]);
      if (candRes?.success === false) {
        setError(candRes?.message || "Failed to load candidates.");
      }
      setCandidates(candRes?.data || []);
      setCountries(countryRes?.data || countryRes?.countries || []);
      setJobs(jobsRes?.data || []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load candidates.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredCandidates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return candidates.filter((c) => {
      const normStatus = String(c.status || "active").toLowerCase();
      if (statusFilter !== "all" && normStatus !== statusFilter) {
        return false;
      }
      if (countryFilter !== "all" && String(c.country_id) !== String(countryFilter)) {
        return false;
      }
      if (jobFilter !== "all" && String(c.job_id) !== String(jobFilter)) {
        return false;
      }
      if (q) {
        const match =
          String(c.full_name || "").toLowerCase().includes(q) ||
          String(c.email || "").toLowerCase().includes(q) ||
          String(c.phone || "").toLowerCase().includes(q) ||
          String(c.whatsapp_number || "").toLowerCase().includes(q) ||
          String(c.education || "").toLowerCase().includes(q) ||
          String(c.gender_name || "").toLowerCase().includes(q) ||
          String(c.country_name || "").toLowerCase().includes(q) ||
          String(c.city_name || "").toLowerCase().includes(q) ||
          String(c.job_title || "").toLowerCase().includes(q) ||
          String(c.remarks || "").toLowerCase().includes(q) ||
          String(c.first_call_remark || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [candidates, search, statusFilter, countryFilter, jobFilter]);

  const hasActiveFilters = Boolean(
    search.trim() || countryFilter !== "all" || jobFilter !== "all" || statusFilter !== "all"
  );

  const resetFilters = () => {
    setSearch("");
    setCountryFilter("all");
    setJobFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const totalItems = filteredCandidates.length;
  const paginatedCandidates = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredCandidates.slice(start, start + pageSize);
  }, [filteredCandidates, currentPage, pageSize]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await candidateService.deleteCandidate(deleteTarget.id);
      if (res?.success) {
        setNotice(`Candidate "${deleteTarget.full_name}" deleted successfully.`);
        setTimeout(() => setNotice(""), 3500);
        setDeleteTarget(null);
        loadData();
      } else {
        setError(res?.message || "Failed to delete candidate.");
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to delete candidate.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span
          onClick={() => navigate("/dashboard")}
          className="hover:text-emerald-600 cursor-pointer"
        >
          Dashboard
        </span>
        <span>&gt;</span>
        <span className="text-emerald-700 font-medium">Candidates</span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">Candidates</h1>
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {totalItems} {totalItems === 1 ? "candidate" : "candidates"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage candidate profiles, qualifications, first call status, and job applications
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <ExcelExport
            data={filteredCandidates}
            type="candidates"
            columns={[
              { header: "S.No", key: "__sno" },
              { header: "Full Name", key: "full_name" },
              { header: "Email", key: "email" },
              { header: "Phone", key: "phone" },
              { header: "WhatsApp", key: "whatsapp_number" },
              { header: "DOB", key: "date_of_birth" },
              { header: "Gender", key: "gender_name" },
              { header: "Education", key: "education" },
              { header: "Experience (Yrs)", key: "experience" },
              { header: "Country", key: "country_name" },
              { header: "City", key: "city_name" },
              { header: "Applied Job", key: "job_title" },
              { header: "First Call", key: "first_call" },
              { header: "Status", key: "status" },
            ]}
            filterSummary={{
              status: statusFilter === "all" ? "All" : statusFilter,
              totalLabel: "Total Candidates",
              totalCount: filteredCandidates.length,
            }}
          />

          <button
            onClick={() => navigate("/candidates/add")}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Candidate
          </button>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError("")} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice("")} className="text-emerald-500 hover:text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search name, email, phone, job..."
              className="w-full pl-9 pr-8 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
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
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          >
            <option value="all">All Countries</option>
            {countries.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={jobFilter}
            onChange={(e) => {
              setJobFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          >
            <option value="all">All Applied Jobs</option>
            {jobs.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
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
              <X className="w-3.5 h-3.5" />
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="px-4 py-3">S.No</th>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Experience</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3">Applied Job</th>
                <th className="px-4 py-3">First Call</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-400">
                    Loading candidates...
                  </td>
                </tr>
              ) : paginatedCandidates.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-slate-400">
                    No candidates found. Click{" "}
                    <span
                      onClick={() => navigate("/candidates/add")}
                      className="text-emerald-600 font-semibold cursor-pointer hover:underline"
                    >
                      New Candidate
                    </span>{" "}
                    to add one.
                  </td>
                </tr>
              ) : (
                paginatedCandidates.map((cand, idx) => (
                  <tr key={cand.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 text-slate-500 font-medium">
                      {(currentPage - 1) * pageSize + idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{cand.full_name}</div>
                      <div className="text-[11px] text-slate-500">
                        {cand.education || "—"}
                        {cand.gender_name ? ` • ${cand.gender_name}` : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{cand.email || "—"}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{cand.phone || cand.whatsapp_number || "—"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 font-medium">
                      {cand.experience || 0} {Number(cand.experience) === 1 ? "yr" : "yrs"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="inline-flex items-center gap-1 text-slate-700">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>
                          {[cand.city_name, cand.country_name].filter(Boolean).join(", ") || "—"}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {cand.job_title ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-medium">
                          <Briefcase className="w-3 h-3" />
                          {cand.job_title}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium ${
                          cand.first_call
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                      >
                        {cand.first_call ? "Done" : "Pending"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                          cand.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {cand.status === "active" ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {cand.resume && (
                          <button
                            type="button"
                            onClick={() => candidateService.viewResume(cand.resume)}
                            title="View Resume"
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          onClick={() => navigate(`/candidates/edit/${cand.id}`)}
                          title="Edit Candidate"
                          className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(cand)}
                          title="Delete Candidate"
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalItems > 0 && (
          <div className="border-t border-slate-100 px-4 py-3">
            <Pagination
              currentPage={currentPage}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
            />
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Delete Candidate</h3>
                <p className="text-xs text-slate-500">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-900">{deleteTarget.full_name}</span>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700 disabled:opacity-60"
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
