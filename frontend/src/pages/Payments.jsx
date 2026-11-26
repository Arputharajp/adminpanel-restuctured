import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Pagination from "../components/Pagination";
import ExcelExport from "../components/ExcelExport";
import paymentService from "../services/paymentService";
import {
  Download,
  Plus,
  Search,
  Wallet,
  Clock3,
  RotateCcw,
  Eye,
  X,
  Filter,
  AlertCircle,
  Receipt,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  CreditCard,
  ShieldCheck,
  CheckCircle2,
  Globe,
  Landmark,
  ArrowLeftRight,
  Banknote,
  Smartphone,
  Building2,
  Coins
} from "lucide-react";

// ============================================================================
// CONSTANTS & MULTI-CURRENCY CONFIGURATION
// ============================================================================

export const CURRENCIES = [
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

/** Storage key for offline/demo payments ledger in browser localStorage */
const STORAGE_KEY = "herbsGreenPayments";

/** Initial fallback demo payment records */
const INITIAL_PAYMENTS = [
  {
    id: "PAY-20261120-001",
    order: "HG-ORD-1082",
    customer: "Ahmad Zaki",
    email: "ahmad.zaki@example.com",
    date: "2026-11-20",
    dateTime: "2026-11-20T10:15:00.000Z",
    method: "Bank Transfer",
    transferType: "Local Bank Transfer",
    bankName: "Maybank",
    accountNumber: "514012348899",
    currency: "MYR",
    amount: 350.00,
    status: "Success",
    reference: "MBB20261120-994",
    refunded: 0,
    notes: "Direct bank transfer confirmation via Maybank2u",
    history: [{ at: "2026-11-20 10:15", event: "Bank transfer verified and recorded" }],
  },
  {
    id: "PAY-20261028-001",
    order: "HG-ORD-1048",
    customer: "Priya Kumar",
    email: "priya.kumar@example.com",
    date: "2026-10-28",
    dateTime: "2026-10-28T10:24:00.000Z",
    method: "UPI",
    transferType: "UPI Transfer",
    bankName: "State Bank of India",
    accountNumber: "",
    currency: "INR",
    amount: 1299.00,
    status: "Success",
    reference: "UPI982341",
    refunded: 0,
    notes: "UPI payment via QR code scan",
    history: [{ at: "2026-10-28 10:24", event: "Payment captured successfully via UPI" }],
  },
  {
    id: "PAY-20261028-002",
    order: "HG-ORD-1049",
    customer: "John Miller",
    email: "john.miller@example.com",
    date: "2026-10-28",
    dateTime: "2026-10-28T11:05:00.000Z",
    method: "Wire Transfer (SWIFT)",
    transferType: "International Wire (SWIFT)",
    bankName: "Chase Bank",
    accountNumber: "US98CHAS000123",
    currency: "USD",
    amount: 250.00,
    status: "Pending",
    reference: "SWIFT-CHASUS33-882",
    refunded: 0,
    notes: "International wire transfer awaiting clearance",
    history: [{ at: "2026-10-28 11:05", event: "International wire initiated by customer" }],
  }
];

/** Blank template for adding a bank wire transfer */
const BLANK_BANK_TRANSFER_FORM = {
  order: "",
  customer: "",
  email: "",
  currency: "MYR",
  amount: "",
  transferType: "Local Bank Transfer",
  bankName: "",
  accountNumber: "",
  reference: "",
  date: new Date().toISOString().slice(0, 10),
  status: "Success",
  notes: "",
};

/** Blank template for manual cash/cheque/UPI transaction */
const BLANK_MANUAL_FORM = {
  order: "",
  customer: "",
  email: "",
  currency: "MYR",
  amount: "",
  method: "Cash",
  reference: "",
  date: new Date().toISOString().slice(0, 10),
  status: "Success",
  notes: "",
};

// ============================================================================
// HELPER UTILITIES
// ============================================================================

/** Safely reads offline payments from browser localStorage */
const readStoredPayments = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PAYMENTS;
    const value = JSON.parse(raw);
    return Array.isArray(value) && value.length > 0 ? value : INITIAL_PAYMENTS;
  } catch (err) {
    console.error("Failed to read payments from storage:", err);
    return INITIAL_PAYMENTS;
  }
};

/** Formats a monetary number into dynamic multi-currency representation */
export const formatCurrency = (value, currency = "MYR") => {
  const code = String(currency || "MYR").toUpperCase().trim();
  const num = Number(value) || 0;
  const meta = CURRENCIES.find((c) => c.code === code);

  try {
    return new Intl.NumberFormat(meta?.locale || "en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    const symbol = meta?.symbol || code;
    return `${symbol} ${num.toFixed(2)}`;
  }
};

/** Retrieve metadata for a currency code */
export const getCurrencyMeta = (code = "MYR") => {
  const cleanCode = String(code || "MYR").toUpperCase().trim();
  return (
    CURRENCIES.find((c) => c.code === cleanCode) || {
      code: cleanCode,
      symbol: cleanCode,
      name: cleanCode,
      flag: "🌐",
    }
  );
};

// ============================================================================
// UI SUB-COMPONENTS
// ============================================================================

/** Metric summary card */
function MetricStatCard({ label, value, icon, note, currencyBadge }) {
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="muted text-sm">{label}</p>
            {currencyBadge && (
              <span className="rounded bg-emerald-100/70 dark:bg-emerald-950/60 px-1.5 py-0.2 text-[10px] font-bold text-emerald-800 dark:text-emerald-300">
                {currencyBadge}
              </span>
            )}
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
            {value}
          </p>
          <p className="muted mt-1 text-xs">{note}</p>
        </div>
        <span className="rounded-xl bg-emerald-50 p-3 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 shrink-0">
          {icon}
        </span>
      </div>
    </div>
  );
}

/** Form input with label */
function FormInputField({ label, ...props }) {
  return (
    <label className="block text-sm">
      <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
        {label}
      </span>
      <input {...props} className="input" />
    </label>
  );
}

