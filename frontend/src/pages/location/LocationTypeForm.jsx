import { useState, useEffect } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { Tag, ArrowLeft, Save, AlertCircle } from "lucide-react";
import locationTypeService from "../../services/locationTypeService";

export default function LocationTypeForm() {
    const navigate = useNavigate();
    const { id } = useParams();
    const locationRoute = useLocation();
    const isEdit = Boolean(id);

    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [formData, setFormData] = useState({
        name: "",
        description: "",
        status: "active"
    });

    useEffect(() => {
        if (!isEdit) return;
        const prefill = locationRoute.state?.row;
        if (prefill) {
            setFormData({
                name: prefill.name || "",
                description: prefill.description || "",
                status: prefill.status || "active"
            });
            return;
        }
        const fetchLocationType = async () => {
            try {
                setLoading(true);
                const res = await locationTypeService.list({ all: "true" });
                const list = res?.data || res?.locationTypes || [];
                const found = Array.isArray(list) ? list.find((r) => String(r.id) === String(id)) : null;
                if (found) {
                    setFormData({
                        name: found.name || "",
                        description: found.description || "",
                        status: found.status || "active"
                    });
                } else {
                    setError("Unable to load location type details.");
                }
            } catch (err) {
                setError(err?.message || "Unable to load location type details.");
            } finally {
                setLoading(false);
            }
        };
        fetchLocationType();
    }, [id, isEdit, locationRoute.state]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.name.trim()) {
            setError("Location type name is required.");
            return;
        }
        try {
            setSaving(true);
            setError("");
            const payload = {
                name: formData.name.trim(),
                description: formData.description.trim() || null,
                status: formData.status
            };
            const res = isEdit
                ? await locationTypeService.update(id, payload)
                : await locationTypeService.create(payload);

            if (res?.status >= 400 || res?.success === false) {
                setError(res?.message || "Failed to save location type.");
                return;
            }
            navigate("/location-types", {
                state: { notice: res?.message || `Location type ${isEdit ? "updated" : "created"} successfully.` }
            });
        } catch (err) {
            setError(err?.message || "Failed to save location type.");
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6 p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto">
            <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
                        <Tag size={22} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                            {isEdit ? "Edit Location Type" : "Add Location Type"}
                        </h1>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {isEdit ? "Update location type details" : "Create a new location type"}
                        </p>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => navigate("/location-types")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                    <ArrowLeft size={14} />
                    <span>Back</span>
                </button>
            </div>

            {error && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                    <AlertCircle size={16} />
                    <span>{error}</span>
                </div>
            )}

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                {loading ? (
                    <div className="py-10 text-center text-xs text-slate-400">Loading location type...</div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-5">
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                Location Type Name <span className="text-rose-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="e.g. Warehouse, Branch, Store"
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                                required
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                Description
                            </label>
                            <textarea
                                rows={4}
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                placeholder="Optional description..."
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                Status
                            </label>
                            <select
                                value={formData.status}
                                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                            >
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>

                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => navigate("/location-types")}
                                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
                            >
                                <Save size={14} />
                                <span>{saving ? "Saving..." : isEdit ? "Update Location Type" : "Create Location Type"}</span>
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
