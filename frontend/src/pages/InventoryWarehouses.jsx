import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import Pagination from "../components/Pagination";
import ExcelExport from "../components/ExcelExport";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowUpFromLine,
  Boxes,
  Check,
  ChevronDown,
  CirclePlus,
  Clock3,
  Edit3,
  MapPin,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  TrendingUp,
  Warehouse as WarehouseIcon,
  X,
  Download,
  Phone,
  Mail,
  UserRound,
  ClipboardCheck,
} from "lucide-react";

// ============================================================================
// CONSTANTS & LOCAL STORAGE KEYS
// ============================================================================

const PRODUCTS_KEY = "herbsGreenProducts";
const WAREHOUSES_KEY = "herbsGreenWarehouses";
const INVENTORY_KEY = "herbsGreenInventory";
const MOVEMENTS_KEY = "herbsGreenInventoryMovements";

/** International country dialing codes for warehouse contact inputs */
const PHONE_COUNTRY_CODES = [
  ["+91", "India"],
  ["+60", "Malaysia"],
  ["+65", "Singapore"],
  ["+94", "Sri Lanka"],
  ["+1", "US / Canada"],
  ["+44", "United Kingdom"],
  ["+61", "Australia"],
  ["+971", "UAE"],
  ["+880", "Bangladesh"],
  ["+977", "Nepal"],
  ["+81", "Japan"],
  ["+49", "Germany"],
  ["+33", "France"],
];

// ============================================================================
// HELPER UTILITIES
// ============================================================================

/** Safely read JSON from localStorage with a fallback */
const readStorage = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
};

/** Safely write JSON to localStorage */
const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};

/** Generate a unique ID with an optional prefix */
const generateId = (prefix) =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/** Ensure a non-negative integer quantity */
const formatNumber = (value) => Math.max(0, Math.floor(Number(value) || 0));

/** Parse telephone into country code and local number */
const splitContactPhone = (value) => {
  const match = String(value || "").trim().match(/^(\+\d{1,4})\s*(.*)$/);
  return match
    ? { countryCode: match[1], number: match[2] }
    : { countryCode: "+91", number: String(value || "").trim() };
};

/** Format ISO date into localized human-readable string */
const formatDate = (value) => {
  try {
    return new Date(value).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
};

// ============================================================================
// SUB-COMPONENTS
// ============================================================================

/** Metric KPI Card with icon and tone styling */
function StatCard({ label, value, hint, icon: Icon, tone = "green" }) {
  const toneClasses = {
    green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300",
    red: "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300",
    blue: "bg-sky-50 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300",
  };

  return (
    <div className="card min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="muted text-sm">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight">{value}</p>
          <p className="muted mt-1 text-xs">{hint}</p>
        </div>
        <span className={`rounded-xl p-3 ${toneClasses[tone]}`}>
          <Icon size={20} />
        </span>
      </div>
    </div>
  );
}

/** Generic Accessible Modal Dialog Container */
function Modal({ title, subtitle, onClose, children }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm animate-fadeIn sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900 animate-scaleUp"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <header className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {title}
            </h2>
            {subtitle && <p className="muted mt-1 text-sm">{subtitle}</p>}
          </div>

          <button
            type="button"
            className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </header>

        <div className="p-5">{children}</div>
      </section>
    </div>
  );
}

// ============================================================================
// MAIN COMPONENT: InventoryWarehouses
// ============================================================================

