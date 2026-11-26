
import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Pagination from "../components/Pagination";
import ExcelExport from "../components/ExcelExport";
import {
    Plus,
    CirclePlus,
    Package,
    Search,
    Filter,
    X,
    Star,
    Image as ImageIcon,
    Pencil,
    Trash2,
    Settings2,
    Eye,
    Download,
    ChevronRight,
    ChevronLeft,
} from "lucide-react";

const STORAGE_KEY = "herbsGreenProducts";
const COLUMN_STORAGE_KEY = "herbsGreenProductColumns";

const columns = [
    ["name", "Product Name"],
    ["sku", "SKU / Product Code"],
    ["brand", "Brand"],
    ["category", "Category"],
    ["subcategory", "Subcategory"],
    ["tags", "Product Tags"],
    ["shortDescription", "Short Description"],
    ["description", "Full Description"],
    ["mainImage", "Main Product Image"],
    ["gallery", "Additional Images"],
    ["imageAltText", "Image Alt Text"],
    ["mrp", "MRP / Original Price"],
    ["sellingPrice", "Selling Price"],
    ["purchaseCost", "Purchase Cost"],
    ["currency", "Currency"],
    ["taxRate", "Tax / GST Rate"],
    ["discountType", "Discount Type"],
    ["discountValue", "Discount Value"],
    ["offerStartDate", "Offer Start Date"],
    ["offerEndDate", "Offer End Date"],
    ["stockQuantity", "Stock Quantity"],
    ["lowStockQuantity", "Low Stock Alert"],
    ["warehouse", "Warehouse"],
    ["allowBackorders", "Allow Backorders"],
    ["hasVariants", "Has Variants"],
    ["variants", "Product Variants"],
    ["material", "Material / Ingredients"],
    ["customAttributes", "Custom Attributes"],
    ["dimensions", "Dimensions"],
    ["netWeight", "Net Weight / Volume"],
    ["manufacturer", "Manufacturer"],
    ["countryOfOrigin", "Country of Origin"],
    ["expiryDate", "Expiry Date"],
    ["warranty", "Warranty Period"],
    ["shippingWeight", "Shipping Weight"],
    ["length", "Length (cm)"],
    ["width", "Width (cm)"],
    ["height", "Height (cm)"],
    ["shippingClass", "Shipping Class"],
    ["deliveryInfo", "Estimated Delivery"],
    ["freeShipping", "Free Shipping"],
    ["visibility", "Product Visibility"],
    ["displayOrder", "Display Order"],
    ["relatedProducts", "Related Product IDs"],
    ["publishDate", "Publish Date"],
    ["featured", "Featured Product"],
    ["showOnHomepage", "Show on Homepage"],
    ["slug", "URL Slug"],
    ["seoTitle", "SEO Title"],
    ["metaDescription", "Meta Description"],
    ["seoKeywords", "SEO Keywords"],
    ["status", "Product Status"],
];

const defaultVisibleColumns = [
    "name",
    "sku",
    "brand",
    "category",
    "sellingPrice",
    "stockQuantity",
    "status",
];

const getProductId = (product) =>
    product.id ?? product.sku ?? product.name;

const formatValue = (value) => {
    if (value === "" || value === null || value === undefined) {
        return "—";
    }

    if (typeof value === "boolean") {
        return value ? "Yes" : "No";
    }

    if (Array.isArray(value)) {
        if (!value.length) return "—";

        return value
            .map((item) =>
                item && typeof item === "object"
                    ? Object.values(item)
                          .filter((entry) => entry !== "" && entry != null)
                          .join(" / ")
                    : String(item)
            )
            .join(", ");
    }

    if (typeof value === "object") {
        return Object.entries(value)
            .map(([key, entry]) => `${key}: ${entry ?? "—"}`)
            .join(", ");
    }

    return String(value);
};

