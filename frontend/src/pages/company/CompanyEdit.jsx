/**
 * ============================================================================
 * EDIT COMPANY DEDICATED FORM PAGE (frontend/src/pages/CompanyEdit.jsx)
 * ============================================================================
 * 
 * Separate full-page form (NO popup modal) for updating an existing company in MySQL.
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  Building2,
  Save,
  AlertCircle,
  Globe,
  Mail,
  Phone,
  MessageSquare,
  UserCheck,
  RefreshCw,
  Image as ImageIcon,
  ImagePlus,
  Upload,
  Crop,
  Trash2,
  Link2,
  ExternalLink,
  Copy,
  Check,
} from "lucide-react";

import companyService from "../../services/companyService";
import ImageCropModal from "../../components/ImageCropModal";
import { uploadToR2IfNeeded, uploadCompanyLogoIfNeeded } from "../../services/productImageServices";
import { getDisplayFileName } from "../../helper";

export default function CompanyEdit() {
  const { id: paramId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  // 1. Resolve ID from location.state, URL param, or sessionStorage
  const effectiveId =
    location.state?.id ||
    location.state?.company?.id ||
    paramId ||
    sessionStorage.getItem("activeEditCompanyId") ||
    "";

  const [id, setId] = useState(effectiveId ? String(effectiveId) : "");

  // Ensure clean URL in address bar (e.g. /company/edit without /:id) and persist in sessionStorage
  useEffect(() => {
    if (paramId) {
      sessionStorage.setItem("activeEditCompanyId", String(paramId));
      setId(String(paramId));
      navigate("/company/edit", { replace: true, state: { id: String(paramId) } });
    } else if (effectiveId) {
      sessionStorage.setItem("activeEditCompanyId", String(effectiveId));
      if (!id) setId(String(effectiveId));
    }
  }, [paramId, effectiveId, navigate]);

  const [formData, setFormData] = useState({
    name: "",
    website: "",
    email: "",
    mobile: "",
    whatsapp: "",
    status: "active",
    adminUserId: ""
  });

  const [logo, setLogo] = useState(null); // { file, preview, originalPreview, dataUrl }
  const [compressLogo, setCompressLogo] = useState(true);
  const [cropTarget, setCropTarget] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bucketUrlInput, setBucketUrlInput] = useState("");
  const [isSameNumber, setIsSameNumber] = useState(false);
  const [companyName, setCompanyName] = useState("");
  const [adminUsers, setAdminUsers] = useState([]);
  const [pageLoading, setPageLoading] = useState(true);
  const [saveLoading, setSaveLoading] = useState(false);
  const [error, setError] = useState("");

  // Load company data and admin users
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      const activeId = id || effectiveId;
      if (!activeId) {
        navigate("/company", { replace: true });
        return;
      }

      setPageLoading(true);
      setError("");
      try {
        const [compRes, adminsRes] = await Promise.all([
          companyService.getCompanyById(activeId),
          companyService.getAdminUsers()
        ]);

        if (!isMounted) return;

        if (adminsRes?.data) {
          setAdminUsers(adminsRes.data);
        }

        if (compRes?.data) {
          const comp = compRes.data;
          setCompanyName(comp.name || "");
          const hasBoth = Boolean(comp.mobile && comp.whatsapp);
          const isSame = hasBoth && comp.mobile.trim() === comp.whatsapp.trim();
          setIsSameNumber(isSame);

          if (comp.logo) {
            const cleanUrl = String(comp.logo).split("?")[0].split("#")[0];
            const extractedName = cleanUrl.split("/").filter(Boolean).pop() || "company-logo.png";
            setLogo({
              file: { name: decodeURIComponent(extractedName) },
              preview: comp.logo,
              originalPreview: comp.logo,
              dataUrl: comp.logo,
            });
          } else {
            setLogo(null);
          }

          setFormData({
            name: comp.name || "",
            website: comp.website || "",
            email: comp.email || "",
            mobile: comp.mobile || "",
            whatsapp: comp.whatsapp || "",
            status: comp.status || "active",
            adminUserId: comp.adminUserId || ""
          });
        } else {
          setError("Failed to load company details");
        }
      } catch (err) {
        if (isMounted) {
          setError(
            err?.response?.data?.message || "Failed to load company record from database"
          );
        }
      } finally {
        if (isMounted) setPageLoading(false);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "mobile" && isSameNumber) {
        next.whatsapp = value;
      }
      return next;
    });
    setError("");
  };

  const handleWhatsappOptionChange = (same) => {
    setIsSameNumber(same);
    if (same) {
      setFormData((prev) => ({
        ...prev,
        whatsapp: prev.mobile
      }));
    }
  };

  const handleLogoFiles = (files) => {
    const file = files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (PNG, JPG, SVG, WEBP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Logo file size must be less than 5 MB.");
      return;
    }

    setError("");
    const preview = URL.createObjectURL(file);
    setLogo({
      file,
      preview,
      originalPreview: preview,
      dataUrl: null,
    });
  };

  const handleRemoveLogo = () => {
    if (logo?.preview?.startsWith("blob:")) {
      URL.revokeObjectURL(logo.preview);
    }
    setLogo(null);
  };

  const handleSaveCroppedLogo = (croppedDataUrl) => {
    setLogo((prev) =>
      prev
        ? { ...prev, dataUrl: croppedDataUrl, preview: croppedDataUrl }
        : { preview: croppedDataUrl, dataUrl: croppedDataUrl }
    );
    setCropTarget(null);
  };

  const handleApplyBucketUrl = () => {
    const trimmed = (bucketUrlInput || "").trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed)) {
      setError("Please enter a valid image URL starting with http:// or https://");
      return;
    }
    setError("");
    const cleanUrl = trimmed.split("?")[0].split("#")[0];
    const extractedName = cleanUrl.split("/").filter(Boolean).pop() || "company-logo.png";
    setLogo({
      file: { name: decodeURIComponent(extractedName) },
      preview: trimmed,
      originalPreview: trimmed,
      dataUrl: trimmed,
    });
    setBucketUrlInput("");
  };

  const handleCopyLink = (url) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.name.trim()) {
      setError("Company Name is required");
      return;
    }

    const finalWhatsapp = isSameNumber
      ? formData.mobile.trim()
      : formData.whatsapp.trim();

    setSaveLoading(true);
    try {
      // 1. Upload company logo to Cloudflare R2 if selected/changed
      let logoUrl = null;
      if (logo) {
        const uploadedName = logo?.file?.name || `${formData.name.trim().toLowerCase().replace(/[^a-z0-9]/g, "-") || "company"}-logo.png`;
        logoUrl = await uploadToR2IfNeeded(logo, "Company", uploadedName, compressLogo);
      }

      // 2. Update company in database
      const activeId = id || effectiveId;
      const res = await companyService.updateCompany(activeId, {
        name: formData.name.trim(),
        logo: logoUrl, // Will be updated or cleared to null
        website: formData.website.trim(),
        email: formData.email.trim(),
        mobile: formData.mobile.trim(),
        whatsapp: finalWhatsapp,
        status: formData.status,
        adminUserId: formData.adminUserId ? Number(formData.adminUserId) : undefined
      });

      if (res?.success) {
        sessionStorage.removeItem("activeEditCompanyId");
        navigate("/company", {
          replace: true,
          state: { notice: res.message || "Company updated successfully" }
        });
      } else {
        setError(res?.message || "Failed to update company");
      }
    } catch (err) {
      setError(
        err?.response?.data?.message || "Failed to save company changes"
      );
    } finally {
      setSaveLoading(false);
    }
  };

  if (pageLoading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center space-y-3">
        <RefreshCw size={28} className="animate-spin text-emerald-600" />
        <p className="text-sm font-medium text-slate-500">
          Loading company details from database...
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Header with back navigation */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/company")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Back to Company List"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Edit Company
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Update details for{" "}
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                "{companyName}"
              </span>{" "}
              (ID #{id || effectiveId})
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/company")}
            className="btn"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={saveLoading}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Save size={16} />
            <span>{saveLoading ? "Saving..." : "Save Changes"}</span>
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

      {/* Form Card */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Company Logo Section */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
                <ImageIcon size={18} />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Company Brand Logo
                </h2>
                <p className="text-xs text-slate-400">
                  Manage the company logo mark stored in Cloudflare R2
                </p>
              </div>
            </div>
            {logo && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                Logo Active
              </span>
            )}
          </div>

          {/* Compression Toggle Checkbox */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={compressLogo}
                onChange={(e) => setCompressLogo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 accent-emerald-600"
              />
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Compress logo on upload
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  {compressLogo ? "Optimizes logo file size using automated Sharp compression" : "Upload original full-resolution logo without compression"}
                </span>
              </div>
            </label>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              compressLogo 
                ? "bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800" 
                : "bg-slate-200 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700"
            }`}>
              {compressLogo ? "Compression ON" : "Original Quality"}
            </span>
          </div>

          {logo ? (
            <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex flex-col sm:flex-row items-center gap-5">
                <div className="relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <img
                    src={logo.preview || logo.dataUrl}
                    alt="Company Logo Preview"
                    className="h-full w-full object-contain"
                  />
                </div>

                <div className="flex-1 space-y-2 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      {getDisplayFileName(logo.file, logo.preview || logo.dataUrl, "Company Logo")}
                    </span>
                    {logo.file?.size && (
                      <span className="text-[11px] text-slate-400">
                        ({(logo.file.size / (1024 * 1024)).toFixed(2)} MB)
                      </span>
                    )}
                    {logo.dataUrl && logo.dataUrl.startsWith("data:") && (
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                        Edited / Cropped
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Click Crop &amp; Adjust to re-frame or zoom the logo, or replace it with a new file.
                  </p>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setCropTarget(logo)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                    >
                      <Crop size={14} />
                      <span>Crop &amp; Adjust</span>
                    </button>

                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
                      <Upload size={14} />
                      <span>Replace Image</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          handleLogoFiles(e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 shadow-sm transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-950/70"
                    >
                      <Trash2 size={14} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Logo Link Feature below the image */}
              <div className="w-full rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-900 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <Link2 size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Logo Link (Cloudflare R2 Bucket):</span>
                  </div>
                  {typeof (logo.preview || logo.dataUrl) === "string" && /^https?:\/\//i.test(logo.preview || logo.dataUrl) ? (
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                      <Check size={11} />
                      Active Bucket Logo Link
                    </span>
                  ) : (
                    <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                      Will be uploaded to Logos Bucket (herbsgreen-storage-logos) on save
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={
                      typeof (logo.preview || logo.dataUrl) === "string" && /^https?:\/\//i.test(logo.preview || logo.dataUrl)
                        ? (logo.preview || logo.dataUrl)
                        : "(Local file ready - will get permanent bucket link on save)"
                    }
                    className={`flex-1 rounded-lg border px-3 py-1.5 text-xs font-mono outline-none ${typeof (logo.preview || logo.dataUrl) === "string" && /^https?:\/\//i.test(logo.preview || logo.dataUrl)
                      ? "border-emerald-300 bg-emerald-50/40 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
                      : "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-400"
                      }`}
                  />

                  {typeof (logo.preview || logo.dataUrl) === "string" && /^https?:\/\//i.test(logo.preview || logo.dataUrl) && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyLink(logo.preview || logo.dataUrl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        title="Copy bucket link to clipboard"
                      >
                        {copied ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                        <span>{copied ? "Copied" : "Copy Link"}</span>
                      </button>
                      <a
                        href={logo.preview || logo.dataUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm transition hover:bg-emerald-50 dark:border-slate-700 dark:bg-slate-800 dark:text-emerald-400"
                        title="Open bucket image in new tab"
                      >
                        <ExternalLink size={13} />
                        <span>View</span>
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleLogoFiles(e.dataTransfer.files);
              }}
              className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${dragging
                ? "border-emerald-500 bg-emerald-50/50 dark:border-emerald-500/70 dark:bg-emerald-950/20"
                : "border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800/30 dark:hover:border-slate-700"
                }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 dark:bg-slate-800 dark:ring-slate-700 text-emerald-600 dark:text-emerald-400 mb-3">
                <ImagePlus size={22} />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                Drag and drop company logo here
              </h3>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                Supports PNG, JPG, WEBP, or SVG up to 5 MB. Crop with square (1:1), 4:5, 16:9, or original ratios.
              </p>

              <label className="mt-3.5 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700">
                <Upload size={14} />
                <span>Browse Logo File</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleLogoFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>

              {/* Direct Bucket Link Input */}
              <div className="mt-4 pt-3.5 border-t border-slate-200 dark:border-slate-700/60 w-full max-w-md">
                <div className="flex items-center justify-between gap-1 mb-1.5">
                  <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 text-left">
                    Or use existing Bucket Link:
                  </span>
                  <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 dark:bg-purple-950/50 dark:text-purple-300 px-2 py-0.5 rounded border border-purple-200 dark:border-purple-800">
                    Bucket: herbsgreen-storage-logos
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <input
                      type="url"
                      placeholder="https://pub-f7806b6fd5e7448f85f14ec58faf41eb.r2.dev/Logo/..."
                      value={bucketUrlInput}
                      onChange={(e) => setBucketUrlInput(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-emerald-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleApplyBucketUrl}
                    className="btn-primary text-xs px-3 py-1.5 inline-flex items-center gap-1 shrink-0"
                  >
                    <Link2 size={13} />
                    <span>Use Link</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Section 1: General Company Information */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <Building2 size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Company Details
              </h2>
              <p className="text-xs text-slate-400">
                Primary corporate identity and operational configuration
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Company Name */}
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Company Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Herbs Green Biotech Pvt Ltd"
                  className="input pl-10 text-sm"
                />
                <Building2
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            {/* Website */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Official Website
              </label>
              <div className="relative">
                <input
                  type="text"
                  name="website"
                  value={formData.website}
                  onChange={handleChange}
                  placeholder="https://herbsgreen.com"
                  className="input pl-10 text-sm"
                />
                <Globe
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Corporate Email Address
              </label>
              <div className="relative">
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="contact@herbsgreen.com"
                  className="input pl-10 text-sm"
                />
                <Mail
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2: Contact Numbers */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400">
              <Phone size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Telecommunication &amp; Messaging
              </h2>
              <p className="text-xs text-slate-400">
                Official contact numbers for voice calls and automated messaging
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Mobile */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Mobile / Phone Number
              </label>
              <div className="relative">
                <input
                  type="tel"
                  name="mobile"
                  value={formData.mobile}
                  onChange={handleChange}
                  placeholder="+91 98765 43210"
                  className="input pl-10 text-sm"
                />
                <Phone
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            {/* Small box asking same number or different number for WhatsApp */}
            <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="text-xs">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    WhatsApp Number Preference
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Is the WhatsApp number the same as the mobile number, or a different number?
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleWhatsappOptionChange(true)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition ${isSameNumber
                      ? "bg-emerald-600 text-white shadow-sm font-semibold"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                      }`}
                  >
                    Same Number
                  </button>
                  <button
                    type="button"
                    onClick={() => handleWhatsappOptionChange(false)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition ${!isSameNumber
                      ? "bg-emerald-600 text-white shadow-sm font-semibold"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                      }`}
                  >
                    Different Number
                  </button>
                </div>
              </div>
            </div>

            {/* WhatsApp */}
            <div className="md:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  WhatsApp Business Number
                </label>
                {isSameNumber && (
                  <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                    (Automatically synced with Mobile Number)
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type="tel"
                  name="whatsapp"
                  value={isSameNumber ? (formData.mobile || "") : formData.whatsapp}
                  disabled={isSameNumber}
                  onChange={handleChange}
                  placeholder="+91 98765 43210"
                  className={`input pl-10 text-sm ${isSameNumber
                    ? "cursor-not-allowed bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-400"
                    : ""
                    }`}
                />
                <MessageSquare
                  size={16}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-400">
                {isSameNumber
                  ? "Changes made to the Mobile / Phone Number will automatically reflect here."
                  : "Enter a different WhatsApp number for corporate messaging."}
              </p>
            </div>
          </div>
        </div>

        {/* Section 3: Governance & Status */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400">
              <UserCheck size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Administration &amp; Status
              </h2>
              <p className="text-xs text-slate-400">
                Assigned administrative administrator and lifecycle status
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Admin User */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Administrator In-Charge <span className="text-rose-500">*</span>
              </label>
              <select
                name="adminUserId"
                value={formData.adminUserId}
                onChange={handleChange}
                className="input text-sm"
              >
                {adminUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email}) — {(u.role || "").toLowerCase().includes("admin") ? "Admin" : "Accountant"}
                  </option>
                ))}
              </select>
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Company Status
              </label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="input text-sm"
              >
                <option value="active">Active</option>
                <option value="inactive">Blocked</option>
              </select>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => navigate("/company")}
            className="btn"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saveLoading}
            className="btn-primary inline-flex items-center gap-2"
          >
            <Save size={16} />
            <span>{saveLoading ? "Saving Changes..." : "Save Changes"}</span>
          </button>
        </div>
      </form>

      {/* Interactive Crop Modal */}
      {cropTarget && (
        <ImageCropModal
          src={cropTarget.preview || cropTarget.dataUrl}
          originalSrc={cropTarget.originalPreview || cropTarget.preview}
          onClose={() => setCropTarget(null)}
          onSave={handleSaveCroppedLogo}
          title="Crop Company Logo"
          subtitle="Drag the image to center it and choose an aspect ratio."
        />
      )}
    </div>
  );
}

