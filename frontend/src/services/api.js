import axios from "axios";
import config from "../config";

/**
 * Dynamically resolves the API base URL.
 * When accessed from another device on Wi-Fi/LAN (e.g. http://192.168.x.x:5173),
 * using relative "/api" proxies requests through Vite to the backend, preventing
 * "Network Error" caused by hardcoded "localhost" pointing to the client's own machine.
 */
export const getApiBaseUrl = () => {
    const envUrl = import.meta.env.VITE_API_URL;
    if (envUrl && envUrl !== "http://localhost:5000/api") {
        return envUrl;
    }
    if (typeof window !== "undefined" && window.location) {
        return "/api";
    }
    return (config.apiUrl || "http://localhost:5000/api/").replace(/\/$/, "");
};

export const API_BASE_URL = getApiBaseUrl();

// Create custom Axios instance
const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        "Content-Type": "application/json"
    },
    timeout: 15000
});

// Request Interceptor: Attach Authorization Bearer token automatically
api.interceptors.request.use(
    (config) => {
        const token = sessionStorage.getItem("token") || localStorage.getItem("token");
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response Interceptor: Handle global errors / unauthorized responses
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            const currentPath = window.location.pathname;
            if (currentPath !== "/login") {
                const currentToken = sessionStorage.getItem("token");
                sessionStorage.removeItem("token");
                sessionStorage.removeItem("user");
                if (!currentToken || localStorage.getItem("token") === currentToken) {
                    localStorage.removeItem("token");
                    localStorage.removeItem("user");
                }
            }
        }
        return Promise.reject(error);
    }
);

export const safeApiRequest = async (fn, fallbackMessage = "Request failed. Please try again.") => {
    try {
        const response = await fn();
        const data = response?.data || {};
        return {
            status: response?.status || 200,
            message: data.message || "Success",
            ...data
        };
    } catch (error) {
        console.error("API Request Error:", error?.response?.data || error?.message);
        return {
            status: error?.response?.status || 500,
            success: false,
            message: error?.response?.data?.message || fallbackMessage
        };
    }
};

export { api };
export default api;
