/**
 * ============================================================================
 * WEBSITE CONTENT MANAGEMENT PAGE (frontend/src/pages/WebsiteContent.jsx)
 * ============================================================================
 * 
 * Styled with standard Herbs Green Admin Panel theme:
 *   - Uses standard .btn, .btn-primary, .input components
 *   - 3 Display Modes: Edit Mode, View Only, Table Catalog
 *   - Active / Inactive status toggle for sections & entries
 *   - Strictly NO Delete Section Button as requested
 * ============================================================================
 */

import React, { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  FileText,
  ArrowLeft,
  Plus,
  RefreshCw,
  Search,
  ExternalLink,
  Pencil,
  Copy,
  Check,
  AlertCircle,
  CheckCircle2,
  Upload,
  Globe,
  Table as TableIcon,
  Eye,
  Trash2,
  Code,
  Image as ImageIcon,
  ImagePlus,
  X,
  Power,
  Layers,
  FileCode2,
  Save
} from "lucide-react";

import websiteService from "../../services/websiteService";

export default function WebsiteContent() {
  const { id } = useParams();
  const navigate = useNavigate();

  // Mode: 'edit', 'view', 'table'
  const [viewMode, setViewMode] = useState("edit");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingFileIdx, setUploadingFileIdx] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [website, setWebsite] = useState(null);
  const [sections, setSections] = useState([]);
  const [selectedSectionName, setSelectedSectionName] = useState("");
  const [sectionSearch, setSectionSearch] = useState("");

  // Table view filters
  const [tableSearch, setTableSearch] = useState("");
  const [tableSectionFilter, setTableSectionFilter] = useState("all");
  const [tableTypeFilter, setTableTypeFilter] = useState("all");

  // Single Drag & Drop R2 Upload Section (Max 5 images, bucket: herbsgreen-storage)
  const [showMultiImageSection, setShowMultiImageSection] = useState(false);
  const [uploadedImages, setUploadedImages] = useState([]);
  const [isDraggingImages, setIsDraggingImages] = useState(false);
  const [copiedSlot, setCopiedSlot] = useState(null);

  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  // Load website content
  const loadContent = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await websiteService.getWebsiteContent(id);
      if (res?.success) {
        setWebsite(res.website);
        const secs = res.sections || [];
        setSections(secs);
        if (secs.length > 0 && !selectedSectionName) {
          setSelectedSectionName(secs[0].name);
        }
      } else {
        setError(res?.message || "Failed to load content");
      }
    } catch (err) {
      console.error("Failed to load website content:", err);
      setError(err?.response?.data?.message || err?.message || "Failed to load content");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      loadContent();
    }
  }, [id]);

  // Current active section
  const currentSection = useMemo(() => {
    return (
      sections.find((s) => s.name === selectedSectionName) ||
      sections[0] || {
        name: "hero_banner",
        status: "active",
        count: 0,
        entries: []
      }
    );
  }, [sections, selectedSectionName]);

  // Filtered sections in left sidebar
  const filteredSections = useMemo(() => {
    if (!sectionSearch.trim()) return sections;
    const term = sectionSearch.trim().toLowerCase();
    return sections.filter((s) => s.name.toLowerCase().includes(term));
  }, [sections, sectionSearch]);

  // Flattened entries for table view
  const allTableEntries = useMemo(() => {
    return sections.flatMap((sec) =>
      (sec.entries || []).map((e) => ({
        ...e,
        sectionName: sec.name,
        sectionStatus: sec.status
      }))
    );
  }, [sections]);

  const filteredTableEntries = useMemo(() => {
    return allTableEntries.filter((item) => {
      if (tableSectionFilter !== "all" && item.sectionName !== tableSectionFilter) return false;
      if (tableTypeFilter !== "all" && (item.type || "text") !== tableTypeFilter) return false;
      if (tableSearch.trim()) {
        const term = tableSearch.trim().toLowerCase();
        const matchKey = (item.key || "").toLowerCase().includes(term);
        const matchVal = String(item.value || "").toLowerCase().includes(term);
        const matchDesc = (item.description || "").toLowerCase().includes(term);
        const matchSec = item.sectionName.toLowerCase().includes(term);
        if (!matchKey && !matchVal && !matchDesc && !matchSec) return false;
      }
      return true;
    });
  }, [allTableEntries, tableSectionFilter, tableTypeFilter, tableSearch]);

  // Add new section
  const handleAddNewSection = () => {
    const defaultName = `section_${sections.length + 1}`;
    const name = window.prompt("Enter new section identifier (e.g. footer_links, features):", defaultName);
    if (!name || !name.trim()) return;

    const clean = name.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_");
    if (sections.some((s) => s.name === clean)) {
      alert("A section with this identifier already exists.");
      setSelectedSectionName(clean);
      return;
    }

    const newSec = {
      name: clean,
      status: "active",
      count: 1,
      entries: [
        {
          key: `${clean}_title`,
          type: "text",
          value: "",
          description: "Title for this section",
          status: "active"
        }
      ]
    };

    setSections([...sections, newSec]);
    setSelectedSectionName(clean);
  };

  // Add key to current section
  const handleAddKey = () => {
    if (!currentSection) return;
    const updated = sections.map((sec) => {
      if (sec.name === currentSection.name) {
        const newKeyNum = (sec.entries?.length || 0) + 1;
        const newEntry = {
          key: `${sec.name}_field_${newKeyNum}`,
          type: "text",
          value: "",
          description: "",
          status: "active"
        };
        const entries = [...(sec.entries || []), newEntry];
        return { ...sec, entries, count: entries.length };
      }
      return sec;
    });
    setSections(updated);
  };

  // Duplicate an entry
  const handleDuplicateEntry = (idx) => {
    if (!currentSection || !currentSection.entries[idx]) return;
    const item = currentSection.entries[idx];
    const updated = sections.map((sec) => {
      if (sec.name === currentSection.name) {
        const dup = {
          ...item,
          id: undefined,
          key: `${item.key}_copy`
        };
        const entries = [...sec.entries];
        entries.splice(idx + 1, 0, dup);
        return { ...sec, entries, count: entries.length };
      }
      return sec;
    });
    setSections(updated);
  };

  // Remove a single key entry
  const handleRemoveEntry = (idx) => {
    if (!currentSection) return;
    const updated = sections.map((sec) => {
      if (sec.name === currentSection.name) {
        const entries = sec.entries.filter((_, i) => i !== idx);
        return { ...sec, entries, count: entries.length };
      }
      return sec;
    });
    setSections(updated);
  };

  // Update entry field in state
  const handleUpdateEntryField = (idx, field, val) => {
    if (!currentSection) return;
    const updated = sections.map((sec) => {
      if (sec.name === currentSection.name) {
        const entries = sec.entries.map((item, i) => {
          if (i === idx) {
            return { ...item, [field]: val };
          }
          return item;
        });
        return { ...sec, entries };
      }
      return sec;
    });
    setSections(updated);
  };

  // Upload file to Cloudflare R2 for a file entry
  const handleFileUpload = async (e, idx) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFileIdx(idx);
    setError("");
    try {
      const res = await websiteService.uploadLogo(file);
      if (res?.success && res.url) {
        handleUpdateEntryField(idx, "value", res.url);
      } else {
        throw new Error(res?.message || "Failed to upload file to R2");
      }
    } catch (err) {
      console.error("Content file upload error:", err);
      setError(err?.response?.data?.message || err?.message || "Failed to upload asset");
    } finally {
      setUploadingFileIdx(null);
    }
  };

  // Stage selected/dropped images (max 5 images total) without auto-uploading until "Upload to R2" is clicked
  const handleStageContentFiles = (fileList) => {
    const incoming = Array.from(fileList || []).filter((f) => f.type?.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(f.name));
    if (!incoming.length) return;

    const remaining = Math.max(0, 5 - uploadedImages.length);
    if (remaining <= 0) {
      setError("Upload limit reached: maximum 5 images allowed.");
      return;
    }

    const toStage = incoming.slice(0, remaining);
    if (incoming.length > remaining) {
      setNotice(`Maximum 5 images allowed. Added first ${remaining} image(s).`);
    }

    const batchItems = toStage.map((file, i) => ({
      uid: `${Date.now()}_${i}_${Math.random().toString(36).slice(2, 7)}`,
      fileName: file.name,
      preview: URL.createObjectURL(file),
      url: "",
      bucket: "herbsgreen-storage",
      uploading: false,
      added: false,
      error: "",
      file
    }));

    setUploadedImages((prev) => [...prev, ...batchItems]);
  };

  // Upload all staged images to Cloudflare R2 (bucket: herbsgreen-storage)
  const handleUploadStagedToR2 = async () => {
    const pending = uploadedImages.filter((img) => img.file && !img.url && !img.uploading);
    if (!pending.length) return;

    const pendingIds = new Set(pending.map((p) => p.uid));
    setUploadedImages((prev) =>
      prev.map((img) => (pendingIds.has(img.uid) ? { ...img, uploading: true, error: "" } : img))
    );

    await Promise.all(
      pending.map(async (item) => {
        try {
          const res = await websiteService.uploadContentImage(item.file);
          if (!res?.success || !res?.url) {
            throw new Error(res?.message || "Failed to upload image to R2");
          }
          setUploadedImages((prev) =>
            prev.map((img) =>
              img.uid === item.uid
                ? { ...img, url: res.url, bucket: res.bucket || "herbsgreen-storage", uploading: false, error: "" }
                : img
            )
          );
        } catch (err) {
          setUploadedImages((prev) =>
            prev.map((img) =>
              img.uid === item.uid
                ? { ...img, uploading: false, error: err?.response?.data?.message || err?.message || "Upload failed" }
                : img
            )
          );
        }
      })
    );
  };

  // Add one or all uploaded R2 image URLs into current website content section
  const addUrlsToWebsiteContent = (itemsToAdd) => {
    const validItems = itemsToAdd.filter((img) => img?.url);
    if (!validItems.length) return;

    const targetSection = currentSection || sections[0];
    if (!targetSection) {
      setError("Please add or select a section first.");
      return;
    }

    const existingKeys = new Set((targetSection.entries || []).map((ent) => String(ent.key || "").toLowerCase()));
    const newEntries = validItems.map((item) => {
      const baseKey = (item.fileName || "image")
        .replace(/\.[^/.]+$/, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "") || "image";
      let finalKey = baseKey;
      let counter = 2;
      while (existingKeys.has(finalKey.toLowerCase())) {
        finalKey = `${baseKey}_${counter}`;
        counter += 1;
      }
      existingKeys.add(finalKey.toLowerCase());
      return {
        key: finalKey,
        type: "file",
        value: item.url,
        status: "active"
      };
    });

    const updated = sections.map((sec) => {
      if (sec.name === targetSection.name) {
        const entries = [...(sec.entries || []), ...newEntries];
        return { ...sec, entries, count: entries.length };
      }
      return sec;
    });

    const addedIds = new Set(validItems.map((i) => i.uid));
    setSections(updated);
    setSelectedSectionName(targetSection.name);
    setViewMode("edit");
    setUploadedImages((prev) =>
      prev.map((img) => (addedIds.has(img.uid) ? { ...img, added: true } : img))
    );
    setNotice(`Added ${newEntries.length} image(s) to section "${targetSection.name}". Click Save Section to persist.`);
  };

  const handleAddImageToWebsiteContent = (uid) => {
    const item = uploadedImages.find((img) => img.uid === uid);
    if (item) addUrlsToWebsiteContent([item]);
  };

  const handleAddAllToWebsiteContent = () => {
    const unadded = uploadedImages.filter((img) => img.url && !img.added);
    addUrlsToWebsiteContent(unadded.length ? unadded : uploadedImages.filter((img) => img.url));
  };

  const handleCancelMultiImage = () => {
    setUploadedImages([]);
    setIsDraggingImages(false);
    setShowMultiImageSection(false);
  };

  const handleRemoveUploadedImage = (uid) => {
    setUploadedImages((prev) => prev.filter((img) => img.uid !== uid));
  };

  const handleCopySlotUrl = async (uid, url) => {
    if (!url) return;
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch (_) {}

    if (!copied) {
      try {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.top = "-9999px";
        textarea.style.left = "-9999px";
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        textarea.setSelectionRange(0, url.length);
        copied = document.execCommand("copy");
        document.body.removeChild(textarea);
      } catch (_) {}
    }

    if (copied) {
      setCopiedSlot(uid);
      setTimeout(() => setCopiedSlot(null), 1500);
    }
  };

  // Toggle current section status (Active / Inactive)
  const handleToggleSectionStatus = () => {
    if (!currentSection) return;
    const newStatus = currentSection.status === "active" ? "inactive" : "active";
    const updated = sections.map((sec) => {
      if (sec.name === currentSection.name) {
        return {
          ...sec,
          status: newStatus,
          entries: (sec.entries || []).map((e) => ({ ...e, status: newStatus }))
        };
      }
      return sec;
    });
    setSections(updated);
  };

  // Save current section to DB
  const handleSaveSection = async () => {
    if (!currentSection) return;
    setSaving(true);
    setError("");

    try {
      const payload = {
        section_name: currentSection.name,
        status: currentSection.status || "active",
        entries: currentSection.entries || []
      };

      const res = await websiteService.saveWebsiteSection(id, payload);
      if (res?.success) {
        showToast(`Section '${currentSection.name}' saved successfully!`);
      } else {
        setError(res?.message || "Failed to save section.");
      }
    } catch (err) {
      console.error("Save section error:", err);
      setError(err?.response?.data?.message || err?.message || "Failed to save section.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-500">
        <RefreshCw size={28} className="animate-spin text-emerald-600" />
        <p className="text-sm font-semibold">Loading website content...</p>
      </div>
    );
  }

  const isCurrentActive = currentSection.status === "active";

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
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                Content &mdash; {website?.website_name || "Website"}
              </h1>
              {website?.domain && (
                <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                  {website.domain.replace(/^https?:\/\//i, "")}
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Manage configured sections, key-value entries, and uploaded media assets
            </p>
          </div>
        </div>

        {/* Action Controls: Mode Switcher & Back */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode("edit")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "edit"
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              <Pencil size={12} />
              <span>Edit Mode</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("view")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "view"
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              <Eye size={12} />
              <span>View Only</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === "table"
                  ? "bg-brand-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-300"
              }`}
            >
              <TableIcon size={12} />
              <span>Table</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowMultiImageSection((v) => !v)}
            className={`btn text-xs inline-flex items-center gap-1.5 ${
              showMultiImageSection
                ? "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                : "border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
            }`}
            title="Upload up to 5 images to R2 (herbsgreen-storage)"
          >
            <ImagePlus size={14} />
            <span>Upload Images (5)</span>
          </button>

          <button
            type="button"
            onClick={() => navigate("/websites")}
            className="btn"
          >
            Cancel
          </button>
        </div>
      </div>

      {/* Global Error Alert */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Single Drag & Drop R2 Upload Section (Limit: 5 images, Bucket: herbsgreen-storage) */}
      {showMultiImageSection && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm dark:border-emerald-900/60 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <ImagePlus size={18} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Upload Images to R2
                  </h2>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                    herbsgreen-storage
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {uploadedImages.length} / 5
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Drag and drop or select images (max 5). Uploaded images show their R2 link and an Add to Website Content button.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowMultiImageSection(false)}
              className="btn text-xs p-1.5"
              title="Close"
            >
              <X size={14} />
            </button>
          </div>

          {/* Single Drag & Drop Box */}
          <label
            onDragOver={(e) => {
              e.preventDefault();
              if (uploadedImages.length < 5) setIsDraggingImages(true);
            }}
            onDragLeave={() => setIsDraggingImages(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingImages(false);
              handleStageContentFiles(e.dataTransfer.files);
            }}
            className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition ${
              uploadedImages.length >= 5
                ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60 dark:border-slate-800 dark:bg-slate-800/30"
                : isDraggingImages
                  ? "cursor-pointer border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
                  : "cursor-pointer border-slate-300 bg-slate-50/60 hover:border-emerald-400 hover:bg-emerald-50/30 dark:border-slate-700 dark:bg-slate-800/40"
            }`}
          >
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
              <ImagePlus size={22} />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {uploadedImages.length >= 5
                  ? "Maximum 5 images uploaded"
                  : "Drag & drop images here, or click to browse"}
              </p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Uploads directly to R2 bucket <span className="font-mono">herbsgreen-storage</span> (Limit: 5 images)
              </p>
            </div>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={uploadedImages.length >= 5}
              onChange={(e) => {
                handleStageContentFiles(e.target.files);
                e.target.value = "";
              }}
              className="hidden"
            />
          </label>

          {/* Uploaded Images List (Image Left | R2 Link + Add to Website Content Right) */}
          {uploadedImages.length > 0 && (
            <div className="space-y-2.5">
              {uploadedImages.map((img) => (
                <div
                  key={img.uid}
                  className="flex flex-col md:flex-row md:items-center gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <div className="flex items-center gap-3 md:w-64 shrink-0">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900">
                      <img
                        src={img.preview || img.url}
                        alt={img.fileName}
                        className="h-full w-full object-contain"
                        onError={(e) => {
                          if (img.url && !e.currentTarget.dataset.retried) {
                            e.currentTarget.dataset.retried = "1";
                            try {
                              const parsed = new URL(img.url);
                              e.currentTarget.src = `/api/docs/view/${parsed.pathname.replace(/^\/+/, "")}`;
                              return;
                            } catch (_) {}
                          }
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-200">
                        {img.fileName}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2">
                        {img.uploading ? (
                          <span className="text-[11px] font-semibold text-amber-600">Uploading...</span>
                        ) : img.url ? (
                          <span className="text-[11px] font-semibold text-emerald-600">Uploaded</span>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => handleRemoveUploadedImage(img.uid)}
                          className="text-[11px] text-slate-400 hover:text-rose-600"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col sm:flex-row sm:items-center gap-2 min-w-0">
                    {img.error ? (
                      <span className="text-xs text-rose-600">{img.error}</span>
                    ) : img.url ? (
                      <>
                        <div className="flex flex-1 items-center gap-1.5 min-w-0">
                          <input
                            type="text"
                            readOnly
                            value={img.url}
                            onClick={(e) => e.target.select()}
                            className="input font-mono text-xs py-1.5 bg-white dark:bg-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => handleCopySlotUrl(img.uid, img.url)}
                            className="btn text-xs py-1.5 px-2.5 shrink-0 inline-flex items-center gap-1"
                            title="Copy R2 Link"
                          >
                            {copiedSlot === img.uid ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                          </button>
                          <a
                            href={img.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn text-xs py-1.5 px-2.5 shrink-0 inline-flex items-center"
                            title="Open R2 Image"
                          >
                            <ExternalLink size={13} />
                          </a>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleAddImageToWebsiteContent(img.uid)}
                          className={`btn text-xs py-1.5 px-3 shrink-0 inline-flex items-center gap-1.5 font-semibold ${
                            img.added
                              ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300"
                              : "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                          }`}
                        >
                          {img.added ? <CheckCircle2 size={13} /> : <Plus size={13} />}
                          <span>{img.added ? "Added to Content" : "Add to Content"}</span>
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400 italic">
                        Ready to upload to herbsgreen-storage — click Upload to R2 below
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Action Buttons: Upload to R2 / Add to Content / Cancel */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={handleCancelMultiImage}
              className="btn text-xs py-2 px-4"
            >
              Cancel
            </button>

            {uploadedImages.some((img) => img.url) && (
              <button
                type="button"
                onClick={handleAddAllToWebsiteContent}
                className="btn text-xs py-2 px-4 bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 inline-flex items-center gap-1.5 font-semibold"
              >
                <Plus size={14} />
                <span>Add to Content</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleUploadStagedToR2}
              disabled={!uploadedImages.some((img) => img.file && !img.url) || uploadedImages.some((img) => img.uploading)}
              className="btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Upload size={14} />
              <span>{uploadedImages.some((img) => img.uploading) ? "Uploading to R2..." : "Upload to R2"}</span>
            </button>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* VIEWS 1 & 2: TWO-COLUMN LAYOUT (EDIT & VIEW MODES) */}
      {/* ==================================================================== */}
      {viewMode !== "table" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
          {/* Left Column: Sections List (4 cols) */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Sections
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {sections.length}
                </span>
              </div>

              {viewMode === "edit" && (
                <button
                  type="button"
                  onClick={handleAddNewSection}
                  className="btn-primary text-xs py-1 px-2.5 inline-flex items-center gap-1"
                >
                  <Plus size={13} />
                  <span>Add Section</span>
                </button>
              )}
            </div>

            {/* Filter Sections Input */}
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={sectionSearch}
                onChange={(e) => setSectionSearch(e.target.value)}
                placeholder="Filter sections..."
                className="input pl-9 text-xs py-1.5"
              />
            </div>

            {/* Section Item Cards */}
            <div className="space-y-2 max-h-[550px] overflow-y-auto pr-1">
              {filteredSections.map((sec) => {
                const isSelected = sec.name === currentSection.name;
                const isSecActive = sec.status === "active";

                return (
                  <button
                    key={sec.name}
                    type="button"
                    onClick={() => setSelectedSectionName(sec.name)}
                    className={`w-full text-left rounded-xl p-3 border transition flex items-center justify-between ${
                      isSelected
                        ? "border-emerald-500 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/40 shadow-sm"
                        : "border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    <div>
                      <p className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                        {sec.name}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {sec.entries?.length || 0} keys
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isSecActive
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300"
                      }`}
                    >
                      {isSecActive ? "Active" : "Inactive"}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Key-Values (8 cols) */}
          <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-6">
            {/* Section Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Section Identifier
                </p>
                <p className="font-mono text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {currentSection.name}
                </p>
              </div>

              {/* Status Toggle & Save Section (Strictly NO Delete Section Button) */}
              <div className="flex items-center gap-2">
                {viewMode === "edit" ? (
                  <>
                    <button
                      type="button"
                      onClick={handleToggleSectionStatus}
                      className={`btn text-xs py-1.5 px-3 inline-flex items-center gap-1.5 ${
                        isCurrentActive ? "text-emerald-700 dark:text-emerald-300" : "text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      <Power size={13} />
                      <span>{isCurrentActive ? "Active" : "Inactive"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleSaveSection}
                      disabled={saving}
                      className="btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold"
                    >
                      {saving ? (
                        <RefreshCw size={12} className="animate-spin" />
                      ) : (
                        <Save size={13} />
                      )}
                      <span>{saving ? "Saving..." : "Save Section"}</span>
                    </button>
                  </>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      isCurrentActive
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300"
                        : "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-300"
                    }`}
                  >
                    {isCurrentActive ? "Active" : "Inactive"}
                  </span>
                )}
              </div>
            </div>

            {/* Key-Value Pairs List Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Key-Value Pairs
                </h3>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {currentSection.entries?.length || 0} keys
                </span>
              </div>

              {viewMode === "edit" && (
                <button
                  type="button"
                  onClick={handleAddKey}
                  className="btn text-xs py-1 px-3 inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"
                >
                  <Plus size={13} />
                  <span>Add Key</span>
                </button>
              )}
            </div>

            {/* Key-Value Pair Cards */}
            <div className="space-y-4">
              {(!currentSection.entries || currentSection.entries.length === 0) && (
                <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl">
                  <FileCode2 size={28} className="text-slate-400" />
                  <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    No keys defined in this section
                  </p>
                  {viewMode === "edit" && (
                    <button
                      type="button"
                      onClick={handleAddKey}
                      className="mt-3 btn-primary text-xs py-1.5 px-3"
                    >
                      + Add First Key
                    </button>
                  )}
                </div>
              )}

              {/* EDIT MODE: Standard Inputs */}
              {viewMode === "edit" &&
                currentSection.entries?.map((entry, idx) => {
                  const entryType = entry.type || "text";

                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40 space-y-3"
                    >
                      {/* Row 1: Key, Type, Actions */}
                      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                        <div className="flex-1">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Key Name <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={entry.key || ""}
                            onChange={(e) => handleUpdateEntryField(idx, "key", e.target.value)}
                            placeholder="e.g. hero_headline"
                            className="input font-mono text-xs py-1.5"
                          />
                        </div>

                        <div className="w-full sm:w-44">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Value Type
                          </label>
                          <select
                            value={entryType}
                            onChange={(e) => handleUpdateEntryField(idx, "type", e.target.value)}
                            className="input text-xs py-1.5 font-medium"
                          >
                            <option value="text">Plain Text</option>
                            <option value="html">HTML</option>
                            <option value="file">File (R2)</option>
                            <option value="json">JSON</option>
                            <option value="number">Number</option>
                            <option value="boolean">Boolean</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-1.5 pt-4 sm:pt-4">
                          <button
                            type="button"
                            onClick={() => handleDuplicateEntry(idx)}
                            className="btn text-xs py-1 px-2 text-slate-600 hover:text-emerald-600"
                            title="Duplicate key"
                          >
                            <Copy size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveEntry(idx)}
                            className="btn text-xs py-1 px-2 text-slate-600 hover:text-rose-600"
                            title="Remove key"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>

                      {/* Row 2: Value Input */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 uppercase tracking-wider text-[10px]">
                          Value ({entryType})
                        </label>

                        {entryType === "html" ? (
                          <textarea
                            rows={3}
                            value={entry.value || ""}
                            onChange={(e) => handleUpdateEntryField(idx, "value", e.target.value)}
                            placeholder="<p>Enter HTML markup here...</p>"
                            className="input font-mono text-xs"
                          />
                        ) : entryType === "file" ? (
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={entry.value || ""}
                                onChange={(e) => handleUpdateEntryField(idx, "value", e.target.value)}
                                placeholder="https://pub-....r2.dev/assets/banner.webp"
                                className="input font-mono text-xs"
                              />
                              <label className="btn-primary text-xs py-1.5 px-3 cursor-pointer shrink-0 inline-flex items-center gap-1.5">
                                <Upload size={12} />
                                <span>{uploadingFileIdx === idx ? "Uploading..." : "Upload File"}</span>
                                <input
                                  type="file"
                                  onChange={(e) => handleFileUpload(e, idx)}
                                  disabled={uploadingFileIdx === idx}
                                  className="hidden"
                                />
                              </label>
                            </div>
                            {entry.value && (
                              <div className="flex items-center gap-2 pt-1">
                                <img
                                  src={entry.value}
                                  alt="Asset preview"
                                  className="h-10 w-10 object-contain rounded border border-slate-200 bg-white p-0.5"
                                  onError={(e) => {
                                    if (!e.currentTarget.dataset.retried && /^https?:\/\//i.test(entry.value)) {
                                      e.currentTarget.dataset.retried = "1";
                                      try {
                                        const parsed = new URL(entry.value);
                                        e.currentTarget.src = `/api/docs/view/${parsed.pathname.replace(/^\/+/, "")}`;
                                        return;
                                      } catch (_) {}
                                    }
                                    e.currentTarget.style.display = "none";
                                  }}
                                />
                                <a
                                  href={entry.value}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="font-mono text-xs text-emerald-600 hover:underline truncate max-w-sm inline-flex items-center gap-1"
                                >
                                  <span>View Asset</span>
                                  <ExternalLink size={11} />
                                </a>
                              </div>
                            )}
                          </div>
                        ) : entryType === "json" ? (
                          <textarea
                            rows={3}
                            value={entry.value || ""}
                            onChange={(e) => handleUpdateEntryField(idx, "value", e.target.value)}
                            placeholder='{"key": "value"}'
                            className="input font-mono text-xs"
                          />
                        ) : entryType === "boolean" ? (
                          <div className="flex items-center gap-3 pt-1">
                            <button
                              type="button"
                              onClick={() => handleUpdateEntryField(idx, "value", "true")}
                              className={`btn text-xs py-1 px-3 ${
                                entry.value === "true" ? "bg-emerald-600 text-white border-emerald-600" : ""
                              }`}
                            >
                              True
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateEntryField(idx, "value", "false")}
                              className={`btn text-xs py-1 px-3 ${
                                entry.value === "false" ? "bg-slate-700 text-white border-slate-700" : ""
                              }`}
                            >
                              False
                            </button>
                          </div>
                        ) : (
                          <input
                            type={entryType === "number" ? "number" : "text"}
                            value={entry.value || ""}
                            onChange={(e) => handleUpdateEntryField(idx, "value", e.target.value)}
                            placeholder="Enter value..."
                            className="input text-xs"
                          />
                        )}
                      </div>

                      {/* Row 3: Description */}
                      <div>
                        <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1">
                          Description / Instructions
                        </label>
                        <input
                          type="text"
                          value={entry.description || ""}
                          onChange={(e) => handleUpdateEntryField(idx, "description", e.target.value)}
                          placeholder="Context or instructions for this content field..."
                          className="input text-xs py-1"
                        />
                      </div>
                    </div>
                  );
                })}

              {/* VIEW ONLY MODE: Cards */}
              {viewMode === "view" &&
                currentSection.entries?.map((entry, idx) => {
                  const entryType = entry.type || "text";

                  return (
                    <div
                      key={idx}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">KEY</span>
                          <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                            {entry.key}
                          </span>
                        </div>

                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300 uppercase">
                          {entryType}
                        </span>
                      </div>

                      {/* Value Display */}
                      <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/40">
                        {entryType === "html" ? (
                          <div
                            dangerouslySetInnerHTML={{
                              __html: (() => {
                                const raw = String(entry.value || "");
                                try {
                                  const doc = new DOMParser().parseFromString(raw, "text/html");
                                  doc.querySelectorAll("script,iframe,object,embed,style,link,meta,base").forEach((el) => el.remove());
                                  doc.querySelectorAll("*").forEach((el) => {
                                    for (const attr of Array.from(el.attributes)) {
                                      const name = attr.name.toLowerCase();
                                      const val = attr.value.trim().toLowerCase();
                                      if (name.startsWith("on") || ((name === "href" || name === "src" || name === "xlink:href") && (val.startsWith("javascript:") || val.startsWith("data:")))) {
                                        el.removeAttribute(attr.name);
                                      }
                                    }
                                  });
                                  return doc.body.innerHTML;
                                } catch {
                                  return "";
                                }
                              })(),
                            }}
                            className="text-xs text-slate-800 dark:text-slate-200 prose prose-xs max-w-none"
                          />
                        ) : entryType === "file" ? (
                          entry.value ? (
                            <div className="flex items-center gap-3">
                              <img
                                src={entry.value}
                                alt="Asset"
                                className="h-12 w-12 object-contain rounded border border-slate-200 bg-white p-1"
                                onError={(e) => { e.target.style.display = 'none'; }}
                              />
                              <a
                                href={entry.value}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono text-xs text-emerald-600 hover:underline inline-flex items-center gap-1"
                              >
                                <span>{entry.value}</span>
                                <ExternalLink size={12} />
                              </a>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">No file uploaded</span>
                          )
                        ) : (
                          <p className="font-sans text-xs text-slate-800 dark:text-slate-200">
                            {entry.value || <span className="text-slate-400 italic">—</span>}
                          </p>
                        )}
                      </div>

                      {entry.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {entry.description}
                        </p>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* VIEW 3: FULL TABLE CATALOG VIEW */}
      {/* ==================================================================== */}
      {viewMode === "table" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-4">
          {/* Filter Bar */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={tableSearch}
                onChange={(e) => setTableSearch(e.target.value)}
                placeholder="Search by section, key, or value..."
                className="input pl-9 text-xs sm:text-sm"
              />
            </div>

            <select
              value={tableSectionFilter}
              onChange={(e) => setTableSectionFilter(e.target.value)}
              className="input text-xs sm:text-sm"
            >
              <option value="all">All Sections ({sections.length})</option>
              {sections.map((sec) => (
                <option key={sec.name} value={sec.name}>
                  {sec.name} ({sec.entries?.length || 0})
                </option>
              ))}
            </select>

            <select
              value={tableTypeFilter}
              onChange={(e) => setTableTypeFilter(e.target.value)}
              className="input text-xs sm:text-sm"
            >
              <option value="all">All Value Types</option>
              <option value="text">Plain Text</option>
              <option value="html">HTML</option>
              <option value="file">File (R2)</option>
              <option value="json">JSON</option>
              <option value="number">Number</option>
              <option value="boolean">Boolean</option>
            </select>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-4 py-3 font-semibold w-36">Section</th>
                  <th className="px-4 py-3 font-semibold w-44">Key</th>
                  <th className="px-4 py-3 font-semibold w-24">Type</th>
                  <th className="px-4 py-3 font-semibold">Value</th>
                  <th className="px-4 py-3 font-semibold text-right w-20">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {filteredTableEntries.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400 text-xs">
                      No content entries match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredTableEntries.map((row, idx) => {
                    const rType = row.type || "text";

                    return (
                      <tr key={idx} className="hover:bg-slate-50 transition dark:hover:bg-slate-800/50">
                        <td className="px-4 py-3 font-mono font-bold text-xs text-slate-800 dark:text-slate-200">
                          {row.sectionName}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-400">
                          {row.key}
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {rType}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 max-w-md truncate">
                          {rType === "file" && row.value ? (
                            <a
                              href={row.value}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-emerald-600 hover:underline inline-flex items-center gap-1"
                            >
                              <span>{row.value}</span>
                              <ExternalLink size={11} />
                            </a>
                          ) : (
                            row.value || <span className="text-slate-400 italic">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSectionName(row.sectionName);
                              setViewMode("edit");
                            }}
                            className="btn text-xs py-1 px-2 text-slate-600 hover:text-slate-900"
                            title="Edit Section in Editor"
                          >
                            <Pencil size={12} />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
