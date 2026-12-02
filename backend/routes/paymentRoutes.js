/**
 * ============================================================================
 * PAYMENT ROUTES (backend/routes/paymentRoutes.js)
 * ============================================================================
 */

const express = require("express");
const Stripe = require("stripe");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const configService = require("../utils/configHelper");

const router = express.Router();

let stripeClient = null;
let cachedKey = null;

const ZERO_DECIMAL_CURRENCIES = new Set([
  "bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga",
  "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf"
]);

const SUPPORTED_CURRENCIES = [
  { code: "MYR", symbol: "RM", name: "Malaysian Ringgit", locale: "en-MY", flag: "🇲🇾" },
  { code: "INR", symbol: "₹", name: "Indian Rupee", locale: "en-IN", flag: "🇮🇳" },
  { code: "USD", symbol: "$", name: "US Dollar", locale: "en-US", flag: "🇺🇸" },
  { code: "EUR", symbol: "€", name: "Euro", locale: "de-DE", flag: "🇪🇺" },
  { code: "GBP", symbol: "£", name: "British Pound", locale: "en-GB", flag: "🇬🇧" },
  { code: "SGD", symbol: "S$", name: "Singapore Dollar", locale: "en-SG", flag: "🇸🇬" },
  { code: "AED", symbol: "AED", name: "UAE Dirham", locale: "ar-AE", flag: "🇦🇪" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar", locale: "en-AU", flag: "🇦🇺" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar", locale: "en-CA", flag: "🇨🇦" },
  { code: "JPY", symbol: "¥", name: "Japanese Yen", locale: "ja-JP", flag: "🇯🇵" },
  { code: "THB", symbol: "฿", name: "Thai Baht", locale: "th-TH", flag: "🇹🇭" },
  { code: "IDR", symbol: "Rp", name: "Indonesian Rupiah", locale: "id-ID", flag: "🇮🇩" }
];

function toStripeSmallestUnit(amount, currency = "myr") {
  const curr = String(currency || "myr").toLowerCase();
  const num = Number(amount) || 0;
  if (ZERO_DECIMAL_CURRENCIES.has(curr)) return Math.round(num);
  return Math.round(num * 100);
}

function fromStripeSmallestUnit(amount, currency = "myr") {
  const curr = String(currency || "myr").toLowerCase();
  const num = Number(amount) || 0;
  if (ZERO_DECIMAL_CURRENCIES.has(curr)) return num;
  return Number((num / 100).toFixed(2));
}

function isStripeConfigured() {
  try {
    const key =
      (typeof configService?.get === "function" ? configService.get("STRIPE_SECRET_KEY") : null) ||
      process.env.STRIPE_SECRET_KEY;
    return Boolean(key && key.startsWith("sk_"));
  } catch {
    return false;
  }
}

function getPublishableKey() {
  try {
    const key =
      (typeof configService?.get === "function" ? configService.get("STRIPE_PUBLISHABLE_KEY") : null) ||
      process.env.STRIPE_PUBLISHABLE_KEY;
    return key || null;
  } catch {
    return process.env.STRIPE_PUBLISHABLE_KEY || null;
  }
}

function getStripeClient() {
  const secretKey =
    (typeof configService?.get === "function" ? configService.get("STRIPE_SECRET_KEY") : null) ||
    process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured in the database or environment.");
  }

  if (!stripeClient || cachedKey !== secretKey) {
    stripeClient = new Stripe(secretKey);
    cachedKey = secretKey;
  }

  return stripeClient;
}

function mapStripeStatus(status) {
  switch (status) {
    case "succeeded":
      return "Success";
    case "requires_payment_method":
    case "requires_confirmation":
    case "requires_action":
    case "processing":
      return "Pending";
    case "canceled":
      return "Failed";
    case "requires_capture":
      return "Authorized";
    default:
      return status ? status.charAt(0).toUpperCase() + status.slice(1) : "Pending";
  }
}

