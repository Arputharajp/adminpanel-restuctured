import axios from "axios";
import config from "../config";

const getAuthHeaders = () => {
    const token = sessionStorage.getItem("token") || localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
};

// Fetch all transactions from Stripe and local ledger
const GetPayments = async (limit = 50) => {
    try {
        const response = await axios.get(config.apiUrl + `payments/list?limit=${limit}`, {
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Payments retrieved successfully",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetPayments Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch payments. Please try again."
        };
    }
};

// Check payment gateway configuration
const GetPaymentConfig = async () => {
    try {
        const response = await axios.get(config.apiUrl + "payments/config", {
            headers: getAuthHeaders()
        });

        if (response.status === 200) {
            return {
                status: 200,
                message: response.data.message || "Payment config retrieved",
                ...response.data
            };
        }
    } catch (error) {
        console.error("GetPaymentConfig Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to fetch payment config. Please try again."
        };
    }
};

// Create a Stripe Hosted Checkout Session
const CreateCheckoutSession = async (payload) => {
    try {
        const response = await axios.post(config.apiUrl + "payments/checkout", payload, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Checkout session created",
            ...response.data
        };
    } catch (error) {
        console.error("CreateCheckoutSession Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create checkout session. Please try again."
        };
    }
};

// Create direct Stripe PaymentIntent
const CreatePaymentIntent = async (payload) => {
    try {
        const response = await axios.post(config.apiUrl + "payments/create-intent", payload, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Payment intent created",
            ...response.data
        };
    } catch (error) {
        console.error("CreatePaymentIntent Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to create payment intent. Please try again."
        };
    }
};

// Process refund on Stripe
const RefundPayment = async (payload) => {
    try {
        const response = await axios.post(config.apiUrl + "payments/refund", payload, {
            headers: getAuthHeaders()
        });

        return {
            status: response.status,
            message: response.data.message || "Refund processed",
            ...response.data
        };
    } catch (error) {
        console.error("RefundPayment Error:", error.response?.data || error.message);
        return {
            status: error.response?.status || 500,
            message: error.response?.data?.message || "Unable to process refund. Please try again."
        };
    }
};

export const paymentService = {
    getPayments: async (limit = 50) => {
        const response = await axios.get(config.apiUrl + `payments/list?limit=${limit}`, { headers: getAuthHeaders() });
        return response.data;
    },
    getConfig: async () => {
        const response = await axios.get(config.apiUrl + "payments/config", { headers: getAuthHeaders() });
        return response.data;
    },
    createCheckoutSession: async (payload) => {
        const response = await axios.post(config.apiUrl + "payments/checkout", payload, { headers: getAuthHeaders() });
        return response.data;
    },
    createPaymentIntent: async (payload) => {
        const response = await axios.post(config.apiUrl + "payments/create-intent", payload, { headers: getAuthHeaders() });
        return response.data;
    },
    refundPayment: async (payload) => {
        const response = await axios.post(config.apiUrl + "payments/refund", payload, { headers: getAuthHeaders() });
        return response.data;
    }
};

export {
    GetPayments,
    GetPaymentConfig,
    CreateCheckoutSession,
    CreatePaymentIntent,
    RefundPayment
};

export default paymentService;
