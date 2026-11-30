import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Briefcase,
  Save,
  AlertCircle,
  RefreshCw,
  Building2,
} from "lucide-react";

import jobService from "../../services/jobService";
import geoService from "../../services/geoService";
import companyService from "../../services/companyService";

export default function JobForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [countries, setCountries] = useState([]);
  const [companies, setCompanies] = useState([]);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    opening_count: 1,
    education: "",
    min_experience: 0,
    country_id: "",
    closing_date: "",
    status: "active",
    company_ids: [],
  });

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const [countryRes, companyRes] = await Promise.all([
          geoService.getCountries({ all: true }),
          companyService.getCompanies({ all: true }),
        ]);
        if (!active) return;
        setCountries(countryRes?.data || countryRes?.countries || []);
        setCompanies(companyRes?.data || companyRes?.companies || []);

        if (isEdit) {
          setLoading(true);
          const jobRes = await jobService.getJobById(id);
          if (!active) return;
          if (jobRes?.success && jobRes.data) {
            const j = jobRes.data;
            const linkedCompanyIds = Array.isArray(j.companies)
              ? j.companies.map((c) => Number(c.company_id)).filter(Boolean)
              : [];
            setFormData({
              title: j.title || "",
              description: j.description || "",
              opening_count: j.opening_count ?? 1,
              education: j.education || "",
              min_experience: j.min_experience ?? 0,
              country_id: j.country_id ? String(j.country_id) : "",
              closing_date: j.closing_date ? String(j.closing_date).slice(0, 10) : "",
              status: j.status === "inactive" ? "inactive" : "active",
              company_ids: linkedCompanyIds,
            });
          } else {
            setError(jobRes?.message || "Job not found.");
          }
        }
      } catch (err) {
        if (active) {
          setError(err?.response?.data?.message || err?.message || "Failed to load form data.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInitial();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const toggleCompany = (companyId) => {
    const cid = Number(companyId);
    setFormData((prev) => {
      const exists = prev.company_ids.includes(cid);
      return {
        ...prev,
        company_ids: exists
          ? prev.company_ids.filter((x) => x !== cid)
          : [...prev.company_ids, cid],
      };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.title.trim()) {
      setError("Job title is required.");
      return;
    }
    if (!formData.country_id) {
      setError("Country is required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        opening_count: Math.max(1, Number(formData.opening_count) || 1),
        education: formData.education.trim() || null,
        min_experience: Math.max(0, Number(formData.min_experience) || 0),
        country_id: Number(formData.country_id),
        closing_date: formData.closing_date || null,
        status: formData.status,
        company_ids: formData.company_ids,
      };

      const res = isEdit
        ? await jobService.updateJob(id, payload)
        : await jobService.createJob(payload);

      if (res?.success) {
        navigate("/jobs");
      } else {
        setError(res?.message || "Failed to save job.");
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to save job.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/jobs")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Back to Jobs"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {isEdit ? `Edit Job #${id}` : "Add New Job"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEdit
                ? "Update job details and company postings"
                : "Create a job posting and assign it to one or more companies"}
            </p>
          </div>
        </div>

        <button type="button" onClick={() => navigate("/jobs")} className="btn self-start sm:self-auto">
          Cancel
        </button>
      </div>

      {loading ? (
        <div className="card flex items-center justify-center py-16 text-sm text-slate-500 gap-2">
          <RefreshCw size={16} className="animate-spin text-emerald-600" />
          <span>Loading job details...</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="card space-y-5">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Job Title <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="e.g., Quality Assurance Executive"
                className="input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Country <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={formData.country_id}
                onChange={(e) => setFormData({ ...formData, country_id: e.target.value })}
                className="input text-sm"
              >
                <option value="">Select Country...</option>
                {countries.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Opening Count
              </label>
              <input
                type="number"
                min="1"
                value={formData.opening_count}
                onChange={(e) => setFormData({ ...formData, opening_count: e.target.value })}
                className="input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Min Experience (Years)
              </label>
              <input
                type="number"
                min="0"
                value={formData.min_experience}
                onChange={(e) => setFormData({ ...formData, min_experience: e.target.value })}
                className="input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Education
              </label>
              <input
                type="text"
                value={formData.education}
                onChange={(e) => setFormData({ ...formData, education: e.target.value })}
                placeholder="e.g., B.Sc / MBA"
                className="input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Closing Date
              </label>
              <input
                type="date"
                value={formData.closing_date}
                onChange={(e) => setFormData({ ...formData, closing_date: e.target.value })}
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
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Job Description
            </label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Role responsibilities, skills required, and details..."
              className="input text-sm"
            />
          </div>

          {/* Post to Companies */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700/80 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Building2 size={15} className="text-emerald-600" />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                  Post to Companies ({formData.company_ids.length} selected)
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      company_ids: companies.map((c) => Number(c.id)),
                    }))
                  }
                  className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                >
                  Select All
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, company_ids: [] }))}
                  className="font-semibold text-slate-500 hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            {companies.length === 0 ? (
              <p className="text-xs text-slate-500">No companies available.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {companies.map((c) => {
                  const checked = formData.company_ids.includes(Number(c.id));
                  return (
                    <label
                      key={c.id}
                      className={`inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium border cursor-pointer select-none transition ${
                        checked
                          ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700"
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-700"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCompany(c.id)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span>{c.name}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button type="button" onClick={() => navigate("/jobs")} className="btn">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary inline-flex items-center gap-2">
              {isEdit ? <Save size={15} /> : <Briefcase size={15} />}
              <span>{saving ? "Saving..." : isEdit ? "Save Changes" : "Create Job"}</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