// Require authentication for payment configuration
router.get("/config", authMiddleware, async (req, res) => {
  try {
    const isConfigured = isStripeConfigured();
    const publishableKey = getPublishableKey();

    if (!isConfigured) {
      return res.json({
        success: true,
        isConfigured: false,
        publishableKey: null,
        message: "Stripe is not configured."
      });
    }

    let defaultCurrency = "MYR";
    let country = "MY";
    let livemode = false;
    try {
      const stripe = getStripeClient();
      const acc = await stripe.accounts.retrieve().catch(() => null);
      if (acc) {
        country = acc.country || "MY";
        defaultCurrency = (acc.default_currency || "myr").toUpperCase();
        livemode = Boolean(acc.charges_enabled && !String(publishableKey || "").startsWith("pk_test_"));
      }
    } catch (_) {}

    return res.json({
      success: true,
      isConfigured: true,
      publishableKey,
      gateway: "Stripe",
      defaultCurrency,
      country,
      currencies: SUPPORTED_CURRENCIES,
      testmode: !livemode
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// Protected routes (admin & accountant)
router.get("/list", authMiddleware, async (req, res) => {
  try {
    const limit = Number(req.query?.limit) || 50;
    const isConfigured = isStripeConfigured();

    if (!isConfigured) {
      return res.json({
        success: true,
        isConfigured: false,
        total: 0,
        data: []
      });
    }

    const stripe = getStripeClient();
    const [paymentIntentsResult, chargesResult, checkoutSessionsResult] = await Promise.all([
      stripe.paymentIntents.list({
        limit: Math.min(limit, 100),
        expand: ["data.charges.data"]
      }).catch((err) => {
        console.warn("[Stripe] Failed to list PaymentIntents:", err.message);
        return { data: [] };
      }),
      stripe.charges.list({
        limit: Math.min(limit, 100)
      }).catch((err) => {
        console.warn("[Stripe] Failed to list Charges:", err.message);
        return { data: [] };
      }),
      stripe.checkout.sessions.list({
        limit: Math.min(limit, 50)
      }).catch((err) => {
        console.warn("[Stripe] Failed to list Checkout Sessions:", err.message);
        return { data: [] };
      })
    ]);

    const knownPiIds = new Set();
    const knownChargeIds = new Set();

    const piTransactions = (paymentIntentsResult.data || []).map((pi) => {
      knownPiIds.add(pi.id);
      const charge = pi.charges?.data?.[0];
      if (charge?.id) knownChargeIds.add(charge.id);

      const currency = (pi.currency || "myr").toUpperCase();
      const amount = fromStripeSmallestUnit(pi.amount, currency);
      const refunded = charge?.amount_refunded ? fromStripeSmallestUnit(charge.amount_refunded, currency) : 0;
      const isRefunded = refunded > 0;
      const isFullRefund = refunded >= amount;

      let finalStatus = mapStripeStatus(pi.status);
      if (isFullRefund) finalStatus = "Refunded";
      else if (isRefunded) finalStatus = "Partially Refunded";

      const methodDetails = charge?.payment_method_details;
      let methodType = "Card";
      if (methodDetails?.type === "fpx") {
        methodType = `FPX (${methodDetails.fpx?.bank?.toUpperCase() || "Online Banking"})`;
      } else if (methodDetails?.type) {
        methodType = methodDetails.type.toUpperCase();
      } else if (pi.payment_method_types?.[0]) {
        methodType = pi.payment_method_types[0].toUpperCase();
      }

      const customerName = pi.metadata?.customerName || charge?.billing_details?.name || "Customer";
      const customerEmail = pi.receipt_email || charge?.billing_details?.email || pi.metadata?.customerEmail || "";
      const orderId = pi.metadata?.orderId || pi.metadata?.order || `HG-ORD-${pi.created}`;

      return {
        id: pi.id,
        order: orderId,
        customer: customerName,
        email: customerEmail,
        date: new Date(pi.created * 1000).toISOString().slice(0, 10),
        dateTime: new Date(pi.created * 1000).toISOString(),
        method: methodType,
        transferType: "Online Gateway (Stripe)",
        amount,
        currency,
        status: finalStatus,
        reference: charge?.id || pi.id,
        refunded,
        notes: pi.description || pi.metadata?.notes || "Stripe PaymentIntent",
        receiptUrl: charge?.receipt_url || null,
        stripeStatus: pi.status,
        livemode: pi.livemode,
        isStripe: true,
        history: [
          {
            at: new Date(pi.created * 1000).toLocaleString(),
            event: `Payment created (${pi.status})`
          },
          ...(charge?.refunds?.data || []).map((ref) => ({
            at: new Date(ref.created * 1000).toLocaleString(),
            event: `Refund of ${ref.currency.toUpperCase()} ${fromStripeSmallestUnit(ref.amount, ref.currency)} processed (${ref.status})`
          }))
        ]
      };
    });

    const directChargeTransactions = (chargesResult.data || [])
      .filter((ch) => {
        const associatedPi = typeof ch.payment_intent === "string" ? ch.payment_intent : ch.payment_intent?.id;
        if (associatedPi && knownPiIds.has(associatedPi)) return false;
        if (knownChargeIds.has(ch.id)) return false;
        return true;
      })
      .map((ch) => {
        knownChargeIds.add(ch.id);
        const currency = (ch.currency || "myr").toUpperCase();
        const amount = fromStripeSmallestUnit(ch.amount, currency);
        const refunded = ch.amount_refunded ? fromStripeSmallestUnit(ch.amount_refunded, currency) : 0;
        const isFullRefund = refunded >= amount;

        let finalStatus = ch.paid ? "Success" : (ch.status === "failed" ? "Failed" : "Pending");
        if (isFullRefund) finalStatus = "Refunded";
        else if (refunded > 0) finalStatus = "Partially Refunded";

        const customerName = ch.billing_details?.name || ch.metadata?.customerName || "Customer";
        const customerEmail = ch.billing_details?.email || ch.receipt_email || ch.metadata?.customerEmail || "";
        const orderId = ch.metadata?.orderId || `HG-ORD-${ch.created}`;

        return {
          id: ch.id,
          order: orderId,
          customer: customerName,
          email: customerEmail,
          date: new Date(ch.created * 1000).toISOString().slice(0, 10),
          dateTime: new Date(ch.created * 1000).toISOString(),
          method: (ch.payment_method_details?.type || "Card").toUpperCase(),
          transferType: "Direct Charge (Stripe)",
          amount,
          currency,
          status: finalStatus,
          reference: ch.id,
          refunded,
          notes: ch.description || "Stripe Charge",
          receiptUrl: ch.receipt_url || null,
          stripeStatus: ch.status,
          livemode: ch.livemode,
          isStripe: true,
          history: [
            {
              at: new Date(ch.created * 1000).toLocaleString(),
              event: `Direct Charge created (${ch.status})`
            }
          ]
        };
      });

    const sessionTransactions = (checkoutSessionsResult.data || [])
      .filter((sess) => {
        const associatedPi = typeof sess.payment_intent === "string" ? sess.payment_intent : sess.payment_intent?.id;
        return !associatedPi || !knownPiIds.has(associatedPi);
      })
      .map((sess) => {
        let finalStatus = "Pending";
        if (sess.payment_status === "paid") finalStatus = "Success";
        else if (sess.status === "expired") finalStatus = "Failed";

        const currency = (sess.currency || "myr").toUpperCase();
        const totalAmount = sess.amount_total ? fromStripeSmallestUnit(sess.amount_total, currency) : 0;
        const customerName = sess.customer_details?.name || sess.metadata?.customerName || "Customer";
        const customerEmail = sess.customer_details?.email || sess.customer_email || sess.metadata?.customerEmail || "";
        const orderId = sess.metadata?.orderId || `HG-ORD-${sess.created}`;

        return {
          id: sess.id,
          order: orderId,
          customer: customerName,
          email: customerEmail,
          date: new Date(sess.created * 1000).toISOString().slice(0, 10),
          dateTime: new Date(sess.created * 1000).toISOString(),
          method: "CARD (CHECKOUT LINK)",
          transferType: "Hosted Checkout (Stripe)",
          amount: totalAmount,
          currency,
          status: finalStatus,
          reference: sess.id,
          refunded: 0,
          notes: sess.metadata?.description || "Stripe Hosted Checkout Link",
          receiptUrl: null,
          sessionUrl: sess.url || null,
          stripeStatus: sess.status,
          livemode: sess.livemode,
          isStripe: true,
          history: [
            {
              at: new Date(sess.created * 1000).toLocaleString(),
              event: `Stripe checkout session created (${sess.status})`
            }
          ]
        };
      });

    const transactions = [...piTransactions, ...directChargeTransactions, ...sessionTransactions];
    transactions.sort((a, b) => new Date(b.dateTime).getTime() - new Date(a.dateTime).getTime());

    return res.json({
      success: true,
      isConfigured: true,
      total: transactions.length,
      data: transactions
    });
  } catch (error) {
    console.error("[Payment Routes] Failed to fetch payments:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve transactions from Stripe."
    });
  }
});

router.post("/checkout", authMiddleware, async (req, res) => {
  try {
    const { amount, currency = "myr", customerEmail, customerName, orderId, description, successUrl, cancelUrl } = req.body;
    if (!amount) {
      return res.status(400).json({ success: false, message: "Payment amount is required." });
    }

    const stripe = getStripeClient();
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ success: false, message: "Invalid payment amount." });
    }

    const cleanCurrency = String(currency || "myr").toLowerCase().trim();
    const cleanOrderId = orderId || `HG-ORD-${Date.now()}`;
    const cleanCustomerName = customerName || "Customer";
    const smallestUnitAmount = toStripeSmallestUnit(numAmount, cleanCurrency);

    const baseFrontendUrl = (
      configService.get("WEBSITE_URL") ||
      configService.get("FRONTEND_URL") ||
      process.env.WEBSITE_URL ||
      process.env.FRONTEND_URL ||
      "http://localhost:5173"
    ).replace(/\/$/, "");
    let allowedOrigin = null;
    try {
      allowedOrigin = new URL(baseFrontendUrl).origin;
    } catch {
      allowedOrigin = "http://localhost:5173";
    }
    const validateRedirectUrl = (candidate, fallback) => {
      if (!candidate) return fallback;
      try {
        const parsed = new URL(String(candidate));
        if (parsed.origin === allowedOrigin) return parsed.toString();
      } catch {}
      return null;
    };
    const safeSuccessUrl = validateRedirectUrl(
      successUrl,
      `${baseFrontendUrl}/payments?status=success&session_id={CHECKOUT_SESSION_ID}`
    );
    const safeCancelUrl = validateRedirectUrl(
      cancelUrl,
      `${baseFrontendUrl}/payments?status=cancelled`
    );
    if (!safeSuccessUrl || !safeCancelUrl) {
      return res.status(400).json({ success: false, message: "Invalid redirect URL origin." });
    }

    const session = await stripe.checkout.sessions.create({
      line_items: [
        {
          price_data: {
            currency: cleanCurrency,
            product_data: {
              name: `Order ${cleanOrderId}`,
              description: description || `Herbs Green Organic order for ${cleanCustomerName}`
            },
            unit_amount: smallestUnitAmount
          },
          quantity: 1
        }
      ],
      mode: "payment",
      customer_email: customerEmail || undefined,
      success_url: safeSuccessUrl,
      cancel_url: safeCancelUrl,
      metadata: {
        orderId: cleanOrderId,
        customerName: cleanCustomerName,
        customerEmail: customerEmail || "",
        currency: cleanCurrency.toUpperCase()
      }
    });

    return res.status(201).json({
      success: true,
      sessionId: session.id,
      sessionUrl: session.url,
      amount: numAmount,
      currency: cleanCurrency.toUpperCase(),
      orderId: cleanOrderId
    });
  } catch (error) {
    console.error("[Payment Routes] Checkout session error:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create Stripe checkout session."
    });
  }
});

