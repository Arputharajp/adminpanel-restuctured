
import { useEffect, useRef, useState } from "react";
import { Send, X, Loader2, Mail, AlertCircle, CheckCircle2 } from "lucide-react";
import axios from "axios";
import config from "../../config";

const buildConfigUrl = (endpoint) => {
    const base = String(config.apiUrl || "/api/").replace(/\/$/, "");
    const path = String(endpoint || "").replace(/^\/+/, "");
    return `${base}/${path}`;
};

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

const SendMail = ({
    recipientEmail = "",
    recipientName = "",
    enquiryId = null,
    moduleName = "Enquiry",
    onClose,
}) => {
    const getInitialFormData = () => {
        const type = moduleName === "Registration" ? "Reg" : "Enq";
        return {
            to: recipientEmail || "",
            cc: "herbs-greentry@gmail.com",
            subject: `Herbs-Green CRM - ${type} - #${enquiryId}`,
            message: recipientName
                ? `Dear ${recipientName},\n\n`
                : "Dear Sir/Madam,\n\n",
        };
    };

    const [formData, setFormData] = useState(getInitialFormData);
    const closeTimerRef = useRef(null);

    useEffect(() => {
        setFormData(getInitialFormData());
    }, [recipientEmail, recipientName, enquiryId, moduleName]);

    useEffect(() => {
        return () => {
            if (closeTimerRef.current) {
                clearTimeout(closeTimerRef.current);
            }
        };
    }, []);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");


    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));

        setError("");
        setSuccess("");
    };


const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!formData.to.trim()) {
        setError("Please enter the recipient email address.");
        return;
    }

    if (!formData.message.trim()) {
        setError("Message is required.");
        return;
    }

    if (!enquiryId) {
        setError("Enquiry ID is missing.");
        return;
    }

    try {
        setLoading(true);

        const payload = {
            to: formData.to.trim(),
            cc: formData.cc.trim(),
            subject: formData.subject.trim(),
            message: formData.message,
            moduleName,
            enquiryId: String(enquiryId),
        };

        const response = await axios.post(
            buildConfigUrl("/email/send"),
            payload,
            { headers: getAuthHeaders() }
        );

        const result = response.data;

        if (!result?.success) {
            throw new Error(
                result?.message || "Failed to send email."
            );
        }

        setSuccess("Email sent successfully!");

        closeTimerRef.current = setTimeout(() => {
            onClose?.();
        }, 1500);
    } catch (err) {
        setError(err.response?.data?.message || err.message || "Unable to send email.");
    } finally {
        setLoading(false);
    }
};



    return (
        <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm animate-fadeIn"
            onMouseDown={(e) => {
                if (e.target === e.currentTarget && !loading) {
                    onClose?.();
                }
            }}
        >
            <div
                className="relative w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp overflow-hidden max-h-[90vh] flex flex-col"
                role="dialog"
                aria-modal="true"
                aria-labelledby="send-mail-title"
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <Mail size={20} />
                        </div>
                        <div>
                            <h3 id="send-mail-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
                                Send Email
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                {moduleName} communication
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition"
                        onClick={onClose}
                        disabled={loading}
                        aria-label="Close"
                    >
                        <X size={18} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
                    <div className="flex-1 overflow-y-auto p-6 space-y-4 modal-scroll">

                        {/* To Email */}
                        <div>
                            <label htmlFor="send-mail-to" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                                To
                            </label>
                            <input
                                id="send-mail-to"
                                type="text"
                                name="to"
                                value={formData.to}
                                onChange={handleChange}
                                placeholder="Enter recipient email(s)"
                                required
                                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-100"
                            />
                            <p className="mt-1 text-[11px] text-slate-400">Separate multiple email addresses with commas.</p>
                        </div>

                        {/* CC Email */}
                        <div>
                            <label htmlFor="send-mail-cc" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                                CC
                            </label>
                            <input
                                id="send-mail-cc"
                                type="text"
                                name="cc"
                                value={formData.cc}
                                onChange={handleChange}
                                placeholder="herbs-green@gmail.com, another@example.com"
                                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-100"
                            />
                            <p className="mt-1 text-[11px] text-slate-400">You can add multiple CC addresses separated by commas.</p>
                        </div>

                        {/* Subject */}
                        <div>
                            <label htmlFor="send-mail-subject" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                                Subject
                            </label>
                            <input
                                id="send-mail-subject"
                                type="text"
                                name="subject"
                                value={formData.subject}
                                onChange={handleChange}
                                placeholder="Enter email subject"
                                maxLength={200}
                                required
                                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-100"
                            />
                        </div>

                        {/* Message */}
                        <div>
                            <label htmlFor="send-mail-message" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1">
                                Message
                            </label>
                            <textarea
                                id="send-mail-message"
                                name="message"
                                value={formData.message}
                                onChange={handleChange}
                                placeholder="Write your message..."
                                rows={6}
                                required
                                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-100"
                            />
                        </div>

                        {error && (
                            <div className="flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                                <AlertCircle size={15} className="shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}

                        {success && (
                            <div className="flex items-center gap-2 p-3 text-xs rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
                                <CheckCircle2 size={15} className="shrink-0" />
                                <span>{success}</span>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50/50 dark:bg-slate-900/50">
                        <button
                            type="button"
                            className="btn"
                            onClick={onClose}
                            disabled={loading}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            className="btn-primary"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <Loader2 size={16} className="animate-spin" />
                                    <span>Sending...</span>
                                </>
                            ) : (
                                <>
                                    <Send size={15} />
                                    <span>Send Email</span>
                                </>
                            )}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default SendMail;