import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

/**
 * Authentication and OAuth Service
 * Handles user login, profile fetching, profile updates, password changes, and forgot password using Axios.
 */
class AuthService {
    /**
     * Login user using Axios
     * @param {string} email
     * @param {string} password
     * @returns {Promise<Object>} Response data containing token and user details
     */
    async login(email, password) {
        const response = await axios.post(config.apiUrl + "auth/login", {
            email: email.trim(),
            password
        });

        const data = response.data;

        if (data.token) {
            sessionStorage.setItem("token", data.token);
            localStorage.setItem("token", data.token);
        }

        if (data.user) {
            const userData = {
                id: data.user.id,
                name: data.user.name,
                email: data.user.email || email.trim(),
                role: data.user.role || "admin",
                allowed_pages: data.user.allowed_pages ?? null
            };
            sessionStorage.setItem("user", JSON.stringify(userData));
            localStorage.setItem("user", JSON.stringify(userData));
        }

        return data;
    }

    /**
     * Request a password reset verification code by mail
     * @param {string} email
     * @returns {Promise<Object>}
     */
    async forgotPassword(email) {
        const response = await axios.post(config.apiUrl + "auth/forgot-password", {
            email: email.trim()
        });
        return response.data;
    }

    /**
     * Verify OTP and reset password
     * @param {string} email
     * @param {string} otp
     * @param {string} newPassword
     * @returns {Promise<Object>}
     */
    async resetPassword(email, otp, newPassword) {
        const response = await axios.post(config.apiUrl + "auth/reset-password", {
            email: email.trim(),
            otp: String(otp).trim(),
            newPassword
        });
        return response.data;
    }

    /**
     * Fetch the authenticated user's profile
     * @returns {Promise<Object>} Profile details
     */
    async getProfile() {
        const response = await axios.get(config.apiUrl + "auth/profile", {
            headers: getAuthHeaders()
        });
        if (response.data?.success && response.data.user) {
            sessionStorage.setItem("user", JSON.stringify(response.data.user));
            localStorage.setItem("user", JSON.stringify(response.data.user));
        }
        return response.data;
    }

    /**
     * Update the authenticated user's profile
     * @param {Object} profileData
     * @returns {Promise<Object>} Updated user details
     */
    async updateProfile(profileData) {
        const payload = {
            name: profileData.name?.trim(),
            email: profileData.email?.trim()
        };

        if (profileData.mobile !== undefined) {
            payload.mobile = profileData.mobile?.trim();
        }

        const response = await axios.put(config.apiUrl + "auth/profile", payload, {
            headers: getAuthHeaders()
        });

        if (response.data?.success && response.data.user) {
            sessionStorage.setItem("user", JSON.stringify(response.data.user));
            localStorage.setItem("user", JSON.stringify(response.data.user));
            window.dispatchEvent(new Event("user-profile-updated"));
        }

        return response.data;
    }

    /**
     * Change password with old password verification
     * @param {string} oldPassword
     * @param {string} newPassword
     * @returns {Promise<Object>}
     */
    async changePassword(oldPassword, newPassword) {
        const response = await axios.put(config.apiUrl + "auth/change-password", {
            oldPassword,
            newPassword
        }, {
            headers: getAuthHeaders()
        });
        return response.data;
    }

    /**
     * Logout user and clear stored authentication session
     */
    logout() {
        const currentToken = sessionStorage.getItem("token");
        sessionStorage.removeItem("token");
        sessionStorage.removeItem("user");
        const localToken = localStorage.getItem("token");
        if (!currentToken || localToken === currentToken) {
            localStorage.removeItem("token");
            localStorage.removeItem("user");
        }
    }

    /**
     * Get stored JWT token (tab-isolated sessionStorage preferred, fallback to localStorage)
     * @returns {string|null}
     */
    getToken() {
        const sessionToken = sessionStorage.getItem("token");
        if (sessionToken) return sessionToken;
        const localToken = localStorage.getItem("token");
        if (localToken) {
            sessionStorage.setItem("token", localToken);
            const localUser = localStorage.getItem("user");
            if (localUser) {
                sessionStorage.setItem("user", localUser);
            }
            return localToken;
        }
        return null;
    }

