import { useState } from "react";
import { KeyRound, Lock, AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import authService from "../services/authService";

const ChangePassword = () => {
    const [oldPassword, setOldPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [retypePassword, setRetypePassword] = useState("");

    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const handleSubmit = async (e) => {
        e.preventDefault();

        setMessage("");
        setError("");

        // Check empty fields
        if (!oldPassword || !newPassword || !retypePassword) {
            setError("Please fill all fields");
            return;
        }

        // Check password confirmation
        if (newPassword !== retypePassword) {
            setError("New password and retype password do not match");
            return;
        }

        try {
            setLoading(true);

            if (!authService.isAuthenticated()) {
                setError("You are not logged in");
                return;
            }

            const res = await authService.changePassword(oldPassword, newPassword);

            setMessage(res?.message || "Password changed successfully");

            // Clear fields
            setOldPassword("");
            setNewPassword("");
            setRetypePassword("");

            // Logout after 2 seconds
            setTimeout(() => {
                authService.logout();
                window.location.href = "/login";
            }, 2000);

        } catch (err) {
            console.error("Change password error:", err);
            setError(err?.response?.data?.message || "Unable to connect to the server");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900 transition-all">

                <div className="flex items-center gap-3.5 mb-6">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                        <KeyRound size={22} />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                            Change Password
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            Update your password to keep your account secure.
                        </p>
                    </div>
                </div>

                {error && (
                    <div className="mb-4 flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:border-rose-900 dark:text-rose-300">
                        <AlertCircle size={15} className="shrink-0" />
                        <span>{error}</span>
                    </div>
                )}

                {message && (
                    <div className="mb-4 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300">
                        <CheckCircle2 size={15} className="shrink-0" />
                        <span>{message}</span>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Old Password */}
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                            Old Password
                        </label>
                        <div className="relative flex items-center">
                            <span className="absolute left-3 text-slate-400">
                                <Lock size={16} />
                            </span>
                            <input
                                type="password"
                                placeholder="Enter your old password"
                                value={oldPassword}
                                onChange={(e) => setOldPassword(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100 dark:focus:border-emerald-500"
                            />
                        </div>
                    </div>

                    {/* New Password */}
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                            New Password
                        </label>
                        <div className="relative flex items-center">
                            <span className="absolute left-3 text-slate-400">
                                <Lock size={16} />
                            </span>
                            <input
                                type="password"
                                placeholder="Enter your new password"
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100 dark:focus:border-emerald-500"
                            />
                        </div>
                    </div>

                    {/* Retype Password */}
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                            Retype New Password
                        </label>
                        <div className="relative flex items-center">
                            <span className="absolute left-3 text-slate-400">
                                <Lock size={16} />
                            </span>
                            <input
                                type="password"
                                placeholder="Re-enter your new password"
                                value={retypePassword}
                                onChange={(e) => setRetypePassword(e.target.value)}
                                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-100 dark:focus:border-emerald-500"
                            />
                        </div>
                    </div>

                    {/* Button */}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-950/20 transition hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={16} className="animate-spin" />
                                <span>Changing...</span>
                            </>
                        ) : (
                            <span>Change Password</span>
                        )}
                    </button>
                </form>

            </div>
        </div>
    );
};

export default ChangePassword;

