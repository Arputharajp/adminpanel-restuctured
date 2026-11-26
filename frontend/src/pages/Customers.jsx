import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Pagination from "../components/Pagination";
import ExcelExport from "../components/ExcelExport";
import {
  Download,
  Upload,
  Plus,
  Search,
  Users,
  UserCheck,
  ShoppingBag,
  IndianRupee,
  X,
  Pencil,
  Trash2,
  Eye,
  ChevronLeft,
  ChevronRight,
  Filter,
  Mail,
  Phone,
  MapPin,
  CalendarDays,
  Tag,
  FileText,
  Check,
  Ban,
} from "lucide-react";

// ============================================================================
// CONSTANTS & INITIAL SEED DATA
// ============================================================================

/** Storage key for persistent customer data in browser localStorage */
const STORAGE_KEY = "herbsGreenCustomers";

/** Initial demo customers list for first-time application load */
const INITIAL_CUSTOMERS = [
  {
    id: "CUS-1001",
    name: "Priya Kumar",
    email: "priya.kumar@example.com",
    phone: "+91 98765 43210",
    mobileCountryCode: "+91",
    mobileNumber: "98765 43210",
    whatsappSame: true,
    whatsappCountryCode: "+91",
    whatsappNumber: "98765 43210",
    whatsappPhone: "+91 98765 43210",
    city: "Coimbatore",
    address: "RS Puram, Coimbatore",
    orders: 8,
    spent: 4290,
    joined: "2026-08-14",
    status: "Active",
    tags: ["Repeat buyer"],
    notes: "Prefers herbal tea and organic wellness products.",
  },
  {
    id: "CUS-1002",
    name: "Rahul Sharma",
    email: "rahul.s@example.com",
    phone: "+91 98765 12340",
    mobileCountryCode: "+91",
    mobileNumber: "98765 12340",
    whatsappSame: true,
    whatsappCountryCode: "+91",
    whatsappNumber: "98765 12340",
    whatsappPhone: "+91 98765 12340",
    city: "Chennai",
    address: "Anna Nagar, Chennai",
    orders: 5,
    spent: 2750,
    joined: "2026-09-02",
    status: "Active",
    tags: ["Wholesale lead"],
    notes: "Interested in bulk botanical orders for retail distribution.",
  },
  {
    id: "CUS-1003",
    name: "Meena Raj",
    email: "meena.raj@example.com",
    phone: "+91 91234 56780",
    mobileCountryCode: "+91",
    mobileNumber: "91234 56780",
    whatsappSame: true,
    whatsappCountryCode: "+91",
    whatsappNumber: "91234 56780",
    whatsappPhone: "+91 91234 56780",
    city: "Madurai",
    address: "KK Nagar, Madurai",
    orders: 2,
    spent: 890,
    joined: "2026-09-19",
    status: "Active",
    tags: [],
    notes: "",
  },
  {
    id: "CUS-1004",
    name: "Arun Prakash",
    email: "arun.p@example.com",
    phone: "+91 99887 76655",
    mobileCountryCode: "+91",
    mobileNumber: "99887 76655",
    whatsappSame: true,
    whatsappCountryCode: "+91",
    whatsappNumber: "99887 76655",
    whatsappPhone: "+91 99887 76655",
    city: "Salem",
    address: "Fairlands, Salem",
    orders: 0,
    spent: 0,
    joined: "2026-10-05",
    status: "Inactive",
    tags: ["New lead"],
    notes: "Inquired about organic essential oils pricing.",
  },
];

/** Blank template for adding a new customer */
const BLANK_CUSTOMER_FORM = {
  name: "",
  email: "",
  mobileCountryCode: "+91",
  mobileNumber: "",
  whatsappSame: true,
  whatsappCountryCode: "+91",
  whatsappNumber: "",
  city: "",
  address: "",
  status: "Active",
  tags: "",
  notes: "",
};

// ============================================================================
// HELPER UTILITIES
// ============================================================================

/**
 * Splits phone string into country code and local number
 * @param {string} fullPhone 
 * @returns {{ countryCode: string, number: string }}
 */