router.post("/create-intent", authMiddleware, async (req, res) => {
  try {
    const { amount, currency = "myr", customerEmail, customerName, orderId, description } = req.body;
    if (!amount) {
      return res.status(400).json({ success: false, message: "Payment amount is required." });
    }

    const stripe = getStripeClient();
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ success: false, message: "Invalid payment amount." });
    }

    const cleanCurrency = String(currency || "myr").toLowerCase().trim();
    const cleanOrderId = orderId || `HG-ORD-${Date.now()}`;
    const smallestUnitAmount = toStripeSmallestUnit(numAmount, cleanCurrency);

    const paymentIntent = await stripe.paymentIntents.create({
      amount: smallestUnitAmount,
      currency: cleanCurrency,
      receipt_email: customerEmail || undefined,
      description: description || `Payment for order ${cleanOrderId}`,
      metadata: {
        orderId: cleanOrderId,
        customerName: customerName || "Customer",
        customerEmail: customerEmail || "",
        currency: cleanCurrency.toUpperCase()
      }
    });

    return res.status(201).json({
      success: true,
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount: numAmount,
      currency: cleanCurrency.toUpperCase()
    });
  } catch (error) {
    console.error("[Payment Routes] PaymentIntent error:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create PaymentIntent."
    });
  }
});

