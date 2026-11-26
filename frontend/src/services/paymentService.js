/**
 * ============================================================================
 * PAYMENT FRONTEND SERVICE (frontend/src/services/paymentService.js)
 * ============================================================================
 */

import api from "./api";

export const paymentService = {
  /**
   * Fetch all transactions from Stripe and local ledger
   */
  getPayments: async (limit = 50) => {
    const response = await api.get(`/payments?limit=${limit}`);
    return response.data;
  },

  /**
   * Check gateway configuration and testmode status
   */
  getConfig: async () => {
    const response = await api.get("/payments/config");
    return response.data;
  },

  /**
   * Create a Stripe Hosted Checkout Session
   */
  createCheckoutSession: async (payload) => {
    const response = await api.post("/payments/checkout", payload);
    return response.data;
  },

  /**
   * Create direct Stripe PaymentIntent
   */
  createPaymentIntent: async (payload) => {
    const response = await api.post("/payments/create-intent", payload);
    return response.data;
  },

  /**
   * Process refund on Stripe
   */
  refundPayment: async (payload) => {
    const response = await api.post("/payments/refund", payload);
    return response.data;
  }
};

export default paymentService;
