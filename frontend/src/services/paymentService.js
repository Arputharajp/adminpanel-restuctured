import api, { safeApiRequest } from "./api";

const GetPayments = (limit = 50) =>
    safeApiRequest(() => api.get("/payments/list", { params: { limit } }), "Unable to fetch payments. Please try again.");

const GetPaymentConfig = () =>
    safeApiRequest(() => api.get("/payments/config"), "Unable to fetch payment config. Please try again.");

const CreateCheckoutSession = (payload) =>
    safeApiRequest(() => api.post("/payments/checkout", payload), "Unable to create checkout session. Please try again.");

const CreatePaymentIntent = (payload) =>
    safeApiRequest(() => api.post("/payments/create-intent", payload), "Unable to create payment intent. Please try again.");

const RefundPayment = (payload) =>
    safeApiRequest(() => api.post("/payments/refund", payload), "Unable to process refund. Please try again.");

export const paymentService = {
    getPayments: async (limit = 50) => (await api.get("/payments/list", { params: { limit } })).data,
    getConfig: async () => (await api.get("/payments/config")).data,
    createCheckoutSession: async (payload) => (await api.post("/payments/checkout", payload)).data,
    createPaymentIntent: async (payload) => (await api.post("/payments/create-intent", payload)).data,
    refundPayment: async (payload) => (await api.post("/payments/refund", payload)).data
};

export {
    GetPayments,
    GetPaymentConfig,
    CreateCheckoutSession,
    CreatePaymentIntent,
    RefundPayment
};

export default paymentService;
