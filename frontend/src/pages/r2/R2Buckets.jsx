import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  HardDrive,
  UploadCloud,
  Copy,
  Check,
  ExternalLink,
  Trash2,
  RefreshCw,
  Image as ImageIcon,
  FileText,
  Lock,
  Globe,
  X,
  AlertTriangle,
  Loader2,
  Search,
} from "lucide-react";
import Pagination from "../../components/Pagination";
import r2Service from "../../services/r2Service";

const STORAGE_KEY = "selected_r2_bucket";
const MAX_R2_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_R2_EXT_REGEX = /\.(jpg|jpeg|png|mp4|pdf|xls|xlsx|doc|docx|ppt|pptx)$/i;
const ALLOWED_R2_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "video/mp4",
  "application/pdf",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

function formatBytes(bytes = 0) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function isImageKey(key = "") {
  return /\.(jpg|jpeg|png)$/i.test(String(key));
}

export default function R2Buckets() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [buckets, setBuckets] = useState([]);
  const [selectedBucket, setSelectedBucket] = useState(() => {
    return searchParams.get("bucket") || localStorage.getItem(STORAGE_KEY) || "";
  });
  const [files, setFiles] = useState([]);
  const [loadingBuckets, setLoadingBuckets] = useState(true);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Drag & Drop multi-image upload state (up to 10 images)
  const [queuedImages, setQueuedImages] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Copy, Search, Pagination & Delete confirmation state
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [copiedKey, setCopiedKey] = useState("");
  const [failedThumbKeys, setFailedThumbKeys] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadBuckets = useCallback(async () => {
    setLoadingBuckets(true);
    const res = await r2Service.getBuckets();
    if (res?.success && Array.isArray(res.data)) {
      setBuckets(res.data);
      setSelectedBucket((prev) => {
        const urlBucket = searchParams.get("bucket");
        const candidate = urlBucket || prev || localStorage.getItem(STORAGE_KEY) || res.data[0]?.bucket || "";
        const exists = res.data.some((b) => b.bucket === candidate);
        const resolved = exists ? candidate : (res.data[0]?.bucket || "");
        if (resolved) {
          localStorage.setItem(STORAGE_KEY, resolved);
        }
        return resolved;
      });
    } else {
      setError(res?.message || "Failed to load R2 buckets.");
    }
    setLoadingBuckets(false);
  }, [searchParams]);

 const loadFiles = useCallback(async (bucketName) => {
  if (!bucketName) return;

  setLoadingFiles(true);
  setError("");

  try {
    const res = await r2Service.getFiles(bucketName);

    if (res?.success && Array.isArray(res.data)) {
      setFiles(res.data);
      setPage(1);
    } else {
      setFiles([]);
      setError(res?.message || `Failed to load files from ${bucketName}.`);
    }
  } catch (err) {
    console.error("LOAD R2 FILES ERROR:", err);
    setFiles([]);
    setError("Failed to load R2 files.");
  } finally {
    setLoadingFiles(false);
  }
}, []);

  useEffect(() => {
    loadBuckets();
  }, [loadBuckets]);

  useEffect(() => {
    const paramBucket = searchParams.get("bucket");
    if (paramBucket && paramBucket !== selectedBucket) {
      setSelectedBucket(paramBucket);
      localStorage.setItem(STORAGE_KEY, paramBucket);
    }
  }, [searchParams, selectedBucket]);

  useEffect(() => {
    const onBucketChanged = (e) => {
      const next = e?.detail?.bucket;
      if (next && next !== selectedBucket) {
        setSelectedBucket(next);
      }
    };
    window.addEventListener("r2-bucket-changed", onBucketChanged);
    return () => window.removeEventListener("r2-bucket-changed", onBucketChanged);
  }, [selectedBucket]);

  useEffect(() => {
    if (selectedBucket) {
      loadFiles(selectedBucket);
    }
  }, [selectedBucket, loadFiles]);

  const handleSelectBucket = (bucketName) => {
    setSelectedBucket(bucketName);
    setPage(1);
    localStorage.setItem(STORAGE_KEY, bucketName);
    setSearchParams({ bucket: bucketName });
    window.dispatchEvent(new CustomEvent("r2-bucket-changed", { detail: { bucket: bucketName } }));
  };

  const addImagesToQueue = (incomingFiles) => {
    setError("");
    setSuccessMsg("");
    const incoming = Array.from(incomingFiles || []);
    const valid = [];
    for (const f of incoming) {
      const mime = String(f.type || "").toLowerCase();
      if (!ALLOWED_R2_MIMES.has(mime) && !ALLOWED_R2_EXT_REGEX.test(f.name || "")) {
        setError("Allowed formats: JPEG, PNG, MP4, PDF, Excel, Word, and PowerPoint.");
        continue;
      }
      if (f.size > MAX_R2_FILE_SIZE) {
        setError(`"${f.name}" exceeds the 10 MB per-file size limit.`);
        continue;
      }
      valid.push(f);
    }
    if (!valid.length) return;

    setQueuedImages((prev) => {
      const combined = [...prev];
      for (const file of valid) {
        if (combined.length >= 10) {
          setError("You can upload up to 10 files at a time.");
          break;
        }
        const isImg = String(file.type || "").startsWith("image/") || /\.(jpg|jpeg|png)$/i.test(file.name || "");
        combined.push({
          id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
          file,
          isImage: isImg,
          preview: isImg ? URL.createObjectURL(file) : null,
        });
      }
      return combined;
    });
  };

  const removeQueuedImage = (id) => {
    setQueuedImages((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.preview) URL.revokeObjectURL(target.preview);
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearQueue = () => {
    queuedImages.forEach((item) => {
      if (item.preview) URL.revokeObjectURL(item.preview);
    });
    setQueuedImages([]);
  };

  const handleUploadQueue = async () => {
    if (!selectedBucket) {
      setError("Please select an R2 bucket first.");
      return;
    }
    if (!queuedImages.length) {
      setError("Please drag & drop or select at least 1 image (max 10).");
      return;
    }

    setUploading(true);
    setError("");
    setSuccessMsg("");

    const res = await r2Service.uploadImages(
      selectedBucket,
      queuedImages.map((q) => q.file)
    );

    setUploading(false);
    if (res?.success) {
      setSuccessMsg(`${res.count || queuedImages.length} image(s) uploaded to ${selectedBucket}.`);
      clearQueue();
      loadFiles(selectedBucket);
    } else {
      setError(res?.message || "Failed to upload images.");
    }
  };


const handleCopyUrl = async (file) => {
  try {
    const fullUrl = r2Service.resolveFullUrl(file);

    if (!fullUrl) {
      setError("Unable to generate the file URL.");
      return;
    }

    // Method 1: Modern Clipboard API
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(fullUrl);
        setCopiedKey(file.key);
        setSuccessMsg("File URL copied successfully!");
        setTimeout(() => setCopiedKey(""), 2000);
        return;
      } catch (clipboardError) {
        console.warn("Clipboard API failed. Trying fallback...", clipboardError);
      }
    }

    // Method 2: Fallback for unsupported clipboard environments
    const textArea = document.createElement("textarea");
    textArea.value = fullUrl;
    textArea.style.position = "fixed";
    textArea.style.left = "-9999px";
    textArea.style.top = "0";

    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();

    const copied = document.execCommand("copy");
    document.body.removeChild(textArea);

    if (!copied) {
      throw new Error("Clipboard copy failed.");
    }

    setCopiedKey(file.key);
    setSuccessMsg("File URL copied successfully!");
    setTimeout(() => setCopiedKey(""), 2000);

  } catch (error) {
    console.error("COPY URL ERROR:", error);
    setError("Failed to copy URL. Please check browser permissions.");
  }
};


  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError("");
    const res = await r2Service.deleteFile(deleteTarget.bucket, deleteTarget.key);
    setDeleting(false);

    if (res?.success) {
      setFiles((prev) => prev.filter((f) => !(f.key === deleteTarget.key && f.bucket === deleteTarget.bucket)));
      setSuccessMsg(`Deleted "${deleteTarget.fileName}" from ${deleteTarget.bucket}.`);
      setDeleteTarget(null);
    } else {
      setError(res?.message || "Failed to delete file.");
    }
  };

  const activeBucketMeta = buckets.find((b) => b.bucket === selectedBucket);

  const filteredFiles = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) =>
        String(f.fileName || "").toLowerCase().includes(q) ||
        String(f.key || "").toLowerCase().includes(q)
    );
  }, [files, search]);

  const totalPages = Math.max(1, Math.ceil(filteredFiles.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedFiles = filteredFiles.slice((safePage - 1) * pageSize, safePage * pageSize);



  

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      {/* Header + Selected R2 Bucket Dropdown & Name */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <HardDrive size={22} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                R2 Bucket Manager
              </h1>
              {selectedBucket && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                  {activeBucketMeta?.isPrivate ? <Lock size={11} /> : <Globe size={11} />}
                  {selectedBucket}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select a bucket, drag &amp; drop up to 10 images at a time, and manage uploaded files.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor="r2-bucket-select" className="text-xs font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
              R2 Bucket:
            </label>
            <select
              id="r2-bucket-select"
              value={selectedBucket}
              onChange={(e) => handleSelectBucket(e.target.value)}
              disabled={loadingBuckets}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {buckets.map((b) => (
                <option key={b.bucket} value={b.bucket}>
                  {b.bucket} ({b.label})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => loadFiles(selectedBucket)}
            disabled={loadingFiles || !selectedBucket}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
          >
            <RefreshCw size={14} className={loadingFiles ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="p-0.5 hover:opacity-75">
            <X size={14} />
          </button>
        </div>
      )}
      {successMsg && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg("")} className="p-0.5 hover:opacity-75">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Drag & Drop Upload (Up to 10 files at a time, max 10 MB each) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Drag &amp; Drop File Upload
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Target bucket: <span className="font-semibold text-emerald-700 dark:text-emerald-400">{selectedBucket || "None"}</span> • Up to 10 files at a time (max 10 MB each)
            </p>
          </div>
          {queuedImages.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {queuedImages.length} / 10 selected
              </span>
              <button
                type="button"
                onClick={clearQueue}
                disabled={uploading}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={handleUploadQueue}
                disabled={uploading || !selectedBucket}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                {uploading ? "Uploading..." : `Upload ${queuedImages.length} File${queuedImages.length > 1 ? "s" : ""}`}
              </button>
            </div>
          )}
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer?.files?.length) {
              addImagesToQueue(e.dataTransfer.files);
            }
          }}
          onClick={() => fileInputRef.current?.click()}
          className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
            isDragging
              ? "border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30"
              : "border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:border-emerald-400"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".jpg,.jpeg,.png,.mp4,.pdf,.xls,.xlsx,.doc,.docx,.ppt,.pptx,image/jpeg,image/png,video/mp4,application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation"
            multiple
            onChange={(e) => {
              if (e.target.files?.length) {
                addImagesToQueue(e.target.files);
              }
              e.target.value = "";
            }}
            className="hidden"
          />
          <UploadCloud size={28} className="mx-auto text-emerald-600 dark:text-emerald-400 mb-2" />
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
            Drag &amp; drop up to 10 files here, or click to browse
          </p>
          <p className="text-[11px] text-slate-400 mt-1">
            Allowed: JPEG, PNG, MP4, PDF, Excel, Word, PowerPoint (max 10 MB per file)
          </p>
        </div>

        {queuedImages.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {queuedImages.map((item) => (
              <div
                key={item.id}
                className="relative group rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 overflow-hidden"
              >
                {item.isImage && item.preview ? (
                  <img
                    src={item.preview}
                    alt={item.file.name}
                    className="w-full h-24 object-cover"
                  />
                ) : (
                  <div className="w-full h-24 flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800/80 text-slate-500">
                    <FileText size={24} />
                    <span className="text-[10px] font-semibold uppercase mt-1">
                      {item.file.name.split(".").pop()}
                    </span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeQueuedImage(item.id);
                  }}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-slate-900/75 text-white flex items-center justify-center hover:bg-rose-600"
                  title="Remove"
                >
                  <X size={12} />
                </button>
                <div className="px-2 py-1.5 text-[11px] text-slate-600 dark:text-slate-300 truncate">
                  {item.file.name}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Available R2 Buckets List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {buckets.map((b) => {
          const isActive = b.bucket === selectedBucket;
          return (
            <button
              key={b.bucket}
              type="button"
              onClick={() => handleSelectBucket(b.bucket)}
              className={`text-left p-4 rounded-xl border transition-all ${
                isActive
                  ? "border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 shadow-sm"
                  : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-emerald-300"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  {b.bucket}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    b.isPrivate
                      ? "bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
                      : "bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                  }`}
                >
                  {b.isPrivate ? <Lock size={10} /> : <Globe size={10} />}
                  {b.isPrivate ? "Private" : "Public"}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {b.label}
              </p>
            </button>
          );
        })}
      </div>

      {/* Uploaded Files Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Uploaded Files
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
              {filteredFiles.length}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search file name or key..."
                className="pl-8 pr-7 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 w-56"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {selectedBucket && (
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Bucket: <span className="font-semibold text-slate-800 dark:text-slate-200">{selectedBucket}</span>
              </span>
            )}
          </div>
        </div>

        {loadingFiles ? (
          <div className="p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin text-emerald-600" />
            Loading files from {selectedBucket}...
          </div>
        ) : filteredFiles.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No files found in <span className="font-semibold">{selectedBucket || "this bucket"}</span>.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4 w-14">S.NO</th>
                  <th className="py-3 px-4">File</th>
                  <th className="py-3 px-4">Key</th>
                  <th className="py-3 px-4">Size</th>
                  <th className="py-3 px-4">Uploaded</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {paginatedFiles.map((file, idx) => {
                  const isImg = isImageKey(file.key);
                  const isCopied = copiedKey === file.key;
                  const serialNo = (safePage - 1) * pageSize + idx + 1;
                  return (
                    <tr key={`${file.bucket}:${file.key}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 font-medium">
                        {serialNo}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden">
                            {isImg && !file.isPrivate && !failedThumbKeys[file.key] ? (
                              <img
                                src={r2Service.resolveFullUrl(file)}
                                alt={file.fileName}
                                className="w-full h-full object-cover"
                                onError={() => setFailedThumbKeys((prev) => ({ ...prev, [file.key]: true }))}
                              />
                            ) : isImg ? (
                              <ImageIcon size={15} className="text-emerald-600" />
                            ) : (
                              <FileText size={15} className="text-slate-500" />
                            )}
                          </div>
                          <span className="font-semibold text-slate-800 dark:text-slate-100 max-w-[200px] truncate" title={file.fileName}>
                            {file.fileName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 dark:text-slate-400 max-w-[260px] truncate" title={file.key}>
                        {file.key}
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {formatBytes(file.size)}
                      </td>
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {file.lastModified ? new Date(file.lastModified).toLocaleString() : "-"}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyUrl(file)}
                            className="relative group inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 hover:text-emerald-600 hover:border-emerald-200 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-400 transition-colors"
                            aria-label={isCopied ? "Copied" : "Copy URL"}
                            title={isCopied ? "Copied!" : "Copy URL"}
                          >
                            {isCopied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                            <span className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                              {isCopied ? "Copied!" : "Copy URL"}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => r2Service.openFileLink(file)}
                            className="relative group inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200 dark:hover:bg-blue-950/50 dark:hover:text-blue-400 transition-colors"
                            aria-label="Open Link"
                            title="Open Link"
                          >
                            <ExternalLink size={14} />
                            <span className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                              Open Link
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setDeleteTarget(file)}
                            className="relative group inline-flex items-center justify-center w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 transition-colors"
                            aria-label="Delete"
                            title="Delete"
                          >
                            <Trash2 size={14} />
                            <span className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                              Delete
                            </span>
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

        {/* Unified Panel Pagination */}
        {!loadingFiles && filteredFiles.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 px-5 py-3">
            <Pagination
              currentPage={safePage}
              totalItems={filteredFiles.length}
              pageSize={pageSize}
              onPageChange={(nextPage) => setPage(nextPage)}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              itemLabel="files"
            />
    
          </div>
        )}
      </div>

      {/* Delete Confirmation Popup */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !deleting) setDeleteTarget(null);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Delete Confirmation
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  Are you sure you want to delete this file?
                </p>
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-2 break-all bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg">
                  {deleteTarget.bucket} / {deleteTarget.key}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
