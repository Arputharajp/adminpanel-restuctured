import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Users,
  ArrowLeft,
  Save,
  AlertCircle,
  Upload,
  FileText,
  ExternalLink,
  Trash2,
} from "lucide-react";

import candidateService from "../../services/candidateService";
import geoService from "../../services/geoService";
import jobService from "../../services/jobService";

export default function CandidateForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [error, setError] = useState("");

  const [countries, setCountries] = useState([]);
  const [states, setStates] = useState([]);
  const [selectedStateId, setSelectedStateId] = useState("");
  const [cities, setCities] = useState([]);
  const [genders, setGenders] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [sameAsPhone, setSameAsPhone] = useState(false);

  const [formData, setFormData] = useState({
    full_name: "",
    email: "",
    phone: "",
    whatsapp_number: "",
    date_of_birth: "",
    gender_id: "",
    education: "",
    experience: 0,
    country_id: "",
    city_id: "",
    job_id: "",
    address: "",
    resume: "",
    remarks: "",
    first_call: false,
    first_call_date: "",
    first_call_remark: "",
    status: "active",
  });

  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      setLoading(true);
      setError("");
      try {
        const [countryRes, genderRes, jobRes] = await Promise.all([
          geoService.getCountries({ all: true }),
          candidateService.getGenders(),
          jobService.getJobs({ all: "true" }),
        ]);

        if (!active) return;
        setCountries(countryRes?.data || countryRes?.countries || []);
        setGenders(genderRes?.data || []);
        setJobs(jobRes?.data || []);

        if (isEdit) {
          const candRes = await candidateService.getCandidateById(id);
          if (!active) return;
          if (candRes?.success && candRes.data) {
            const c = candRes.data;
            const phoneVal = c.mobile || c.phone || "";
            const waVal = c.whatsapp_number || "";
            setSameAsPhone(Boolean(phoneVal && waVal && phoneVal === waVal));
            setFormData({
              full_name: c.full_name || "",
              email: c.email || "",
              phone: phoneVal,
              whatsapp_number: c.whatsapp_number || "",
              date_of_birth: c.date_of_birth ? String(c.date_of_birth).slice(0, 10) : "",
              gender_id: c.gender_id ? String(c.gender_id) : "",
              education: c.education || "",
              experience: c.experience ?? 0,
              country_id: c.country_id ? String(c.country_id) : "",
              city_id: c.city_id ? String(c.city_id) : "",
              job_id: c.job_id ? String(c.job_id) : "",
              address: c.address || "",
              resume: c.resume || "",
              remarks: c.remarks || "",
              first_call: Boolean(c.first_call),
              first_call_date: c.first_call_date_input
                ? String(c.first_call_date_input)
                : c.first_call_date
                  ? String(c.first_call_date).replace(" ", "T").slice(0, 16)
                  : "",
              first_call_remark: c.first_call_remark || "",
              status: c.status === "inactive" ? "inactive" : "active",
            });
          } else {
            setError(candRes?.message || "Candidate not found.");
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

  // Load states from `state` table in DB (UI-only filter, not stored in candidate table)
  useEffect(() => {
    let active = true;
    const params = { all: true };
    if (formData.country_id) {
      params.country_id = formData.country_id;
    }
    geoService.getStates(params).then((res) => {
      if (!active) return;
      setStates(res?.data || res?.states || []);
    });
    return () => {
      active = false;
    };
  }, [formData.country_id]);

  // Load cities filtered by selected state (UI-only) or country
  useEffect(() => {
    let active = true;
    const params = { all: true };
    if (selectedStateId) {
      params.state_id = selectedStateId;
    } else if (formData.country_id) {
      params.country_id = formData.country_id;
    }
    geoService.getCities(params).then((res) => {
      if (!active) return;
      const list = res?.data || res?.cities || [];
      setCities(list);
      if (!selectedStateId && formData.city_id) {
        const matched = list.find((ci) => String(ci.id) === String(formData.city_id));
        if (matched?.state_id) {
          setSelectedStateId(String(matched.state_id));
        }
      }
    });
    return () => {
      active = false;
    };
  }, [formData.country_id, selectedStateId, formData.city_id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.full_name.trim()) {
      setError("Full name is required.");
      return;
    }
    const cleanPhone = formData.phone.replace(/[^\d+\-\s()]/g, "").trim();
    const cleanWa = (sameAsPhone ? cleanPhone : formData.whatsapp_number).replace(/[^\d+\-\s()]/g, "").trim();
    if (cleanPhone && cleanPhone.replace(/\D/g, "").length < 7) {
      setError("Please enter a valid mobile number (at least 7 digits).");
      return;
    }
    if (cleanWa && cleanWa.replace(/\D/g, "").length < 7) {
      setError("Please enter a valid WhatsApp number (at least 7 digits).");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        mobile: cleanPhone || null,
        whatsapp_number: cleanWa || null,
        full_name: formData.full_name.trim(),
        experience: Math.max(0, parseInt(formData.experience, 10) || 0),
        gender_id: formData.gender_id ? Number(formData.gender_id) : null,
        country_id: formData.country_id ? Number(formData.country_id) : null,
        city_id: formData.city_id ? Number(formData.city_id) : null,
        job_id: formData.job_id ? Number(formData.job_id) : null,
        first_call: Boolean(formData.first_call),
        first_call_date: formData.first_call && formData.first_call_date ? formData.first_call_date : null,
        first_call_remark: formData.first_call ? formData.first_call_remark : null,
      };

      const res = isEdit
        ? await candidateService.updateCandidate(id, payload)
        : await candidateService.createCandidate(payload);

      if (res?.success) {
        navigate("/candidates");
      } else {
        setError(res?.message || "Failed to save candidate.");
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to save candidate.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/candidates")}
            className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {isEdit ? `Edit Candidate #${id}` : "Add New Candidate"}
              </h1>
              <p className="text-xs text-slate-500">
                {isEdit ? "Update candidate details and call status" : "Create a new candidate profile"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-slate-200/80 shadow-sm p-6 space-y-5"
      >
        {loading ? (
          <div className="py-10 text-center text-xs text-slate-400">Loading form...</div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  value={formData.full_name}
                  onChange={(e) => setFormData((p) => ({ ...p, full_name: e.target.value }))}
                  placeholder="Enter candidate full name"
                  required
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                  placeholder="candidate@example.com"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  value={formData.phone}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^\d+\-\s()]/g, "").slice(0, 20);
                    setFormData((p) => ({
                      ...p,
                      phone: val,
                      ...(sameAsPhone ? { whatsapp_number: val } : {}),
                    }));
                  }}
                  placeholder="+91 9876543210"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
                <label className="inline-flex items-center gap-2 mt-2 text-[11px] font-medium text-slate-600 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={sameAsPhone}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setSameAsPhone(checked);
                      if (checked) {
                        setFormData((p) => ({ ...p, whatsapp_number: p.phone }));
                      }
                    }}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  />
                  Same number for WhatsApp
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  WhatsApp Number
                </label>
                <input
                  type="tel"
                  inputMode="tel"
                  maxLength={20}
                  value={formData.whatsapp_number}
                  disabled={sameAsPhone}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      whatsapp_number: e.target.value.replace(/[^\d+\-\s()]/g, "").slice(0, 20),
                    }))
                  }
                  placeholder="+91 9876543210"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg disabled:bg-slate-50 disabled:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Date of Birth
                </label>
                <input
                  type="date"
                  value={formData.date_of_birth}
                  onChange={(e) => setFormData((p) => ({ ...p, date_of_birth: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Gender
                </label>
                <select
                  value={formData.gender_id}
                  onChange={(e) => setFormData((p) => ({ ...p, gender_id: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">Select Gender</option>
                  {genders.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Education
                </label>
                <input
                  type="text"
                  value={formData.education}
                  onChange={(e) => setFormData((p) => ({ ...p, education: e.target.value }))}
                  placeholder="e.g. B.Tech / MBA / Diploma"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Experience (Years)
                </label>
                <input
                  type="number"
                  min="0"
                  value={formData.experience}
                  onChange={(e) => setFormData((p) => ({ ...p, experience: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Applied Job
                </label>
                <select
                  value={formData.job_id}
                  onChange={(e) => setFormData((p) => ({ ...p, job_id: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">None / General Profile</option>
                  {jobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Country
                </label>
                <select
                  value={formData.country_id}
                  onChange={(e) => {
                    setSelectedStateId("");
                    setFormData((p) => ({
                      ...p,
                      country_id: e.target.value,
                      city_id: "",
                    }));
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">Select Country</option>
                  {countries.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  State
                </label>
                <select
                  value={selectedStateId}
                  onChange={(e) => {
                    const nextStateId = e.target.value;
                    setSelectedStateId(nextStateId);
                    const matchedState = states.find((s) => String(s.id) === String(nextStateId));
                    setFormData((p) => ({
                      ...p,
                      ...(matchedState?.country_id ? { country_id: String(matchedState.country_id) } : {}),
                      city_id: "",
                    }));
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">All States</option>
                  {states.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  City
                </label>
                <select
                  value={formData.city_id}
                  onChange={(e) => setFormData((p) => ({ ...p, city_id: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="">Select City</option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Address
                </label>
                <textarea
                  rows={2}
                  value={formData.address}
                  onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Street address, postal code..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Remarks
                </label>
                <textarea
                  rows={2}
                  value={formData.remarks}
                  onChange={(e) => setFormData((p) => ({ ...p, remarks: e.target.value }))}
                  placeholder="General remarks or notes..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Resume
              </label>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50/70">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 cursor-pointer shrink-0 transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingResume ? "Uploading..." : formData.resume ? "Replace Resume" : "Upload Resume"}
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp"
                    disabled={uploadingResume}
                    onChange={async (e) => {
                      const inputEl = e.target;
                      const file = inputEl.files?.[0];
                      if (!file) return;
                      setError("");
                      setUploadingResume(true);
                      try {
                        const res = await candidateService.uploadResume(file);
                        if (res?.success && res.url) {
                          setFormData((p) => ({ ...p, resume: res.url }));
                        } else {
                          setError(res?.message || "Failed to upload resume.");
                        }
                      } catch (err) {
                        setError(err?.response?.data?.message || err?.message || "Resume upload failed.");
                      } finally {
                        inputEl.value = "";
                        setUploadingResume(false);
                      }
                    }}
                    className="hidden"
                  />
                </label>

                {formData.resume ? (
                  <div className="flex flex-1 items-center justify-between gap-2 min-w-0 bg-white px-3 py-2 rounded-lg border border-slate-200">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-xs text-slate-700 truncate">
                        {decodeURIComponent(String(formData.resume).split("key=").pop() || formData.resume)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => candidateService.viewResume(formData.resume)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100"
                      >
                        <ExternalLink className="w-3 h-3" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormData((p) => ({ ...p, resume: "" }))}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded-md"
                        title="Remove Resume"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <span className="text-xs text-slate-500">
                    Upload PDF, DOC, DOCX, or Image (max 15 MB)
                  </span>
                )}
              </div>
            </div>

            {/* First Call Tracking */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(formData.first_call)}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      first_call: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                />
                First Call Completed
              </label>

              {formData.first_call && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      First Call Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={formData.first_call_date}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, first_call_date: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      First Call Remark
                    </label>
                    <input
                      type="text"
                      value={formData.first_call_remark}
                      onChange={(e) =>
                        setFormData((p) => ({ ...p, first_call_remark: e.target.value }))
                      }
                      placeholder="Notes from the first call..."
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => navigate("/candidates")}
                className="px-4 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-60 shadow-sm"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? "Saving..." : isEdit ? "Update Candidate" : "Save Candidate"}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