const splitPhoneNumber = (fullPhone) => {
  const match = String(fullPhone || "").trim().match(/^(\+\d{1,4})\s*(.*)$/);
  if (match) {
    return { countryCode: match[1], number: match[2] };
  }
  return { countryCode: "+91", number: String(fullPhone || "").trim() };
};

/**
 * Safely reads stored customers from browser localStorage
 * @returns {Array<Object>} List of customers
 */
const readStoredCustomers = () => {
  try {
    const rawData = localStorage.getItem(STORAGE_KEY);
    if (!rawData) return INITIAL_CUSTOMERS;

    const parsed = JSON.parse(rawData);
    if (!Array.isArray(parsed)) return INITIAL_CUSTOMERS;

    return parsed.map((customer) => {
      const mobile = splitPhoneNumber(
        customer.mobileNumber
          ? `${customer.mobileCountryCode || "+91"} ${customer.mobileNumber}`
          : customer.phone
      );
      const whatsapp = splitPhoneNumber(
        customer.whatsappNumber
          ? `${customer.whatsappCountryCode || mobile.countryCode} ${customer.whatsappNumber}`
          : customer.whatsappPhone
      );

      return {
        ...customer,
        tags: customer.tags || [],
        notes: customer.notes || "",
        address: customer.address || "",
        mobileCountryCode: customer.mobileCountryCode || mobile.countryCode,
        mobileNumber: customer.mobileNumber || mobile.number,
        whatsappSame: customer.whatsappSame !== false,
        whatsappCountryCode: customer.whatsappCountryCode || whatsapp.countryCode,
        whatsappNumber: customer.whatsappNumber || whatsapp.number,
      };
    });
  } catch (err) {
    console.error("Failed to read customers from localStorage:", err);
    return INITIAL_CUSTOMERS;
  }
};

/**
 * Formats a number to Indian Rupee (INR) currency representation
 * @param {number} value
 * @returns {string} Formatted currency string
 */
const formatCurrency = (value) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
};

/**
 * Exports current filtered customers list to CSV format
 * @param {Array<Object>} rows 
 */
const exportCustomersToCsv = (rows) => {
  const columns = [
    "id",
    "name",
    "email",
    "phone",
    "mobileCountryCode",
    "mobileNumber",
    "whatsappSame",
    "whatsappCountryCode",
    "whatsappNumber",
    "whatsappPhone",
    "city",
    "address",
    "orders",
    "spent",
    "joined",
    "status",
    "tags",
    "notes",
  ];

  const escapeCell = (cellValue) => {
    const text = Array.isArray(cellValue)
      ? cellValue.join("|")
      : cellValue ?? "";
    return `"${String(text).replace(/"/g, '""')}"`;
  };

  const csvContent = [
    columns,
    ...rows.map((row) => columns.map((col) => row[col])),
  ]
    .map((row) => row.map(escapeCell).join(","))
    .join("\r\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
  const downloadUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = "herbs-green-customers.csv";
  link.click();
  URL.revokeObjectURL(downloadUrl);
};

/**
 * Parses raw CSV string into a 2D array of cells
 * @param {string} text 
 * @returns {Array<Array<string>>}
 */
const parseCsvText = (text) => {
  const rows = [];
  let currentRow = [];
  let currentVal = "";
  let insideQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (char === '"' && insideQuotes && nextChar === '"') {
      currentVal += '"';
      i++;
    } else if (char === '"') {
      insideQuotes = !insideQuotes;
    } else if (char === "," && !insideQuotes) {
      currentRow.push(currentVal);
      currentVal = "";
    } else if ((char === "\n" || char === "\r") && !insideQuotes) {
      if (char === "\r" && nextChar === "\n") i++;
      currentRow.push(currentVal);
      if (currentRow.some((cell) => cell.trim())) rows.push(currentRow);
      currentRow = [];
      currentVal = "";
    } else {
      currentVal += char;
    }
  }

  currentRow.push(currentVal);
  if (currentRow.some((cell) => cell.trim())) rows.push(currentRow);
  return rows;
};

// ============================================================================
// UI SUB-COMPONENTS
// ============================================================================

/**
 * Metric card displaying summary totals
 */
