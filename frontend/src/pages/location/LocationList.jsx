import { useState, useEffect, useCallback, useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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
import locationService from "../../services/locationService";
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

export default function LocationList({ defaultTab = "locations" }) {
    const navigate = useNavigate();
    const locationRoute = useLocation();

    const activeTab = useMemo(() => {
        const path = locationRoute.pathname.toLowerCase();
        const searchParams = new URLSearchParams(locationRoute.search);
        const tabParam = searchParams.get("tab");
        if (tabParam === "location-types" || path.includes("/location-types")) return "location-types";
        if (tabParam === "locations" || path.includes("/locations")) return "locations";
        return defaultTab;
    }, [locationRoute.pathname, locationRoute.search, defaultTab]);

    const switchTab = (nextTab) => {
        if (nextTab === "location-types") navigate("/location-types");
        else navigate("/locations");
    };

    const [notice, setNotice] = useState(locationRoute.state?.notice || "");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    // Location Types state (shared for dropdowns & Tab 2)
    const [allLocationTypes, setAllLocationTypes] = useState([]);
    const [locationTypes, setLocationTypes] = useState([]);
    const [ltTotal, setLtTotal] = useState(0);
    const [ltLoading, setLtLoading] = useState(false);
    const [ltSearch, setLtSearch] = useState("");
    const [ltStatusFilter, setLtStatusFilter] = useState("all");
    const [ltPage, setLtPage] = useState(1);
    const [ltPageSize, setLtPageSize] = useState(10);

    // Locations state (Tab 1)
    const [locations, setLocations] = useState([]);
    const [locTotal, setLocTotal] = useState(0);
    const [locLoading, setLocLoading] = useState(false);
    const [locSearch, setLocSearch] = useState("");
    const [locTypeFilter, setLocTypeFilter] = useState("all");
    const [locStatusFilter, setLocStatusFilter] = useState("all");
    const [locPage, setLocPage] = useState(1);
    const [locPageSize, setLocPageSize] = useState(10);

    const [viewRow, setViewRow] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'location' | 'locationType', row }

    const loadAllLocationTypes = useCallback(async () => {
        const res = await locationTypeService.list({ all: "true" });
        const list = res?.data || res?.locationTypes || [];
        if (Array.isArray(list)) setAllLocationTypes(list);
    }, []);

    const loadLocations = useCallback(async () => {
        try {
            setLocLoading(true);
            setError("");
            const params = {
                page: locPage,
                pageSize: locPageSize,
                limit: locPageSize,
                ...(locSearch.trim() ? { search: locSearch.trim() } : {}),
                ...(locTypeFilter !== "all" ? { location_type_id: locTypeFilter, locationTypeId: locTypeFilter } : {}),
                ...(locStatusFilter !== "all" ? { status: locStatusFilter } : {})
            };
            const res = await locationService.list(params);
            if (res?.status >= 400 || res?.success === false) {
                setError(res?.message || "Failed to load locations.");
                setLocations([]);
                setLocTotal(0);
                return;
            }
            const list = res?.data || res?.locations || [];
            setLocations(Array.isArray(list) ? list : []);
            setLocTotal(res?.total ?? res?.pagination?.total ?? list.length);
        } catch (err) {
            setError(err?.message || "Unable to fetch locations.");
            setLocations([]);
        } finally {
            setLocLoading(false);
        }
    }, [locPage, locPageSize, locSearch, locTypeFilter, locStatusFilter]);

    const loadLocationTypes = useCallback(async () => {
        try {
            setLtLoading(true);
            setError("");
            const params = {
                page: ltPage,
                pageSize: ltPageSize,
                limit: ltPageSize,
                ...(ltSearch.trim() ? { search: ltSearch.trim() } : {}),
                ...(ltStatusFilter !== "all" ? { status: ltStatusFilter } : {})
            };
            const res = await locationTypeService.list(params);
            if (res?.status >= 400 || res?.success === false) {
                setError(res?.message || "Failed to load location types.");
                setLocationTypes([]);
                setLtTotal(0);
                return;
            }
            const list = res?.data || res?.locationTypes || [];
            setLocationTypes(Array.isArray(list) ? list : []);
            setLtTotal(res?.total ?? res?.pagination?.total ?? list.length);
        } catch (err) {
            setError(err?.message || "Unable to fetch location types.");
            setLocationTypes([]);
        } finally {
            setLtLoading(false);
        }
    }, [ltPage, ltPageSize, ltSearch, ltStatusFilter]);

    useEffect(() => {
        loadAllLocationTypes();
    }, [loadAllLocationTypes]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (activeTab === "locations") loadLocations();
            else loadLocationTypes();
        }, 250);
        return () => clearTimeout(timer);
    }, [activeTab, loadLocations, loadLocationTypes]);

    const ltMap = useMemo(() => {
        const m = new Map();
        allLocationTypes.forEach((lt) => m.set(String(lt.id), lt.name));
        return m;
    }, [allLocationTypes]);

    const resolveLocationTypeName = (row) =>
        row.location_type_name ||
        row.locationTypeName ||
        row.locationType?.name ||
        ltMap.get(String(row.location_type_id ?? row.locationTypeId ?? "")) ||
        "—";

    // Location & Location Type Navigation
    const openAddLocation = () => navigate("/locations/add");
    const openEditLocation = (row) => navigate(`/locations/edit/${row.id}`, { state: { row } });
    const openAddLocationType = () => navigate("/location-types/add");
    const openEditLocationType = (row) => navigate(`/location-types/edit/${row.id}`, { state: { row } });

    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        try {
            setSubmitting(true);
            const res = deleteTarget.type === "location"
                ? await locationService.delete(deleteTarget.row.id)
                : await locationTypeService.delete(deleteTarget.row.id);

            if (res?.status >= 400 || res?.success === false) {
                setError(res?.message || "Failed to delete record.");
                return;
            }
            setNotice(res?.message || "Deleted successfully.");
            setTimeout(() => setNotice(""), 4000);
            setDeleteTarget(null);
            if (deleteTarget.type === "location") {
                loadLocations();
            } else {
                loadLocationTypes();
                loadAllLocationTypes();
            }
        } catch (err) {
            setError(err?.message || "Failed to delete record.");
        } finally {
            setSubmitting(false);
        }
    };

    const toggleStatus = async (type, row) => {
        const nextStatus = row.status === "active" ? "inactive" : "active";
        const res = type === "location"
            ? await locationService.update(row.id, { status: nextStatus })
            : await locationTypeService.update(row.id, { status: nextStatus });

        if (res?.status >= 400 || res?.success === false) {
            setError(res?.message || "Failed to update status.");
            return;
        }
        if (type === "location") loadLocations();
        else {
            loadLocationTypes();
            loadAllLocationTypes();
        }
    };

    const locationExcelColumns = useMemo(() => [
        { header: "S.No", key: "sno" },
        { header: "Location Name", key: "name" },
        { header: "Location Type", accessor: (r) => resolveLocationTypeName(r) },
        { header: "Description", key: "description" },
        { header: "Status", key: "status" },
        { header: "Created Date", accessor: (r) => formatDate(r.created_date_time || r.created_at || r.createdAt || r.createdDate) }
    ], [ltMap]);

    const locationTypeExcelColumns = useMemo(() => [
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
                        {activeTab === "locations" ? <MapPin size={22} /> : <Tag size={22} />}
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                            {activeTab === "locations" ? "Locations" : "Location Types"}
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Manage locations and location types
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    <button
                        type="button"
                        onClick={() => (activeTab === "locations" ? loadLocations() : loadLocationTypes())}
                        disabled={locLoading || ltLoading}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                        <RefreshCw size={14} className={(locLoading || ltLoading) ? "animate-spin" : ""} />
                        <span>Refresh</span>
                    </button>

                    <ExcelExport
                        type={activeTab === "locations" ? "Locations" : "Location Types"}
                        fileName={activeTab === "locations" ? "LOCATIONS_REPORT" : "LOCATION_TYPES_REPORT"}
                        data={activeTab === "locations" ? locations : locationTypes}
                        columns={activeTab === "locations" ? locationExcelColumns : locationTypeExcelColumns}
                        fetchData={async () => {
                            if (activeTab === "locations") {
                                const res = await locationService.list({
                                    all: "true",
                                    ...(locSearch.trim() ? { search: locSearch.trim() } : {}),
                                    ...(locTypeFilter !== "all" ? { location_type_id: locTypeFilter, locationTypeId: locTypeFilter } : {}),
                                    ...(locStatusFilter !== "all" ? { status: locStatusFilter } : {})
                                });
                                return res?.data || res?.locations || locations;
                            }
                            const res = await locationTypeService.list({
                                all: "true",
                                ...(ltSearch.trim() ? { search: ltSearch.trim() } : {}),
                                ...(ltStatusFilter !== "all" ? { status: ltStatusFilter } : {})
                            });
                            return res?.data || res?.locationTypes || locationTypes;
                        }}
                    />

                    <button
                        type="button"
                        onClick={() => (activeTab === "locations" ? openAddLocation() : openAddLocationType())}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700"
                    >
                        <Plus size={15} />
                        <span>{activeTab === "locations" ? "Add Location" : "Add Location Type"}</span>
                    </button>
                </div>
            </div>

            {/* Tabs (mirrors ProductList Products / Categories layout) */}
            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800">
                <button
                    type="button"
                    onClick={() => switchTab("locations")}
                    className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                        activeTab === "locations"
                            ? "border-emerald-600 text-emerald-600 dark:text-emerald-400"
                            : "border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400"
                    }`}
                >
                    <MapPin size={15} />
                    <span>Locations</span>
                </button>
                <button
                    type="button"
                    onClick={() => switchTab("location-types")}
                    className={`inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                        activeTab === "location-types"
                            ? "border-emerald-600 text-emerald-600 dark:text-emerald-400"
                            : "border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400"
                    }`}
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

            {activeTab === "locations" ? (
                <>
                    {/* Locations Filters */}
                    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
                        <div className="relative flex-1 max-w-md">
                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={locSearch}
                                onChange={(e) => { setLocSearch(e.target.value); setLocPage(1); }}
                                placeholder="Search locations..."
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                            />
                            {locSearch && (
                                <button
                                    type="button"
                                    onClick={() => { setLocSearch(""); setLocPage(1); }}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <div className="flex items-center gap-2">
                                <label className="text-[11px] font-semibold uppercase text-slate-400">Type:</label>
                                <select
                                    value={locTypeFilter}
                                    onChange={(e) => { setLocTypeFilter(e.target.value); setLocPage(1); }}
                                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                >
                                    <option value="all">All Location Types</option>
                                    {allLocationTypes.map((lt) => (
                                        <option key={lt.id} value={lt.id}>{lt.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="flex items-center gap-2">
                                <label className="text-[11px] font-semibold uppercase text-slate-400">Status:</label>
                                <select
                                    value={locStatusFilter}
                                    onChange={(e) => { setLocStatusFilter(e.target.value); setLocPage(1); }}
                                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                >
                                    <option value="all">All Status</option>
                                    <option value="active">Active</option>
                                    <option value="inactive">Inactive</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Locations Table */}
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead className="border-b border-slate-200 bg-slate-50/80 uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                                    <tr>
                                        <th className="py-3 px-4 text-center w-14">S.No</th>
                                        <th className="py-3 px-4">Location Name</th>
                                        <th className="py-3 px-4">Location Type</th>
                                        <th className="py-3 px-4">Description</th>
                                        <th className="py-3 px-4 text-center">Status</th>
                                        <th className="py-3 px-4">Created Date</th>
                                        <th className="py-3 px-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {locLoading ? (
                                        <tr>
                                            <td colSpan={7} className="py-12 text-center text-slate-400">
                                                Loading locations...
                                            </td>
                                        </tr>
                                    ) : locations.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="py-12 text-center text-slate-400">
                                                No locations found.
                                            </td>
                                        </tr>
                                    ) : (
                                        locations.map((row, idx) => (
                                            <tr key={row.id || idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                                <td className="py-3 px-4 text-center font-medium text-slate-500">
                                                    {(locPage - 1) * locPageSize + idx + 1}
                                                </td>
                                                <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-100">
                                                    {row.name}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                        {resolveLocationTypeName(row)}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4 text-slate-600 dark:text-slate-300 max-w-md truncate">
                                                    {row.description || "—"}
                                                </td>
                                                <td className="py-3 px-4 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => toggleStatus("location", row)}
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
                                                            onClick={() => setViewRow({ kind: "location", row })}
                                                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                                                            title="View"
                                                        >
                                                            <Eye size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditLocation(row)}
                                                            className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                                                            title="Edit"
                                                        >
                                                            <Pencil size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleteTarget({ type: "location", row })}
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

                        {locTotal > 0 && (
                            <div className="border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                                <Pagination
                                    currentPage={locPage}
                                    totalPages={Math.max(1, Math.ceil(locTotal / locPageSize))}
                                    totalItems={locTotal}
                                    pageSize={locPageSize}
                                    onPageChange={setLocPage}
                                    onPageSizeChange={(size) => { setLocPageSize(size); setLocPage(1); }}
                                />
                            </div>
                        )}
                    </div>
                </>
            ) : (
                <>
                    {/* Location Types Filters */}
                    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900">
                        <div className="relative flex-1 max-w-md">
                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input
                                type="text"
                                value={ltSearch}
                                onChange={(e) => { setLtSearch(e.target.value); setLtPage(1); }}
                                placeholder="Search location types..."
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-xs text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                            />
                            {ltSearch && (
                                <button
                                    type="button"
                                    onClick={() => { setLtSearch(""); setLtPage(1); }}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                                >
                                    <X size={14} />
                                </button>
                            )}
                        </div>

                        <div className="flex items-center gap-2">
                            <label className="text-[11px] font-semibold uppercase text-slate-400">Status:</label>
                            <select
                                value={ltStatusFilter}
                                onChange={(e) => { setLtStatusFilter(e.target.value); setLtPage(1); }}
                                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                            >
                                <option value="all">All Status</option>
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>
                    </div>

                    {/* Location Types Table */}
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
                                    {ltLoading ? (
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
                                                    {(ltPage - 1) * ltPageSize + idx + 1}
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
                                                        onClick={() => toggleStatus("locationType", row)}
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
                                                            onClick={() => setViewRow({ kind: "locationType", row })}
                                                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                                                            title="View"
                                                        >
                                                            <Eye size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditLocationType(row)}
                                                            className="rounded-lg p-1.5 text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                                                            title="Edit"
                                                        >
                                                            <Pencil size={14} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleteTarget({ type: "locationType", row })}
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

                        {ltTotal > 0 && (
                            <div className="border-t border-slate-100 px-4 py-3 dark:border-slate-800">
                                <Pagination
                                    currentPage={ltPage}
                                    totalPages={Math.max(1, Math.ceil(ltTotal / ltPageSize))}
                                    totalItems={ltTotal}
                                    pageSize={ltPageSize}
                                    onPageChange={setLtPage}
                                    onPageSizeChange={(size) => { setLtPageSize(size); setLtPage(1); }}
                                />
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* View Modal */}
            {viewRow && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-4 flex items-center justify-between">
                            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                                {viewRow.kind === "location" ? "Location Details" : "Location Type Details"}
                            </h3>
                            <button type="button" onClick={() => setViewRow(null)} className="text-slate-400 hover:text-slate-600">
                                <X size={18} />
                            </button>
                        </div>
                        <div className="space-y-3 text-xs">
                            <div>
                                <span className="text-slate-400">Name:</span>
                                <p className="font-semibold text-slate-800 dark:text-slate-100">{viewRow.row.name}</p>
                            </div>
                            {viewRow.kind === "location" && (
                                <div>
                                    <span className="text-slate-400">Location Type:</span>
                                    <p className="font-semibold">{resolveLocationTypeName(viewRow.row)}</p>
                                </div>
                            )}
                            <div>
                                <span className="text-slate-400">Description:</span>
                                <p className="text-slate-700 dark:text-slate-300">{viewRow.row.description || "—"}</p>
                            </div>
                            <div>
                                <span className="text-slate-400">Status:</span>
                                <p className="capitalize font-semibold">{viewRow.row.status || "active"}</p>
                            </div>
                            <div>
                                <span className="text-slate-400">Created Date:</span>
                                <p>{formatDate(viewRow.row.created_date_time || viewRow.row.created_at || viewRow.row.createdAt || viewRow.row.createdDate)}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Confirmation Modal */}
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
                    <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
                        <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                            Delete {deleteTarget.type === "location" ? "Location" : "Location Type"}
                        </h3>
                        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                            Are you sure you want to delete <span className="font-semibold">{deleteTarget.row.name}</span>?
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
                                onClick={handleConfirmDelete}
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
