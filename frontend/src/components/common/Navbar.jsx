import { useState, useEffect } from "react";
import { useNavigate, NavLink } from "react-router-dom";
import {
    Eye,
    EyeOff,
    LayoutDashboard,
    Package,
    Warehouse,
    Users,
    PlusCircle
} from "lucide-react";
import authService from "../../services/authService";
import herbsGreenLogo from "../../assets/img/herbs-green-logo.jpg";

const Navbar = ({ onUserUpdate }) => {
    const navigate = useNavigate();

    // User State from authService
    const [user, setUser] = useState(() => {
        return authService.getCurrentUser() || { id: null, name: "Admin", email: "admin@gmail.in", role: "Admin" };
    });

    const [showDropdown, setShowDropdown] = useState(false);
    const [showProfileModal, setShowProfileModal] = useState(false);
    const [showLogoutModal, setShowLogoutModal] = useState(false);

    // Profile Form State
    const [profileData, setProfileData] = useState({
        name: "",
        email: "",
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
    });

    const [showPasswords, setShowPasswords] = useState({
        current: false,
        new: false,
        confirm: false
    });

    const [profileLoading, setProfileLoading] = useState(false);
    const [profileError, setProfileError] = useState("");
    const [profileSuccess, setProfileSuccess] = useState("");

    // Sync user state on changes
    const reloadUserData = () => {
        try {
            const stored = sessionStorage.getItem("user") || localStorage.getItem("user");
            if (stored) {
                const parsed = JSON.parse(stored);
                setUser(parsed);
                return parsed;
            }
        } catch (e) {
            console.error(e);
        }
        return null;
    };

    useEffect(() => {
        const handleProfileEvent = () => {
            reloadUserData();
        };

        const handleOpenModalEvent = () => {
            handleOpenProfile();
        };

        window.addEventListener("user-profile-updated", handleProfileEvent);
        window.addEventListener("open-herbs-profile-modal", handleOpenModalEvent);

        return () => {
            window.removeEventListener("user-profile-updated", handleProfileEvent);
            window.removeEventListener("open-herbs-profile-modal", handleOpenModalEvent);
        };
    }, []);

    // Keep modal scrolled to top when opened
    useEffect(() => {
        if (showProfileModal) {
            const timer = setTimeout(() => {
                const form = document.querySelector(".profile-form");
                if (form) form.scrollTop = 0;
            }, 50);
            return () => clearTimeout(timer);
        }
    }, [showProfileModal]);

    // Fetch user details
    useEffect(() => {
        const fetchProfile = async () => {
            if (!authService.isAuthenticated()) return;

            try {
                const profileRes = await authService.getProfile();
                if (profileRes?.success && profileRes.user) {
                    setUser(profileRes.user);
                    if (onUserUpdate) onUserUpdate(profileRes.user);
                }
            } catch (err) {
                console.error("Profile fetch error:", err);
            }
        };

        fetchProfile();
    }, [onUserUpdate]);

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (!e.target.closest(".navbar-user-dropdown")) {
                setShowDropdown(false);
            }
        };
        document.addEventListener("click", handleClickOutside);
        return () => document.removeEventListener("click", handleClickOutside);
    }, []);

    // Open Profile Modal with current user data
    const handleOpenProfile = () => {
        setShowDropdown(false);
        setProfileData({
            name: user.name || "",
            email: user.email || "",
            currentPassword: "",
            newPassword: "",
            confirmPassword: ""
        });
        setProfileError("");
        setProfileSuccess("");
        setShowProfileModal(true);
    };

    // Handle Profile Form Change
    const handleProfileChange = (e) => {
        const { name, value } = e.target;
        setProfileData((prev) => ({ ...prev, [name]: value }));
        setProfileError("");
        setProfileSuccess("");
    };

    // Submit Profile Update (Confirm Like Real)
    const handleSaveProfile = async (e) => {
        e.preventDefault();
        setProfileError("");
        setProfileSuccess("");

        // Validation
        if (!profileData.name.trim()) {
            setProfileError("Name is required");
            return;
        }

        if (!profileData.email.trim()) {
            setProfileError("Email address is required");
            return;
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(profileData.email.trim())) {
            setProfileError("Please enter a valid email address");
            return;
        }

        // If changing password
        if (profileData.newPassword) {
            if (!profileData.currentPassword) {
                setProfileError("Please enter your current password to set a new password");
                return;
            }
            if (profileData.newPassword.length < 6) {
                setProfileError("New password must be at least 6 characters");
                return;
            }
            if (profileData.newPassword !== profileData.confirmPassword) {
                setProfileError("New password and confirm password do not match");
                return;
            }
        }

        try {
            setProfileLoading(true);

            const res = await authService.updateProfile(profileData);

            if (res?.success) {
                const updatedUser = res.user;
                setUser(updatedUser);
                if (onUserUpdate) onUserUpdate(updatedUser);

                setProfileSuccess("Profile updated successfully!");

                // Reset password fields
                setProfileData((prev) => ({
                    ...prev,
                    currentPassword: "",
                    newPassword: "",
                    confirmPassword: ""
                }));

                setTimeout(() => {
                    setShowProfileModal(false);
                    setProfileSuccess("");
                }, 1200);
            }
        } catch (error) {
            console.error("Profile update error:", error);
            const msg = error.response?.data?.message || "Failed to update profile. Please try again.";
            setProfileError(msg);
        } finally {
            setProfileLoading(false);
        }
    };

    // Confirm Logout
    const handleConfirmLogout = () => {
        authService.logout();
        setShowLogoutModal(false);
        navigate("/login", { replace: true });
    };

    // User initials for avatar
    const getInitials = (name) => {
        if (!name) return "U";
        return name.charAt(0).toUpperCase();
    };

    return (
        <>
            <header className="herbs-navbar">
                <div className="herbs-navbar-container">
                    {/* Brand / Logo */}
                    <div
                        className="herbs-navbar-brand"
                        onClick={() => navigate("/dashboard")}
                        role="button"
                        tabIndex={0}
                        title="Herbs Green Admin Home"
                    >
                        <img
                            src={herbsGreenLogo}
                            alt="Herbs Green Logo"
                            className="brand-logo-img h-20 w-20 object-cover rounded-full"
                        />
                        <div className="brand-text">
                            <span className="brand-title">Herbs Green</span>
                            <span className="brand-badge">Admin Panel</span>
                        </div>
                    </div>

                    {/* Main Navigation Links */}
                    <nav className="herbs-nav-links" aria-label="Main Navigation">
                        <NavLink
                            to="/dashboard"
                            className={({ isActive }) => `herbs-nav-item ${isActive ? "active" : ""}`}
                        >
                            <LayoutDashboard size={16} />
                            <span>Dashboard</span>
                        </NavLink>

                        <NavLink
                            to="/products"
                            className={({ isActive }) => `herbs-nav-item ${isActive ? "active" : ""}`}
                        >
                            <Package size={16} />
                            <span>Products</span>
                        </NavLink>

                        <NavLink
                            to="/inventory"
                            className={({ isActive }) => `herbs-nav-item ${isActive ? "active" : ""}`}
                        >
                            <Warehouse size={16} />
                            <span>Inventory & Warehouses</span>
                        </NavLink>

                        <NavLink
                            to="/customers"
                            className={({ isActive }) => `herbs-nav-item ${isActive ? "active" : ""}`}
                        >
                            <Users size={16} />
                            <span>Customers</span>
                        </NavLink>
                    </nav>

                    {/* Right Controls */}
                    <div className="herbs-navbar-right">
                        <NavLink to="/addproduct" className="btn-nav-add-product" title="Add New Product">
                            <PlusCircle size={15} />
                            <span>Add Product</span>
                        </NavLink>

                        {/* User Profile Dropdown */}
                        <div className="navbar-user-dropdown">
                            <button
                                type="button"
                                className="user-profile-btn"
                                onClick={() => setShowDropdown((prev) => !prev)}
                                aria-expanded={showDropdown}
                            >
                                <div className="user-avatar-circle">
                                    {getInitials(user.name)}
                                </div>
                                <span className="user-display-name">{user.name || "User"}</span>
                                <i className={`fa-solid fa-chevron-down dropdown-arrow ${showDropdown ? "open" : ""}`}></i>
                            </button>

                            {/* Dropdown Menu */}
                            {showDropdown && (
                                <div className="user-dropdown-menu">
                                    <div className="dropdown-user-header">
                                        <div className="dropdown-avatar">
                                            {getInitials(user.name)}
                                        </div>
                                        <div className="dropdown-user-info">
                                            <div className="dropdown-name">{user.name || "User"}</div>
                                            <div className="dropdown-email">{user.email || "admin@gmail.in"}</div>
                                            <span className="dropdown-role-tag">{user.role || "Admin"}</span>
                                        </div>
                                    </div>

                                    <div className="dropdown-divider"></div>

                                    <button
                                        type="button"
                                        className="dropdown-menu-item"
                                        onClick={handleOpenProfile}
                                    >
                                        <i className="fa-solid fa-user-pen"></i>
                                        <span>Profile</span>
                                    </button>

                                    <button
                                        type="button"
                                        className="dropdown-menu-item logout-item"
                                        onClick={() => {
                                            setShowDropdown(false);
                                            setShowLogoutModal(true);
                                        }}
                                    >
                                        <i className="fa-solid fa-arrow-right-from-bracket"></i>
                                        <span>Logout</span>
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </header>

            {/* ========================================================
                PROFILE MODAL (Change Name, Email, and Password)
            ======================================================== */}
            {showProfileModal && (
                <div className="modal-backdrop-custom" onClick={() => setShowProfileModal(false)}>
                    <div className="modal-card-custom profile-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header-custom">
                            <div className="modal-title-wrapper">
                                <div className="modal-icon-badge">
                                    <i className="fa-solid fa-user-pen"></i>
                                </div>
                                <div>
                                    <h3 className="modal-title">Edit Profile</h3>
                                    <p className="modal-subtitle">Update your personal details and password</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                className="modal-close-btn"
                                onClick={() => setShowProfileModal(false)}
                            >
                                &times;
                            </button>
                        </div>

                        <form onSubmit={handleSaveProfile} className="profile-form" autoComplete="off">
                            {profileError && (
                                <div className="alert-custom alert-danger">
                                    <i className="fa-solid fa-circle-exclamation"></i>
                                    <span>{profileError}</span>
                                </div>
                            )}

                            {profileSuccess && (
                                <div className="alert-custom alert-success">
                                    <i className="fa-solid fa-circle-check"></i>
                                    <span>{profileSuccess}</span>
                                </div>
                            )}

                            {/* Basic Details */}
                            <div className="form-section">
                                <div className="input-group-custom">
                                    <label htmlFor="prof-name">Full Name</label>
                                    <div className="input-with-icon">
                                        <i className="fa-solid fa-user"></i>
                                        <input
                                            id="prof-name"
                                            name="name"
                                            type="text"
                                            value={profileData.name}
                                            onChange={handleProfileChange}
                                            placeholder="Enter your name"
                                            autoComplete="name"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="input-group-custom">
                                    <label htmlFor="prof-email">Email Address</label>
                                    <div className="input-with-icon">
                                        <i className="fa-solid fa-envelope"></i>
                                        <input
                                            id="prof-email"
                                            name="email"
                                            type="email"
                                            value={profileData.email}
                                            onChange={handleProfileChange}
                                            placeholder="Enter your email"
                                            autoComplete="email"
                                            required
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Password Section */}
                            <div className="form-section password-section">
                                <div className="section-heading-wrapper">
                                    <h4 className="section-heading">Change Password</h4>
                                    <span className="section-note">Optional</span>
                                </div>
                                <p className="section-desc">Leave fields blank if you do not want to change your password.</p>

                                <div className="input-group-custom">
                                    <label htmlFor="prof-curr-pass">Current Password</label>
                                    <div className="input-with-icon">
                                        <i className="fa-solid fa-lock"></i>
                                        <input
                                            id="prof-curr-pass"
                                            name="currentPassword"
                                            type={showPasswords.current ? "text" : "password"}
                                            value={profileData.currentPassword}
                                            onChange={handleProfileChange}
                                            placeholder="Enter current password"
                                            autoComplete="new-password"
                                            className="has-eye"
                                        />
                                        <button
                                            type="button"
                                            className={`eye-toggle-btn ${showPasswords.current ? "active" : ""}`}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                setShowPasswords((p) => ({ ...p, current: !p.current }));
                                            }}
                                            onMouseDown={(e) => e.preventDefault()}
                                            tabIndex={-1}
                                            title={showPasswords.current ? "Hide password" : "Show password"}
                                            aria-label={showPasswords.current ? "Hide password" : "Show password"}
                                        >
                                            {showPasswords.current ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>

                                <div className="input-group-custom">
                                    <label htmlFor="prof-new-pass">New Password</label>
                                    <div className="input-with-icon">
                                        <i className="fa-solid fa-key"></i>
                                        <input
                                            id="prof-new-pass"
                                            name="newPassword"
                                            type={showPasswords.new ? "text" : "password"}
                                            value={profileData.newPassword}
                                            onChange={handleProfileChange}
                                            placeholder="Enter new password (min. 4 characters)"
                                            autoComplete="new-password"
                                            className="has-eye"
                                        />
                                        <button
                                            type="button"
                                            className={`eye-toggle-btn ${showPasswords.new ? "active" : ""}`}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                setShowPasswords((p) => ({ ...p, new: !p.new }));
                                            }}
                                            onMouseDown={(e) => e.preventDefault()}
                                            tabIndex={-1}
                                            title={showPasswords.new ? "Hide password" : "Show password"}
                                            aria-label={showPasswords.new ? "Hide password" : "Show password"}
                                        >
                                            {showPasswords.new ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>

                                <div className="input-group-custom">
                                    <label htmlFor="prof-conf-pass">Confirm New Password</label>
                                    <div className="input-with-icon">
                                        <i className="fa-solid fa-check-double"></i>
                                        <input
                                            id="prof-conf-pass"
                                            name="confirmPassword"
                                            type={showPasswords.confirm ? "text" : "password"}
                                            value={profileData.confirmPassword}
                                            onChange={handleProfileChange}
                                            placeholder="Re-enter new password"
                                            autoComplete="new-password"
                                            className="has-eye"
                                        />
                                        <button
                                            type="button"
                                            className={`eye-toggle-btn ${showPasswords.confirm ? "active" : ""}`}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                setShowPasswords((p) => ({ ...p, confirm: !p.confirm }));
                                            }}
                                            onMouseDown={(e) => e.preventDefault()}
                                            tabIndex={-1}
                                            title={showPasswords.confirm ? "Hide password" : "Show password"}
                                            aria-label={showPasswords.confirm ? "Hide password" : "Show password"}
                                        >
                                            {showPasswords.confirm ? <EyeOff size={16} /> : <Eye size={16} />}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            {/* Modal Actions */}
                            <div className="modal-actions-custom">
                                <button
                                    type="button"
                                    className="btn-modal btn-cancel"
                                    onClick={() => setShowProfileModal(false)}
                                    disabled={profileLoading}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn-modal btn-save"
                                    disabled={profileLoading}
                                >
                                    {profileLoading ? (
                                        <>
                                            <i className="fa-solid fa-spinner fa-spin"></i>
                                            <span>Saving...</span>
                                        </>
                                    ) : (
                                        <>
                                            <i className="fa-solid fa-check"></i>
                                            <span>Confirm Changes</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ========================================================
                LOGOUT CONFIRMATION MODAL ("Yes, Confirm" & "No")
            ======================================================== */}
            {showLogoutModal && (
                <div className="modal-backdrop-custom" onClick={() => setShowLogoutModal(false)}>
                    <div className="modal-card-custom logout-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="logout-icon-wrapper">
                            <i className="fa-solid fa-arrow-right-from-bracket"></i>
                        </div>

                        <h3 className="logout-modal-title">Confirm Logout</h3>
                        <p className="logout-modal-text">
                            Are you sure you want to log out of Herbs Green Admin Panel?
                        </p>

                        <div className="logout-actions">
                            <button
                                type="button"
                                className="btn-modal btn-cancel"
                                onClick={() => setShowLogoutModal(false)}
                            >
                                No
                            </button>
                            <button
                                type="button"
                                className="btn-modal btn-confirm-logout"
                                onClick={handleConfirmLogout}
                            >
                                <i className="fa-solid fa-check me-1"></i>
                                Yes, Confirm
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default Navbar;
