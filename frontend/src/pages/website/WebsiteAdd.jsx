/**
 * ============================================================================
 * ADD WEBSITE DEDICATED FORM PAGE (frontend/src/pages/WebsiteAdd.jsx)
 * ============================================================================
 * 
 * Styled with standard Herbs Green Admin Panel theme:
 *   - Uses standard .btn, .btn-primary, .input components
 *   - Cloudflare R2 logo upload with compression
 *   - Active / Inactive status selection aligned with DB
 * ============================================================================
 */

import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Globe,
  Save,
  Upload,
  RefreshCw,
  Image as ImageIcon,
  AlertCircle,
  KeyRound,
  Check
} from "lucide-react";

import websiteService from "../../services/websiteService";

export default function WebsiteAdd() {
  const navigate = useNavigate();

  // Form state
  const [websiteName, setWebsiteName] = useState("");
  const [domain, setDomain] = useState("");
  const [apiKey, setApiKey] = useState(() => {
    const rand = Math.random().toString(36).substring(2, 14) + Math.random().toString(36).substring(2, 14);
    return `hg_live_${rand}`;
  });
  const [status, setStatus] = useState("active");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [directLogoInput, setDirectLogoInput] = useState("");

  const [loading, setLoading] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState("");

  const handleGenerateKey = () => {
    const rand = Math.random().toString(36).substring(2, 14) + Math.random().toString(36).substring(2, 14);
    setApiKey(`hg_live_${rand}`);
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

    setLoading(true);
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

      const res = await websiteService.createWebsite(payload);
      if (res?.success) {
        navigate("/websites");
      } else {
        setError(res?.message || "Failed to create website.");
      }
    } catch (err) {
      console.error("Create website error:", err);
      setError(err?.response?.data?.message || err?.message || "Failed to register website.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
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
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Add New Website
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Register a storefront domain, API key, and brand logo to manage from the panel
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
            disabled={loading}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Save size={16} />
            <span>{loading ? "Creating..." : "Create Website"}</span>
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
        {/* Card 1: Website Details */}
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
                  Configure storefront identity, public domain URL, and storefront API key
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
                placeholder="e.g. Herbs Green India"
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

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  API Key
                </label>
                <button
                  type="button"
                  onClick={handleGenerateKey}
                  className="text-[11px] font-semibold text-emerald-600 hover:underline inline-flex items-center gap-1"
                >
                  <RefreshCw size={11} /> Generate New
                </button>
              </div>
              <input
                type="text"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="input font-mono text-xs"
              />
              <p className="mt-1 text-[11px] text-slate-400">
                Authentication key for this storefront to communicate with the Herbs Green API
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="input"
              >
                <option value="active">Active (Online &amp; Serving)</option>
                <option value="inactive">Inactive (Temporarily Paused)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Description
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the storefront's target region, customer segment, or purpose..."
                className="input"
              />
            </div>
          </div>
        </div>

        {/* Card 2: Website Brand Logo */}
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
                  Upload an official logo stored in Cloudflare R2
                </p>
              </div>
            </div>
            {logoUrl && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                Logo Ready
              </span>
            )}
          </div>

          {/* Logo Dropzone / Preview */}
          {logoUrl ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={logoUrl}
                  alt="Logo Preview"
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

              <button
                type="button"
                onClick={() => setLogoUrl("")}
                className="btn text-xs py-1.5 px-3 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-8 text-center dark:border-slate-800 dark:bg-slate-900/40">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400 mb-3">
                <Upload size={22} />
              </div>
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                Drag and drop your website logo here
              </p>
              <p className="text-xs text-slate-400 mt-0.5 mb-4">
                Supports PNG, JPG, WebP, SVG &bull; Auto-optimized on upload
              </p>
              <label className="btn-primary text-xs py-2 px-4 cursor-pointer inline-flex items-center gap-1.5">
                <Upload size={14} />
                <span>{uploadingLogo ? "Uploading..." : "Select Logo File"}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  disabled={uploadingLogo}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {/* Direct Cloudflare R2 Link */}
          <div className="pt-2">
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wide">
              Or Enter Existing Cloudflare R2 Bucket Link Directly:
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

        {/* Footer Buttons */}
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
            disabled={loading}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Save size={16} />
            <span>{loading ? "Creating..." : "Create Website"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
