import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
    MapPin,
    Tag,
    Plus,
    Search,
    X,
    Pencil,
    Trash2,
    Eye,
    CheckCircle2,
    XCircle,
    AlertCircle,
    RefreshCw
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import locationTypeService from "../../services/locationTypeService";

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
    } catch {
        return dateStr;
    }
};

export default function LocationTypeList() {
    const navigate = useNavigate();
    const locationRoute = useLocation();

    const [locationTypes, setLocationTypes] = useState([]);
    const [totalItems, setTotalItems] = useState(0);
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const [notice, setNotice] = useState(locationRoute.state?.notice || "");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const [viewRow, setViewRow] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const loadLocationTypes = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const params = {
                page,
                pageSize,
                limit: pageSize,
                ...(search.trim() ? { search: search.trim() } : {}),
                ...(statusFilter !== "all" ? { status: statusFilter } : {})
            };
            const res = await locationTypeService.list(params);
            if (res?.status >= 400 || res?.success === false) {
                setError(res?.message || "Failed to load location types.");
                setLocationTypes([]);
                setTotalItems(0);
                return;
            }
            const list = res?.data || res?.locationTypes || [];
            setLocationTypes(Array.isArray(list) ? list : []);
            setTotalItems(res?.total ?? res?.pagination?.total ?? list.length);
        } catch (err) {
            setError(err?.message || "Unable to fetch location types.");
            setLocationTypes([]);
        } finally {
            setLoading(false);
        }
    }, [page, pageSize, search, statusFilter]);

    useEffect(() => {
        const timer = setTimeout(() => {
            loadLocationTypes();
        }, 250);
        return () => clearTimeout(timer);
    }, [loadLocationTypes]);

    const handleToggleStatus = async (row) => {
        const nextStatus = row.status === "active" ? "inactive" : "active";
        const res = await locationTypeService.update(row.id, { status: nextStatus });
        if (res?.status >= 400 || res?.success === false) {
            setError(res?.message || "Failed to update status.");
            return;
        }
        loadLocationTypes();
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        try {
            setSubmitting(true);
            const res = await locationTypeService.delete(deleteTarget.id);
            if (res?.status >= 400 || res?.success === false) {
                setError(res?.message || "Failed to delete location type.");
                return;
            }
            setNotice(res?.message || "Location type deleted successfully.");
            setTimeout(() => setNotice(""), 4000);
            setDeleteTarget(null);
            loadLocationTypes();
        } catch (err) {
            setError(err?.message || "Failed to delete location type.");
        } finally {
            setSubmitting(false);
        }
    };

    const excelColumns = useMemo(() => [
        { header: "S.No", key: "sno" },
        { header: "Location Type Name", key: "name" },
        { header: "Description", key: "description" },
        { header: "Status", key: "status" },
        { header: "Created Date", accessor: (r) => formatDate(r.created_date_time || r.created_at || r.createdAt || r.createdDate) }
    ], []);

    return (
        <div className="space-y-6 p-4 sm:p-6 lg:p-8">
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
                        <Tag size={22} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                            Location Types
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Manage location type classifications
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={loadLocationTypes}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                        <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                        <span>Refresh</span>
                    </button>

                    <ExcelExport
                        type="Location Types"
                        fileName="LOCATION_TYPES_REPORT"
                        data={locationTypes}
                        columns={excelColumns}
                        fetchData={async () => {
                            const res = await locationTypeService.list({
                                all: "true",
                                ...(search.trim() ? { search: search.trim() } : {}),
                                ...(statusFilter !== "all" ? { status: statusFilter } : {})
                            });
                            return res?.data || res?.locationTypes || locationTypes;
                        }}
                    />

                    <button
                        type="button"
                        onClick={() => navigate("/location-types/add")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                    >
                        <Plus size={15} />
                        <span>Add Location Type</span>
                    </button>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
                <button
                    type="button"
                    onClick={() => navigate("/locations")}
                    className="inline-flex items-center gap-2 border-b-2 border-transparent px-4 py-2.5 text-xs font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 transition"
                >
                    <MapPin size={15} />
                    <span>Locations</span>
                </button>
                <button
                    type="button"
                    onClick={() => navigate("/location-types")}
                    className="inline-flex items-center gap-2 border-b-2 border-emerald-600 px-4 py-2.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 transition"
                >
                    <Tag size={15} />
                    <span>Location Types</span>
                </button>
            </div>

            {notice && (
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                    <div className="flex items-center gap-2">
                        <CheckCircle2 size={16} />
                        <span>{notice}</span>
                    </div>
                    <button type="button" onClick={() => setNotice("")}><X size={15} /></button>
                </div>
            )}

            {error && (
                <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                    <div className="flex items-center gap-2">
                        <AlertCircle size={16} />
                        <span>{error}</span>
                    </div>
                    <button type="button" onClick={() => setError("")}><X size={15} /></button>
                </div>
            )}

            {/* Filters */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
                <div className="relative flex-1 max-w-md">
                    <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                        placeholder="Search location types..."
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                    {search && (
                        <button
                            type="button"
                            onClick={() => { setSearch(""); setPage(1); }}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        >
                            <X size={14} />
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    <label className="text-[11px] font-semibold uppercase text-slate-400">Status:</label>
                    <select
                        value={statusFilter}
                        onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                        <option value="all">All Status</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                    </select>
                </div>
            </div>

            {/* Table */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50/80 uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                            <tr>
                                <th className="py-3 px-4 text-center w-14">S.No</th>
                                <th className="py-3 px-4">Location Type Name</th>
                                <th className="py-3 px-4">Description</th>
                                <th className="py-3 px-4 text-center">Status</th>
                                <th className="py-3 px-4">Created Date</th>
                                <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400">
                                        Loading location types...
                                    </td>
                                </tr>
                            ) : locationTypes.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-slate-400">
                                        No location types found.
                                    </td>
                                </tr>
                            ) : (
                                locationTypes.map((row, idx) => (
                                    <tr key={row.id || idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-3 px-4 text-center font-medium text-slate-500">
                                            {(page - 1) * pageSize + idx + 1}
                                        </td>
                                        <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-100">
                                            {row.name}
                                        </td>
                                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-md truncate">
                                            {row.description || "—"}
                                        </td>
                                        <td className="py-3 px-4 text-center">
                                            <button
                                                type="button"
                                                onClick={() => handleToggleStatus(row)}
                                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                                    row.status === "active"
                                                        ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                                                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                                                }`}
                                            >
                                                {row.status === "active" ? <CheckCircle2 size={12} /> : <XCircle size={12} />}
                                                <span className="capitalize">{row.status || "active"}</span>
                                            </button>
                                        </td>
                                        <td className="py-3 px-4 text-slate-500">
                                            {formatDate(row.created_date_time || row.created_at || row.createdAt || row.createdDate)}
                                        </td>
                                        <td className="py-3 px-4 text-right">
                                            <div className="inline-flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() => setViewRow(row)}
                                                    className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                                                    title="View"
                                                >
                                                    <Eye size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => navigate(`/location-types/edit/${row.id}`, { state: { row } })}
                                                    className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                                                    title="Edit"
                                                >
                                                    <Pencil size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteTarget(row)}
                                                    className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                                                    title="Delete"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {totalItems > 0 && (
                    <div className="border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                        <Pagination
                            currentPage={page}
                            totalPages={Math.max(1, Math.ceil(totalItems / pageSize))}
                            totalItems={totalItems}
                            pageSize={pageSize}
                            onPageChange={setPage}
                            onPageSizeChange={(size) => { setPageSize(size); setPage(1); }}
                        />
                    </div>
                )}
            </div>

            {/* View Modal */}
            {viewRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-4 flex items-center justify-between">
                            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Location Type Details</h3>
                            <button type="button" onClick={() => setViewRow(null)} className="text-slate-400 hover:text-slate-600">
                                <X size={18} />
                            </button>
                        </div>
                        <div className="space-y-3 text-xs">
                            <div>
                                <span className="text-slate-400">Name:</span>
                                <p className="font-semibold text-slate-800 dark:text-slate-100">{viewRow.name}</p>
                            </div>
                            <div>
                                <span className="text-slate-400">Description:</span>
                                <p className="text-slate-700 dark:text-slate-300">{viewRow.description || "—"}</p>
                            </div>
                            <div>
                                <span className="text-slate-400">Status:</span>
                                <p className="capitalize font-semibold">{viewRow.status || "active"}</p>
                            </div>
                            <div>
                                <span className="text-slate-400">Created Date:</span>
                                <p>{formatDate(viewRow.created_date_time || viewRow.created_at || viewRow.createdAt || viewRow.createdDate)}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Delete Location Type</h3>
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                            Are you sure you want to delete <span className="font-semibold">{deleteTarget.name}</span>?
                        </p>
                        <div className="mt-5 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeleteTarget(null)}
                                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={submitting}
                                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                                {submitting ? "Deleting..." : "Delete"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
