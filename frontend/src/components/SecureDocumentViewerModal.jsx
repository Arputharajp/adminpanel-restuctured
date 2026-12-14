/**
 * ============================================================================
 * SECURE PRIVATE DOCUMENT VIEWER MODAL (frontend/src/components/SecureDocumentViewerModal.jsx)
 * ============================================================================
 * 
 * Provides an in-app secure viewer for private documents (Voucher & Product Specs).
 * 
 * Security features:
 *   - Strictly website-only access: streams using authenticated Axios client with
 *     JWT Bearer token and `X-Website-Access: herbsgreen-official` header.
 *   - Converts the stream into a local in-memory blob URL (`blob:http://...`).
 *   - No download button: direct document download is completely disabled.
 *   - Embedded PDF toolbar is hidden (`#toolbar=0&navpanes=0`).
 *   - Optional "New Tab" uses a strictly single-use one-time ticket that is consumed
 *     on the initial click and invalidated immediately so copied/pasted links fail.
 * ============================================================================
 */

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import config from "../config";

const buildConfigUrl = (endpoint) => {
  const base = String(config.apiUrl || "/api/").replace(/\/$/, "");
  const path = String(endpoint || "").replace(/^\/+/, "");
  return `${base}/${path}`;
};

const getAuthHeaders = (extra = {}) => {
  const token = sessionStorage.getItem("token") || localStorage.getItem("token");
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
};
import {
  X,
  FileText,
  ExternalLink,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";

export default function SecureDocumentViewerModal({ docUrl, title, onClose }) {
  const [loading, setLoading] = useState(true);
  const [blobUrl, setBlobUrl] = useState(null);
  const blobUrlRef = useRef(null);
  const [contentType, setContentType] = useState("application/pdf");
  const [error, setError] = useState("");
  const [openingNewTab, setOpeningNewTab] = useState(false);

  /**
   * Resolves the relative endpoint for Axios.
   * Axios baseURL is configured as "/api".
   * If docUrl is "/api/docs/view/...", we strip "/api" so Axios doesn't duplicate it to "/api/api/docs/...".
   */
  const resolveEndpoint = (url) => {
    if (!url) return "";
    let clean = String(url).trim();
    if (clean.startsWith("http://") || clean.startsWith("https://")) {
      try {
        clean = new URL(clean).pathname;
      } catch {
        // Fallback to raw string if pathname parsing fails
      }
    }
    // Strip leading /api or /api/api if present
    clean = clean.replace(/^\/api(?:\/api)?/, "");
    // If it's a raw key like "Voucher/2026-11-23/nov21.pdf" or "Docs/...", route to /docs/view/...
    if (!clean.startsWith("/docs/")) {
      clean = `/docs/view/${clean.replace(/^\/+/, "")}`;
    }
    return clean;
  };

  // Load document stream inside website
  const loadDocument = async () => {
    console.log("docUrl : ", docUrl);
    if (!docUrl) return;
    setLoading(true);
    setError("");

    try {
      const endpoint = resolveEndpoint(docUrl);
      console.log("endpoint : ", endpoint);
      console.log("docUrl : ", docUrl);
      const response = await axios.get(buildConfigUrl(endpoint), {
        responseType: "blob",
        timeout: 60000,
        headers: getAuthHeaders({
          "X-Website-Access": "herbsgreen-official",
        }),
      });

      const mime = response.headers["content-type"] || "application/pdf";
      setContentType(mime);

      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }

      const objectUrl = URL.createObjectURL(response.data);
      blobUrlRef.current = objectUrl;
      setBlobUrl(objectUrl);
    } catch (err) {
      console.error("Failed to load secure document:", err);
      let errMsg = "Access Denied: Could not load private document.";
      if (err.response?.status === 403) {
        errMsg = "Access Denied: Private document access is restricted to the official website.";
      } else if (err.response?.status === 404) {
        errMsg = "Document not found in private storage bucket.";
      }
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocument();

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, [docUrl]);

  // Open in new tab via single-use, one-time ticket (cannot be copied/pasted into other tabs)
  const handleOpenInNewTab = async () => {
    setOpeningNewTab(true);
    try {
      const endpoint = resolveEndpoint(docUrl);
      const cleanKey = endpoint.replace(/^\/docs\/(?:view|download)\//i, "").replace(/^\/+/, "");
      const res = await axios.post(
        buildConfigUrl("/docs/ticket"),
        { key: cleanKey },
        { headers: getAuthHeaders() }
      );
      if (res.data?.success && res.data?.viewUrl) {
        // Open without 'noreferrer' so browser keeps official website Referer
        window.open(res.data.viewUrl, "_blank");
      } else if (blobUrl) {
        window.open(blobUrl, "_blank");
      }
    } catch (err) {
      console.warn("Could not generate single-use ticket, opening in-session blob:", err);
      if (blobUrl) {
        window.open(blobUrl, "_blank");
      }
    } finally {
      setOpeningNewTab(false);
    }
  };

  const fileName = docUrl ? docUrl.split("/").pop().split("?")[0] : "document.pdf";
  const displayTitle = title || fileName || "Private Document";
  const isImage = contentType.startsWith("image/");

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm animate-fadeIn"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative flex flex-col h-[90vh] w-full max-w-5xl rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 overflow-hidden animate-scaleUp"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <FileText size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  {displayTitle}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200/80 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-300">
                  <ShieldCheck size={11} /> Private R2
                </span>
              </div>
              <p className="font-mono text-[11px] text-slate-400 truncate max-w-md">
                {fileName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Open in new tab with single-use ticket */}
            <button
              type="button"
              onClick={handleOpenInNewTab}
              disabled={loading || Boolean(error) || openingNewTab}
              className="btn text-xs py-1.5 px-3 inline-flex items-center gap-1.5 text-slate-700 hover:text-emerald-600 dark:text-slate-300 dark:hover:text-emerald-400"
              title="Open in a single-use authenticated tab (click-only access)"
            >
              {openingNewTab ? (
                <RefreshCw size={13} className="animate-spin text-emerald-600" />
              ) : (
                <ExternalLink size={13} />
              )}
              <span className="hidden sm:inline">New Tab</span>
            </button>

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Close viewer"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-hidden bg-slate-100/50 p-2 sm:p-4 dark:bg-slate-950/40 flex items-center justify-center">
          {loading && (
            <div className="flex flex-col items-center justify-center gap-3 text-slate-500">
              <RefreshCw size={28} className="animate-spin text-emerald-600" />
              <p className="text-sm font-medium">Streaming private document securely from R2...</p>
            </div>
          )}

          {!loading && error && (
            <div className="flex flex-col items-center justify-center max-w-md text-center p-6 rounded-2xl border border-rose-200 bg-white dark:border-rose-900/60 dark:bg-slate-900 shadow-sm space-y-3">
              <div className="rounded-full bg-rose-50 p-3 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <AlertCircle size={28} />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Access Restricted
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {error}
              </p>
              <button
                type="button"
                onClick={loadDocument}
                className="btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5"
              >
                <RefreshCw size={13} /> Try Again
              </button>
            </div>
          )}

          {!loading && !error && blobUrl && (
            <div className="h-full w-full flex items-center justify-center overflow-auto rounded-xl bg-white shadow-inner dark:bg-slate-900">
              {isImage ? (
                <img
                  src={blobUrl}
                  alt={displayTitle}
                  className="max-h-full max-w-full object-contain p-2"
                />
              ) : (
                <object
                  data={`${blobUrl}#toolbar=0&navpanes=0`}
                  type={contentType || "application/pdf"}
                  className="h-full w-full rounded-xl border-0"
                >
                  <iframe
                    src={`${blobUrl}#toolbar=0&navpanes=0`}
                    title={displayTitle}
                    className="h-full w-full rounded-xl border-0"
                  />
                </object>
              )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-slate-100 bg-white px-6 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          <span className="flex items-center gap-1.5 text-slate-400">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Website-only secure stream active • Download disabled
          </span>
          <button
            type="button"
            onClick={onClose}
            className="btn text-xs py-1.5 px-4"
          >
            Close
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