function MetricStatCard({ label, value, icon, note }) {
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="muted text-sm">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
          <p className="muted mt-1 text-xs">{note}</p>
        </div>
        <span className="rounded-xl bg-emerald-50 p-3 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
          {icon}
        </span>
      </div>
    </div>
  );
}

/**
 * Reusable labeled form input field
 */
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

// ============================================================================
// MAIN COMPONENT: Customers
// ============================================================================

export default function Customers() {
  // --------------------------------------------------------------------------
  // STATE MANAGEMENT
  // --------------------------------------------------------------------------
  const [customers, setCustomers] = useState(readStoredCustomers);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [cityFilter, setCityFilter] = useState("All");
  const [sortOption, setSortOption] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState([]);
  const [modalMode, setModalMode] = useState(null); // 'new' | customerId | null
  const [formData, setFormData] = useState(BLANK_CUSTOMER_FORM);
  const [detailCustomer, setDetailCustomer] = useState(null);
  const [formError, setFormError] = useState("");

  // Persist customer records to localStorage whenever state updates
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(customers));
  }, [customers]);

  // Compute unique city list for filter dropdown
  const uniqueCities = useMemo(() => {
    const citiesSet = new Set(customers.map((c) => c.city).filter(Boolean));
    return Array.from(citiesSet).sort();
  }, [customers]);

  // Filter and sort customer records based on active criteria
  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    const matches = customers.filter((customer) => {
      const matchStatus =
        statusFilter === "All" || customer.status === statusFilter;
      const matchCity = cityFilter === "All" || customer.city === cityFilter;

      const searchableFields = [
        customer.id,
        customer.name,
        customer.email,
        customer.phone,
        customer.city,
        ...(customer.tags || []),
      ];

      const matchQuery =
        !query ||
        searchableFields.some((field) =>
          String(field || "").toLowerCase().includes(query)
        );

      return matchStatus && matchCity && matchQuery;
    });

    return matches.sort((a, b) => {
      if (sortOption === "name") return a.name.localeCompare(b.name);
      if (sortOption === "spend") return (b.spent || 0) - (a.spent || 0);
      if (sortOption === "orders") return (b.orders || 0) - (a.orders || 0);
      return (b.joined || "").localeCompare(a.joined || "");
    });
  }, [customers, searchQuery, statusFilter, cityFilter, sortOption]);

  // Pagination calculation
  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const paginatedCustomers = filteredCustomers.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  // Reset to first page when search filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, cityFilter, pageSize, sortOption]);

  // Calculate high-level metrics
  const totalSpend = useMemo(() => {
    return customers.reduce((sum, item) => sum + (Number(item.spent) || 0), 0);
  }, [customers]);

  const totalOrders = useMemo(() => {
    return customers.reduce((sum, item) => sum + (Number(item.orders) || 0), 0);
  }, [customers]);

  const activeCount = useMemo(() => {
    return customers.filter((item) => item.status === "Active").length;
  }, [customers]);

  // --------------------------------------------------------------------------
  // USER ACTION HANDLERS
  // --------------------------------------------------------------------------

  /** Open modal to create a new customer */
  const handleOpenCreateModal = () => {
    setFormData(BLANK_CUSTOMER_FORM);
    setFormError("");
    setModalMode("new");
  };

  /** Open modal to edit an existing customer */
  const handleOpenEditModal = (customer) => {
    const mobile = splitPhoneNumber(
      customer.mobileNumber
        ? `${customer.mobileCountryCode || "+91"} ${customer.mobileNumber}`
        : customer.phone
    );
    const whatsapp = splitPhoneNumber(
      customer.whatsappNumber
        ? `${customer.whatsappCountryCode || mobile.countryCode} ${customer.whatsappNumber}`
        : customer.whatsappPhone
    );

    setFormData({
      ...BLANK_CUSTOMER_FORM,
      ...customer,
      mobileCountryCode: customer.mobileCountryCode || mobile.countryCode,
      mobileNumber: customer.mobileNumber || mobile.number,
      whatsappSame: customer.whatsappSame !== false,
      whatsappCountryCode: customer.whatsappCountryCode || whatsapp.countryCode,
      whatsappNumber: customer.whatsappNumber || whatsapp.number,
      tags: (customer.tags || []).join(", "),
    });
    setFormError("");
    setModalMode(customer.id);
  };

  /** Save new or updated customer record */
  const handleSaveCustomer = (e) => {
    e.preventDefault();

    const cleanEmail = formData.email.trim().toLowerCase();
    const cleanName = formData.name.trim();

    if (!cleanName || !cleanEmail) {
      setFormError("Full name and email are required.");
      return;
    }

    // Check email uniqueness among other records
    const isDuplicate = customers.some(
      (c) => c.email.toLowerCase() === cleanEmail && c.id !== modalMode
    );
    if (isDuplicate) {
      setFormError("A customer with this email address already exists.");
      return;
    }

    if (!formData.mobileNumber.trim()) {
      setFormError("Mobile contact number is required.");
      return;
    }

    if (!formData.whatsappSame && !formData.whatsappNumber.trim()) {
      setFormError("Please enter a WhatsApp number or choose Same as mobile.");
      return;
    }

    const fullMobile = `${formData.mobileCountryCode} ${formData.mobileNumber.trim()}`;
    const fullWhatsapp = formData.whatsappSame
      ? fullMobile
      : `${formData.whatsappCountryCode} ${formData.whatsappNumber.trim()}`;

    const cleanTags = formData.tags
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);

    const customerPayload = {
      ...formData,
      name: cleanName,
      email: cleanEmail,
      mobileCountryCode: formData.mobileCountryCode,
      mobileNumber: formData.mobileNumber.trim(),
      phone: fullMobile,
      whatsappSame: formData.whatsappSame,
      whatsappCountryCode: formData.whatsappSame
        ? formData.mobileCountryCode
        : formData.whatsappCountryCode,
      whatsappNumber: formData.whatsappSame
        ? formData.mobileNumber.trim()
        : formData.whatsappNumber.trim(),
      whatsappPhone: fullWhatsapp,
      city: formData.city.trim(),
      address: formData.address.trim(),
      tags: cleanTags,
    };

    if (modalMode === "new") {
      const newCustomer = {
        ...customerPayload,
        id: `CUS-${Date.now().toString().slice(-7)}`,
        orders: 0,
        spent: 0,
        joined: new Date().toISOString().slice(0, 10),
      };
      setCustomers((prev) => [newCustomer, ...prev]);
    } else {
      setCustomers((prev) =>
        prev.map((item) =>
          item.id === modalMode ? { ...item, ...customerPayload } : item
        )
      );
    }

    setModalMode(null);
  };

  /** Delete a single customer */
  const handleDeleteCustomer = (id) => {
    if (
      window.confirm(
        "Are you sure you want to delete this customer record from this browser?"
      )
    ) {
      setCustomers((prev) => prev.filter((item) => item.id !== id));
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      if (detailCustomer?.id === id) setDetailCustomer(null);
    }
  };

  /** Toggle single row selection checkbox */
  const handleToggleSelect = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  /** Bulk update status for selected customers */
  const handleBulkStatusChange = (nextStatus) => {
    setCustomers((prev) =>
      prev.map((item) =>
        selectedIds.includes(item.id) ? { ...item, status: nextStatus } : item
      )
    );
    setSelectedIds([]);
  };

  /** Bulk delete selected customers */
  const handleBulkDelete = () => {
    if (
      window.confirm(
        `Permanently delete ${selectedIds.length} selected customer records?`
      )
    ) {
      setCustomers((prev) =>
        prev.filter((item) => !selectedIds.includes(item.id))
      );
      setSelectedIds([]);
    }
  };

  /** Import customer records from CSV file */
  const handleImportCsv = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const textContent = await file.text();
      const parsedRows = parseCsvText(textContent);

      if (parsedRows.length < 2) {
        throw new Error(
          "CSV file must contain a header row and at least one customer row."
        );
      }

      const headers = parsedRows.shift().map((h) => h.trim().toLowerCase());
      const getIndex = (key) => headers.indexOf(key);

      const importedCustomers = parsedRows
        .map((row) => ({
          id: `CUS-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: row[getIndex("name")] || "",
          email: (row[getIndex("email")] || "").toLowerCase(),
          phone: row[getIndex("phone")] || "",
          city: row[getIndex("city")] || "",
          address: row[getIndex("address")] || "",
          orders: Number(row[getIndex("orders")]) || 0,
          spent: Number(row[getIndex("spent")]) || 0,
          joined: row[getIndex("joined")] || new Date().toISOString().slice(0, 10),
          status: ["Active", "Inactive"].includes(row[getIndex("status")])
            ? row[getIndex("status")]
            : "Active",
          tags: (row[getIndex("tags")] || "").split("|").filter(Boolean),
          notes: row[getIndex("notes")] || "",
        }))
        .filter((item) => item.name && item.email);

      if (!importedCustomers.length) {
        throw new Error(
          "No valid rows found. Please ensure CSV includes name and email columns."
        );
      }

      let addedCount = 0;
      setCustomers((prev) => {
        const existingEmails = new Set(prev.map((c) => c.email.toLowerCase()));
        const uniqueNew = importedCustomers.filter((item) => {
          if (existingEmails.has(item.email)) return false;
          existingEmails.add(item.email);
          return true;
        });

        addedCount = uniqueNew.length;
        return [...uniqueNew, ...prev];
      });

      alert(
        `${addedCount} customer row(s) successfully imported. Duplicate emails were skipped.`
      );
    } catch (err) {
      alert(err.message || "Could not parse or import this CSV file.");
    } finally {
      e.target.value = "";
    }
  };

  // --------------------------------------------------------------------------
  // RENDER UI
  // --------------------------------------------------------------------------
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Customers
          </h1>
          <p className="muted mt-1 text-sm">
            Customer directory, purchase value, communication preferences and contact management.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="btn cursor-pointer">
            <Upload size={16} /> Import CSV
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleImportCsv}
            />
          </label>

          <ExcelExport
            type="Customers"
            data={filteredCustomers}
            columns={[
              { header: "Customer Name", key: "name" },
              { header: "Email", key: "email" },
              { header: "Phone", key: "phone" },
              { header: "City", key: "city" },
              { header: "Address", key: "address" },
              { header: "Orders", key: "orders" },
              { header: "Total Spent (₹)", key: "spent" },
              { header: "Joined Date", key: "joined" },
              { header: "Status", key: "status" },
            ]}
          />

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="btn-primary"
          >
            <Plus size={16} /> Add customer
          </button>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricStatCard
          label="Total customers"
          value={customers.length}
          icon={<Users size={20} />}
          note="All registered profiles"
        />
        <MetricStatCard
          label="Active customers"
          value={activeCount}
          icon={<UserCheck size={20} />}
          note="Currently active"
        />
        <MetricStatCard
          label="Recorded orders"
          value={totalOrders}
          icon={<ShoppingBag size={20} />}
          note="Across customer records"
        />
        <MetricStatCard
          label="Lifetime spend"
          value={formatCurrency(totalSpend)}
          icon={<IndianRupee size={20} />}
          note="Combined recorded revenue"
        />
      </div>

      {/* Main Customers Table Card */}
      <section className="card overflow-hidden p-0">
        {/* Filters and Search Bar */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 dark:border-slate-800 xl:flex-row xl:items-center xl:justify-between">
          <div className="relative w-full xl:max-w-sm">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, phone, city or tags..."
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

          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="input w-auto"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>

            <select
              aria-label="Filter by city"
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              className="input w-auto"
            >
              <option value="All">All Cities</option>
              {uniqueCities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>

            <select
              aria-label="Sort customer order"
              value={sortOption}
              onChange={(e) => setSortOption(e.target.value)}
              className="input w-auto"
            >
              <option value="newest">Newest first</option>
              <option value="name">Name A–Z</option>
              <option value="spend">Highest spend</option>
              <option value="orders">Most orders</option>
            </select>
          </div>
        </div>

        {/* Selected Rows Bulk Actions Bar */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-emerald-100 bg-emerald-50/70 px-4 py-3 text-sm dark:border-emerald-950 dark:bg-emerald-950/30">
            <strong className="text-emerald-900 dark:text-emerald-200">
              {selectedIds.length} customer(s) selected
            </strong>
            <button
              type="button"
              onClick={() => handleBulkStatusChange("Active")}
              className="btn"
            >
              <Check size={14} /> Set active
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatusChange("Inactive")}
              className="btn"
            >
              <Ban size={14} /> Set inactive
            </button>
            <button
              type="button"
              onClick={handleBulkDelete}
              className="btn text-rose-600 hover:text-rose-700 dark:text-rose-400"
            >
              Delete selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="btn"
            >
              Clear
            </button>
          </div>
        )}

        {/* Customers Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold w-14">S.No</th>
                <th className="px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all customers on page"
                    checked={
                      paginatedCustomers.length > 0 &&
                      paginatedCustomers.every((c) => selectedIds.includes(c.id))
                    }
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds((prev) => [
                          ...new Set([
                            ...prev,
                            ...paginatedCustomers.map((c) => c.id),
                          ]),
                        ]);
                      } else {
                        setSelectedIds((prev) =>
                          prev.filter(
                            (id) => !paginatedCustomers.some((c) => c.id === id)
                          )
                        );
                      }
                    }}
                  />
                </th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Location</th>
                <th className="px-4 py-3 font-semibold">Orders</th>
                <th className="px-4 py-3 font-semibold">Lifetime spend</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedCustomers.map((customer, index) => (
                <tr
                  key={customer.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">
                    {(currentPage - 1) * pageSize + index + 1}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(customer.id)}
                      onChange={() => handleToggleSelect(customer.id)}
                      aria-label={`Select ${customer.name}`}
                    />
                  </td>

                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800 dark:text-slate-200">
                      {customer.name}
                    </p>
                    <p className="font-mono text-xs text-slate-400 dark:text-slate-500">
                      {customer.id}
                    </p>
                    {(customer.tags || []).length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {customer.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>

                  <td className="px-4 py-3">
                    <p className="text-slate-700 dark:text-slate-300">
                      {customer.email}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {customer.phone || "No phone"}
                    </p>
                  </td>

                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">
                    {customer.city || "—"}
                  </td>

                  <td className="px-4 py-3 font-medium text-slate-700 dark:text-slate-200">
                    {customer.orders || 0}
                  </td>

                  <td className="px-4 py-3 font-semibold text-slate-800 dark:text-slate-100">
                    {formatCurrency(customer.spent)}
                  </td>

                  <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                    {customer.joined || "—"}
                  </td>

                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        customer.status === "Active"
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {customer.status}
                    </span>
                  </td>

                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        title="View profile"
                        onClick={() => setDetailCustomer(customer)}
                        className="icon-btn"
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        type="button"
                        title="Edit profile"
                        onClick={() => handleOpenEditModal(customer)}
                        className="icon-btn"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        title="Delete customer"
                        onClick={() => handleDeleteCustomer(customer.id)}
                        className="icon-btn text-rose-600 hover:text-rose-700 dark:text-rose-400"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}

              {!paginatedCustomers.length && (
                <tr>
                  <td
                    colSpan="10"
                    className="px-4 py-12 text-center text-slate-500 dark:text-slate-400"
                  >
                    No customers match these filters. Clear filters or add a customer.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="border-t border-slate-100 dark:border-slate-800">
          <Pagination
            currentPage={currentPage}
            totalItems={filteredCustomers.length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="customers"
          />
        </div>
      </section>

      {/* Storage Note */}
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Customer records are synchronized with local storage. Connect a persistent cloud database for multi-user synchronization.
      </p>

      {/* ====================================================================
          MODAL: ADD / EDIT CUSTOMER
      ==================================================================== */}
      {modalMode && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalMode(null);
          }}
        >
          <form
            onSubmit={handleSaveCustomer}
            className="relative flex flex-col max-h-[90vh] w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 overflow-hidden animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {modalMode === "new" ? "Add Customer" : "Edit Customer"}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Fields marked with * are required.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="modal-scroll flex-1 overflow-y-auto p-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormInputField
                  label="Full Name *"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  placeholder="e.g. Priya Kumar"
                  required
                />

                <FormInputField
                  label="Email Address *"
                  type="email"
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  placeholder="e.g. priya.kumar@example.com"
                  required
                />

                {/* Mobile & WhatsApp Section */}
                <div className="sm:col-span-2">
                  <span className="mb-1.5 block text-sm font-medium text-slate-600 dark:text-slate-300">
                    Mobile Number *
                  </span>
                  <div className="grid grid-cols-[120px_minmax(0,1fr)] gap-2">
                    <select
                      aria-label="Mobile country code"
                      value={formData.mobileCountryCode}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          mobileCountryCode: e.target.value,
                        })
                      }
                      className="input"
                    >
                      <option value="+1">+1 (US/CA)</option>
                      <option value="+44">+44 (UK)</option>
                      <option value="+61">+61 (AU)</option>
                      <option value="+65">+65 (SG)</option>
                      <option value="+91">+91 (IN)</option>
                      <option value="+971">+971 (UAE)</option>
                      <option value="+94">+94 (LK)</option>
                      <option value="+880">+880 (BD)</option>
                      <option value="+977">+977 (NP)</option>
                      <option value="+81">+81 (JP)</option>
                      <option value="+49">+49 (DE)</option>
                      <option value="+33">+33 (FR)</option>
                    </select>

                    <input
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      value={formData.mobileNumber}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          mobileNumber: e.target.value,
                        })
                      }
                      placeholder="Enter mobile number"
                      className="input"
                      required
                    />
                  </div>

                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 dark:border-slate-800 dark:bg-slate-800/30">
                    <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      WhatsApp Communication
                    </p>
                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                      <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-sm text-slate-600 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={formData.whatsappSame}
                          onChange={() =>
                            setFormData({
                              ...formData,
                              whatsappSame: true,
                              whatsappCountryCode: formData.mobileCountryCode,
                              whatsappNumber: formData.mobileNumber,
                            })
                          }
                          className="h-4 w-4 accent-emerald-600 rounded"
                        />
                        Same as mobile number
                      </label>

                      <label className="flex cursor-pointer items-center gap-2 whitespace-nowrap text-sm text-slate-600 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={!formData.whatsappSame}
                          onChange={() =>
                            setFormData({
                              ...formData,
                              whatsappSame: false,
                              whatsappCountryCode:
                                formData.whatsappCountryCode ||
                                formData.mobileCountryCode,
                            })
                          }
                          className="h-4 w-4 accent-emerald-600 rounded"
                        />
                        Different WhatsApp number
                      </label>
                    </div>

                    {!formData.whatsappSame && (
                      <div className="mt-3 grid grid-cols-[120px_minmax(0,1fr)] gap-2 border-t border-slate-200/60 pt-2 dark:border-slate-700/60">
                        <select
                          aria-label="WhatsApp country code"
                          value={formData.whatsappCountryCode}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              whatsappCountryCode: e.target.value,
                            })
                          }
                          className="input"
                        >
                          <option value="+1">+1 (US/CA)</option>
                          <option value="+44">+44 (UK)</option>
                          <option value="+61">+61 (AU)</option>
                          <option value="+65">+65 (SG)</option>
                          <option value="+91">+91 (IN)</option>
                          <option value="+971">+971 (UAE)</option>
                          <option value="+94">+94 (LK)</option>
                          <option value="+880">+880 (BD)</option>
                          <option value="+977">+977 (NP)</option>
                          <option value="+81">+81 (JP)</option>
                          <option value="+49">+49 (DE)</option>
                          <option value="+33">+33 (FR)</option>
                        </select>

                        <input
                          type="tel"
                          inputMode="tel"
                          value={formData.whatsappNumber}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              whatsappNumber: e.target.value,
                            })
                          }
                          placeholder="Enter WhatsApp number"
                          className="input"
                          required
                        />
                      </div>
                    )}
                  </div>
                </div>

                <FormInputField
                  label="City"
                  value={formData.city}
                  onChange={(e) =>
                    setFormData({ ...formData, city: e.target.value })
                  }
                  placeholder="e.g. Coimbatore"
                />

                <div className="sm:col-span-2">
                  <FormInputField
                    label="Street Address"
                    value={formData.address}
                    onChange={(e) =>
                      setFormData({ ...formData, address: e.target.value })
                    }
                    placeholder="e.g. 14/2 Industrial Estate, Peelamedu"
                  />
                </div>

                <FormInputField
                  label="Tags (Comma separated)"
                  value={formData.tags}
                  onChange={(e) =>
                    setFormData({ ...formData, tags: e.target.value })
                  }
                  placeholder="Repeat buyer, Wholesale lead"
                />

                <label className="block text-sm">
                  <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                    Status
                  </span>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value })
                    }
                    className="input"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </label>

                <label className="block text-sm sm:col-span-2">
                  <span className="mb-1.5 block font-medium text-slate-600 dark:text-slate-300">
                    Internal Notes & Preferences
                  </span>
                  <textarea
                    rows="3"
                    value={formData.notes}
                    onChange={(e) =>
                      setFormData({ ...formData, notes: e.target.value })
                    }
                    className="input"
                    placeholder="Customer preferences, specific instructions or delivery reminders..."
                  />
                </label>
              </div>

              {formError && (
                <p className="mt-2 text-sm font-medium text-rose-600 dark:text-rose-400">
                  {formError}
                </p>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/80 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-900/60">
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="btn"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                {modalMode === "new" ? "Save Customer" : "Update Customer"}
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* ====================================================================
          DRAWER: CUSTOMER PROFILE DETAILS
      ==================================================================== */}
      {detailCustomer && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex justify-end bg-slate-950/50 backdrop-blur-xs animate-fadeIn"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailCustomer(null);
          }}
        >
          <aside
            className="relative flex flex-col h-full w-full max-w-md bg-white border-l border-slate-200 shadow-2xl dark:bg-slate-900 dark:border-slate-800 animate-slideLeft"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {/* Drawer Header */}
            <div className="flex shrink-0 items-start justify-between border-b border-slate-100 p-6 dark:border-slate-800">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Customer Profile
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                  {detailCustomer.name}
                </h2>
                <p className="font-mono text-xs text-slate-400 dark:text-slate-500 mt-0.5">
                  {detailCustomer.id}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setDetailCustomer(null)}
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                aria-label="Close drawer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Drawer Scrollable Content */}
            <div className="modal-scroll flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Total Orders
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                    {detailCustomer.orders || 0}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Lifetime Spend
                  </p>
                  <p className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                    {formatCurrency(detailCustomer.spent)}
                  </p>
                </div>
              </div>

              <div className="space-y-3.5 text-sm text-slate-600 dark:text-slate-300">
                <p className="flex items-center gap-3">
                  <Mail size={16} className="text-slate-400 shrink-0" />
                  <span className="truncate">{detailCustomer.email}</span>
                </p>

                <p className="flex items-center gap-3">
                  <Phone size={16} className="text-slate-400 shrink-0" />
                  <span>{detailCustomer.phone || "No phone provided"}</span>
                </p>

                <p className="flex items-center gap-3">
                  <Phone size={16} className="text-emerald-600 shrink-0" />
                  <span>
                    WhatsApp:{" "}
                    {detailCustomer.whatsappPhone ||
                      detailCustomer.phone ||
                      "Same as mobile"}
                  </span>
                </p>

                <p className="flex items-center gap-3">
                  <MapPin size={16} className="text-slate-400 shrink-0" />
                  <span>
                    {[detailCustomer.address, detailCustomer.city]
                      .filter(Boolean)
                      .join(", ") || "No address provided"}
                  </span>
                </p>

                <p className="flex items-center gap-3">
                  <CalendarDays size={16} className="text-slate-400 shrink-0" />
                  <span>Joined {detailCustomer.joined || "—"}</span>
                </p>

                <p className="flex items-center gap-3">
                  <Tag size={16} className="text-slate-400 shrink-0" />
                  <span>
                    {(detailCustomer.tags || []).join(", ") || "No tags"}
                  </span>
                </p>

                <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-800/30">
                  <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <FileText size={15} /> Internal Notes
                  </p>
                  <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-300">
                    {detailCustomer.notes || "No notes added."}
                  </p>
                </div>
              </div>
            </div>

            {/* Drawer Fixed Footer */}
            <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 p-4 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
              <button
                type="button"
                onClick={() => {
                  const target = detailCustomer;
                  setDetailCustomer(null);
                  handleOpenEditModal(target);
                }}
                className="btn-primary flex-1 justify-center"
              >
                <Pencil size={15} /> Edit Profile
              </button>

              <button
                type="button"
                onClick={() => setDetailCustomer(null)}
                className="btn"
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
