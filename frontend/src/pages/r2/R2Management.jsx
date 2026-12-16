import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  HardDrive,
  Globe,
  Lock,
  Database,
  Files,
  RefreshCw,
  Search,
  X,
  FolderOpen,
  Loader2,
  Layers,
} from "lucide-react";
import Pagination from "../../components/Pagination";
import r2Service from "../../services/r2Service";

function formatBytes(bytes = 0) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function R2Management() {
  const navigate = useNavigate();
  const [buckets, setBuckets] = useState([]);
  const [summary, setSummary] = useState({
    noOfBuckets: 0,
    bucketType: "Public",
    totalItems: 0,
    totalStorageBytes: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setError("");
    const res = await r2Service.getSummary();
    if (res?.success && Array.isArray(res.data)) {
      setBuckets(res.data);
      setSummary(
        res.summary || {
          noOfBuckets: res.data.length,
          bucketType: "Public",
          totalItems: res.data.reduce((s, b) => s + (b.itemCount || 0), 0),
          totalStorageBytes: res.data.reduce((s, b) => s + (b.totalSizeBytes || 0), 0),
        }
      );
    } else {
      setBuckets([]);
      setError(res?.message || "Failed to load R2 bucket summary.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const filteredBuckets = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return buckets;
    return buckets.filter(
      (b) =>
        String(b.bucket || "").toLowerCase().includes(q) ||
        String(b.label || "").toLowerCase().includes(q) ||
        String(b.bucketType || "").toLowerCase().includes(q)
    );
  }, [buckets, search]);

  const totalPages = Math.max(1, Math.ceil(filteredBuckets.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedBuckets = filteredBuckets.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleOpenBucket = (bucketName) => {
    localStorage.setItem("selected_r2_bucket", bucketName);
    window.dispatchEvent(new CustomEvent("r2-bucket-changed", { detail: { bucket: bucketName } }));
    navigate(`/r2-buckets?bucket=${encodeURIComponent(bucketName)}`);
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-5">
      {/* Page Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <HardDrive size={22} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              R2 Management
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Overview of all public R2 buckets, bucket types, storage usage, and item counts.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadSummary}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 self-start sm:self-auto"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="p-0.5 hover:opacity-75">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              No of Buckets
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
              <Layers size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {summary.noOfBuckets}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Bucket Type
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
              <Globe size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {summary.bucketType || "Public"}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Bucket Storage Size
            </span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
              <Database size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {formatBytes(summary.totalStorageBytes)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              No of Items in Bucket
            </span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 flex items-center justify-center">
              <Files size={16} />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {summary.totalItems}
          </p>
        </div>
      </div>

      {/* List Bucket Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              List Bucket
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
              {filteredBuckets.length}
            </span>
          </div>

          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search bucket name..."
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
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 size={16} className="animate-spin text-emerald-600" />
            Loading R2 buckets...
          </div>
        ) : filteredBuckets.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            No public R2 buckets found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4 w-14">S.NO</th>
                  <th className="py-3 px-4">Bucket Name</th>
                  <th className="py-3 px-4">Bucket Type</th>
                  <th className="py-3 px-4">Bucket Storage Size</th>
                  <th className="py-3 px-4">No of Items in Bucket</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {paginatedBuckets.map((b, idx) => {
                  const serialNo = (safePage - 1) * pageSize + idx + 1;
                  return (
                    <tr key={b.bucket} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="py-3 px-4 text-slate-500 dark:text-slate-400 font-medium">
                        {serialNo}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900 dark:text-slate-100">
                        {b.bucket}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            b.isPrivate
                              ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                          }`}
                        >
                          {b.isPrivate ? <Lock size={11} /> : <Globe size={11} />}
                          {b.bucketType || (b.isPrivate ? "Private" : "Public")}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap">
                        {formatBytes(b.totalSizeBytes)}
                      </td>
                      <td className="py-3 px-4 text-slate-700 dark:text-slate-200 font-semibold">
                        {b.itemCount}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {b.isPrivate ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px] font-medium">
                            <Lock size={11} />
                            Protected
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenBucket(b.bucket)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-[11px] font-semibold transition-colors"
                          >
                            <FolderOpen size={12} />
                            Open Bucket
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredBuckets.length > 0 && (
          <div className="border-t border-slate-100 dark:border-slate-800 px-5 py-3">
            <Pagination
              currentPage={safePage}
              totalItems={filteredBuckets.length}
              pageSize={pageSize}
              onPageChange={(nextPage) => setPage(nextPage)}
              onPageSizeChange={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
              itemLabel="buckets"
            />
          </div>
        )}
      </div>
    </div>
  );
}
