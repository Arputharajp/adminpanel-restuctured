/**
 * ============================================================================
 * WEBSITE COMPONENT (frontend/src/components/Website.jsx)
 * ============================================================================
 * 
 * Reusable modal dialog for creating and editing storefronts & connected websites:
 *   - Works directly on the Websites page without navigating away
 *   - Supports both "Add New Website" and "Edit Website" modes
 *   - Logo file upload to Cloudflare R2 or direct R2 URL input
 *   - Status structure: Active / Inactive (matching DB schema)
 *   - Strictly NO delete button (delete protection)
 *   - Styled with standard theme (.btn, .btn-primary, .input, .rounded-2xl)
 * ============================================================================
 */

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import {
  Globe,
  Save,
  X,
  RefreshCw,
  AlertCircle,
  Upload,
  Image as ImageIcon,
  Link2,
  ExternalLink,
  Power
} from "lucide-react";
import websiteService from "../services/websiteService";

export default function Website({
  isOpen,
  onClose,
  onSuccess,
  website = null
}) {
  const isEdit = Boolean(website && website.id);

  // Form state
  const [websiteName, setWebsiteName] = useState("");
  const [domain, setDomain] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [status, setStatus] = useState("active");
  const [description, setDescription] = useState("");
  const [logoPreview, setLogoPreview] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [bucketUrlInput, setBucketUrlInput] = useState("");

  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState("");
  const previewBlobRef = useRef(null);

  useEffect(() => {
    return () => {
      if (previewBlobRef.current) {
        URL.revokeObjectURL(previewBlobRef.current);
        previewBlobRef.current = null;
      }
    };
  }, []);

  // Populate or reset form whenever modal opens or active website changes
  useEffect(() => {
    if (!isOpen) return;

    if (isEdit && website) {
      setWebsiteName(website.website_name || "");
      setDomain(website.domain || "");
      setApiKey(website.api_key || "");
      setStatus(website.status === "inactive" ? "inactive" : "active");
      setDescription(website.description || "");
      setLogoPreview(website.logo || "");
      setLogoFile(null);
      setBucketUrlInput(website.logo || "");
    } else {
      setWebsiteName("");
      setDomain("");
      setApiKey(`hg_live_${Math.random().toString(36).substring(2, 10)}${Math.random().toString(36).substring(2, 10)}`);
      setStatus("active");
      setDescription("");
      setLogoPreview("");
      setLogoFile(null);
      setBucketUrlInput("");
    }
    setError("");
  }, [isOpen, website, isEdit]);

  if (!isOpen) return null;

  const handleGenerateKey = () => {
    const randomHex = Array.from({ length: 24 }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join("");
    setApiKey(`hg_live_${randomHex}`);
  };

  const handleLogoFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (PNG, JPG, WebP, SVG).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Logo file size must be less than 5 MB.");
      return;
    }

    setError("");
    setLogoFile(file);
    if (previewBlobRef.current) {
      URL.revokeObjectURL(previewBlobRef.current);
    }
    const objectUrl = URL.createObjectURL(file);
    previewBlobRef.current = objectUrl;
    setLogoPreview(objectUrl);
  };

  const handleApplyBucketUrl = () => {
    if (!bucketUrlInput.trim()) return;
    if (previewBlobRef.current) {
      URL.revokeObjectURL(previewBlobRef.current);
      previewBlobRef.current = null;
    }
    setLogoPreview(bucketUrlInput.trim());
    setLogoFile(null);
    setError("");
  };

  const handleRemoveLogo = () => {
    if (previewBlobRef.current) {
      URL.revokeObjectURL(previewBlobRef.current);
      previewBlobRef.current = null;
    }
    setLogoPreview("");
    setLogoFile(null);
    setBucketUrlInput("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!websiteName.trim()) {
      setError("Website Name is required.");
      return;
    }

    setSaving(true);
    setError("");

    try {
      let finalLogoUrl = logoPreview;

      // Upload newly selected local image file to R2 if present
      if (logoFile) {
        setUploadingLogo(true);
        try {
          const uploadRes = await websiteService.uploadLogo(logoFile);
          if (uploadRes?.success && uploadRes.file?.location) {
            finalLogoUrl = uploadRes.file.location;
          } else if (uploadRes?.url) {
            finalLogoUrl = uploadRes.url;
          }
        } catch (uploadErr) {
          console.warn("Logo upload failed, proceeding with existing logo link:", uploadErr);
        } finally {
          setUploadingLogo(false);
        }
      }

      const payload = {
        website_name: websiteName.trim(),
        domain: domain.trim() || null,
        api_key: apiKey.trim() || undefined,
        logo: finalLogoUrl || null,
        description: description.trim() || null,
        status: status === "inactive" ? "inactive" : "active"
      };

      let res;
      if (isEdit) {
        res = await websiteService.updateWebsite(website.id, payload);
      } else {
        res = await websiteService.createWebsite(payload);
      }

      if (res?.success) {
        if (onSuccess) {
          onSuccess(res.data, isEdit ? "Website updated successfully" : "Website registered successfully");
        }
        onClose();
      } else {
        setError(res?.message || "Failed to save website");
      }
    } catch (err) {
      console.error("Website save error:", err);
      setError(err.response?.data?.message || err.message || "Failed to save website");
    } finally {
      setSaving(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <Globe size={20} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-slate-100 text-lg">
                {isEdit ? `Edit Website — ${website?.website_name || ""}` : "Add New Website"}
              </h3>
              <p className="text-xs text-slate-400">
                {isEdit
                  ? "Update storefront domain, logo, and active/inactive status"
                  : "Register a connected storefront domain, API key, and brand logo"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* Website Name */}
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

            {/* Domain URL */}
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
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* API Key */}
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
            </div>

            {/* Status (DB active / inactive) */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="input"
              >
                <option value="active">Active (Online &amp; Serving Traffic)</option>
                <option value="inactive">Inactive (Temporarily Paused)</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the storefront's purpose or target region..."
              className="input resize-none"
            />
          </div>

          {/* Website Logo */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30 space-y-3">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Storefront Logo
              </label>
              {logoPreview && (
                <button
                  type="button"
                  onClick={handleRemoveLogo}
                  className="text-xs text-rose-600 hover:underline"
                >
                  Remove Logo
                </button>
              )}
            </div>

            {logoPreview ? (
              <div className="flex items-center gap-3">
                <img
                  src={logoPreview}
                  alt="Logo preview"
                  className="h-12 w-12 rounded-xl object-contain bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-1"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-xs text-slate-600 dark:text-slate-400 truncate">
                    {logoPreview}
                  </p>
                  <p className="text-[11px] text-emerald-600">Logo attached</p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-xl p-3 cursor-pointer hover:border-emerald-500 transition dark:border-slate-700">
                  <Upload size={18} className="text-slate-400 mb-1" />
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Click to select logo file
                  </span>
                  <span className="text-[10px] text-slate-400">PNG, JPG, WebP, SVG up to 5MB</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoFileChange}
                    className="hidden"
                  />
                </label>

                {/* Direct R2 link option */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={bucketUrlInput}
                    onChange={(e) => setBucketUrlInput(e.target.value)}
                    placeholder="Or paste Cloudflare R2 logo URL..."
                    className="input text-xs flex-1"
                  />
                  <button
                    type="button"
                    onClick={handleApplyBucketUrl}
                    className="btn text-xs px-3"
                  >
                    Apply Link
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Modal Footer Actions - Strictly NO Delete Button */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="btn text-xs px-4 py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingLogo}
              className="btn-primary text-xs px-4 py-2 inline-flex items-center gap-1.5"
            >
              <Save size={14} className={saving ? "animate-spin" : ""} />
              <span>
                {saving
                  ? (uploadingLogo ? "Uploading Logo..." : "Saving...")
                  : (isEdit ? "Save Changes" : "Create Website")}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
}

export { Website, Website as WebsiteModal };
