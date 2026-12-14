import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";
import { handleError } from "./ErrorHandler";

const API_BASE_URL = JWT_HOST_API;

const GetPayments = async (limit = 50) => {
    try {
        const response = await axios.get(`${API_BASE_URL}payments/list`, {
            params: { limit },
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const GetPaymentConfig = async () => {
    try {
        const response = await axios.get(`${API_BASE_URL}payments/config`, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreateCheckoutSession = async (payload) => {
    try {
        const response = await axios.post(`${API_BASE_URL}payments/checkout`, payload, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const CreatePaymentIntent = async (payload) => {
    try {
        const response = await axios.post(`${API_BASE_URL}payments/create-intent`, payload, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

const RefundPayment = async (payload) => {
    try {
        const response = await axios.post(`${API_BASE_URL}payments/refund`, payload, {
            headers: getAuthHeaders(),
        });
        return response.data;
    } catch (error) {
        return handleError(error);
    }
};

export const paymentService = {
    getPayments: GetPayments,
    getConfig: GetPaymentConfig,
    createCheckoutSession: CreateCheckoutSession,
    createPaymentIntent: CreatePaymentIntent,
    refundPayment: RefundPayment,
};

export {
    GetPayments,
    GetPaymentConfig,
    CreateCheckoutSession,
    CreatePaymentIntent,
    RefundPayment,
};

export default paymentService;
