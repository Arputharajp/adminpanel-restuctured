import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createPortal } from "react-dom";
import {
    Eye,
    EyeOff,
    X,
    Mail,
    KeyRound,
    CheckCircle2,
    AlertCircle,
    ArrowLeft,
    User,
    Lock,
    LogIn,
    Loader2
} from "lucide-react";
import { authService } from "../services/authService";
import herbsGreenLogo from "../assets/img/herbs-green-logo.jpg";

const Login = () => {
    const navigate = useNavigate();

    // Login Form State
    const [formData, setFormData] = useState({
        email: "",
        password: ""
    });

    const [errors, setErrors] = useState({});
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    // Forgot Password Modal State
    const [showForgotModal, setShowForgotModal] = useState(false);
    const [forgotStep, setForgotStep] = useState(1); // 1 = enter email, 2 = enter OTP & new password
    const [forgotEmail, setForgotEmail] = useState("");
    const [forgotOtp, setForgotOtp] = useState("");
    const [forgotNewPassword, setForgotNewPassword] = useState("");
    const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
    const [showForgotPasswords, setShowForgotPasswords] = useState({ new: false, confirm: false });
    const [forgotLoading, setForgotLoading] = useState(false);
    const [forgotError, setForgotError] = useState("");
    const [forgotSuccess, setForgotSuccess] = useState("");

    // Handle input changes
    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value
        }));

        setErrors((prev) => ({
            ...prev,
            [name]: "",
            submit: ""
        }));
    };

    // Validate login form
    const validateForm = () => {
        const newErrors = {};

        if (!formData.email.trim()) {
            newErrors.email = "Email ID is required";
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
            newErrors.email = "Please enter a valid email ID";
        }

        if (!formData.password) {
            newErrors.password = "Password is required";
        } else if (formData.password.length < 4) {
            newErrors.password = "Password must be at least 4 characters";
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    // Form submit using Axios
    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!validateForm()) {
            return;
        }

        try {
            setLoading(true);
            setErrors({});

            await authService.login(
                formData.email.trim(),
                formData.password
            );

            setFormData({
                email: "",
                password: ""
            });

            navigate("/dashboard");

        } catch (error) {
            console.error("Login error:", error);

            if (error.response) {
                setErrors({
                    submit: error.response.data?.message || "Invalid email or password"
                });
            } else if (error.request) {
                setErrors({
                    submit: "Unable to connect to the server. Please try again."
                });
            } else {
                setErrors({
                    submit: "Something went wrong. Please try again."
                });
            }
        } finally {
            setLoading(false);
        }
    };

    // Open Forgot Password Modal
    const handleOpenForgot = () => {
        setForgotEmail(formData.email || "");
        setForgotStep(1);
        setForgotOtp("");
        setForgotNewPassword("");
        setForgotConfirmPassword("");
        setForgotError("");
        setForgotSuccess("");
        setShowForgotModal(true);
    };

    // Send Password Reset OTP Code via Mail
    const handleSendOtp = async (e) => {
        e.preventDefault();
        setForgotError("");
        setForgotSuccess("");

        if (!forgotEmail.trim()) {
            setForgotError("Please enter your registered email address.");
            return;
        }

        try {
            setForgotLoading(true);
            const res = await authService.forgotPassword(forgotEmail.trim());

            setForgotSuccess(res.message || "Verification code sent to your email!");
            // Advance to step 2 after short delay or immediately
            setTimeout(() => {
                setForgotStep(2);
                setForgotError("");
            }, 800);
        } catch (err) {
            console.error("Forgot password error:", err);
            setForgotError(err.response?.data?.message || "Failed to send reset code. Please verify your email.");
        } finally {
            setForgotLoading(false);
        }
    };

    // Verify OTP and Reset Password
    const handleResetPassword = async (e) => {
        e.preventDefault();
        setForgotError("");
        setForgotSuccess("");

        if (!forgotOtp.trim()) {
            setForgotError("Please enter the 6-digit verification code.");
            return;
        }

        if (!forgotNewPassword) {
            setForgotError("Please enter your new password.");
            return;
        }

        if (forgotNewPassword.length < 4) {
            setForgotError("Password must be at least 4 characters long.");
            return;
        }

        if (forgotNewPassword !== forgotConfirmPassword) {
            setForgotError("Passwords do not match. Please re-enter.");
            return;
        }

        try {
            setForgotLoading(true);
            const res = await authService.resetPassword(forgotEmail.trim(), forgotOtp.trim(), forgotNewPassword);

            setForgotSuccess(res.message || "Password reset successfully!");

            // Pre-fill email in login form
            setFormData((prev) => ({
                ...prev,
                email: forgotEmail.trim(),
                password: ""
            }));

            // Close modal after 1.8 seconds
            setTimeout(() => {
                setShowForgotModal(false);
            }, 1800);

        } catch (err) {
            console.error("Reset password error:", err);
            setForgotError(err.response?.data?.message || "Failed to reset password. Please check your OTP code.");
        } finally {
            setForgotLoading(false);
        }
    };

    return (
        <div className="relative min-h-screen w-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-emerald-950 via-slate-950 to-teal-950 overflow-hidden">
            {/* Ambient Background Decorative Glows */}
            <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-emerald-500/20 blur-3xl pointer-events-none" />
            <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-teal-500/20 blur-3xl pointer-events-none" />

            <div className="relative w-full max-w-sm sm:max-w-md pt-20 pb-8 px-6 sm:px-10 rounded-3xl bg-white/10 dark:bg-slate-900/50 backdrop-blur-xl border border-white/20 shadow-2xl shadow-black/40 transition-all duration-300 hover:border-emerald-400/50 hover:shadow-emerald-900/30">

                {/* Herbs Green Brand Emblem */}
                <div className="absolute -top-20 left-1/2 -translate-x-1/2 flex items-center justify-center w-36 h-36 rounded-full bg-white border-4 border-emerald-400/60 shadow-xl overflow-hidden p-1 transition-transform duration-300 hover:scale-105">
                    <img src={herbsGreenLogo} alt="Herbs Green Logo" className="w-full h-full object-contain rounded-full" />
                </div>

                {/* Login Header */}
                <div className="text-center mb-7 mt-2">
                    <h2 className="text-2xl font-bold tracking-tight text-white mb-1.5">Welcome Back</h2>
                    <p className="text-xs text-emerald-100/80 font-medium tracking-wide">Herbs Green Admin Panel</p>
                </div>

                <form onSubmit={handleSubmit} noValidate>

                    {/* Email */}
                    <div className="mb-4">
                        <label htmlFor="email" className="block text-sm font-medium text-white mb-1.5">Email ID</label>
                        <div className={`relative flex items-center h-12 rounded-xl bg-white/95 overflow-hidden border-2 transition-all duration-200 ${errors.email ? "border-rose-400 ring-2 ring-rose-400/20" : "border-transparent focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20"}`}>
                            <span className="flex items-center justify-center w-12 h-full bg-emerald-50 text-emerald-700">
                                <User size={18} />
                            </span>
                            <input
                                type="email"
                                id="email"
                                name="email"
                                className="w-full h-full px-3.5 bg-transparent text-emerald-950 text-sm font-medium placeholder-emerald-700/50 outline-none"
                                placeholder="Enter your email"
                                value={formData.email}
                                onChange={handleChange}
                            />
                        </div>
                        {errors.email && (
                            <div className="flex items-center gap-1.5 mt-1.5 text-xs text-rose-300">
                                <AlertCircle size={13} />
                                <span>{errors.email}</span>
                            </div>
                        )}
                    </div>

                    {/* Password */}
                    <div className="mb-4">
                        <label htmlFor="password" className="block text-sm font-medium text-white mb-1.5">Password</label>
                        <div className={`relative flex items-center h-12 rounded-xl bg-white/95 overflow-hidden border-2 transition-all duration-200 ${errors.password ? "border-rose-400 ring-2 ring-rose-400/20" : "border-transparent focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20"}`}>
                            <span className="flex items-center justify-center w-12 h-full bg-emerald-50 text-emerald-700">
                                <Lock size={18} />
                            </span>
                            <input
                                type={showPassword ? "text" : "password"}
                                id="password"
                                name="password"
                                className="w-full h-full px-3.5 bg-transparent text-emerald-950 text-sm font-medium placeholder-emerald-700/50 outline-none"
                                placeholder="Enter your password"
                                value={formData.password}
                                onChange={handleChange}
                            />
                            <button
                                type="button"
                                className="flex items-center justify-center w-12 h-full text-emerald-700 hover:text-emerald-900 transition-colors"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setShowPassword((prev) => !prev);
                                }}
                                onMouseDown={(e) => e.preventDefault()}
                                tabIndex={-1}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                title={showPassword ? "Hide password" : "Show password"}
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                        {errors.password && (
                            <div className="flex items-center gap-1.5 mt-1.5 text-xs text-rose-300">
                                <AlertCircle size={13} />
                                <span>{errors.password}</span>
                            </div>
                        )}
                    </div>

                    {/* Backend / Login Error */}
                    {errors.submit && (
                        <div className="flex items-center gap-2 p-3 mb-4 rounded-xl bg-rose-500/20 border border-rose-400/40 text-xs text-rose-200">
                            <AlertCircle size={14} className="shrink-0" />
                            <span>{errors.submit}</span>
                        </div>
                    )}

                    {/* Forgot Password Link */}
                    <div className="flex justify-end mt-1 mb-5">
                        <button
                            type="button"
                            onClick={handleOpenForgot}
                            className="text-xs font-medium text-emerald-200 hover:text-white hover:underline transition-colors cursor-pointer"
                        >
                            Forgot Password?
                        </button>
                    </div>

                    {/* Login Button */}
                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full h-12 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 active:scale-[0.99] text-white text-sm font-bold tracking-wider uppercase shadow-lg shadow-emerald-950/40 transition-all duration-200 disabled:opacity-70 disabled:cursor-not-allowed cursor-pointer"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={18} className="animate-spin" />
                                <span>LOGGING IN...</span>
                            </>
                        ) : (
                            <>
                                <LogIn size={18} />
                                <span>LOGIN</span>
                            </>
                        )}
                    </button>
                </form>
            </div>

            {/* ========================================================
                FORGOT PASSWORD WITH MAIL MODAL
            ======================================================== */}
            {showForgotModal && typeof document !== "undefined" && createPortal(
                <div
                    className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm animate-fadeIn"
                    onMouseDown={() => setShowForgotModal(false)}
                >
                    <div
                        className="relative w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp overflow-hidden"
                        onMouseDown={(e) => e.stopPropagation()}
                    >
                        {/* Header */}
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-3">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                                    <KeyRound size={20} />
                                </div>
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                                        {forgotStep === 1 ? "Forgot Password" : "Reset Password"}
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        {forgotStep === 1
                                            ? "Send reset code to your email"
                                            : "Verify code and set new password"}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                onClick={() => setShowForgotModal(false)}
                            >
                                <X size={18} />
                            </button>
                        </div>

                        {/* Status Messages */}
                        {forgotError && (
                            <div className="mt-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300 border border-rose-200 dark:border-rose-900">
                                <AlertCircle size={16} className="shrink-0" />
                                <span>{forgotError}</span>
                            </div>
                        )}

                        {forgotSuccess && (
                            <div className="mt-4 flex items-center gap-2 p-3 text-xs rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900">
                                <CheckCircle2 size={16} className="shrink-0" />
                                <span>{forgotSuccess}</span>
                            </div>
                        )}

                        {/* STEP 1: Enter Email & Request OTP */}
                        {forgotStep === 1 && (
                            <form onSubmit={handleSendOtp} className="mt-4 space-y-4">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                                        Registered Email Address
                                    </label>
                                    <div className="relative">
                                        <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="email"
                                            value={forgotEmail}
                                            onChange={(e) => setForgotEmail(e.target.value)}
                                            placeholder="Enter your registered email"
                                            className="input pl-9"
                                            required
                                            autoFocus
                                        />
                                    </div>
                                    <p className="mt-1.5 text-[11px] text-slate-400">
                                        We will send a 6-digit verification code to this email address.
                                    </p>
                                </div>

                                <div className="mt-6 flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                    <button
                                        type="button"
                                        className="btn"
                                        onClick={() => setShowForgotModal(false)}
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={forgotLoading}
                                        className="btn-primary"
                                    >
                                        {forgotLoading ? "Sending Code..." : "Send Verification Code"}
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* STEP 2: Enter OTP Code & Set New Password */}
                        {forgotStep === 2 && (
                            <form onSubmit={handleResetPassword} className="mt-4 space-y-3.5">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                            6-Digit Verification Code (OTP)
                                        </label>
                                        <button
                                            type="button"
                                            onClick={handleSendOtp}
                                            disabled={forgotLoading}
                                            className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400 hover:underline"
                                        >
                                            Resend Code
                                        </button>
                                    </div>
                                    <input
                                        type="text"
                                        maxLength={6}
                                        value={forgotOtp}
                                        onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, ""))}
                                        placeholder="Enter 6-digit OTP"
                                        className="input text-center font-mono tracking-widest text-lg font-bold"
                                        required
                                        autoFocus
                                    />
                                    <p className="mt-1 text-[11px] text-slate-400">
                                        Sent to <strong className="text-slate-600 dark:text-slate-300">{forgotEmail}</strong>
                                    </p>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                        New Password (min. 4 characters)
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showForgotPasswords.new ? "text" : "password"}
                                            value={forgotNewPassword}
                                            onChange={(e) => setForgotNewPassword(e.target.value)}
                                            placeholder="Enter new password"
                                            className="input pr-10"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowForgotPasswords(p => ({ ...p, new: !p.new }))}
                                            onMouseDown={(e) => e.preventDefault()}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        >
                                            {showForgotPasswords.new ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>

                                <div>
                                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                        Confirm New Password
                                    </label>
                                    <div className="relative">
                                        <input
                                            type={showForgotPasswords.confirm ? "text" : "password"}
                                            value={forgotConfirmPassword}
                                            onChange={(e) => setForgotConfirmPassword(e.target.value)}
                                            placeholder="Confirm new password"
                                            className="input pr-10"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowForgotPasswords(p => ({ ...p, confirm: !p.confirm }))}
                                            onMouseDown={(e) => e.preventDefault()}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                        >
                                            {showForgotPasswords.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>

                                <div className="mt-5 flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                    <button
                                        type="button"
                                        className="btn inline-flex items-center gap-1.5"
                                        onClick={() => setForgotStep(1)}
                                    >
                                        <ArrowLeft size={14} /> Back
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={forgotLoading}
                                        className="btn-primary"
                                    >
                                        {forgotLoading ? "Resetting..." : "Reset Password"}
                                    </button>
                                </div>
                            </form>
                        )}
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
};

export default Login;
