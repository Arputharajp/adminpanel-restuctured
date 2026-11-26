/**
 * ============================================================================
 * EDIT WEBSITE DEDICATED FORM PAGE (frontend/src/pages/WebsiteEdit.jsx)
 * ============================================================================
 * 
 * Styled with standard Herbs Green Admin Panel theme:
 *   - Uses standard .btn, .btn-primary, .input components
 *   - Status active/inactive switch toggle (DB aligned, no "disabled")
 *   - Strictly NO Delete Button as requested
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Globe,
  Save,
  Upload,
  RefreshCw,
  Image as ImageIcon,
  AlertCircle,
  CheckCircle2,
  Copy,
  Power
} from "lucide-react";

import websiteService from "../../services/websiteService";

export default function WebsiteEdit() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Form state
  const [websiteName, setWebsiteName] = useState("");
  const [domain, setDomain] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [status, setStatus] = useState("active"); // 'active' or 'inactive'
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [directLogoInput, setDirectLogoInput] = useState("");

  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  // Load website details
  useEffect(() => {
    const fetchWebsite = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await websiteService.getWebsite(id);
        if (res?.success && res.data) {
          const site = res.data;
          setWebsiteName(site.website_name || "");
          setDomain(site.domain || "");
          setApiKey(site.api_key || "");
          setStatus(site.status || "active");
          setDescription(site.description || "");
          setLogoUrl(site.logo || "");
        } else {
          setError(res?.message || "Website record not found.");
        }
      } catch (err) {
        console.error("Fetch website error:", err);
        setError(err?.response?.data?.message || err?.message || "Failed to load website details.");
      } finally {
        setLoading(false);
      }
    };

    if (id) {
      fetchWebsite();
    }
  }, [id]);

  const handleCopyApiKey = () => {
    if (!apiKey) return;
    navigator.clipboard?.writeText(apiKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    setError("");
    try {
      const res = await websiteService.uploadLogo(file);
      if (res?.success && res.url) {
        setLogoUrl(res.url);
      } else {
        throw new Error(res?.message || "Failed to upload logo to R2");
      }
    } catch (err) {
      console.error("Logo upload error:", err);
      setError(err?.response?.data?.message || err?.message || "Failed to upload logo");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleApplyDirectLink = () => {
    if (!directLogoInput.trim()) return;
    setLogoUrl(directLogoInput.trim());
    setDirectLogoInput("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!websiteName.trim()) {
      setError("Website name is required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      const payload = {
        website_name: websiteName.trim(),
        domain: domain.trim() || null,
        api_key: apiKey.trim() || null,
        status, // 'active' or 'inactive'
        description: description.trim() || null,
        logo: logoUrl.trim() || null
      };

      const res = await websiteService.updateWebsite(id, payload);
      if (res?.success) {
        showToast("Website updated successfully!");
        setTimeout(() => navigate("/websites"), 600);
      } else {
        setError(res?.message || "Failed to update website.");
      }
    } catch (err) {
      console.error("Update website error:", err);
      setError(err?.response?.data?.message || err?.message || "Failed to update website.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
        <RefreshCw size={28} className="animate-spin text-emerald-600" />
        <p className="text-sm font-semibold">Loading website configuration...</p>
      </div>
    );
  }

  const isActive = status === "active";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Toast Notification */}
      {notice && (
        <div className="fixed top-5 right-5 z-[9999] flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-medium text-white shadow-xl animate-fadeIn">
          <CheckCircle2 size={18} />
          <span>{notice}</span>
        </div>
      )}

      {/* Header with back navigation */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/websites")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Back to Websites"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Edit Website &mdash; {websiteName}
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isActive
                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200"
                    : "bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200"
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-emerald-600" : "bg-amber-600"}`} />
                {isActive ? "Active" : "Inactive"}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Update storefront configuration, brand logo, API key, and active status
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/websites")}
            className="btn"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saving}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Save size={16} />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </div>

      {/* Error alert */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Form Container */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Card 1: Website Status Switch (DB-aligned Active/Inactive, NO 'Disabled' or 'Maintenance') */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              isActive ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400" : "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
            }`}>
              <Power size={20} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Website Status: <span className={isActive ? "text-emerald-600" : "text-amber-600"}>{isActive ? "Active" : "Inactive"}</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isActive
                  ? "Storefront is currently active and serving public customer traffic."
                  : "Storefront is inactive. Public traffic is paused while administrative management remains accessible."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setStatus(isActive ? "inactive" : "active")}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                isActive ? "bg-emerald-600" : "bg-slate-300 dark:bg-slate-700"
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  isActive ? "translate-x-5" : "translate-x-0"
                }`}
              />
            </button>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              {isActive ? "Active" : "Inactive"}
            </span>
          </div>
        </div>

        {/* Card 2: Website Details */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <Globe size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Website Details
                </h2>
                <p className="text-xs text-slate-400">
                  Edit storefront name, domain, API key, and description
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Website Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={websiteName}
                onChange={(e) => setWebsiteName(e.target.value)}
                placeholder="Herbs Green India"
                className="input"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Domain URL
              </label>
              <input
                type="text"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
                placeholder="https://store.herbsgreen.in"
                className="input font-mono text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  API Key
                </label>
                <button
                  type="button"
                  onClick={handleCopyApiKey}
                  className="text-[11px] font-semibold text-emerald-600 hover:underline inline-flex items-center gap-1"
                >
                  <Copy size={11} /> {copiedKey ? "Copied!" : "Copy Key"}
                </button>
              </div>
              <input
                type="text"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="input font-mono text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Primary B2C & wholesale Ayurvedic storefront for domestic Indian orders."
                className="input"
              />
            </div>
          </div>
        </div>

        {/* Card 3: Website Brand Logo */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <ImageIcon size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Website Brand Logo
                </h2>
                <p className="text-xs text-slate-400">
                  Current storefront logo and direct R2 asset link
                </p>
              </div>
            </div>
          </div>

          {logoUrl ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={logoUrl}
                  alt="Current Logo"
                  className="h-12 w-12 object-contain rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700"
                />
                <div className="min-w-0">
                  <p className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate font-semibold">
                    {logoUrl.split("/").pop()}
                  </p>
                  <p className="font-mono text-[11px] text-slate-400 truncate max-w-md">
                    {logoUrl}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <label className="btn text-xs py-1.5 px-3 cursor-pointer inline-flex items-center gap-1.5">
                  <Upload size={13} />
                  <span>{uploadingLogo ? "Uploading..." : "Replace Logo"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    disabled={uploadingLogo}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setLogoUrl("")}
                  className="btn text-xs py-1.5 px-2.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-6 text-center dark:border-slate-800 dark:bg-slate-900/40">
              <label className="btn-primary text-xs py-2 px-4 cursor-pointer inline-flex items-center gap-1.5">
                <Upload size={14} />
                <span>{uploadingLogo ? "Uploading..." : "Upload Brand Logo"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  disabled={uploadingLogo}
                  className="hidden"
                />
              </label>
              <p className="text-[11px] text-slate-400 mt-2">
                Stored in Cloudflare R2 with automatic compression
              </p>
            </div>
          )}

          {/* Direct Link Input */}
          <div className="pt-2">
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wide">
              Or Enter Direct Cloudflare R2 URL:
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={directLogoInput}
                onChange={(e) => setDirectLogoInput(e.target.value)}
                placeholder="https://pub-....r2.dev/websites/your-logo.png"
                className="input font-mono text-xs"
              />
              <button
                type="button"
                onClick={handleApplyDirectLink}
                className="btn text-xs py-2 px-3.5 shrink-0"
              >
                Apply Link
              </button>
            </div>
          </div>
        </div>

        {/* Footer Actions: Save & Cancel (Strictly NO Delete Button) */}
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => navigate("/websites")}
            className="btn"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Save size={16} />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
