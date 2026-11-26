
import { useEffect, useRef, useState } from "react";
import { Paperclip, FileText, Send, X, Loader2, Mail, AlertCircle, CheckCircle2 } from "lucide-react";
import { API_BASE_URL } from "../../services/api";

const API_URL = API_BASE_URL;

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
    const [attachments, setAttachments] = useState([]);


    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));

        setError("");
        setSuccess("");
    };

    const handleAttachmentChange = (e) => {
    const files = Array.from(e.target.files || []);

    const MAX_FILES = 5;
    const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB each
    const MAX_TOTAL_SIZE = 20 * 1024 * 1024; // 20 MB total

    if (files.length > MAX_FILES) {
        setError("You can upload a maximum of 5 files.");
        e.target.value = "";
        return;
    }

    if (files.some((file) => file.size > MAX_FILE_SIZE)) {
        setError("Each attachment must be 10 MB or smaller.");
        e.target.value = "";
        return;
    }

    const totalSize = files.reduce(
        (total, file) => total + file.size,
        0
    );

    if (totalSize > MAX_TOTAL_SIZE) {
        setError("Total attachment size cannot exceed 20 MB.");
        e.target.value = "";
        return;
    }

    setAttachments(files);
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

        const token = sessionStorage.getItem("token") || localStorage.getItem("token");

        const data = new FormData();

        data.append("to", formData.to.trim());
        data.append("cc", formData.cc.trim());
        data.append("subject", formData.subject.trim());
        data.append("message", formData.message);
        data.append("moduleName", moduleName);
        data.append("enquiryId", String(enquiryId));

        attachments.forEach((file) => {
            data.append("attachments", file);
        });

        const response = await fetch(
            `${API_URL}/email/send`,
            {
                method: "POST",
                headers: {
                    ...(token
                        ? { Authorization: `Bearer ${token}` }
                        : {}),
                },
                body: data,
            }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Failed to send email."
            );
        }

        setSuccess(
            `Email sent successfully! ${
                result.attachmentCount
                    ? `${result.attachmentCount} attachment(s) sent.`
                    : "No attachments."
            }`
        );

        setAttachments([]);

        closeTimerRef.current = setTimeout(() => {
            onClose?.();
        }, 1500);
    } catch (err) {
        setError(err.message || "Unable to send email.");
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

                        {/* Attachments */}
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                                Attachments
                            </label>

                            <label
                                htmlFor="send-mail-attachments"
                                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/50 text-slate-700 hover:text-emerald-700 text-xs font-medium cursor-pointer transition dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300 dark:hover:border-emerald-500"
                            >
                                <Paperclip size={15} />
                                <span>Upload Files</span>
                            </label>

                            <input
                                id="send-mail-attachments"
                                type="file"
                                multiple
                                hidden
                                onChange={handleAttachmentChange}
                                disabled={loading}
                            />

                            <span className="ml-3 text-[11px] text-slate-400">
                                Maximum 5 files, 10 MB per file.
                            </span>

                            {attachments.length > 0 && (
                                <div className="mt-3 space-y-1.5">
                                    {attachments.map((file, index) => (
                                        <div
                                            className="flex items-center justify-between px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-200"
                                            key={`${file.name}-${index}`}
                                        >
                                            <div className="flex items-center gap-2 truncate">
                                                <FileText size={14} className="text-emerald-600 shrink-0" />
                                                <span className="truncate">
                                                    {file.name} ({(file.size / 1024).toFixed(1)} KB)
                                                </span>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setAttachments((prev) =>
                                                        prev.filter((_, i) => i !== index)
                                                    );
                                                    setError("");
                                                }}
                                                disabled={loading}
                                                aria-label={`Remove ${file.name}`}
                                                className="text-slate-400 hover:text-rose-600 transition"
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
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