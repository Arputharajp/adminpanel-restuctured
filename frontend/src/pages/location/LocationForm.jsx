import { useState, useEffect } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { ArrowLeft, Save, RefreshCw, AlertCircle, Plus, X } from "lucide-react";
import locationService from "../../services/locationService";
import locationTypeService from "../../services/locationTypeService";

const inputClass =
    "w-full rounded-lg border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-green-600 focus:outline-none focus:ring-2 focus:ring-green-600/15 transition";
const labelClass =
    "block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5";

function Section({ number, title, description, children }) {
    return (
        <section className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
            <div className="border-b border-gray-100 px-5 py-4 sm:px-6 bg-gray-50/50">
                <div className="flex items-start gap-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-green-50 text-xs font-bold text-green-800 border border-green-200">
                        {number}
                    </div>
                    <div>
                        <h2 className="text-sm font-bold text-gray-900 uppercase tracking-wider">
                            {title}
                        </h2>
                        <p className="mt-0.5 text-xs text-gray-500">{description}</p>
                    </div>
                </div>
            </div>
            <div className="space-y-5 p-5 sm:p-6">{children}</div>
        </section>
    );
}

export default function LocationForm() {
    const navigate = useNavigate();
    const { id } = useParams();
    const locationRoute = useLocation();
    const isEdit = Boolean(id);

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [locationTypes, setLocationTypes] = useState([]);
    const [formData, setFormData] = useState({
        name: "",
        location_type_id: "",
        description: "",
        status: "active"
    });

    useEffect(() => {
        const loadTypes = async () => {
            const res = await locationTypeService.list({ all: "true" });
            const list = res?.data || res?.locationTypes || [];
            if (Array.isArray(list)) setLocationTypes(list);
        };
        loadTypes();
    }, []);

    useEffect(() => {
        if (!isEdit) return;
        const prefill = locationRoute.state?.row;
        if (prefill) {
            setFormData({
                name: prefill.name || "",
                location_type_id: String(prefill.location_type_id ?? prefill.locationTypeId ?? ""),
                description: prefill.description || "",
                status: prefill.status || "active"
            });
            return;
        }
        const fetchLocation = async () => {
            try {
                setLoading(true);
                const res = await locationService.list({ all: "true" });
                const list = res?.data || res?.locations || [];
                const found = Array.isArray(list) ? list.find((r) => String(r.id) === String(id)) : null;
                if (found) {
                    setFormData({
                        name: found.name || "",
                        location_type_id: String(found.location_type_id ?? found.locationTypeId ?? ""),
                        description: found.description || "",
                        status: found.status || "active"
                    });
                } else {
                    setError("Unable to load location details.");
                }
            } catch (err) {
                setError(err?.message || "Unable to load location details.");
            } finally {
                setLoading(false);
            }
        };
        fetchLocation();
    }, [id, isEdit, locationRoute.state]);

    const handleSubmit = async (e) => {
        if (e) e.preventDefault();
        if (!formData.name.trim()) {
            setError("Location name is required.");
            window.scrollTo({ top: 0, behavior: "smooth" });
            return;
        }
        try {
            setSaving(true);
            setError("");
            const typeId = formData.location_type_id ? Number(formData.location_type_id) : null;
            const payload = {
                name: formData.name.trim(),
                location_type_id: typeId,
                locationTypeId: typeId,
                description: formData.description.trim() || null,
                status: formData.status
            };
            const res = isEdit
                ? await locationService.update(id, payload)
                : await locationService.create(payload);

            if (res?.status >= 400 || res?.success === false) {
                setError(res?.message || "Failed to save location.");
                window.scrollTo({ top: 0, behavior: "smooth" });
                return;
            }
            navigate("/locations", {
                state: { notice: res?.message || `Location ${isEdit ? "updated" : "created"} successfully.` }
            });
        } catch (err) {
            setError(err?.message || "Failed to save location.");
            window.scrollTo({ top: 0, behavior: "smooth" });
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50/60 pb-20">
            {/* TOP HEADER */}
            <div className="bg-white border-b border-gray-200">
                <div className="w-full px-2 sm:px-3 py-4">
                    <button
                        type="button"
                        onClick={() => navigate("/locations")}
                        className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-green-700 transition"
                    >
                        <ArrowLeft size={15} />
                        <span>Back to Locations</span>
                    </button>

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2.5">
                                <h1 className="text-xl font-bold text-gray-900 tracking-tight sm:text-2xl">
                                    {isEdit ? "Edit Location" : "Add New Location"}
                                </h1>
                                <span className="inline-flex rounded-md border border-green-200 bg-green-50 px-2.5 py-0.5 text-[11px] font-bold text-green-800">
                                    {isEdit ? "Editing Mode" : "New Location"}
                                </span>
                            </div>
                            <p className="mt-1 text-xs text-gray-500">
                                Location details will be recorded in Database.
                            </p>
                        </div>

                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => navigate("/locations")}
                                className="px-4 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleSubmit}
                                disabled={saving || loading}
                                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-green-700 rounded-lg hover:bg-green-800 transition shadow-sm disabled:opacity-50"
                            >
                                {saving ? (
                                    <>
                                        <RefreshCw size={14} className="animate-spin" />
                                        <span>Saving...</span>
                                    </>
                                ) : (
                                    <>
                                        <Save size={14} />
                                        <span>{isEdit ? "Update Location" : "Save Location"}</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div className="mt-4 flex items-center justify-between p-3.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg">
                            <div className="flex items-center gap-2 font-medium">
                                <AlertCircle size={16} className="text-rose-600 shrink-0" />
                                <span>{error}</span>
                            </div>
                            <button type="button" onClick={() => setError("")} className="text-rose-600 hover:text-rose-800">
                                <X size={14} />
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* MAIN FORM BODY */}
            <div className="w-full px-2 sm:px-3 pt-6">
                {loading ? (
                    <div className="rounded-xl border border-gray-200 bg-white p-10 text-center text-xs text-gray-400">
                        Loading location...
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} noValidate className="space-y-6">
                        <Section
                            number="1"
                            title="Basic Information"
                            description="Enter the location name, location type assignment, status, and description."
                        >
                            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                                <div>
                                    <label className={labelClass}>
                                        Location Name <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="e.g. Main Warehouse, Chennai Hub"
                                        className={inputClass}
                                    />
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-1.5">
                                        <label className="text-xs font-semibold uppercase tracking-wider text-gray-500">
                                            Location Type
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => navigate("/location-types/add")}
                                            className="text-xs font-semibold text-green-700 hover:underline inline-flex items-center gap-1"
                                        >
                                            <Plus size={12} /> Add Location Type
                                        </button>
                                    </div>
                                    <select
                                        value={formData.location_type_id}
                                        onChange={(e) => setFormData({ ...formData, location_type_id: e.target.value })}
                                        className={inputClass}
                                    >
                                        <option value="">-- Select Location Type --</option>
                                        {locationTypes.map((lt) => (
                                            <option key={lt.id} value={lt.id}>{lt.name}</option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                                <div>
                                    <label className={labelClass}>Status</label>
                                    <select
                                        value={formData.status}
                                        onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                        className={inputClass}
                                    >
                                        <option value="active">Active</option>
                                        <option value="inactive">Inactive</option>
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label className={labelClass}>Description</label>
                                <textarea
                                    rows={4}
                                    value={formData.description}
                                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                    placeholder="Describe location address, capacity, or notes..."
                                    className={inputClass}
                                />
                            </div>
                        </Section>
                    </form>
                )}
            </div>
        </div>
    );
}