export default function InventoryWarehouses() {
  // --------------------------------------------------------------------------
  // STATE MANAGEMENT
  // --------------------------------------------------------------------------
  const [products, setProducts] = useState(() =>
    readStorage(PRODUCTS_KEY, [])
  );

  const [warehouses, setWarehouses] = useState(() =>
    readStorage(WAREHOUSES_KEY, [])
  );

  const [inventory, setInventory] = useState(() =>
    readStorage(INVENTORY_KEY, [])
  );

  const [movements, setMovements] = useState(() =>
    readStorage(MOVEMENTS_KEY, [])
  );

  const [search, setSearch] = useState("");
  const [warehouseFilter, setWarehouseFilter] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");
  const [warehouseSearch, setWarehouseSearch] = useState("");
  const [activeTab, setActiveTab] = useState("stock");
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState("");

  // Pagination states
  const [stockPage, setStockPage] = useState(1);
  const [stockPageSize, setStockPageSize] = useState(10);
  const [movementsPage, setMovementsPage] = useState(1);
  const [movementsPageSize, setMovementsPageSize] = useState(10);

  const [form, setForm] = useState({
    productId: "",
    warehouseId: "",
    quantity: "",
    reason: "Stock received",
    sourceId: "",
    targetId: "",
    transferQuantity: "",
    supplier: "",
    reference: "",
    batchNumber: "",
    expiryDate: "",
    notes: "",
  });

  const [warehouseForm, setWarehouseForm] = useState({
    id: "",
    name: "",
    country: "",
    city: "",
    code: "",
    status: "Active",
    address: "",
    manager: "",
    phoneCountryCode: "+91",
    phoneNumber: "",
    phone: "",
    email: "",
    capacity: "",
  });

  // Persist warehouses, inventory, and movements
  useEffect(() => {
    writeStorage(WAREHOUSES_KEY, warehouses);
  }, [warehouses]);

  useEffect(() => {
    writeStorage(INVENTORY_KEY, inventory);
  }, [inventory]);

  useEffect(() => {
    writeStorage(MOVEMENTS_KEY, movements);
  }, [movements]);

  // Add stock records for any newly created products
  useEffect(() => {
    if (inventory === null || !products.length || !warehouses.length) return;

    const existingProductIds = new Set(
      (inventory || []).map((item) => String(item.productId))
    );

    const additions = products
      .filter(
        (product) =>
          !existingProductIds.has(
            String(product.id ?? product.sku ?? product.name)
          )
      )
      .map((product) => {
        const selectedWarehouse =
          warehouses.find(
            (w) =>
              w.country.toLowerCase() ===
              String(product.warehouse || "India").toLowerCase()
          ) || warehouses[0];

        return {
          id: generateId("stock"),
          productId: String(product.id ?? product.sku ?? product.name),
          warehouseId: selectedWarehouse.id,
          quantity: formatNumber(product.stockQuantity),
          reserved: 0,
          updatedAt: new Date().toISOString(),
        };
      });

    if (additions.length) {
      setInventory((current) => [...(current || []), ...additions]);
    }
  }, [products, warehouses, inventory]);

  // Cross-tab and window focus storage synchronization
  useEffect(() => {
    const syncHandler = (event) => {
      if (event.key === PRODUCTS_KEY) {
        setProducts(readStorage(PRODUCTS_KEY, []));
      }
    };

    window.addEventListener("storage", syncHandler);
    const onFocus = () => setProducts(readStorage(PRODUCTS_KEY, []));
    window.addEventListener("focus", onFocus);

    return () => {
      window.removeEventListener("storage", syncHandler);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  // Quick lookups for products and warehouses
  const productById = useMemo(
    () => new Map(products.map((p) => [String(p.id ?? p.sku ?? p.name), p])),
    [products]
  );

  const warehouseById = useMemo(
    () => new Map(warehouses.map((w) => [w.id, w])),
    [warehouses]
  );

  // Computed stock inventory rows with available quantity and status
  const rows = useMemo(() => {
    return (inventory || [])
      .map((item) => {
        const product = productById.get(String(item.productId));
        const warehouse = warehouseById.get(item.warehouseId);
        const quantity = formatNumber(item.quantity);
        const reserved = formatNumber(item.reserved);
        const available = Math.max(0, quantity - reserved);
        const minimum = formatNumber(product?.lowStockQuantity ?? 5);

        const status =
          quantity <= 0
            ? "Out of stock"
            : quantity <= minimum
            ? "Low stock"
            : "In stock";

        return {
          ...item,
          product,
          warehouse,
          quantity,
          reserved,
          available,
          minimum,
          status,
        };
      })
      .filter((row) => row.product && row.warehouse);
  }, [inventory, productById, warehouseById]);

  // Filtered rows based on search, warehouse, and stock filter
  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      const query = search.trim().toLowerCase();
      const matchesSearch =
        !query ||
        [
          row.product.name,
          row.product.sku,
          row.product.category,
          row.warehouse.name,
          row.warehouse.country,
        ].some((v) => String(v || "").toLowerCase().includes(query));

      const matchesWarehouse =
        warehouseFilter === "all" || row.warehouseId === warehouseFilter;

      const matchesStock =
        stockFilter === "all" ||
        (stockFilter === "low" && row.status === "Low stock") ||
        (stockFilter === "out" && row.status === "Out of stock") ||
        (stockFilter === "in" && row.status === "In stock");

      return matchesSearch && matchesWarehouse && matchesStock;
    });
  }, [rows, search, warehouseFilter, stockFilter]);

  // Reset pagination on filter or page size update
  useEffect(() => {
    setStockPage(1);
  }, [search, warehouseFilter, stockFilter, stockPageSize]);

  // Paginated inventory stock records
  const paginatedRows = useMemo(() => {
    const start = (stockPage - 1) * stockPageSize;
    return filteredRows.slice(start, start + stockPageSize);
  }, [filteredRows, stockPage, stockPageSize]);

  // Paginated stock movements
  const paginatedMovements = useMemo(() => {
    const start = (movementsPage - 1) * movementsPageSize;
    return movements.slice(start, start + movementsPageSize);
  }, [movements, movementsPage, movementsPageSize]);

  // Filtered warehouses
  const filteredWarehouses = useMemo(() => {
    const q = warehouseSearch.trim().toLowerCase();
    return warehouses.filter((w) =>
      !q ||
      [w.name, w.code, w.city, w.country, w.manager].some((val) =>
        String(val || "").toLowerCase().includes(q)
      )
    );
  }, [warehouses, warehouseSearch]);

  // High level inventory metrics
  const totalUnits = rows.reduce((sum, row) => sum + row.quantity, 0);
  const lowCount = rows.filter((row) => row.status === "Low stock").length;
  const outCount = rows.filter((row) => row.status === "Out of stock").length;
  const activeWarehouses = warehouses.filter((w) => w.status === "Active").length;

  // Flash toast notice
  const showNotice = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3500);
  };

  /** CSV Export Helper */
  const exportCsv = (filename, headers, records) => {
    const escape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [headers, ...records]
      .map((record) => record.map(escape).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
    showNotice(`${filename} exported successfully.`);
  };

  /** Export inventory table */
  const exportInventory = () => {
    exportCsv(
      "herbs-green-inventory.csv",
      [
        "Product",
        "SKU",
        "Category",
        "Warehouse",
        "Country",
        "On hand",
        "Reserved",
        "Available",
        "Status",
      ],
      filteredRows.map((row) => [
        row.product.name,
        row.product.sku,
        row.product.category,
        row.warehouse.name,
        row.warehouse.country,
        row.quantity,
        row.reserved,
        row.available,
        row.status,
      ])
    );
  };

  /** Export movement logs */
  const exportMovements = () => {
    exportCsv(
      "herbs-green-stock-movements.csv",
      [
        "Date",
        "Movement",
        "Product",
        "Warehouse",
        "Destination warehouse",
        "Quantity",
        "Reason",
        "Supplier",
        "Reference",
        "Batch",
        "Expiry",
      ],
      movements.map((movement) => [
        movement.createdAt,
        movement.type,
        productById.get(String(movement.productId))?.name || "Product removed",
        warehouseById.get(movement.warehouseId)?.name || "",
        warehouseById.get(movement.destinationWarehouseId)?.name || "",
        movement.quantity,
        movement.reason,
        movement.supplier,
        movement.reference,
        movement.batchNumber,
        movement.expiryDate,
      ])
    );
  };

  /** Append movement entry */
  const recordMovement = (movement) => {
    setMovements((current) =>
      [
        {
          id: generateId("move"),
          createdAt: new Date().toISOString(),
          ...movement,
        },
        ...current,
      ].slice(0, 500)
    );
  };

  /** Update overall catalog total stock */
  const updateProductTotal = (productId, nextInventory) => {
    const total = nextInventory
      .filter((item) => String(item.productId) === String(productId))
      .reduce((sum, item) => sum + formatNumber(item.quantity), 0);

    const nextProducts = products.map((product) =>
      String(product.id ?? product.sku ?? product.name) === String(productId)
        ? { ...product, stockQuantity: total }
        : product
    );

    setProducts(nextProducts);
    writeStorage(PRODUCTS_KEY, nextProducts);
  };

  /** Open Receive/Remove stock adjustment modal */
  const openAdjust = (row, direction = "in") => {
    setForm({
      productId:
        row?.productId ||
        (products[0]
          ? String(products[0].id ?? products[0].sku ?? products[0].name)
          : ""),
      warehouseId: row?.warehouseId || warehouses[0]?.id || "",
      quantity: "",
      reason: direction === "in" ? "Stock received" : "Stock correction",
      sourceId: "",
      targetId: "",
      transferQuantity: "",
      supplier: "",
      reference: "",
      batchNumber: "",
      expiryDate: "",
      notes: "",
      direction,
    });
    setModal({ type: "adjust", direction });
  };

  /** Save adjustment receipt or deduction */
  const saveAdjustment = (event) => {
    event.preventDefault();
    const quantity = Number(form.quantity);

    if (
      !form.productId ||
      !form.warehouseId ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      showNotice(
        "Choose a product and warehouse, and enter a whole-number quantity greater than zero."
      );
      return;
    }

    const latestProducts = readStorage(PRODUCTS_KEY, products);
    const latestInventory = readStorage(INVENTORY_KEY, inventory || []);
    const product = latestProducts.find(
      (item) =>
        String(item.id ?? item.sku ?? item.name) === String(form.productId)
    );
    const warehouse = warehouses.find((item) => item.id === form.warehouseId);

    if (!product) {
      showNotice(
        "Product could not be found. Refresh the page and select it again."
      );
      return;
    }
    if (!warehouse) {
      showNotice("Please choose a valid warehouse.");
      return;
    }

    const currentRow = latestInventory.find(
      (item) =>
        String(item.productId) === String(form.productId) &&
        item.warehouseId === form.warehouseId
    );
    const currentQuantity = formatNumber(currentRow?.quantity);
    const direction = modal.direction;

    if (direction === "out" && quantity > currentQuantity) {
      showNotice(
        `Only ${currentQuantity} units are currently available in this warehouse.`
      );
      return;
    }

    const delta = direction === "in" ? quantity : -quantity;
    const timestamp = new Date().toISOString();

    let nextInventory;
    if (currentRow) {
      nextInventory = latestInventory.map((item) =>
        item.id === currentRow.id
          ? { ...item, quantity: currentQuantity + delta, updatedAt: timestamp }
          : item
      );
    } else {
      nextInventory = [
        ...latestInventory,
        {
          id: generateId("stock"),
          productId: String(form.productId),
          warehouseId: form.warehouseId,
          quantity: Math.max(0, delta),
          reserved: 0,
          updatedAt: timestamp,
        },
      ];
    }

    const total = nextInventory
      .filter((item) => String(item.productId) === String(form.productId))
      .reduce((sum, item) => sum + formatNumber(item.quantity), 0);

    const nextProducts = latestProducts.map((item) =>
      String(item.id ?? item.sku ?? item.name) === String(form.productId)
        ? { ...item, stockQuantity: total, updatedAt: timestamp }
        : item
    );

    const inventorySaved = writeStorage(INVENTORY_KEY, nextInventory);
    const productsSaved = writeStorage(PRODUCTS_KEY, nextProducts);

    if (!inventorySaved || !productsSaved) {
      showNotice(
        "Could not save inventory. Browser storage may be full; clear unused data."
      );
      return;
    }

    setInventory(nextInventory);
    setProducts(nextProducts);

    const details =
      direction === "in"
        ? [
            form.reason || "Stock received",
            form.supplier && `Supplier: ${form.supplier.trim()}`,
            form.reference && `Reference: ${form.reference.trim()}`,
            form.batchNumber && `Batch: ${form.batchNumber.trim()}`,
            form.expiryDate && `Expiry: ${form.expiryDate}`,
            form.notes && form.notes.trim(),
          ]
            .filter(Boolean)
            .join(" · ")
        : form.reason || "Stock removed";

    recordMovement({
      type: direction === "in" ? "Stock received" : "Stock removed",
      productId: String(form.productId),
      warehouseId: form.warehouseId,
      quantity,
      reason: details,
      supplier: form.supplier.trim(),
      reference: form.reference.trim(),
      batchNumber: form.batchNumber.trim(),
      expiryDate: form.expiryDate,
    });

    setModal(null);
    showNotice(
      direction === "in"
        ? `${quantity} units received for ${product.name}. Stock updated to ${total}.`
        : `${quantity} units removed. Stock updated to ${total}.`
    );
  };

  /** Open transfer stock dialog */
  const openTransfer = (row) => {
    setForm({
      productId:
        row?.productId ||
        (products[0]
          ? String(products[0].id ?? products[0].sku ?? products[0].name)
          : ""),
      warehouseId: "",
      quantity: "",
      reason: "Warehouse transfer",
      sourceId: row?.warehouseId || warehouses[0]?.id || "",
      targetId:
        warehouses.find((w) => w.id !== (row?.warehouseId || warehouses[0]?.id))
          ?.id || "",
      transferQuantity: "",
    });
    setModal({ type: "transfer" });
  };

  /** Save warehouse-to-warehouse stock transfer */
  const saveTransfer = (event) => {
    event.preventDefault();
    const quantity = Number(form.transferQuantity);

    if (
      !form.productId ||
      !form.sourceId ||
      !form.targetId ||
      form.sourceId === form.targetId ||
      !Number.isInteger(quantity) ||
      quantity <= 0
    ) {
      showNotice(
        "Select different source and destination warehouses and enter a valid quantity."
      );
      return;
    }

    const source = (inventory || []).find(
      (item) =>
        String(item.productId) === String(form.productId) &&
        item.warehouseId === form.sourceId
    );

    if (!source || formatNumber(source.quantity) < quantity) {
      showNotice(
        `Insufficient stock at source warehouse. Available: ${formatNumber(
          source?.quantity
        )}.`
      );
      return;
    }

    const target = (inventory || []).find(
      (item) =>
        String(item.productId) === String(form.productId) &&
        item.warehouseId === form.targetId
    );

    let nextInventory = inventory.map((item) =>
      item.id === source.id
        ? {
            ...item,
            quantity: formatNumber(item.quantity) - quantity,
            updatedAt: new Date().toISOString(),
          }
        : item
    );

    if (target) {
      nextInventory = nextInventory.map((item) =>
        item.id === target.id
          ? {
              ...item,
              quantity: formatNumber(item.quantity) + quantity,
              updatedAt: new Date().toISOString(),
            }
          : item
      );
    } else {
      nextInventory = [
        ...nextInventory,
        {
          id: generateId("stock"),
          productId: String(form.productId),
          warehouseId: form.targetId,
          quantity,
          reserved: 0,
          updatedAt: new Date().toISOString(),
        },
      ];
    }

    setInventory(nextInventory);
    updateProductTotal(form.productId, nextInventory);

    recordMovement({
      type: "Transfer",
      productId: String(form.productId),
      warehouseId: form.sourceId,
      destinationWarehouseId: form.targetId,
      quantity,
      reason: "Warehouse transfer",
    });

    setModal(null);
    showNotice("Stock transfer completed successfully.");
  };

  /** Open warehouse create / edit dialog */
  const openWarehouse = (warehouse = null) => {
    if (warehouse) {
      const parsedPhone = splitContactPhone(
        warehouse.phoneNumber
          ? `${warehouse.phoneCountryCode || "+91"} ${warehouse.phoneNumber}`
          : warehouse.phone
      );

      setWarehouseForm({
        id: "",
        name: "",
        country: "",
        city: "",
        code: "",
        status: "Active",
        address: "",
        manager: "",
        phone: "",
        email: "",
        capacity: "",
        ...warehouse,
        phoneCountryCode: warehouse.phoneCountryCode || parsedPhone.countryCode,
        phoneNumber: warehouse.phoneNumber || parsedPhone.number,
      });
    } else {
      setWarehouseForm({
        id: "",
        name: "",
        country: "",
        city: "",
        code: "",
        status: "Active",
        address: "",
        manager: "",
        phone: "",
        phoneCountryCode: "+91",
        phoneNumber: "",
        email: "",
        capacity: "",
      });
    }

    setModal({ type: "warehouse" });
  };

  /** Save warehouse profile */
  const saveWarehouse = (event) => {
    event.preventDefault();

    if (
      !warehouseForm.name.trim() ||
      !warehouseForm.country.trim() ||
      !warehouseForm.code.trim()
    ) {
      showNotice("Warehouse name, country and code are required.");
      return;
    }

    if (
      warehouseForm.capacity &&
      (!Number.isFinite(Number(warehouseForm.capacity)) ||
        Number(warehouseForm.capacity) < 0)
    ) {
      showNotice("Capacity must be a positive number.");
      return;
    }

    const duplicateCode = warehouses.some(
      (w) =>
        w.code.toLowerCase() === warehouseForm.code.trim().toLowerCase() &&
        w.id !== warehouseForm.id
    );

    if (duplicateCode) {
      showNotice("That warehouse code is already assigned.");
      return;
    }

    const cleanPhoneNumber = String(warehouseForm.phoneNumber || "").trim();
    const fullPhone = cleanPhoneNumber
      ? `${warehouseForm.phoneCountryCode || "+91"} ${cleanPhoneNumber}`
      : "";

    const payload = {
      ...warehouseForm,
      phone: fullPhone,
      name: warehouseForm.name.trim(),
      country: warehouseForm.country.trim(),
      code: warehouseForm.code.trim().toUpperCase(),
    };

    if (warehouseForm.id) {
      setWarehouses((current) =>
        current.map((w) => (w.id === warehouseForm.id ? payload : w))
      );
    } else {
      setWarehouses((current) => [
        ...current,
        { ...payload, id: generateId("wh") },
      ]);
    }

    setModal(null);
    showNotice(
      warehouseForm.id
        ? "Warehouse details updated."
        : "Warehouse added successfully."
    );
  };

  /** Delete warehouse location */
  const deleteWarehouse = (warehouse) => {
    const hasStock = (inventory || []).some(
      (item) => item.warehouseId === warehouse.id && formatNumber(item.quantity) > 0
    );

    if (hasStock) {
      showNotice(
        "This warehouse still holds inventory. Transfer or remove stock before deleting."
      );
      return;
    }

    if (!window.confirm(`Delete ${warehouse.name} permanently?`)) return;

    setWarehouses((current) => current.filter((w) => w.id !== warehouse.id));
    setInventory((current) =>
      (current || []).filter((item) => item.warehouseId !== warehouse.id)
    );
    showNotice("Warehouse deleted.");
  };

  /** Helper for status color tones */
  const getStatusClass = (status) => {
    if (status === "In stock") {
      return "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300";
    }
    if (status === "Low stock") {
      return "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300";
    }
    return "bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300";
  };

  // --------------------------------------------------------------------------
  // RENDER UI
  // --------------------------------------------------------------------------
  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-3xl">
            Inventory & Warehouses
          </h1>
          <p className="muted mt-2 max-w-2xl text-sm">
            Track multi-warehouse stock allocations, record batch movements, and manage supply chain locations.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn"
            onClick={() => openWarehouse()}
          >
            <WarehouseIcon size={16} /> Add warehouse
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={() => openAdjust(null, "in")}
            disabled={!warehouses.length || !products.length}
          >
            <CirclePlus size={17} /> Receive stock
          </button>
        </div>
      </header>

      {/* Notice Toast Banner */}
      {notice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200"
        >
          <Check size={17} />
          <span>{notice}</span>
        </div>
      )}

      {/* KPI Stat Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total units in stock"
          value={totalUnits.toLocaleString("en-IN")}
          hint={`${rows.length} product/location items`}
          icon={Boxes}
          tone="green"
        />

        <StatCard
          label="Active warehouses"
          value={activeWarehouses}
          hint={`${warehouses.length} locations configured`}
          icon={WarehouseIcon}
          tone="blue"
        />

        <StatCard
          label="Low-stock records"
          value={lowCount}
          hint="At or below alert threshold"
          icon={AlertTriangle}
          tone="amber"
        />

        <StatCard
          label="Out of stock"
          value={outCount}
          hint="Requires restocking"
          icon={Package}
          tone="red"
        />
      </section>

      {/* Main Tabbed Card */}
      <section className="card !p-0">
        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:p-5">
          <div>
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              Inventory Control
            </h2>
            <p className="muted mt-1 text-sm">
              Search botanical products and allocate stock per warehouse location.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={`btn ${
                activeTab === "stock"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : ""
              }`}
              onClick={() => setActiveTab("stock")}
            >
              <Boxes size={16} /> Stock
            </button>

            <button
              type="button"
              className={`btn ${
                activeTab === "warehouses"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : ""
              }`}
              onClick={() => setActiveTab("warehouses")}
            >
              <WarehouseIcon size={16} /> Warehouses
            </button>

            <button
              type="button"
              className={`btn ${
                activeTab === "movements"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300"
                  : ""
              }`}
              onClick={() => setActiveTab("movements")}
            >
              <Clock3 size={16} /> Movements
            </button>

            {activeTab === "stock" && (
              <ExcelExport
                type="Inventory-Stock"
                data={filteredRows}
                columns={[
                  { header: "Product", accessor: (r) => r.product?.name || "-" },
                  { header: "SKU", accessor: (r) => r.product?.sku || "-" },
                  { header: "Category", accessor: (r) => r.product?.category || "-" },
                  { header: "Warehouse", accessor: (r) => r.warehouse?.name || "-" },
                  { header: "Country", accessor: (r) => r.warehouse?.country || "-" },
                  { header: "On Hand", accessor: (r) => r.quantity ?? 0 },
                  { header: "Reserved", accessor: (r) => r.reserved ?? 0 },
                  { header: "Available", accessor: (r) => r.available ?? 0 },
                  { header: "Status", accessor: (r) => r.status || "-" },
                ]}
              />
            )}

            {activeTab === "warehouses" && (
              <ExcelExport
                type="Warehouses"
                data={warehouses}
                columns={[
                  { header: "Warehouse Name", key: "name" },
                  { header: "Code", key: "code" },
                  { header: "City", key: "city" },
                  { header: "Country", key: "country" },
                  { header: "Address", key: "address" },
                  { header: "Contact Person", key: "contactName" },
                  { header: "Contact Phone", key: "contactPhone" },
                  { header: "Status", key: "status" },
                ]}
              />
            )}

            {activeTab === "movements" && (
              <ExcelExport
                type="Stock-Movements"
                data={movements}
                columns={[
                  { header: "Date", key: "createdAt" },
                  { header: "Type", key: "type" },
                  {
                    header: "Product",
                    accessor: (r) => productById.get(String(r.productId))?.name || "Product"
                  },
                  {
                    header: "Warehouse",
                    accessor: (r) => warehouseById.get(r.warehouseId)?.name || "-"
                  },
                  {
                    header: "Destination Warehouse",
                    accessor: (r) => warehouseById.get(r.destinationWarehouseId)?.name || "-"
                  },
                  { header: "Quantity", key: "quantity" },
                  { header: "Reason", key: "reason" },
                  { header: "Supplier", key: "supplier" },
                  { header: "Reference", key: "reference" },
                  { header: "Batch", key: "batchNumber" },
                  { header: "Expiry", key: "expiryDate" },
                ]}
              />
            )}
          </div>
        </div>

        {/* TAB 1: STOCK VIEW */}
        {activeTab === "stock" && (
          <>
            <div className="grid gap-3 border-b border-slate-200 p-4 dark:border-slate-800 sm:grid-cols-[minmax(220px,1fr)_200px_180px] sm:p-5">
              <label className="relative block">
                <span className="sr-only">Search inventory</span>
                <Search
                  className="muted absolute left-3 top-1/2 -translate-y-1/2"
                  size={17}
                />
                <input
                  className="input pl-9 pr-9"
                  placeholder="Search product, SKU, warehouse…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                    title="Clear search"
                  >
                    <X size={15} />
                  </button>
                )}
              </label>

              <label>
                <span className="sr-only">Filter warehouse</span>
                <select
                  className="input"
                  value={warehouseFilter}
                  onChange={(e) => setWarehouseFilter(e.target.value)}
                >
                  <option value="all">All warehouses</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="relative">
                <SlidersHorizontal
                  className="muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
                  size={15}
                />
                <select
                  className="input pl-9"
                  value={stockFilter}
                  onChange={(e) => setStockFilter(e.target.value)}
                >
                  <option value="all">All stock statuses</option>
                  <option value="in">In stock</option>
                  <option value="low">Low stock</option>
                  <option value="out">Out of stock</option>
                </select>
              </label>
            </div>

            {!products.length ? (
              <div className="p-10 text-center">
                <Package className="muted mx-auto mb-3" size={36} />
                <h3 className="font-semibold text-slate-800 dark:text-slate-200">
                  No products found yet
                </h3>
                <p className="muted mx-auto mt-2 max-w-md text-sm">
                  Add products first. Your catalogue will appear here to manage warehouse stock.
                </p>
                <Link className="btn-primary mt-4" to="/products">
                  <Package size={16} /> Open products
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                    <tr>
                      <th className="th w-14">S.No</th>
                      <th className="th">Product</th>
                      <th className="th">Warehouse</th>
                      <th className="th">On hand</th>
                      <th className="th">Reserved</th>
                      <th className="th">Available</th>
                      <th className="th">Status</th>
                      <th className="th text-right">Actions</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {paginatedRows.map((row, index) => (
                      <tr
                        key={row.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                      >
                        <td className="td font-medium text-slate-500 dark:text-slate-400">
                          {(stockPage - 1) * stockPageSize + index + 1}
                        </td>
                        <td className="td">
                          <div className="flex items-center gap-3">
                            {row.product.mainImage ? (
                              <img
                                src={row.product.mainImage}
                                alt=""
                                className="h-10 w-10 rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                              />
                            ) : (
                              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                                <Package size={18} />
                              </span>
                            )}
                            <div>
                              <p className="font-medium text-slate-900 dark:text-slate-100">
                                {row.product.name}
                              </p>
                              <p className="muted mt-0.5 text-xs">
                                {row.product.sku || "No SKU"} ·{" "}
                                {row.product.category || "Uncategorized"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="td">
                          <p className="font-medium text-slate-800 dark:text-slate-200">
                            {row.warehouse.name}
                          </p>
                          <p className="muted mt-0.5 flex items-center gap-1 text-xs">
                            <MapPin size={12} />
                            {row.warehouse.city ? `${row.warehouse.city}, ` : ""}
                            {row.warehouse.country}
                          </p>
                        </td>

                        <td className="td font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {row.quantity.toLocaleString("en-IN")}
                        </td>

                        <td className="td tabular-nums text-slate-500 dark:text-slate-400">
                          {row.reserved.toLocaleString("en-IN")}
                        </td>

                        <td className="td font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                          {row.available.toLocaleString("en-IN")}
                        </td>

                        <td className="td">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusClass(
                              row.status
                            )}`}
                          >
                            {row.status}
                          </span>
                          <p className="muted mt-1 text-[11px]">
                            Alert at {row.minimum}
                          </p>
                        </td>

                        <td className="td">
                          <div className="flex justify-end gap-1">
                            <button
                              type="button"
                              className="icon-btn"
                              title="Receive stock"
                              aria-label={`Receive stock for ${row.product.name}`}
                              onClick={() => openAdjust(row, "in")}
                            >
                              <ArrowDownToLine size={17} />
                            </button>

                            <button
                              type="button"
                              className="icon-btn"
                              title="Remove stock"
                              aria-label={`Remove stock for ${row.product.name}`}
                              onClick={() => openAdjust(row, "out")}
                            >
                              <ArrowUpFromLine size={17} />
                            </button>

                            <button
                              type="button"
                              className="icon-btn"
                              title="Transfer stock"
                              aria-label={`Transfer stock for ${row.product.name}`}
                              onClick={() => openTransfer(row)}
                            >
                              <ArrowLeftRight size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {!filteredRows.length && (
                  <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                    <p className="font-medium">
                      {!rows.length
                        ? "No inventory stock records found"
                        : "No inventory matches your filters"}
                    </p>
                    <p className="muted mt-1 text-sm">
                      {!rows.length
                        ? "Stock will appear here when products and warehouses are registered and stock is received."
                        : "Try another search keyword or switch warehouses."}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="border-t border-slate-200 dark:border-slate-800">
              <Pagination
                currentPage={stockPage}
                totalItems={filteredRows.length}
                pageSize={stockPageSize}
                onPageChange={setStockPage}
                onPageSizeChange={setStockPageSize}
                pageSizeOptions={[10, 25, 50, 100]}
                itemLabel="stock records"
              />
            </div>
          </>
        )}

        {/* TAB 2: WAREHOUSES VIEW */}
        {activeTab === "warehouses" && (
          <div className="p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                  Warehouse Locations
                </h3>
                <p className="muted mt-1 text-sm">
                  Manage facility locations, contacts and capacity limits.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <label className="relative block">
                  <Search
                    className="muted absolute left-3 top-1/2 -translate-y-1/2"
                    size={16}
                  />
                  <input
                    className="input pl-9 pr-9"
                    value={warehouseSearch}
                    onChange={(e) => setWarehouseSearch(e.target.value)}
                    placeholder="Search warehouses…"
                  />
                  {warehouseSearch && (
                    <button
                      type="button"
                      onClick={() => setWarehouseSearch("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
                      title="Clear search"
                    >
                      <X size={15} />
                    </button>
                  )}
                </label>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => openWarehouse()}
                >
                  <Plus size={16} /> Add warehouse
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {filteredWarehouses.map((warehouse) => {
                  const count = rows.filter((r) => r.warehouseId === warehouse.id).length;
                  const units = rows
                    .filter((r) => r.warehouseId === warehouse.id)
                    .reduce((sum, r) => sum + r.quantity, 0);
                  const capacity = formatNumber(warehouse.capacity);
                  const utilization =
                    capacity > 0
                      ? Math.min(100, Math.round((units / capacity) * 100))
                      : null;

                  return (
                    <article
                      key={warehouse.id}
                      className="rounded-xl border border-slate-200 p-4 transition hover:border-emerald-300 dark:border-slate-700 dark:hover:border-emerald-800"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <span className="rounded-xl bg-emerald-50 p-3 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                          <WarehouseIcon size={22} />
                        </span>

                        <div className="flex gap-1">
                          <button
                            type="button"
                            className="icon-btn"
                            title="Edit warehouse"
                            onClick={() => openWarehouse(warehouse)}
                          >
                            <Edit3 size={16} />
                          </button>
                          <button
                            type="button"
                            className="icon-btn text-rose-600 hover:text-rose-700 dark:text-rose-400"
                            title="Delete warehouse"
                            onClick={() => deleteWarehouse(warehouse)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 flex items-start justify-between gap-3">
                        <div>
                          <h4 className="font-semibold text-slate-900 dark:text-slate-100">
                            {warehouse.name}
                          </h4>
                          <p className="muted mt-1 flex items-center gap-1 text-sm">
                            <MapPin size={14} />
                            {[warehouse.city, warehouse.country]
                              .filter(Boolean)
                              .join(", ")}
                          </p>
                          <p className="muted mt-1 text-xs">
                            Code: {warehouse.code}
                          </p>
                          {warehouse.address && (
                            <p className="muted mt-2 text-xs">{warehouse.address}</p>
                          )}

                          {(warehouse.manager ||
                            warehouse.phone ||
                            warehouse.email) && (
                            <div className="mt-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">
                              {warehouse.manager && (
                                <p className="flex items-center gap-2">
                                  <UserRound size={13} />
                                  <span>{warehouse.manager}</span>
                                </p>
                              )}
                              {warehouse.phone && (
                                <p className="flex items-center gap-2">
                                  <Phone size={13} />
                                  <span>{warehouse.phone}</span>
                                </p>
                              )}
                              {warehouse.email && (
                                <p className="flex items-center gap-2">
                                  <Mail size={13} />
                                  <span>{warehouse.email}</span>
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            warehouse.status === "Active"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {warehouse.status}
                        </span>
                      </div>

                      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <div>
                          <p className="muted text-xs">Stock Units</p>
                          <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                            {units.toLocaleString("en-IN")}
                          </p>
                        </div>
                        <div>
                          <p className="muted text-xs">Assigned Products</p>
                          <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-slate-100">
                            {count}
                          </p>
                        </div>
                      </div>

                      {capacity > 0 && (
                        <div className="mt-4">
                          <div className="mb-1.5 flex justify-between text-xs">
                            <span className="muted">Capacity</span>
                            <span className="font-medium text-slate-800 dark:text-slate-200">
                              {units.toLocaleString("en-IN")} /{" "}
                              {capacity.toLocaleString("en-IN")} units (
                              {utilization}%)
                            </span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                            <div
                              className={`h-full rounded-full transition-all ${
                                utilization >= 90
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                              }`}
                              style={{ width: `${utilization}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}

              {!filteredWarehouses.length && (
                <div className="col-span-full rounded-2xl border border-dashed border-slate-200 p-12 text-center dark:border-slate-800">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800">
                    <WarehouseIcon size={24} />
                  </div>
                  <h4 className="font-semibold text-slate-900 dark:text-slate-100">
                    No warehouse locations recorded yet
                  </h4>
                  <p className="muted mt-1 text-sm">
                    Click "Add Warehouse" to register your first warehouse facility.
                  </p>
                  <button
                    type="button"
                    onClick={() => openWarehouse()}
                    className="btn-primary mt-4 inline-flex items-center gap-2"
                  >
                    <Plus size={16} />
                    <span>Add Warehouse</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: MOVEMENTS VIEW */}
        {activeTab === "movements" && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                  Stock Movement History
                </h3>
                <p className="muted mt-1 text-sm">
                  Historical receipts, deductions, and cross-warehouse transfers.
                </p>
              </div>

              <ExcelExport
                type="Stock-Movements"
                data={movements}
                columns={[
                  { header: "Date", key: "createdAt" },
                  { header: "Type", key: "type" },
                  {
                    header: "Product",
                    accessor: (r) => productById.get(String(r.productId))?.name || "Product"
                  },
                  {
                    header: "Warehouse",
                    accessor: (r) => warehouseById.get(r.warehouseId)?.name || "-"
                  },
                  {
                    header: "Destination Warehouse",
                    accessor: (r) => warehouseById.get(r.destinationWarehouseId)?.name || "-"
                  },
                  { header: "Quantity", key: "quantity" },
                  { header: "Reason", key: "reason" },
                  { header: "Supplier", key: "supplier" },
                  { header: "Reference", key: "reference" },
                  { header: "Batch", key: "batchNumber" },
                  { header: "Expiry", key: "expiryDate" },
                ]}
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                  <tr>
                    <th className="th w-14">S.No</th>
                    <th className="th">Movement</th>
                    <th className="th">Product</th>
                    <th className="th">Warehouse</th>
                    <th className="th">Quantity</th>
                    <th className="th">Reason</th>
                    <th className="th">Date</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {paginatedMovements.map((movement, index) => (
                    <tr
                      key={movement.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                    >
                      <td className="td font-medium text-slate-500 dark:text-slate-400">
                        {(movementsPage - 1) * movementsPageSize + index + 1}
                      </td>
                      <td className="td">
                        <span className="inline-flex items-center gap-2 font-medium">
                          <span className="rounded-lg bg-slate-100 p-2 dark:bg-slate-800">
                            <ArrowLeftRight size={15} />
                          </span>
                          {movement.type}
                        </span>
                      </td>

                      <td className="td text-slate-800 dark:text-slate-200">
                        {productById.get(String(movement.productId))?.name ||
                          "Product removed"}
                      </td>

                      <td className="td">
                        <div>
                          {warehouseById.get(movement.warehouseId)?.name || "—"}
                        </div>
                        {movement.destinationWarehouseId && (
                          <p className="muted mt-1 text-xs">
                            To:{" "}
                            {warehouseById.get(movement.destinationWarehouseId)
                              ?.name || "—"}
                          </p>
                        )}
                      </td>

                      <td className="td font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {movement.type === "Stock removed"
                          ? "−"
                          : movement.type === "Stock received"
                          ? "+"
                          : ""}
                        {formatNumber(movement.quantity)}
                      </td>

                      <td className="td text-slate-600 dark:text-slate-300">
                        {movement.reason || "—"}
                      </td>

                      <td className="td muted text-xs">
                        {formatDate(movement.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {!movements.length && (
                <div className="p-10 text-center text-slate-500 dark:text-slate-400">
                  <Clock3 className="muted mx-auto mb-3" size={32} />
                  <p className="font-medium">No stock movements recorded yet</p>
                  <p className="muted mt-1 text-sm">
                    Receipts, removals and transfers will be logged here automatically.
                  </p>
                </div>
              )}
              {movements.length > 0 && (
                <div className="border-t border-slate-200 dark:border-slate-800">
                  <Pagination
                    currentPage={movementsPage}
                    totalItems={movements.length}
                    pageSize={movementsPageSize}
                    onPageChange={setMovementsPage}
                    onPageSizeChange={setMovementsPageSize}
                    pageSizeOptions={[10, 25, 50, 100]}
                    itemLabel="movements"
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Database Note */}
      <div className="flex items-start gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
        <TrendingUp className="mt-0.5 shrink-0" size={18} />
        <div>
          <p className="font-semibold">Inventory synchronization note</p>
          <p className="mt-1 leading-6">
            Changes are saved to browser local storage for responsive demonstration. Connect an API endpoint to synchronize stock in real-time across staff and POS terminals.
          </p>
        </div>
      </div>

      {/* ====================================================================
          MODAL: RECEIVE / REMOVE STOCK
      ==================================================================== */}
      {modal?.type === "adjust" && (
        <Modal
          title={modal.direction === "in" ? "Receive Stock" : "Remove Stock"}
          subtitle="Record stock inventory adjustment for one product at a warehouse location."
          onClose={() => setModal(null)}
        >
          <form className="space-y-4" onSubmit={saveAdjustment}>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-sm font-medium" htmlFor="receive-product">
                  Product *
                </label>
                <Link
                  to="/addproduct"
                  className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-300"
                >
                  + Add new product
                </Link>
              </div>

              <select
                id="receive-product"
                className="input"
                required
                value={form.productId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, productId: e.target.value }))
                }
              >
                <option value="">Select product</option>
                {products.map((p) => (
                  <option
                    key={String(p.id ?? p.sku ?? p.name)}
                    value={String(p.id ?? p.sku ?? p.name)}
                  >
                    {p.name} {p.sku ? `(${p.sku})` : ""}
                  </option>
                ))}
              </select>

              {form.productId && (
                <p className="muted mt-1.5 text-xs">
                  Current total stock:{" "}
                  {formatNumber(
                    products.find(
                      (p) =>
                        String(p.id ?? p.sku ?? p.name) === String(form.productId)
                    )?.stockQuantity
                  ).toLocaleString("en-IN")}{" "}
                  units
                </p>
              )}
            </div>

            <label className="block text-sm font-medium">
              Warehouse Location *
              <select
                className="input mt-1.5"
                required
                value={form.warehouseId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, warehouseId: e.target.value }))
                }
              >
                <option value="">Select warehouse</option>
                {warehouses.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} — {w.country}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium">
              Quantity (Units) *
              <input
                className="input mt-1.5"
                type="number"
                min="1"
                step="1"
                required
                value={form.quantity}
                onChange={(e) =>
                  setForm((f) => ({ ...f, quantity: e.target.value }))
                }
                placeholder="Enter unit count"
              />
            </label>

            <label className="block text-sm font-medium">
              Reason / Category
              <select
                className="input mt-1.5"
                value={form.reason}
                onChange={(e) =>
                  setForm((f) => ({ ...f, reason: e.target.value }))
                }
              >
                {(modal.direction === "in"
                  ? [
                      "Stock received",
                      "Supplier delivery",
                      "Customer return",
                      "Opening balance",
                      "Stock correction",
                    ]
                  : [
                      "Stock correction",
                      "Damaged stock",
                      "Expired stock",
                      "Supplier return",
                      "Other removal",
                    ]
                ).map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
            </label>

            {modal.direction === "in" && (
              <div className="space-y-4 rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Batch & Delivery Details{" "}
                  <span className="muted font-normal">(Optional)</span>
                </p>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium">
                    Supplier
                    <input
                      className="input mt-1.5"
                      value={form.supplier || ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, supplier: e.target.value }))
                      }
                      placeholder="e.g. Organic Farms Ltd"
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Invoice / Reference
                    <input
                      className="input mt-1.5"
                      value={form.reference || ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, reference: e.target.value }))
                      }
                      placeholder="e.g. PO-2026-092"
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Batch / Lot Number
                    <input
                      className="input mt-1.5"
                      value={form.batchNumber || ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, batchNumber: e.target.value }))
                      }
                      placeholder="e.g. HG-B26-01"
                    />
                  </label>

                  <label className="block text-sm font-medium">
                    Expiry Date
                    <input
                      className="input mt-1.5"
                      type="date"
                      value={form.expiryDate || ""}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, expiryDate: e.target.value }))
                      }
                    />
                  </label>
                </div>

                <label className="block text-sm font-medium">
                  Additional Notes
                  <textarea
                    className="input mt-1.5 min-h-20"
                    value={form.notes || ""}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, notes: e.target.value }))
                    }
                    placeholder="Inspection remarks, storage condition, etc."
                  />
                </label>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                className="btn"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                {modal.direction === "in" ? (
                  <ArrowDownToLine size={16} />
                ) : (
                  <ArrowUpFromLine size={16} />
                )}
                <span>
                  {modal.direction === "in"
                    ? "Save Receipt & Update Stock"
                    : "Remove Stock"}
                </span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ====================================================================
          MODAL: STOCK TRANSFER
      ==================================================================== */}
      {modal?.type === "transfer" && (
        <Modal
          title="Transfer Stock"
          subtitle="Relocate stock units between warehouses. Total product inventory remains unchanged."
          onClose={() => setModal(null)}
        >
          <form className="space-y-4" onSubmit={saveTransfer}>
            <label className="block text-sm font-medium">
              Product *
              <select
                className="input mt-1.5"
                required
                value={form.productId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, productId: e.target.value }))
                }
              >
                <option value="">Select product</option>
                {products.map((p) => (
                  <option
                    key={String(p.id ?? p.sku ?? p.name)}
                    value={String(p.id ?? p.sku ?? p.name)}
                  >
                    {p.name} {p.sku ? `(${p.sku})` : ""}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                From Warehouse *
                <select
                  className="input mt-1.5"
                  required
                  value={form.sourceId}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      sourceId: e.target.value,
                      targetId:
                        f.targetId === e.target.value ? "" : f.targetId,
                    }))
                  }
                >
                  <option value="">Select source</option>
                  {warehouses.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium">
                To Warehouse *
                <select
                  className="input mt-1.5"
                  required
                  value={form.targetId}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, targetId: e.target.value }))
                  }
                >
                  <option value="">Select destination</option>
                  {warehouses
                    .filter((w) => w.id !== form.sourceId)
                    .map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                </select>
              </label>
            </div>

            <label className="block text-sm font-medium">
              Transfer Quantity *
              <input
                className="input mt-1.5"
                type="number"
                min="1"
                step="1"
                required
                value={form.transferQuantity}
                onChange={(e) =>
                  setForm((f) => ({ ...f, transferQuantity: e.target.value }))
                }
                placeholder="Enter units to move"
              />
            </label>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                className="btn"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                <ArrowLeftRight size={16} />
                <span>Complete Transfer</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ====================================================================
          MODAL: ADD / EDIT WAREHOUSE
      ==================================================================== */}
      {modal?.type === "warehouse" && (
        <Modal
          title={warehouseForm.id ? "Edit Warehouse" : "Add Warehouse"}
          subtitle="Configure warehouse profile, facility code and manager contact details."
          onClose={() => setModal(null)}
        >
          <form className="space-y-4" onSubmit={saveWarehouse}>
            <label className="block text-sm font-medium">
              Warehouse Facility Name *
              <input
                className="input mt-1.5"
                required
                value={warehouseForm.name}
                onChange={(e) =>
                  setWarehouseForm((f) => ({ ...f, name: e.target.value }))
                }
                placeholder="e.g. Malaysia Main Warehouse"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Country *
                <input
                  className="input mt-1.5"
                  required
                  value={warehouseForm.country}
                  onChange={(e) =>
                    setWarehouseForm((f) => ({ ...f, country: e.target.value }))
                  }
                  placeholder="e.g. Malaysia"
                />
              </label>

              <label className="block text-sm font-medium">
                City
                <input
                  className="input mt-1.5"
                  value={warehouseForm.city}
                  onChange={(e) =>
                    setWarehouseForm((f) => ({ ...f, city: e.target.value }))
                  }
                  placeholder="e.g. Kuala Lumpur"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Warehouse Code *
                <input
                  className="input mt-1.5 uppercase"
                  required
                  value={warehouseForm.code}
                  onChange={(e) =>
                    setWarehouseForm((f) => ({ ...f, code: e.target.value }))
                  }
                  placeholder="e.g. MY-02"
                />
              </label>

              <label className="block text-sm font-medium">
                Operational Status
                <select
                  className="input mt-1.5"
                  value={warehouseForm.status}
                  onChange={(e) =>
                    setWarehouseForm((f) => ({ ...f, status: e.target.value }))
                  }
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </label>
            </div>

            <label className="block text-sm font-medium">
              Street Address
              <input
                className="input mt-1.5"
                value={warehouseForm.address || ""}
                onChange={(e) =>
                  setWarehouseForm((f) => ({ ...f, address: e.target.value }))
                }
                placeholder="Building, industrial zone, street, postal code"
              />
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Warehouse Manager
                <input
                  className="input mt-1.5"
                  value={warehouseForm.manager || ""}
                  onChange={(e) =>
                    setWarehouseForm((f) => ({ ...f, manager: e.target.value }))
                  }
                  placeholder="Manager contact name"
                />
              </label>

              <div className="block text-sm font-medium">
                Contact Phone
                <div className="mt-1.5 grid grid-cols-[118px_minmax(0,1fr)] gap-2">
                  <select
                    aria-label="Warehouse contact country code"
                    className="input"
                    value={warehouseForm.phoneCountryCode || "+91"}
                    onChange={(e) =>
                      setWarehouseForm((f) => ({
                        ...f,
                        phoneCountryCode: e.target.value,
                      }))
                    }
                  >
                    {PHONE_COUNTRY_CODES.map(([code, country]) => (
                      <option key={code} value={code}>
                        {code} ({country})
                      </option>
                    ))}
                  </select>

                  <input
                    className="input min-w-0"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel-national"
                    value={warehouseForm.phoneNumber || ""}
                    onChange={(e) =>
                      setWarehouseForm((f) => ({
                        ...f,
                        phoneNumber: e.target.value,
                      }))
                    }
                    placeholder="Enter phone number"
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">
                Contact Email
                <input
                  className="input mt-1.5"
                  type="email"
                  value={warehouseForm.email || ""}
                  onChange={(e) =>
                    setWarehouseForm((f) => ({ ...f, email: e.target.value }))
                  }
                  placeholder="warehouse@herbsgreen.com"
                />
              </label>

              <label className="block text-sm font-medium">
                Storage Capacity (Units)
                <input
                  className="input mt-1.5"
                  type="number"
                  min="0"
                  step="1"
                  value={warehouseForm.capacity || ""}
                  onChange={(e) =>
                    setWarehouseForm((f) => ({ ...f, capacity: e.target.value }))
                  }
                  placeholder="Optional maximum capacity"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <button
                type="button"
                className="btn"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                <Check size={16} />
                <span>Save Warehouse</span>
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