    /**
     * Get currently logged in user (tab-isolated sessionStorage preferred, fallback to localStorage)
     * @returns {Object|null}
     */
    getCurrentUser() {
        try {
            const stored = sessionStorage.getItem("user") || localStorage.getItem("user");
            if (stored) {
                return JSON.parse(stored);
            }
        } catch (e) {
            console.error("Error parsing current user:", e);
        }
        return null;
    }

    /**
     * Store or synchronize current user in tab storage and local storage,
     * and broadcast the update event so all components react immediately.
     * @param {Object} user
     */
    setCurrentUser(user) {
        if (!user) return;
        const normalized = {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role || "admin",
            allowed_pages: user.allowed_pages ?? null,
            ...(user.mobile !== undefined ? { mobile: user.mobile } : {}),
            ...(user.status !== undefined ? { status: user.status } : {})
        };
        sessionStorage.setItem("user", JSON.stringify(normalized));
        localStorage.setItem("user", JSON.stringify(normalized));
        window.dispatchEvent(new Event("user-profile-updated"));
    }

    /**
     * Check if currently authenticated user has administrator privileges
     * @returns {boolean}
     */
    isAdmin() {
        const user = this.getCurrentUser();
        if (!user || !user.role) return false;
        const role = String(user.role).toLowerCase().trim();
        return role === "admin";
    }

    canAccessPage(pageKey) {
        if (this.isAdmin()) return true;
        const user = this.getCurrentUser();
        if (!user) return false;
        let pages = user.allowed_pages;
        if (typeof pages === "string") {
            try {
                pages = JSON.parse(pages);
            } catch {
                pages = null;
            }
        }
        if (!Array.isArray(pages)) return true;
        return pages.includes(pageKey);
    }

    getDefaultRoute() {
        if (this.isAdmin()) return "/dashboard";
        const order = [
            ["dashboard", "/dashboard"],
            ["vouchers", "/vouchers"],
            ["documents", "/documents"],
            ["products", "/products"],
            ["categories", "/categories"],
            ["product-gallery", "/product-gallery"],
            ["inventory", "/inventory"],
            ["customers", "/customers"],
            ["payments", "/payments"],
            ["reports", "/reports"],
            ["financial-year-report", "/financial-year-report"],
            ["notifications", "/notifications"],
            ["geo-map", "/geo-map"],
            ["jobs", "/jobs"],
            ["candidates", "/candidates"],
            ["contact-forms", "/contact-forms"],
            ["investors", "/investors"]
        ];
        const found = order.find(([key]) => this.canAccessPage(key));
        return found ? found[1] : "/dashboard";
    }

    /**
     * Check if currently authenticated user is an accountant
     * @returns {boolean}
     */
    isAccountant() {
        const user = this.getCurrentUser();
        if (!user || !user.role) return false;
        const role = String(user.role).toLowerCase().trim();
        return role === "accountant";
    }

    /**
     * Check if a given userId, email, or user object matches the currently logged in user
     * @param {number|string|Object} target
     * @returns {boolean}
     */
    isSelf(target) {
        const user = this.getCurrentUser();
        if (!user) return false;
        if (!target) return false;

        if (typeof target === "object") {
            if (target.id !== undefined && user.id !== undefined && Number(target.id) === Number(user.id)) {
                return true;
            }
            if (target.email && user.email && String(target.email).trim().toLowerCase() === String(user.email).trim().toLowerCase()) {
                return true;
            }
            return false;
        }

        if (typeof target === "number" || /^\d+$/.test(String(target))) {
            return user.id !== undefined && Number(target) === Number(user.id);
        }

        if (typeof target === "string" && target.includes("@")) {
            return Boolean(user.email && String(target).trim().toLowerCase() === String(user.email).trim().toLowerCase());
        }

        return false;
    }

    /**
     * Check if user is authenticated
     * @returns {boolean}
     */
    isAuthenticated() {
        const token = this.getToken();
        if (!token) return false;
        try {
            const parts = token.split(".");
            if (parts.length !== 3) return false;
            const payloadJson = atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"));
            const payload = JSON.parse(payloadJson);
            if (payload?.exp && payload.exp * 1000 <= Date.now()) {
                sessionStorage.removeItem("token");
                localStorage.removeItem("token");
                sessionStorage.removeItem("user");
                localStorage.removeItem("user");
                return false;
            }
            return true;
        } catch {
            return false;
        }
    }
}

export const authService = new AuthService();
export default authService;