router.post("/refund", authMiddleware, adminOnly, async (req, res) => {
  try {
    const { paymentId, id, amount, reason, currency } = req.body;
    const targetId = paymentId || id;
    if (!targetId) {
      return res.status(400).json({ success: false, message: "Payment ID is required for refund." });
    }

    const stripe = getStripeClient();
    const cleanId = String(targetId).trim();
    let resolvedId = cleanId;
    let resolvedCurrency = currency ? String(currency).toLowerCase().trim() : null;

    if (cleanId.startsWith("cs_")) {
      const session = await stripe.checkout.sessions.retrieve(cleanId);
      if (session.currency) resolvedCurrency = session.currency.toLowerCase();
      if (session.payment_intent) {
        resolvedId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent.id;
      } else {
        if (session.status === "open") {
          await stripe.checkout.sessions.expire(cleanId);
          return res.json({
            success: true,
            status: "canceled",
            message: "Unpaid Stripe checkout session has been expired/canceled."
          });
        }
        return res.status(400).json({
          success: false,
          message: "This checkout session has not been paid yet, so it cannot be refunded."
        });
      }
    }

    const refundPayload = {
      reason: reason || "requested_by_customer"
    };

    if (resolvedId.startsWith("pi_")) {
      refundPayload.payment_intent = resolvedId;
    } else if (resolvedId.startsWith("ch_")) {
      refundPayload.charge = resolvedId;
    } else {
      return res.status(400).json({
        success: false,
        message: "Invalid Stripe transaction ID. Expected 'pi_...', 'ch_...', or 'cs_...'"
      });
    }

    if (amount !== undefined && amount !== null && Number(amount) > 0) {
      if (!resolvedCurrency) {
        if (resolvedId.startsWith("pi_")) {
          const pi = await stripe.paymentIntents.retrieve(resolvedId);
          resolvedCurrency = (pi.currency || "myr").toLowerCase();
        } else if (resolvedId.startsWith("ch_")) {
          const ch = await stripe.charges.retrieve(resolvedId);
          resolvedCurrency = (ch.currency || "myr").toLowerCase();
        }
      }
      refundPayload.amount = toStripeSmallestUnit(Number(amount), resolvedCurrency || "myr");
    }

    const refund = await stripe.refunds.create(refundPayload);
    const curr = (refund.currency || "myr").toUpperCase();
    return res.json({
      success: true,
      refundId: refund.id,
      amount: fromStripeSmallestUnit(refund.amount, curr),
      currency: curr,
      status: refund.status
    });
  } catch (error) {
    console.error("[Payment Routes] Refund error:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to process refund with Stripe."
    });
  }
});

router.SUPPORTED_CURRENCIES = SUPPORTED_CURRENCIES;
module.exports = router;