/** Status badge pill */
function PaymentStatusBadge({ status }) {
  const statusStyles = {
    Success: "bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/40",
    Pending: "bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/40",
    Processing: "bg-blue-50 text-blue-700 border border-blue-200/60 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/40",
    Failed: "bg-rose-50 text-rose-700 border border-rose-200/60 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/40",
    Refunded: "bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700",
    "Partially Refunded": "bg-violet-50 text-violet-700 border border-violet-200/60 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/40",
  };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        statusStyles[status] || "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
      }`}
    >
      {status === "Success" && <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />}
      {status === "Pending" && <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-amber-500" />}
      {status === "Processing" && <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />}
      {status}
    </span>
  );
}

// ============================================================================
// MAIN COMPONENT: Payments
// ============================================================================

export default function Payments() {
  // --------------------------------------------------------------------------
  // STATE MANAGEMENT
  // --------------------------------------------------------------------------
  const [payments, setPayments] = useState(readStoredPayments);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [stripeConfig, setStripeConfig] = useState(null);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState("All"); // All | MYR | USD | INR | EUR | etc.
  const [statusFilter, setStatusFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All");
  const [sourceFilter, setSourceFilter] = useState("All"); // All | stripe | bank_transfer | manual
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortOption, setSortOption] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modal dialog states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState("stripe"); // "stripe" | "bank_transfer" | "manual"
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [toastMessage, setToastMessage] = useState(null);

  // Stripe Checkout Creation Form & Result
  const [stripeForm, setStripeForm] = useState(() => ({
    order: `HG-ORD-${Date.now().toString().slice(-6)}`,
    customerName: "",
    customerEmail: "",
    amount: "",
    currency: "MYR",
    description: "Herbs Green Organic Products Order",
  }));
  const [createdCheckout, setCreatedCheckout] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCard, setCopiedCard] = useState(false);

  // Bank Transfer Form
  const [bankFormData, setBankFormData] = useState(BLANK_BANK_TRANSFER_FORM);

  // Offline / Manual Form
  const [manualFormData, setManualFormData] = useState(BLANK_MANUAL_FORM);

  // Refund states
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundAmount, setRefundAmount] = useState("");
  const [refundReason, setRefundReason] = useState("requested_by_customer");
  const [isRefunding, setIsRefunding] = useState(false);

  // Detail Drawer
  const [detailTransaction, setDetailTransaction] = useState(null);

  // --------------------------------------------------------------------------
  // DATA FETCHING: STRIPE CONFIG & TRANSACTIONS
  // --------------------------------------------------------------------------

  /** Fetch gateway status & configuration */
  const fetchGatewayConfig = async () => {
    try {
      const data = await paymentService.getConfig();
      if (data && data.success) {
        setStripeConfig(data);
        if (data.defaultCurrency) {
          setStripeForm((prev) => ({ ...prev, currency: data.defaultCurrency }));
          setBankFormData((prev) => ({ ...prev, currency: data.defaultCurrency }));
          setManualFormData((prev) => ({ ...prev, currency: data.defaultCurrency }));
        }
      }
    } catch (err) {
      console.warn("Could not retrieve Stripe config:", err.message);
    }
  };

  /** Fetch live payments from Stripe and reconcile with offline entries */
  const fetchPayments = async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setSyncing(true);

    try {
      const result = await paymentService.getPayments(100);
      const stripeItems = (result && result.success && Array.isArray(result.data)) ? result.data : [];

      setPayments((prev) => {
        const localItems = prev.filter((item) => !item.isStripe);
        const stripeIds = new Set(stripeItems.map((s) => s.id));
        const nonDuplicateLocal = localItems.filter((l) => !stripeIds.has(l.id));

        const combined = [...stripeItems, ...nonDuplicateLocal];
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nonDuplicateLocal));
        return combined;
      });

      if (!isInitial) {
        showToast("success", `Synced successfully: ${stripeItems.length} Stripe transaction(s) loaded.`);
      }
    } catch (err) {
      console.error("Failed to sync payments from Stripe:", err);
      if (!isInitial) {
        showToast("error", err.response?.data?.message || err.message || "Failed to sync with Stripe.");
      }
    } finally {
      setLoading(false);
      setSyncing(false);
    }
  };

  useEffect(() => {
    fetchGatewayConfig();
    fetchPayments(true);
  }, []);

  /** Show temporary feedback toast */
  const showToast = (type, text) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // --------------------------------------------------------------------------
  // FILTERING, SORTING & PAGINATION
  // --------------------------------------------------------------------------

  const filteredPayments = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return payments
      .filter((item) => {
        const itemCurrency = (item.currency || "MYR").toUpperCase();
        const matchCurrency = currencyFilter === "All" || itemCurrency === currencyFilter.toUpperCase();

        const matchStatus = statusFilter === "All" || item.status === statusFilter;
        const methodStr = `${item.method || ""} ${item.transferType || ""}`.toUpperCase();
        const matchMethod = methodFilter === "All" || methodStr.includes(methodFilter.toUpperCase());

        const matchSource =
          sourceFilter === "All" ||
          (sourceFilter === "stripe" && item.isStripe) ||
          (sourceFilter === "bank_transfer" && !item.isStripe && (item.transferType?.toLowerCase().includes("bank") || item.transferType?.toLowerCase().includes("wire"))) ||
          (sourceFilter === "manual" && !item.isStripe && !item.transferType?.toLowerCase().includes("bank") && !item.transferType?.toLowerCase().includes("wire"));

        const matchFrom = !fromDate || item.date >= fromDate;
        const matchTo = !toDate || item.date <= toDate;

        const searchableFields = [
          item.id,
          item.order,
          item.customer,
          item.email,
          item.method,
          item.transferType,
          item.bankName,
          item.accountNumber,
          item.reference,
          item.currency,
          item.notes,
        ];

        const matchQuery =
          !query ||
          searchableFields.some((field) =>
            String(field || "").toLowerCase().includes(query)
          );

        return matchCurrency && matchStatus && matchMethod && matchSource && matchFrom && matchTo && matchQuery;
      })
      .sort((a, b) => {
        if (sortOption === "amount") return (b.amount || 0) - (a.amount || 0);
        if (sortOption === "oldest") return (a.date || "").localeCompare(b.date || "");
        return (b.dateTime || b.date || "").localeCompare(a.dateTime || a.date || "");
      });
  }, [payments, searchQuery, currencyFilter, statusFilter, methodFilter, sourceFilter, fromDate, toDate, sortOption]);

  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / pageSize));
  const paginatedPayments = filteredPayments.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, currencyFilter, statusFilter, methodFilter, sourceFilter, fromDate, toDate, sortOption, pageSize]);

  // --------------------------------------------------------------------------
  // MULTI-CURRENCY METRICS COMPUTATION
  // --------------------------------------------------------------------------
  const activeCurrency = currencyFilter !== "All" ? currencyFilter : (stripeConfig?.defaultCurrency || "MYR");

  // Filter payments matching the active currency for coherent monetary math
  const currencyMatchedPayments = payments.filter((p) => {
    if (currencyFilter !== "All") {
      return (p.currency || "MYR").toUpperCase() === currencyFilter.toUpperCase();
    }
    // If "All", show metrics for the primary account currency
    return (p.currency || "MYR").toUpperCase() === activeCurrency.toUpperCase();
  });

  const successfulList = currencyMatchedPayments.filter(
    (p) => p.status === "Success" || p.status === "Partially Refunded"
  );
  const grossCollected = successfulList.reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const totalRefunded = currencyMatchedPayments.reduce((sum, p) => sum + Number(p.refunded || 0), 0);
  const pendingAmount = currencyMatchedPayments
    .filter((p) => p.status === "Pending" || p.status === "Processing")
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const netRevenue = grossCollected - totalRefunded;

  // Breakdown of all active currencies present in payments
  const currencyCounts = useMemo(() => {
    const counts = {};
    payments.forEach((p) => {
      const c = (p.currency || "MYR").toUpperCase();
      counts[c] = (counts[c] || 0) + 1;
    });
    return counts;
  }, [payments]);

  // --------------------------------------------------------------------------
  // USER ACTION HANDLERS
  // --------------------------------------------------------------------------

  /** Open create payment / transfer modal */
  const handleOpenCreateModal = () => {
    setFormError("");
    setCreatedCheckout(null);
    setCopiedLink(false);
    const defCurr = stripeConfig?.defaultCurrency || "MYR";
    setStripeForm({
      order: `HG-ORD-${Date.now().toString().slice(-6)}`,
      customerName: "",
      customerEmail: "",
      amount: "",
      currency: defCurr,
      description: "Herbs Green Organic Products Order",
    });
    setBankFormData({
      ...BLANK_BANK_TRANSFER_FORM,
      order: `HG-ORD-${Date.now().toString().slice(-6)}`,
      currency: defCurr,
    });
    setManualFormData({
      ...BLANK_MANUAL_FORM,
      order: `HG-ORD-${Date.now().toString().slice(-6)}`,
      currency: defCurr,
    });
    setModalTab("stripe");
    setIsCreateModalOpen(true);
  };

  /** Create Stripe Hosted Checkout Session */
  const handleCreateStripeCheckout = async (e) => {
    e.preventDefault();
    setFormError("");

    const numAmount = Number(stripeForm.amount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFormError("Please enter a valid payment amount greater than 0.");
      return;
    }

    if (!stripeForm.customerName.trim()) {
      setFormError("Customer name is required.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await paymentService.createCheckoutSession({
        amount: numAmount,
        currency: stripeForm.currency.toLowerCase(),
        customerEmail: stripeForm.customerEmail.trim() || undefined,
        customerName: stripeForm.customerName.trim(),
        orderId: stripeForm.order.trim() || `HG-ORD-${Date.now().toString().slice(-6)}`,
        description: stripeForm.description.trim(),
      });

      if (response && response.success && response.sessionUrl) {
        setCreatedCheckout(response);
        showToast("success", `Stripe ${response.currency} Checkout session generated successfully!`);
        fetchPayments(false);
      } else {
        setFormError(response?.message || "Failed to generate checkout session.");
      }
    } catch (err) {
      console.error("Create Stripe checkout error:", err);
      setFormError(err.response?.data?.message || err.message || "Failed to create Stripe checkout session.");
    } finally {
      setIsSubmitting(false);
    }
  };

  /** Record a Bank Wire / Currency Transfer */
  const handleAddBankTransfer = (e) => {
    e.preventDefault();
    const parsedAmount = Number(bankFormData.amount);

    if (
      !bankFormData.order.trim() ||
      !bankFormData.customer.trim() ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      setFormError("Order ID, customer name, and a valid amount are required.");
      return;
    }

    const newTransfer = {
      id: `TRF-${Date.now()}`,
      order: bankFormData.order.trim(),
      customer: bankFormData.customer.trim(),
      email: bankFormData.email.trim(),
      currency: (bankFormData.currency || "MYR").toUpperCase(),
      amount: parsedAmount,
      method: "Bank Transfer",
      transferType: bankFormData.transferType,
      bankName: bankFormData.bankName.trim() || "Commercial Bank",
      accountNumber: bankFormData.accountNumber.trim(),
      reference: bankFormData.reference.trim() || `REF-${Date.now().toString().slice(-6)}`,
      date: bankFormData.date,
      dateTime: new Date(bankFormData.date).toISOString(),
      status: bankFormData.status,
      refunded: 0,
      notes: bankFormData.notes.trim() || `${bankFormData.transferType} via ${bankFormData.bankName}`,
      isStripe: false,
      history: [
        {
          at: new Date().toLocaleString(),
          event: `${bankFormData.transferType} of ${bankFormData.currency} ${parsedAmount.toFixed(2)} recorded (${bankFormData.status})`,
        },
      ],
    };

    setPayments((prev) => {
      const updated = [newTransfer, ...prev];
      const localOnly = updated.filter((item) => !item.isStripe);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localOnly));
      return updated;
    });

    setIsCreateModalOpen(false);
    setBankFormData(BLANK_BANK_TRANSFER_FORM);
    setFormError("");
    showToast("success", `${newTransfer.currency} Bank Transfer recorded successfully.`);
  };

  /** Record a manual offline transaction */
  const handleAddManualPayment = (e) => {
    e.preventDefault();
    const parsedAmount = Number(manualFormData.amount);

    if (
      !manualFormData.order.trim() ||
      !manualFormData.customer.trim() ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      setFormError("Order ID, customer name, and a valid amount are required.");
      return;
    }

    const newTransaction = {
      id: `PAY-${Date.now()}`,
      order: manualFormData.order.trim(),
      customer: manualFormData.customer.trim(),
      email: manualFormData.email.trim(),
      currency: (manualFormData.currency || "MYR").toUpperCase(),
      amount: parsedAmount,
      method: manualFormData.method,
      transferType: "Manual Offline",
      reference: manualFormData.reference.trim() || `REF-${Date.now().toString().slice(-6)}`,
      date: manualFormData.date,
      dateTime: new Date(manualFormData.date).toISOString(),
      status: manualFormData.status,
      refunded: 0,
      notes: manualFormData.notes.trim(),
      isStripe: false,
      history: [
        {
          at: new Date().toLocaleString(),
          event: `Manual ${manualFormData.method} payment of ${manualFormData.currency} ${parsedAmount.toFixed(2)} recorded`,
        },
      ],
    };

    setPayments((prev) => {
      const updated = [newTransaction, ...prev];
      const localOnly = updated.filter((item) => !item.isStripe);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localOnly));
      return updated;
    });

    setIsCreateModalOpen(false);
    setManualFormData(BLANK_MANUAL_FORM);
    setFormError("");
    showToast("success", "Offline transaction recorded successfully.");
  };

  /** Mark a pending offline/bank transfer as Completed / Success */
  const handleMarkCompleted = (item) => {
    setPayments((prev) => {
      const updated = prev.map((p) => {
        if (p.id === item.id) {
          return {
            ...p,
            status: "Success",
            history: [
              ...(p.history || []),
              {
                at: new Date().toLocaleString(),
                event: "Status updated to Success / Completed by Admin",
              },
            ],
          };
        }
        return p;
      });
      const localOnly = updated.filter((x) => !x.isStripe);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(localOnly));
      return updated;
    });
    showToast("success", `Transaction ${item.id} marked as Success!`);
  };

  /** Copy checkout link to clipboard */
  const handleCopyCheckoutLink = (url) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  /** Copy test card number */
  const handleCopyTestCard = () => {
    navigator.clipboard.writeText("4242424242424242");
    setCopiedCard(true);
    setTimeout(() => setCopiedCard(false), 2500);
  };

  /** Open refund dialog */
  const handleOpenRefund = (payment) => {
    setFormError("");
    const maxRefund = Number(payment.amount) - Number(payment.refunded || 0);
    setRefundAmount(maxRefund > 0 ? String(maxRefund) : "");
    setRefundReason("requested_by_customer");
    setRefundTarget(payment);
  };

  /** Process refund */
  const handleApplyRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;

    const parsedRefund = Number(refundAmount);
    const maxRefund = Number(refundTarget.amount) - Number(refundTarget.refunded || 0);

    if (!Number.isFinite(parsedRefund) || parsedRefund <= 0 || parsedRefund > maxRefund) {
      setFormError(`Please enter a valid refund amount between 0.01 and ${maxRefund.toFixed(2)}.`);
      return;
    }

    setIsRefunding(true);
    setFormError("");

    try {
      if (refundTarget.isStripe) {
        const result = await paymentService.refundPayment({
          paymentId: refundTarget.id,
          amount: parsedRefund,
          reason: refundReason,
        });

        if (result && result.success) {
          showToast("success", `Stripe refund of ${formatCurrency(result.amount, result.currency)} completed!`);
          fetchPayments(false);
          setRefundTarget(null);
        } else {
          setFormError(result?.message || "Failed to process Stripe refund.");
        }
      } else {
        // Local refund for offline/bank transfer ledger
        setPayments((prev) => {
          const updated = prev.map((item) => {
            if (item.id === refundTarget.id) {
              const newRefundTotal = Number(item.refunded || 0) + parsedRefund;
              const isFull = newRefundTotal >= Number(item.amount);
              return {
                ...item,
                refunded: Number(newRefundTotal.toFixed(2)),
                status: isFull ? "Refunded" : "Partially Refunded",
                history: [
                  ...(item.history || []),
                  {
                    at: new Date().toLocaleString(),
                    event: `Offline refund of ${item.currency} ${parsedRefund.toFixed(2)} processed (${refundReason})`,
                  },
                ],
              };
            }
            return item;
          });
          const localOnly = updated.filter((x) => !x.isStripe);
          localStorage.setItem(STORAGE_KEY, JSON.stringify(localOnly));
          return updated;
        });

        showToast("success", `Offline refund of ${formatCurrency(parsedRefund, refundTarget.currency)} recorded.`);
        setRefundTarget(null);
      }
    } catch (err) {
      console.error("Refund processing failed:", err);
      setFormError(err.response?.data?.message || err.message || "Failed to process refund.");
    } finally {
      setIsRefunding(false);
    }
  };

  /** Clear all filter fields */
  const handleClearFilters = () => {
    setSearchQuery("");
    setCurrencyFilter("All");
    setStatusFilter("All");
    setMethodFilter("All");
    setSourceFilter("All");
    setFromDate("");
    setToDate("");
    setSortOption("newest");
  };

  // --------------------------------------------------------------------------
  // EXPORT EXCEL DATA PREPARATION
  // --------------------------------------------------------------------------
  const excelExportHeaders = [
    { label: "S.No", key: "sno" },
    { label: "Transaction ID", key: "id" },
    { label: "Order ID", key: "order" },
    { label: "Customer Name", key: "customer" },
    { label: "Customer Email", key: "email" },
    { label: "Date", key: "date" },
    { label: "Method / Type", key: "method" },
    { label: "Transfer Details", key: "transferType" },
    { label: "Currency", key: "currency" },
    { label: "Amount", key: "amount" },
    { label: "Refunded", key: "refunded" },
    { label: "Net Settled", key: "net" },
    { label: "Status", key: "status" },
    { label: "Reference", key: "reference" },
    { label: "Notes", key: "notes" },
  ];

  const excelExportData = filteredPayments.map((item, idx) => ({
    sno: idx + 1,
    id: item.id,
    order: item.order,
    customer: item.customer,
    email: item.email || "",
    date: item.dateTime ? new Date(item.dateTime).toLocaleString() : item.date,
    method: item.method || "Card",
    transferType: item.transferType || item.bankName || "",
    currency: item.currency || "MYR",
    amount: Number(item.amount || 0).toFixed(2),
    refunded: Number(item.refunded || 0).toFixed(2),
    net: (Number(item.amount || 0) - Number(item.refunded || 0)).toFixed(2),
    status: item.status,
    reference: item.reference || "",
    notes: item.notes || "",
  }));

  // --------------------------------------------------------------------------
  // RENDER COMPONENT
  // --------------------------------------------------------------------------

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      {/* Toast Feedback Notification */}
      {toastMessage && (
        <div
          className={`fixed top-5 right-5 z-[10000] flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-xl transition-all animate-slideDown ${
            toastMessage.type === "success"
              ? "bg-emerald-600 text-white"
              : "bg-rose-600 text-white"
          }`}
        >
          {toastMessage.type === "success" ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          {toastMessage.text}
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Payments & Currency Transfers
            </h1>
            <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Multi-Currency
            </span>
          </div>
          <p className="muted mt-1 text-sm">
            Manage Stripe payment gateways, international currency transfers, bank wires, and transactions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Sync Button */}
          <button
            type="button"
            onClick={() => fetchPayments(false)}
            disabled={syncing || loading}
            className="btn text-xs py-2 px-3 inline-flex items-center gap-1.5"
            title="Fetch live transactions from Stripe"
          >
            <RefreshCw size={14} className={syncing ? "animate-spin text-emerald-600" : ""} />
            <span>{syncing ? "Syncing..." : "Sync Stripe"}</span>
          </button>

          {/* Excel Export */}
          <ExcelExport
            data={excelExportData}
            headers={excelExportHeaders}
            fileName={`HerbsGreen-Payments-${new Date().toISOString().slice(0, 10)}.xlsx`}
            buttonText="Export Excel"
            className="btn text-xs py-2 px-3 inline-flex items-center gap-1.5"
          />

          {/* New Payment / Transfer Button */}
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="btn-primary text-xs py-2 px-3.5 inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus size={16} /> New Payment / Transfer
          </button>
        </div>
      </div>

      {/* Stripe Gateway & Currency Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50/70 via-emerald-50/50 to-indigo-50/70 p-4 text-xs sm:text-sm text-slate-700 dark:border-indigo-900/40 dark:from-indigo-950/40 dark:via-slate-900/60 dark:to-indigo-950/40 dark:text-slate-300">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-indigo-600 p-2 text-white shadow-sm shrink-0">
            <CreditCard size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Stripe Multi-Currency Gateway Active
              </p>
              <span className="rounded bg-indigo-100 px-1.5 py-0.2 text-[10px] font-bold text-indigo-700 dark:bg-indigo-900/60 dark:text-indigo-300">
                {stripeConfig?.country || "MY"} • {stripeConfig?.defaultCurrency || "MYR"}
              </span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">
                SANDBOX
              </span>
            </div>
            <p className="text-slate-600 dark:text-slate-400 mt-0.5">
              Generate hosted checkout links in MYR, USD, INR, EUR, etc. or record bank transfers and wires.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
          <span className="text-xs text-slate-500 font-mono">Test Card: 4242 •••• •••• 4242</span>
          <button
            type="button"
            onClick={handleCopyTestCard}
            className="btn text-xs py-1 px-2.5 inline-flex items-center gap-1 border-indigo-200 bg-white hover:bg-indigo-50 text-indigo-700 dark:bg-slate-800 dark:border-indigo-800 dark:text-indigo-300"
          >
            {copiedCard ? (
              <>
                <Check size={13} className="text-emerald-600" /> Copied!
              </>
            ) : (
              <>
                <Copy size={13} /> Copy Card
              </>
            )}
          </button>
        </div>
      </div>

      {/* KPI Cards (Currency Aware) */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricStatCard
          label="Net collected"
          value={formatCurrency(netRevenue, activeCurrency)}
          icon={<Wallet size={20} />}
          note={`Collected less refunds in ${activeCurrency}`}
          currencyBadge={activeCurrency}
        />
        <MetricStatCard
          label="Gross captured"
          value={formatCurrency(grossCollected, activeCurrency)}
          icon={<Coins size={20} />}
          note={`Total captured in ${activeCurrency}`}
          currencyBadge={activeCurrency}
        />
        <MetricStatCard
          label="Refunds processed"
          value={formatCurrency(totalRefunded, activeCurrency)}
          icon={<RotateCcw size={20} />}
          note={`Total refunds in ${activeCurrency}`}
          currencyBadge={activeCurrency}
        />
        <MetricStatCard
          label="Pending clearance"
          value={formatCurrency(pendingAmount, activeCurrency)}
          icon={<Clock3 size={20} />}
          note={`Awaiting settlement in ${activeCurrency}`}
          currencyBadge={activeCurrency}
        />
      </div>

      {/* Currency Breakdown Pills */}
      {Object.keys(currencyCounts).length > 1 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 font-medium">Currencies in ledger:</span>
          {Object.entries(currencyCounts).map(([curr, count]) => {
            const meta = getCurrencyMeta(curr);
            const isSelected = currencyFilter === curr;
            return (
              <button
                key={curr}
                type="button"
                onClick={() => setCurrencyFilter(isSelected ? "All" : curr)}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border transition-all ${
                  isSelected
                    ? "bg-emerald-600 text-white border-emerald-600 shadow-sm"
                    : "bg-white text-slate-700 border-slate-200 hover:border-emerald-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700"
                }`}
              >
                <span>{meta.flag}</span>
                <span>{curr}</span>
                <span className={`text-[10px] rounded-full px-1.5 py-0.2 ${isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"}`}>
                  {count}
                </span>
              </button>
            );
          })}
          {currencyFilter !== "All" && (
            <button
              type="button"
              onClick={() => setCurrencyFilter("All")}
              className="text-xs text-emerald-600 hover:underline ml-1"
            >
              Show all currencies
            </button>
          )}
        </div>
      )}

      {/* Transactions Table Section */}
      <section className="card overflow-hidden p-0">
        <div className="border-b border-slate-100 p-4 dark:border-slate-800">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
              <Filter size={16} /> Filter transactions & transfers
            </div>
            {loading && (
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                <RefreshCw size={12} className="animate-spin" /> Loading transactions...
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {/* Search */}
            <div className="relative sm:col-span-2 xl:col-span-2">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, Order, Customer, Bank, Ref..."
                className="input pl-9 pr-9"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                  title="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* Currency Filter */}
            <select
              aria-label="Filter currency"
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value)}
              className="input font-medium"
            >
              <option value="All">All Currencies</option>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.code} ({c.symbol}) - {c.name}
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              aria-label="Filter status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input"
            >
              <option value="All">All Statuses</option>
              <option value="Success">Success</option>
              <option value="Pending">Pending</option>
              <option value="Processing">Processing</option>
              <option value="Failed">Failed</option>
              <option value="Refunded">Refunded</option>
              <option value="Partially Refunded">Partially Refunded</option>
            </select>

            {/* Gateway / Transfer Source */}
            <select
              aria-label="Filter source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="input"
            >
              <option value="All">All Sources</option>
              <option value="stripe">Stripe Online Gateway</option>
              <option value="bank_transfer">Bank Wire / Transfer</option>
              <option value="manual">Offline / Manual Ledger</option>
            </select>

            {/* Method Filter */}
            <select
              aria-label="Filter method"
              value={methodFilter}
              onChange={(e) => setMethodFilter(e.target.value)}
              className="input"
            >
              <option value="All">All Methods</option>
              <option value="CARD">Card (Stripe)</option>
              <option value="BANK">Bank Wire / Transfer</option>
              <option value="FPX">FPX / Online Banking</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Wallet">Wallet</option>
            </select>

            {/* From Date */}
            <input
              aria-label="From date"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="input"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Clear filters
            </button>

            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500">
                Showing <strong>{filteredPayments.length}</strong> record(s)
              </span>
              <select
                aria-label="Sort transactions"
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value)}
                className="input w-auto text-xs py-1"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="amount">Highest amount</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold w-12 text-center">S.No</th>
                <th className="px-4 py-3 font-semibold">Transaction ID</th>
                <th className="px-4 py-3 font-semibold">Order ID</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Date & Time</th>
                <th className="px-4 py-3 font-semibold">Transfer / Type</th>
                <th className="px-4 py-3 font-semibold">Currency</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Refunded</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-center">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedPayments.length === 0 ? (
                <tr>
                  <td colSpan="11" className="py-12 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertCircle size={32} className="text-slate-400" />
                      <p className="font-semibold text-slate-700 dark:text-slate-300">
                        No transactions found
                      </p>
                      <p className="text-xs text-slate-400 max-w-sm">
                        No payments match your current search, currency, or filter criteria. Try clearing filters or create a new payment.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedPayments.map((payment, index) => {
                  const currMeta = getCurrencyMeta(payment.currency);
                  const isBankWire = !payment.isStripe && (payment.transferType?.toLowerCase().includes("bank") || payment.transferType?.toLowerCase().includes("wire"));

                  return (
                    <tr
                      key={payment.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      {/* S.No */}
                      <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400 text-center">
                        {(currentPage - 1) * pageSize + index + 1}
                      </td>

                      {/* Transaction ID */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {payment.isStripe ? (
                            <span className="rounded bg-indigo-50 border border-indigo-200/60 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800">
                              STRIPE
                            </span>
                          ) : isBankWire ? (
                            <span className="rounded bg-blue-50 border border-blue-200/60 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800">
                              BANK WIRE
                            </span>
                          ) : (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                              MANUAL
                            </span>
                          )}
                          <p className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[170px]" title={payment.id}>
                            {payment.id}
                          </p>
                        </div>
                        {payment.reference && payment.reference !== payment.id && (
                          <p className="font-mono text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 truncate max-w-[180px]">
                            Ref: {payment.reference}
                          </p>
                        )}
                      </td>

                      {/* Order ID */}
                      <td className="px-4 py-3 font-mono text-xs text-slate-700 dark:text-slate-300 font-semibold">
                        {payment.order}
                      </td>

                      {/* Customer */}
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-800 dark:text-slate-200">
                          {payment.customer || "Customer"}
                        </p>
                        {payment.email && (
                          <p className="text-xs text-slate-400 dark:text-slate-500 truncate max-w-[160px]">
                            {payment.email}
                          </p>
                        )}
                      </td>

                      {/* Date & Time */}
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {payment.dateTime ? new Date(payment.dateTime).toLocaleString(undefined, {
                          dateStyle: "short",
                          timeStyle: "short"
                        }) : payment.date}
                      </td>

                      {/* Transfer / Method */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-xs text-slate-700 dark:text-slate-300">
                          {payment.method?.toUpperCase().includes("CARD") && (
                            <CreditCard size={14} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                          )}
                          {isBankWire && (
                            <Landmark size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                          )}
                          {payment.method?.toUpperCase().includes("UPI") && (
                            <Smartphone size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                          )}
                          {payment.method?.toUpperCase().includes("CASH") && (
                            <Banknote size={14} className="text-amber-600 dark:text-amber-400 shrink-0" />
                          )}
                          <span className="truncate max-w-[140px]" title={payment.transferType || payment.method}>
                            {payment.transferType || payment.method || "Card"}
                          </span>
                        </div>
                        {payment.bankName && (
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 truncate max-w-[140px]">
                            {payment.bankName}
                          </p>
                        )}
                      </td>

                      {/* Currency */}
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 px-2 py-0.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                          <span>{currMeta.flag}</span>
                          <span>{currMeta.code}</span>
                        </span>
                      </td>

                      {/* Amount */}
                      <td className="px-4 py-3 font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatCurrency(payment.amount, payment.currency)}
                      </td>

                      {/* Refunded */}
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {payment.refunded > 0 ? (
                          <span className="font-semibold text-rose-600 dark:text-rose-400">
                            {formatCurrency(payment.refunded, payment.currency)}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <PaymentStatusBadge status={payment.status} />
                      </td>

                      {/* Action Buttons */}
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* View details */}
                          <button
                            type="button"
                            title="View transaction & transfer details"
                            onClick={() => setDetailTransaction(payment)}
                            className="icon-btn hover:text-emerald-600"
                          >
                            <Eye size={15} />
                          </button>

                          {/* Open Stripe Hosted Checkout if sessionUrl present */}
                          {payment.sessionUrl && payment.status === "Pending" && (
                            <a
                              href={payment.sessionUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open Stripe Hosted Checkout"
                              className="inline-flex items-center gap-1 rounded bg-indigo-50 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-300"
                            >
                              <ExternalLink size={12} /> Pay
                            </a>
                          )}

                          {/* View Official Stripe Receipt */}
                          {payment.receiptUrl && (
                            <a
                              href={payment.receiptUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="View official Stripe receipt"
                              className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                            >
                              <Receipt size={12} /> Receipt
                            </a>
                          )}

                          {/* Mark Completed for pending Bank Transfer or Manual */}
                          {payment.status === "Pending" && !payment.isStripe && (
                            <button
                              type="button"
                              onClick={() => handleMarkCompleted(payment)}
                              title="Mark payment as received / completed"
                              className="inline-flex items-center gap-1 rounded bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
                            >
                              <Check size={12} /> Complete
                            </button>
                          )}

                          {/* Stripe / Ledger Refund */}
                          {(payment.status === "Success" || payment.status === "Partially Refunded") && (
                            <button
                              type="button"
                              onClick={() => handleOpenRefund(payment)}
                              title="Process refund"
                              className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                            >
                              <RotateCcw size={12} /> Refund
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="border-t border-slate-100 p-4 dark:border-slate-800">
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={filteredPayments.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="transactions"
          />
        </div>
      </section>

      {/* ====================================================================
          MODAL: RECORD PAYMENT & CURRENCY TRANSFER OPTIONS
      ==================================================================== */}
      {isCreateModalOpen && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsCreateModalOpen(false);
          }}
        >
          <div
            className="relative flex flex-col max-h-[92vh] w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 overflow-hidden animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  New Payment & Currency Transfer
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Choose your currency and transfer option (Stripe Checkout, Bank Wire, or Manual).
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Navigation Tabs: 3 Transfer Options */}
            <div className="flex border-b border-slate-100 bg-slate-50/50 px-6 dark:border-slate-800 dark:bg-slate-900/50 overflow-x-auto">
              <button
                type="button"
                onClick={() => {
                  setModalTab("stripe");
                  setFormError("");
                }}
                className={`py-3 px-4 text-xs font-semibold border-b-2 flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  modalTab === "stripe"
                    ? "border-emerald-600 text-emerald-700 dark:text-emerald-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <CreditCard size={15} /> 1. Stripe Checkout Link (Online)
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalTab("bank_transfer");
                  setFormError("");
                }}
                className={`py-3 px-4 text-xs font-semibold border-b-2 flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  modalTab === "bank_transfer"
                    ? "border-emerald-600 text-emerald-700 dark:text-emerald-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <Landmark size={15} /> 2. Bank Wire / Transfer
              </button>

              <button
                type="button"
                onClick={() => {
                  setModalTab("manual");
                  setFormError("");
                }}
                className={`py-3 px-4 text-xs font-semibold border-b-2 flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  modalTab === "manual"
                    ? "border-emerald-600 text-emerald-700 dark:text-emerald-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                <Receipt size={15} /> 3. Manual / Cash Ledger
              </button>
            </div>

            {/* Modal Body */}
            <div className="modal-scroll flex-1 overflow-y-auto p-6 space-y-4">
              {/* TAB 1: STRIPE CHECKOUT LINK GENERATOR */}
              {modalTab === "stripe" && (
                <div>
                  {createdCheckout ? (
                    /* Success Result View with Copy and Launch Buttons */
                    <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5 dark:border-emerald-900/40 dark:bg-emerald-950/30">
                      <div className="flex items-start gap-3">
                        <div className="rounded-xl bg-emerald-600 p-2 text-white shrink-0">
                          <CheckCircle2 size={22} />
                        </div>
                        <div>
                          <h3 className="font-bold text-slate-900 dark:text-slate-100 text-base">
                            Stripe {createdCheckout.currency} Checkout Link Ready!
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                            Order <strong>{createdCheckout.orderId}</strong> for{" "}
                            <strong>{formatCurrency(createdCheckout.amount, createdCheckout.currency)}</strong>. Share this URL with your customer or open to test payment.
                          </p>
                        </div>
                      </div>

                      {/* Payment URL Box */}
                      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
                        <input
                          type="text"
                          readOnly
                          value={createdCheckout.sessionUrl}
                          className="w-full bg-transparent font-mono text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden px-2"
                        />
                        <button
                          type="button"
                          onClick={() => handleCopyCheckoutLink(createdCheckout.sessionUrl)}
                          className="btn text-xs py-1.5 px-3 shrink-0 inline-flex items-center gap-1"
                        >
                          {copiedLink ? (
                            <>
                              <Check size={14} className="text-emerald-600" /> Copied!
                            </>
                          ) : (
                            <>
                              <Copy size={14} /> Copy Link
                            </>
                          )}
                        </button>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 pt-2">
                        <a
                          href={createdCheckout.sessionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-primary inline-flex items-center gap-1.5 text-xs py-2 px-4"
                        >
                          <ExternalLink size={15} /> Open Stripe Hosted Checkout ↗
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setCreatedCheckout(null);
                            setStripeForm((prev) => ({
                              ...prev,
                              order: `HG-ORD-${Date.now().toString().slice(-6)}`,
                              amount: "",
                            }));
                          }}
                          className="btn text-xs py-2 px-3"
                        >
                          Create Another Link
                        </button>
                      </div>
                    </div>
                  ) : (
                    /* Checkout Form */
                    <form onSubmit={handleCreateStripeCheckout} className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <FormInputField
                          label="Order Reference *"
                          value={stripeForm.order}
                          onChange={(e) => setStripeForm({ ...stripeForm, order: e.target.value })}
                          placeholder="e.g. HG-ORD-1052"
                          required
                        />

                        {/* Currency Option */}
                        <label className="block text-sm">
                          <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                            Transfer Currency *
                          </span>
                          <select
                            value={stripeForm.currency}
                            onChange={(e) => setStripeForm({ ...stripeForm, currency: e.target.value })}
                            className="input font-semibold"
                            required
                          >
                            {CURRENCIES.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.flag} {c.code} ({c.symbol}) - {c.name}
                              </option>
                            ))}
                          </select>
                        </label>

                        <FormInputField
                          label="Customer Name *"
                          value={stripeForm.customerName}
                          onChange={(e) => setStripeForm({ ...stripeForm, customerName: e.target.value })}
                          placeholder="e.g. Priya Kumar or Ahmad Zaki"
                          required
                        />

                        <FormInputField
                          label="Customer Email (for Stripe receipt)"
                          type="email"
                          value={stripeForm.customerEmail}
                          onChange={(e) => setStripeForm({ ...stripeForm, customerEmail: e.target.value })}
                          placeholder="e.g. customer@example.com"
                        />

                        <div className="sm:col-span-2">
                          <label className="block text-sm">
                            <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                              Payment Amount ({getCurrencyMeta(stripeForm.currency).symbol}) *
                            </span>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-slate-500">
                                {getCurrencyMeta(stripeForm.currency).symbol}
                              </span>
                              <input
                                type="number"
                                min="1"
                                step="0.01"
                                value={stripeForm.amount}
                                onChange={(e) => setStripeForm({ ...stripeForm, amount: e.target.value })}
                                placeholder="e.g. 100.00"
                                className="input pl-12"
                                required
                              />
                            </div>
                          </label>
                        </div>

                        <label className="block text-sm sm:col-span-2">
                          <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                            Payment Description
                          </span>
                          <input
                            type="text"
                            value={stripeForm.description}
                            onChange={(e) => setStripeForm({ ...stripeForm, description: e.target.value })}
                            placeholder="e.g. Herbs Green Organic Products Order"
                            className="input"
                          />
                        </label>
                      </div>

                      {formError && (
                        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
                          {formError}
                        </p>
                      )}

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setIsCreateModalOpen(false)}
                          className="btn"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="btn-primary inline-flex items-center gap-1.5"
                        >
                          {isSubmitting ? (
                            <>
                              <RefreshCw size={15} className="animate-spin" /> Generating...
                            </>
                          ) : (
                            <>
                              <ExternalLink size={15} /> Generate Stripe Checkout Link
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* TAB 2: BANK WIRE / CURRENCY TRANSFER */}
              {modalTab === "bank_transfer" && (
                <form onSubmit={handleAddBankTransfer} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormInputField
                      label="Order ID *"
                      value={bankFormData.order}
                      onChange={(e) => setBankFormData({ ...bankFormData, order: e.target.value })}
                      placeholder="e.g. HG-ORD-1090"
                      required
                    />

                    {/* Currency Option */}
                    <label className="block text-sm">
                      <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                        Transfer Currency *
                      </span>
                      <select
                        value={bankFormData.currency}
                        onChange={(e) => setBankFormData({ ...bankFormData, currency: e.target.value })}
                        className="input font-semibold"
                        required
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.code} ({c.symbol}) - {c.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-sm">
                      <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                        Transfer Category *
                      </span>
                      <select
                        value={bankFormData.transferType}
                        onChange={(e) => setBankFormData({ ...bankFormData, transferType: e.target.value })}
                        className="input"
                      >
                        <option value="Local Bank Transfer">Local Bank Transfer</option>
                        <option value="International Wire (SWIFT)">International Wire (SWIFT / Telegraphic)</option>
                        <option value="Direct Debit / FPX">Direct Debit / Online FPX Transfer</option>
                        <option value="Company Account Settlement">Company Account Settlement</option>
                      </select>
                    </label>

                    <label className="block text-sm">
                      <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                        Transfer Amount ({getCurrencyMeta(bankFormData.currency).symbol}) *
                      </span>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-slate-500">
                          {getCurrencyMeta(bankFormData.currency).symbol}
                        </span>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={bankFormData.amount}
                          onChange={(e) => setBankFormData({ ...bankFormData, amount: e.target.value })}
                          placeholder="e.g. 500.00"
                          className="input pl-12"
                          required
                        />
                      </div>
                    </label>

                    <FormInputField
                      label="Customer / Beneficiary Name *"
                      value={bankFormData.customer}
                      onChange={(e) => setBankFormData({ ...bankFormData, customer: e.target.value })}
                      placeholder="e.g. Ahmad Zaki or Priya Kumar"
                      required
                    />

                    <FormInputField
                      label="Customer Email"
                      type="email"
                      value={bankFormData.email}
                      onChange={(e) => setBankFormData({ ...bankFormData, email: e.target.value })}
                      placeholder="e.g. ahmad.zaki@example.com"
                    />

                    <FormInputField
                      label="Bank Name *"
                      value={bankFormData.bankName}
                      onChange={(e) => setBankFormData({ ...bankFormData, bankName: e.target.value })}
                      placeholder="e.g. Maybank, CIMB, SBI, Chase, HSBC, DBS"
                      required
                    />

                    <FormInputField
                      label="Bank Account / IBAN Number"
                      value={bankFormData.accountNumber}
                      onChange={(e) => setBankFormData({ ...bankFormData, accountNumber: e.target.value })}
                      placeholder="e.g. 514012348899 or IBAN"
                    />

                    <FormInputField
                      label="Transaction Ref / UTR / SWIFT Code *"
                      value={bankFormData.reference}
                      onChange={(e) => setBankFormData({ ...bankFormData, reference: e.target.value })}
                      placeholder="e.g. MBB20261120-994 or SWIFT Code"
                      required
                    />

                    <FormInputField
                      label="Transfer Date *"
                      type="date"
                      value={bankFormData.date}
                      onChange={(e) => setBankFormData({ ...bankFormData, date: e.target.value })}
                      required
                    />

                    <label className="block text-sm sm:col-span-2">
                      <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                        Transfer Status
                      </span>
                      <select
                        value={bankFormData.status}
                        onChange={(e) => setBankFormData({ ...bankFormData, status: e.target.value })}
                        className="input"
                      >
                        <option value="Success">Success (Funds Received)</option>
                        <option value="Processing">Processing (In Transit / Clearing)</option>
                        <option value="Pending">Pending Verification</option>
                      </select>
                    </label>

                    <label className="block text-sm sm:col-span-2">
                      <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                        Remittance Notes / Instructions
                      </span>
                      <textarea
                        rows="2"
                        value={bankFormData.notes}
                        onChange={(e) => setBankFormData({ ...bankFormData, notes: e.target.value })}
                        className="input"
                        placeholder="Wire remittance details, exchange rate notes, or confirmation voucher..."
                      />
                    </label>
                  </div>

                  {formError && (
                    <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
                      {formError}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsCreateModalOpen(false)}
                      className="btn"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary inline-flex items-center gap-1.5">
                      <Landmark size={15} /> Save Bank Transfer
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 3: MANUAL / OFFLINE RECORD */}
              {modalTab === "manual" && (
                <form onSubmit={handleAddManualPayment} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormInputField
                      label="Order ID *"
                      value={manualFormData.order}
                      onChange={(e) => setManualFormData({ ...manualFormData, order: e.target.value })}
                      placeholder="e.g. HG-ORD-1050"
                      required
                    />

                    {/* Currency Option */}
                    <label className="block text-sm">
                      <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                        Currency *
                      </span>
                      <select
                        value={manualFormData.currency}
                        onChange={(e) => setManualFormData({ ...manualFormData, currency: e.target.value })}
                        className="input font-semibold"
                        required
                      >
                        {CURRENCIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.code} ({c.symbol}) - {c.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <FormInputField
                      label="Customer Name *"
                      value={manualFormData.customer}
                      onChange={(e) => setManualFormData({ ...manualFormData, customer: e.target.value })}
                      placeholder="e.g. Priya Kumar"
                      required
                    />

                    <FormInputField
                      label="Customer Email"
                      type="email"
                      value={manualFormData.email}
                      onChange={(e) => setManualFormData({ ...manualFormData, email: e.target.value })}
                      placeholder="e.g. priya.kumar@example.com"
                    />

                    <label className="block text-sm">
                      <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                        Amount ({getCurrencyMeta(manualFormData.currency).symbol}) *
                      </span>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-slate-500">
                          {getCurrencyMeta(manualFormData.currency).symbol}
                        </span>
                        <input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={manualFormData.amount}
                          onChange={(e) => setManualFormData({ ...manualFormData, amount: e.target.value })}
                          placeholder="e.g. 1299.00"
                          className="input pl-12"
                          required
                        />
                      </div>
                    </label>

                    <label className="block text-sm">
                      <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                        Payment Method
                      </span>
                      <select
                        value={manualFormData.method}
                        onChange={(e) => setManualFormData({ ...manualFormData, method: e.target.value })}
                        className="input"
                      >
                        <option value="Cash">Cash</option>
                        <option value="Cheque">Cheque</option>
                        <option value="UPI">UPI</option>
                        <option value="POS Terminal">POS Terminal</option>
                        <option value="Wallet">Digital Wallet</option>
                      </select>
                    </label>

                    <FormInputField
                      label="Transaction Date"
                      type="date"
                      value={manualFormData.date}
                      onChange={(e) => setManualFormData({ ...manualFormData, date: e.target.value })}
                    />

                    <FormInputField
                      label="Gateway / UTR Reference"
                      value={manualFormData.reference}
                      onChange={(e) => setManualFormData({ ...manualFormData, reference: e.target.value })}
                      placeholder="e.g. CASH-REC-001"
                    />

                    <label className="block text-sm sm:col-span-2">
                      <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                        Transaction Notes
                      </span>
                      <textarea
                        rows="2"
                        value={manualFormData.notes}
                        onChange={(e) => setManualFormData({ ...manualFormData, notes: e.target.value })}
                        className="input"
                        placeholder="Reference notes, cash receipt or bank confirmation..."
                      />
                    </label>
                  </div>

                  {formError && (
                    <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
                      {formError}
                    </p>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsCreateModalOpen(false)}
                      className="btn"
                    >
                      Cancel
                    </button>
                    <button type="submit" className="btn-primary">
                      Save Offline Transaction
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ====================================================================
          MODAL: PROCESS REFUND (STRIPE & MANUAL)
      ==================================================================== */}
      {refundTarget && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isRefunding) setRefundTarget(null);
          }}
        >
          <form
            onSubmit={handleApplyRefund}
            className="relative flex flex-col w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 overflow-hidden animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Refund Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                    Process Refund
                  </h2>
                  {refundTarget.isStripe && (
                    <span className="rounded bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      STRIPE API
                    </span>
                  )}
                </div>
                <p className="font-mono text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate max-w-xs">
                  {refundTarget.id}
                </p>
              </div>

              <button
                type="button"
                disabled={isRefunding}
                onClick={() => setRefundTarget(null)}
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            {/* Refund Body */}
            <div className="p-6 space-y-4">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300">
                <div className="flex justify-between items-center">
                  <span>Total Amount:</span>
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {formatCurrency(refundTarget.amount, refundTarget.currency)}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-1">
                  <span>Already Refunded:</span>
                  <span className="font-medium text-rose-600 dark:text-rose-400">
                    {formatCurrency(refundTarget.refunded || 0, refundTarget.currency)}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="font-medium text-slate-900 dark:text-slate-100">Remaining refundable:</span>
                  <strong className="text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(
                      Number(refundTarget.amount) - Number(refundTarget.refunded || 0),
                      refundTarget.currency
                    )}
                  </strong>
                </div>
              </div>

              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                  Refund Amount ({getCurrencyMeta(refundTarget.currency).symbol}) *
                </span>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 font-semibold text-slate-500">
                    {getCurrencyMeta(refundTarget.currency).symbol}
                  </span>
                  <input
                    type="number"
                    min="0.01"
                    max={Number(refundTarget.amount) - Number(refundTarget.refunded || 0)}
                    step="0.01"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="input pl-12"
                    required
                  />
                </div>
              </label>

              <label className="block text-sm">
                <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                  Refund Reason
                </span>
                <select
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className="input"
                >
                  <option value="requested_by_customer">Customer Request / Cancellation</option>
                  <option value="duplicate">Duplicate Charge</option>
                  <option value="fraudulent">Fraudulent Transaction</option>
                </select>
              </label>

              {formError && (
                <p className="text-sm font-medium text-rose-600 dark:text-rose-400">
                  {formError}
                </p>
              )}
            </div>

            {/* Refund Footer */}
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/60">
              <button
                type="button"
                disabled={isRefunding}
                onClick={() => setRefundTarget(null)}
                className="btn"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isRefunding}
                className="btn-primary inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white"
              >
                {isRefunding ? (
                  <>
                    <RefreshCw size={15} className="animate-spin" /> Processing Refund...
                  </>
                ) : (
                  <>
                    <RotateCcw size={15} /> Execute Refund
                  </>
                )}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* ====================================================================
          DRAWER: TRANSACTION & TRANSFER DETAILS
      ==================================================================== */}
      {detailTransaction && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex justify-end bg-slate-950/50 backdrop-blur-xs animate-fadeIn"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailTransaction(null);
          }}
        >
          <aside
            className="relative flex flex-col h-full w-full max-w-md bg-white border-l border-slate-200 shadow-2xl dark:bg-slate-900 dark:border-slate-800 animate-slideLeft"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex shrink-0 items-start justify-between border-b border-slate-100 p-6 dark:border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Transfer & Payment Details
                  </p>
                  {detailTransaction.isStripe ? (
                    <span className="rounded bg-indigo-50 border border-indigo-200 px-1.5 py-0.2 text-[10px] font-bold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      STRIPE
                    </span>
                  ) : detailTransaction.bankName ? (
                    <span className="rounded bg-blue-50 border border-blue-200 px-1.5 py-0.2 text-[10px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                      BANK WIRE
                    </span>
                  ) : (
                    <span className="rounded bg-slate-100 px-1.5 py-0.2 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      OFFLINE
                    </span>
                  )}
                </div>
                <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100 truncate max-w-xs font-mono" title={detailTransaction.id}>
                  {detailTransaction.id}
                </h2>
                <p className="font-mono text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                  Order ID: {detailTransaction.order}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setDetailTransaction(null)}
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Close drawer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="modal-scroll flex-1 overflow-y-auto p-6 space-y-5">
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Transfer Amount
                  </p>
                  <span className="inline-flex items-center gap-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {getCurrencyMeta(detailTransaction.currency).flag} {detailTransaction.currency || "MYR"}
                  </span>
                </div>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {formatCurrency(detailTransaction.amount, detailTransaction.currency)}
                </p>
                <div className="mt-2.5 flex items-center justify-between">
                  <PaymentStatusBadge status={detailTransaction.status} />
                  {detailTransaction.receiptUrl && (
                    <a
                      href={detailTransaction.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      <Receipt size={13} /> View Stripe Receipt ↗
                    </a>
                  )}
                </div>
              </div>

              {/* Stripe Session Checkout Link Button if pending */}
              {detailTransaction.sessionUrl && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs text-indigo-950 dark:border-indigo-900/40 dark:bg-indigo-950/40 dark:text-indigo-200">
                  <p className="font-semibold">Stripe Hosted Checkout Link:</p>
                  <a
                    href={detailTransaction.sessionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700 text-xs shadow-sm"
                  >
                    <ExternalLink size={13} /> Open Checkout in New Tab ↗
                  </a>
                </div>
              )}

              {/* Bank Transfer Details Box if available */}
              {detailTransaction.bankName && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3.5 text-xs text-blue-950 dark:border-blue-900/40 dark:bg-blue-950/30 dark:text-blue-200 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-blue-800 dark:text-blue-300">
                    <Landmark size={14} /> Bank Transfer Information
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Bank Name:</span>
                      <strong className="text-slate-800 dark:text-slate-200">{detailTransaction.bankName}</strong>
                    </div>
                    {detailTransaction.accountNumber && (
                      <div>
                        <span className="text-slate-500 dark:text-slate-400 block">Account / IBAN:</span>
                        <strong className="font-mono text-slate-800 dark:text-slate-200">{detailTransaction.accountNumber}</strong>
                      </div>
                    )}
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Transfer Type:</span>
                      <span className="text-slate-800 dark:text-slate-200">{detailTransaction.transferType || "Wire"}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Reference:</span>
                      <span className="font-mono text-slate-800 dark:text-slate-200">{detailTransaction.reference}</span>
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30">
                  <p className="text-xs text-slate-400 dark:text-slate-500">Customer</p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {detailTransaction.customer}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30">
                  <p className="text-xs text-slate-400 dark:text-slate-500">Method</p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-200">
                    {detailTransaction.method}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30">
                  <p className="text-xs text-slate-400 dark:text-slate-500">Date & Time</p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-200 text-xs">
                    {detailTransaction.dateTime ? new Date(detailTransaction.dateTime).toLocaleString() : detailTransaction.date}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30">
                  <p className="text-xs text-slate-400 dark:text-slate-500">Reference</p>
                  <p className="mt-1 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 truncate" title={detailTransaction.reference}>
                    {detailTransaction.reference || "—"}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30">
                  <p className="text-xs text-slate-400 dark:text-slate-500">Refunded</p>
                  <p className="mt-1 font-semibold text-rose-600 dark:text-rose-400">
                    {formatCurrency(detailTransaction.refunded || 0, detailTransaction.currency)}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-3 dark:border-slate-800 dark:bg-slate-800/30">
                  <p className="text-xs text-slate-400 dark:text-slate-500">Net Settled</p>
                  <p className="mt-1 font-semibold text-slate-800 dark:text-slate-200">
                    {formatCurrency(
                      Number(detailTransaction.amount) - Number(detailTransaction.refunded || 0),
                      detailTransaction.currency
                    )}
                  </p>
                </div>
              </div>

              {detailTransaction.notes && (
                <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3.5 text-sm dark:border-slate-800 dark:bg-slate-800/30">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Notes
                  </p>
                  <p className="mt-1 text-slate-700 dark:text-slate-300 text-xs">
                    {detailTransaction.notes}
                  </p>
                </div>
              )}

              <div className="pt-2">
                <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
                  <Receipt size={16} /> Activity History
                </h3>
                <div className="space-y-3">
                  {(detailTransaction.history || []).map((item, index) => (
                    <div key={index} className="border-l-2 border-emerald-500 pl-3">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {item.event}
                      </p>
                      <p className="text-[11px] text-slate-400">{item.at}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="flex shrink-0 items-center border-t border-slate-100 p-4 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
              <button
                type="button"
                onClick={() => setDetailTransaction(null)}
                className="btn w-full justify-center"
              >
                Close
              </button>
            </div>
          </aside>
        </div>,
        document.body
      )}
    </div>
  );
}