const formatPrice = (value, currency = "INR") => {
    if (value === "" || value === null || value === undefined) {
        return "—";
    }

    const amount = Number(value);

    if (!Number.isFinite(amount)) return "—";

    try {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency,
            maximumFractionDigits: 2,
        }).format(amount);
    } catch {
        return `${currency} ${amount.toFixed(2)}`;
    }
};

const getOptions = (products, key) =>
    [
        ...new Set(
            products
                .map((product) => product[key])
                .filter((value) => value !== "" && value != null)
                .map(String)
        ),
    ].sort((a, b) => a.localeCompare(b));

function ProductList() {
    const navigate = useNavigate();

    const [products, setProducts] = useState([]);
    const [search, setSearch] = useState("");
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(5);
    const [showFilters, setShowFilters] = useState(false);
    const [showColumns, setShowColumns] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [storageError, setStorageError] = useState("");

    const [filters, setFilters] = useState({
        category: "",
        brand: "",
        status: "",
        visibility: "",
        stock: "",
    });

    const [visibleColumns, setVisibleColumns] = useState(
        defaultVisibleColumns
    );

    // Load saved products from browser storage (starts empty with no preloaded demo items).
    useEffect(() => {
        try {
            const savedProducts = localStorage.getItem(STORAGE_KEY);
            const savedColumns = localStorage.getItem(COLUMN_STORAGE_KEY);

            if (savedProducts !== null) {
                const parsedProducts = JSON.parse(savedProducts);

                setProducts(
                    Array.isArray(parsedProducts) ? parsedProducts : []
                );
            } else {
                setProducts([]);
            }

            if (savedColumns) {
                const parsedColumns = JSON.parse(savedColumns);

                if (Array.isArray(parsedColumns)) {
                    setVisibleColumns(
                        parsedColumns.filter((key) =>
                            columns.some(([columnKey]) => columnKey === key)
                        )
                    );
                }
            }
        } catch {
            setStorageError(
                "Unable to load products from browser storage."
            );
        }

        const handleStorageChange = (event) => {
            if (event.key === STORAGE_KEY) {
                try {
                    const parsedProducts = JSON.parse(event.newValue || "[]");

                    setProducts(
                        Array.isArray(parsedProducts) ? parsedProducts : []
                    );
                } catch {
                    setProducts([]);
                }
            }
        };

        window.addEventListener("storage", handleStorageChange);

        return () => {
            window.removeEventListener("storage", handleStorageChange);
        };
    }, []);

    // Persist column customization.
    useEffect(() => {
        try {
            localStorage.setItem(
                COLUMN_STORAGE_KEY,
                JSON.stringify(visibleColumns)
            );
        } catch {
            // Keep the page usable if storage is unavailable.
        }
    }, [visibleColumns]);

    const filteredProducts = useMemo(() => {
        return products.filter((product) => {
            const query = search.trim().toLowerCase();

            const matchesSearch =
                !query ||
                columns.some(([key]) =>
                    formatValue(product[key]).toLowerCase().includes(query)
                );

            const matchesCategory =
                !filters.category ||
                String(product.category || "") === filters.category;

            const matchesBrand =
                !filters.brand ||
                String(product.brand || "") === filters.brand;

            const matchesStatus =
                !filters.status ||
                String(product.status || "") === filters.status;

            const matchesVisibility =
                !filters.visibility ||
                String(product.visibility || "") === filters.visibility;

            let matchesStock = true;

            const quantity = Number(product.stockQuantity || 0);
            const minimum = Number(product.lowStockQuantity || 5);

            if (filters.stock === "in-stock") {
                matchesStock = quantity > 0;
            } else if (filters.stock === "out-of-stock") {
                matchesStock = quantity <= 0;
            } else if (filters.stock === "low-stock") {
                matchesStock = quantity > 0 && quantity <= minimum;
            }

            return (
                matchesSearch &&
                matchesCategory &&
                matchesBrand &&
                matchesStatus &&
                matchesVisibility &&
                matchesStock
            );
        });
    }, [products, search, filters]);

    const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const pageStartIndex = (safeCurrentPage - 1) * pageSize;
    const paginatedProducts = filteredProducts.slice(pageStartIndex, pageStartIndex + pageSize);
    const firstVisibleProduct = filteredProducts.length ? pageStartIndex + 1 : 0;
    const lastVisibleProduct = Math.min(pageStartIndex + pageSize, filteredProducts.length);

    useEffect(() => {
        if (currentPage > totalPages) setCurrentPage(totalPages);
    }, [currentPage, totalPages]);

    const categories = getOptions(products, "category");
    const brands = getOptions(products, "brand");
    const statuses = getOptions(products, "status");
    const visibilities = getOptions(products, "visibility");

    const updateFilter = (key, value) => {
        setCurrentPage(1);
        setFilters((current) => ({
            ...current,
            [key]: value,
        }));
    };

    const clearFilters = () => {
        setCurrentPage(1);
        setSearch("");
        setFilters({
            category: "",
            brand: "",
            status: "",
            visibility: "",
            stock: "",
        });
    };

    const toggleColumn = (key) => {
        setVisibleColumns((current) =>
            current.includes(key)
                ? current.filter((item) => item !== key)
                : [...current, key]
        );
    };

    const selectAllColumns = () => {
        setVisibleColumns(columns.map(([key]) => key));
    };

    const resetColumns = () => {
        setVisibleColumns(defaultVisibleColumns);
    };

    const saveProducts = (updatedProducts) => {
        try {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(updatedProducts)
            );

            setProducts(updatedProducts);
            setStorageError("");
            return true;
        } catch {
            setStorageError(
                "Unable to save changes. Check your browser storage."
            );
            return false;
        }
    };

    // Navigate to the form with the existing product.
    const handleEdit = (product) => {
        navigate("/addproduct", {
            state: {
                product,
                isEdit: true,
            },
        });
    };

    // Delete a product after confirmation.
    const handleDelete = (product) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${product.name || "this product"}"?`
        );

        if (!confirmed) return;

        const productId = getProductId(product);

        const updatedProducts = products.filter(
            (item) => getProductId(item) !== productId
        );

        if (saveProducts(updatedProducts)) {
            setSelectedProduct((current) =>
                current && getProductId(current) === productId
                    ? null
                    : current
            );
        }
    };

    const exportProducts = () => {
        const exportColumns = columns.filter(([key]) => visibleColumns.includes(key));
        const escapeCsv = (value) => {
            const text = Array.isArray(value) || (value && typeof value === "object")
                ? JSON.stringify(value)
                : String(value ?? "");
            return `"${text.replace(/"/g, '""')}"`;
        };
        const csv = [
            exportColumns.map(([, label]) => escapeCsv(label)).join(","),
            ...filteredProducts.map((product) =>
                exportColumns.map(([key]) => escapeCsv(product[key])).join(",")
            ),
        ].join("\\r\\n");
        const blob = new Blob(["\\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `herbs-green-products-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };

    const renderCell = (product, key) => {
        const value = product[key];

        if (key === "mainImage" && value) {
            return (
                <img
                    src={value}
                    alt={product.imageAltText || product.name || "Product"}
                    className="h-12 w-12 rounded-lg border border-gray-200 object-cover"
                />
            );
        }

        if (key === "gallery" && Array.isArray(value)) {
            return value.length ? `${value.length} image(s)` : "—";
        }

        if (
            key === "mrp" ||
            key === "sellingPrice" ||
            key === "purchaseCost"
        ) {
            return formatPrice(value, product.currency || "INR");
        }

        if (key === "name") {
            return (
                <button
                    type="button"
                    onClick={() => setSelectedProduct(product)}
                    className="font-semibold text-gray-900 hover:text-green-700"
                >
                    {formatValue(value)}
                </button>
            );
        }

        if (key === "featured" && value) {
            return (
                <span className="inline-flex items-center gap-1 text-amber-600">
                    <Star size={14} />
                    Yes
                </span>
            );
        }

        if (key === "status") {
            const published =
                String(value).toLowerCase() === "published";

            return (
                <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                        published
                            ? "bg-green-100 text-green-700"
                            : "bg-gray-100 text-gray-700"
                    }`}
                >
                    {formatValue(value)}
                </span>
            );
        }

        return formatValue(value);
    };

    return (
        <div className="space-y-4">
            {/* Header */}
            <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-green-100 p-3 text-green-700">
                        <Package size={25} />
                    </div>

                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">
                            Products
                        </h1>
                        <p className="mt-1 text-sm text-gray-500">
                            Manage your products and inventory.
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <ExcelExport
                        type="Products"
                        data={filteredProducts}
                        columns={[
                            { header: "Product Name", key: "name" },
                            { header: "SKU", key: "sku" },
                            { header: "Brand", key: "brand" },
                            { header: "Category", key: "category" },
                            { header: "Subcategory", key: "subcategory" },
                            { header: "MRP (₹)", key: "mrp" },
                            { header: "Selling Price (₹)", key: "sellingPrice" },
                            { header: "Purchase Cost (₹)", key: "purchaseCost" },
                            { header: "Stock Quantity", key: "stockQuantity" },
                            { header: "Warehouse", key: "warehouse" },
                            { header: "Status", key: "status" },
                            { header: "Visibility", key: "visibility" },
                        ]}
                    />
                    <button
                        type="button"
                        onClick={() => navigate("/addproduct")}
                        className="btn-primary h-9 px-3.5 py-1.5 text-sm font-medium"
                    >
                        <CirclePlus size={17} />
                        Add Product
                    </button>
                </div>
            </div>

            {storageError && (
                <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    {storageError}
                </div>
            )}

            {/* Search and toolbar */}
            <div className="mb-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                    <div className="relative flex-1">
                        <Search
                            size={18}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                        />

                        <input
                            type="search"
                            value={search}
                            onChange={(event) => { setSearch(event.target.value); setCurrentPage(1); }}
                            placeholder="Search products, SKU, brand, category..."
                            className="w-full rounded-lg border border-gray-300 py-3 pl-10 pr-4 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-100"
                        />
                    </div>

                    <div className="flex flex-wrap gap-2">
                        <button
                            type="button"
                            onClick={() => {
                                setShowFilters((current) => !current);
                                setShowColumns(false);
                            }}
                            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium hover:bg-gray-50"
                        >
                            <Filter size={16} />
                            Filters
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setShowColumns((current) => !current);
                                setShowFilters(false);
                            }}
                            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium hover:bg-gray-50"
                        >
                            <Settings2 size={16} />
                            Customize Columns
                        </button>
                    </div>
                </div>

                {/* Filters */}
                {showFilters && (
                    <div className="mt-4 border-t border-gray-200 pt-4">
                        <div className="mb-3 flex items-center justify-between">
                            <h2 className="font-semibold text-gray-800">
                                Filter Products
                            </h2>

                            <button
                                type="button"
                                onClick={clearFilters}
                                className="text-sm font-medium text-red-600 hover:text-red-700"
                            >
                                Clear Filters
                            </button>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                            <select
                                value={filters.category}
                                onChange={(event) =>
                                    updateFilter("category", event.target.value)
                                }
                                className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                            >
                                <option value="">All Categories</option>
                                {categories.map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={filters.brand}
                                onChange={(event) =>
                                    updateFilter("brand", event.target.value)
                                }
                                className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                            >
                                <option value="">All Brands</option>
                                {brands.map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={filters.status}
                                onChange={(event) =>
                                    updateFilter("status", event.target.value)
                                }
                                className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                            >
                                <option value="">All Statuses</option>
                                {statuses.map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={filters.visibility}
                                onChange={(event) =>
                                    updateFilter("visibility", event.target.value)
                                }
                                className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                            >
                                <option value="">All Visibility</option>
                                {visibilities.map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={filters.stock}
                                onChange={(event) =>
                                    updateFilter("stock", event.target.value)
                                }
                                className="rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                            >
                                <option value="">All Stock Levels</option>
                                <option value="in-stock">In Stock</option>
                                <option value="low-stock">Low Stock</option>
                                <option value="out-of-stock">Out of Stock</option>
                            </select>
                        </div>
                    </div>
                )}

                {/* Column customization */}
                {showColumns && (
                    <div className="mt-4 border-t border-gray-200 pt-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="font-semibold text-gray-800">
                                    Customize Table Columns
                                </h2>
                                <p className="mt-1 text-sm text-gray-500">
                                    Choose which product fields appear in the table.
                                </p>
                            </div>

                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={selectAllColumns}
                                    className="rounded-md border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
                                >
                                    Select All
                                </button>

                                <button
                                    type="button"
                                    onClick={resetColumns}
                                    className="rounded-md border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
                                >
                                    Reset
                                </button>
                            </div>
                        </div>

                        <div className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto rounded-lg border border-gray-200 p-3 sm:grid-cols-2 lg:grid-cols-4">
                            {columns.map(([key, label]) => (
                                <label
                                    key={key}
                                    className="flex cursor-pointer items-center gap-2 rounded-md p-2 text-sm text-gray-700 hover:bg-gray-50"
                                >
                                    <input
                                        type="checkbox"
                                        checked={visibleColumns.includes(key)}
                                        onChange={() => toggleColumn(key)}
                                        className="h-4 w-4 accent-green-700"
                                    />
                                    {label}
                                </label>
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* Product count */}
            <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-sm text-gray-600">
                    Showing{" "}
                    <strong className="text-gray-900">{firstVisibleProduct}–{lastVisibleProduct}</strong>{" "}
                    of{" "}
                    <strong className="text-gray-900">{filteredProducts.length}</strong>{" "}
                    products
                </p>

                <p className="text-xs text-gray-500">
                    Scroll horizontally to view more columns.
                </p>
            </div>

            {/* Products table */}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                    <table className="min-w-full border-collapse text-left text-sm">
                        <thead className="bg-gray-100">
                            <tr>
                                <th className="whitespace-nowrap border-b border-gray-200 px-4 py-3 font-semibold text-gray-700 w-14">
                                    S.No
                                </th>
                                {columns
                                    .filter(([key]) =>
                                        visibleColumns.includes(key)
                                    )
                                    .map(([key, label]) => (
                                        <th
                                            key={key}
                                            className="whitespace-nowrap border-b border-gray-200 px-4 py-3 font-semibold text-gray-700"
                                        >
                                            {label}
                                        </th>
                                    ))}

                                <th className="sticky right-0 z-20 whitespace-nowrap border-b border-gray-200 bg-gray-100 px-4 py-3 font-semibold text-gray-700">
                                    Action
                                </th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-gray-100">
                            {paginatedProducts.map((product, index) => (
                                <tr
                                    key={`${getProductId(product)}-${index}`}
                                    className="hover:bg-green-50/40"
                                >
                                    <td className="whitespace-nowrap border-b border-gray-100 px-4 py-3 font-medium text-gray-500">
                                        {pageStartIndex + index + 1}
                                    </td>
                                    {columns
                                        .filter(([key]) =>
                                            visibleColumns.includes(key)
                                        )
                                        .map(([key]) => (
                                            <td
                                                key={key}
                                                className="max-w-xs whitespace-nowrap border-b border-gray-100 px-4 py-3 text-gray-600"
                                            >
                                                {renderCell(product, key)}
                                            </td>
                                        ))}

                                    {/* Edit and Delete */}
                                    <td className="sticky right-0 z-10 border-b border-gray-100 bg-white px-4 py-3">
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleEdit(product)
                                                }
                                                className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-100"
                                            >
                                                <Pencil size={15} />
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleDelete(product)
                                                }
                                                className="inline-flex items-center gap-1.5 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
                                            >
                                                <Trash2 size={15} />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}

                            {filteredProducts.length === 0 && (
                                <tr>
                                    <td
                                        colSpan={visibleColumns.length + 2}
                                        className="px-6 py-16 text-center"
                                    >
                                        <div className="mx-auto flex max-w-sm flex-col items-center">
                                            <div className="mb-3 rounded-full bg-gray-100 p-4 text-gray-400">
                                                <ImageIcon size={28} />
                                            </div>

                                            <h3 className="font-semibold text-gray-800">
                                                No products found
                                            </h3>

                                            <p className="mt-1 text-sm text-gray-500">
                                                Add a product or change your search
                                                and filters.
                                            </p>

                                            <button
                                                type="button"
                                                onClick={() =>
                                                    navigate("/addproduct")
                                                }
                                                className="mt-4 btn-primary h-9 px-3.5 py-1.5 text-sm font-medium"
                                            >
                                                <CirclePlus size={17} />
                                                Add Product
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Product pagination */}
            <div className="mt-4 rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
                <Pagination
                    currentPage={safeCurrentPage}
                    totalItems={filteredProducts.length}
                    pageSize={pageSize}
                    onPageChange={setCurrentPage}
                    onPageSizeChange={setPageSize}
                    pageSizeOptions={[5, 10, 25, 50]}
                    itemLabel="products"
                />
            </div>

            {/* Product details modal */}
            {selectedProduct && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                    onClick={() => setSelectedProduct(null)}
                >
                    <div
                        className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-xl bg-white shadow-xl"
                        onClick={(event) => event.stopPropagation()}
                    >
                        <div className="sticky top-0 flex items-center justify-between border-b border-gray-200 bg-white p-5">
                            <div>
                                <h2 className="text-xl font-bold text-gray-900">
                                    Product Details
                                </h2>
                                <p className="mt-1 text-sm text-gray-500">
                                    {selectedProduct.name || "Product"}
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={() => setSelectedProduct(null)}
                                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
                                aria-label="Close product details"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        <div className="p-5">
                            {selectedProduct.mainImage && (
                                <img
                                    src={selectedProduct.mainImage}
                                    alt={
                                        selectedProduct.imageAltText ||
                                        selectedProduct.name ||
                                        "Product"
                                    }
                                    className="mb-5 h-48 w-48 rounded-lg border border-gray-200 object-cover"
                                />
                            )}

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {columns.map(([key, label]) => (
                                    <div
                                        key={key}
                                        className="min-w-0 rounded-lg border border-gray-200 p-3"
                                    >
                                        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
                                            {label}
                                        </p>

                                        <p className="break-words text-sm text-gray-800">
                                            {[
                                                "mrp",
                                                "sellingPrice",
                                                "purchaseCost",
                                            ].includes(key)
                                                ? formatPrice(
                                                      selectedProduct[key],
                                                      selectedProduct.currency ||
                                                          "INR"
                                                  )
                                                : formatValue(
                                                      selectedProduct[key]
                                                  )}
                                        </p>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-6 flex flex-wrap justify-end gap-3 border-t border-gray-200 pt-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const product = selectedProduct;
                                        setSelectedProduct(null);
                                        handleEdit(product);
                                    }}
                                    className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 font-medium text-white hover:bg-blue-700"
                                >
                                    <Pencil size={16} />
                                    Edit Product
                                </button>

                                <button
                                    type="button"
                                    onClick={() =>
                                        handleDelete(selectedProduct)
                                    }
                                    className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 font-medium text-white hover:bg-red-700"
                                >
                                    <Trash2 size={16} />
                                    Delete Product
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default ProductList;
