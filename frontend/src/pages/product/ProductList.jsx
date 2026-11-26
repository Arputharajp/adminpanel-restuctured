/**
 * ============================================================================
 * PRODUCTS & CATEGORIES MANAGEMENT (frontend/src/pages/ProductList.jsx)
 * ============================================================================
 * 
 * Powered by MySQL `item` and `category` tables.
 * 
 * Features:
 *   - Tab 1: Products (Items)
 *       * Fields: id, name, description, image (Cloudflare R2), category_id,
 *                 price, discountPercentage, taxPercentage, stockCount, status,
 *                 created_date_time, update_date_time.
 *       * Calculated pricing breakdown: Base Price, Discount (₹), Tax (₹), Final Price.
 *       * Search, category filtering, status filtering, stock status filtering.
 *       * Add, Edit, Delete, View details, Quick status toggle.
 *       * Excel & CSV export.
 *   - Tab 2: Categories
 *       * Category management: list, add, edit, delete, quick status toggle.
 *       * Live item count per category.
 *       * Filter items by clicking category count badge.
 *       * Search and status filtering.
 * ============================================================================
 */

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
    Package,
    Tag,
    Plus,
    Search,
    X,
    Pencil,
    Trash2,
    Eye,
    CheckCircle2,
    XCircle,
    AlertCircle,
    RefreshCw,
    Download,
    Image as ImageIcon,
    Upload,
    ExternalLink,
    Filter,
    Layers,
    DollarSign,
    Percent,
    Boxes,
    Clock,
    Check
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import itemService from "../../services/itemService";
import categoryService from "../../services/categoryService";
import { uploadToR2IfNeeded } from "../../services/productImageServices";
import authService from "../../services/authService";

const formatCurrency = (val) => {
    const num = Number(val) || 0;
    return "₹" + num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        return d.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    } catch {
        return dateStr;
    }
};

const getImageUrl = (url, dateStr) => {
    if (!url) return "";
    if (url.startsWith("blob:") || url.startsWith("data:")) return url;
    if (dateStr) {
        const t = new Date(dateStr).getTime();
        if (!isNaN(t)) {
            const sep = url.includes("?") ? "&" : "?";
            return `${url}${sep}t=${t}`;
        }
    }
    return url;
};

export default function ProductList({ defaultTab = "items" }) {
    const navigate = useNavigate();
    const location = useLocation();
    const currentUser = authService.getCurrentUser() || {};

    // ------------------------------------------------------------------------
    // TAB STATE (Derived dynamically from route & search params for immediate sync)
    // ------------------------------------------------------------------------
    const isCategoryRoute = location.pathname.startsWith("/categories") || location.pathname.startsWith("/category");
    const queryTab = new URLSearchParams(location.search).get("tab");
    const activeTab = queryTab === "categories"
        ? "categories"
        : queryTab === "items"
        ? "items"
        : (isCategoryRoute || defaultTab === "categories")
        ? "categories"
        : "items";

    // Navigate to respective route on tab switch
    const switchTab = (tab) => {
        if (tab === "categories") {
            navigate("/categories");
        } else {
            navigate("/products");
        }
    };

    // Global Alert / Notification Banner
    const [notice, setNotice] = useState("");
    const [error, setError] = useState("");

    const showSuccess = (msg) => {
        setNotice(msg);
        setError("");
        setTimeout(() => setNotice(""), 4500);
    };

    const showError = (msg) => {
        setError(msg);
        setNotice("");
        setTimeout(() => setError(""), 5000);
    };

    // ------------------------------------------------------------------------
    // 1. ITEMS (PRODUCTS) STATE
    // ------------------------------------------------------------------------
    const [items, setItems] = useState([]);
    const [itemsTotal, setItemsTotal] = useState(0);
    const [itemsLoading, setItemsLoading] = useState(true);
    const [itemsSearch, setItemsSearch] = useState("");
    const [debouncedItemsSearch, setDebouncedItemsSearch] = useState("");

    // Debounce items search by 300ms
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedItemsSearch(itemsSearch);
        }, 300);
        return () => clearTimeout(timer);
    }, [itemsSearch]);

    const [itemsCategoryFilter, setItemsCategoryFilter] = useState("all");
    const [itemsStatusFilter, setItemsStatusFilter] = useState("all");
    const [itemsStockFilter, setItemsStockFilter] = useState("all");
    const [itemsPage, setItemsPage] = useState(1);
    const [itemsPageSize, setItemsPageSize] = useState(10);

    // Item Action Modals
    const [selectedItemForView, setSelectedItemForView] = useState(null);
    const [selectedItemForDelete, setSelectedItemForDelete] = useState(null);
    const [deleteItemLoading, setDeleteItemLoading] = useState(false);

    // ------------------------------------------------------------------------
    // 2. CATEGORIES STATE
    // ------------------------------------------------------------------------
    const [categories, setCategories] = useState([]);
    const [allCategoriesList, setAllCategoriesList] = useState([]); // complete list for dropdowns
    const [categoriesTotal, setCategoriesTotal] = useState(0);
    const [categoriesLoading, setCategoriesLoading] = useState(true);
    const [categoriesSearch, setCategoriesSearch] = useState("");
    const [debouncedCategoriesSearch, setDebouncedCategoriesSearch] = useState("");

    // Debounce categories search by 300ms
    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedCategoriesSearch(categoriesSearch);
        }, 300);
        return () => clearTimeout(timer);
    }, [categoriesSearch]);
    const [categoriesStatusFilter, setCategoriesStatusFilter] = useState("all");
    const [categoriesPage, setCategoriesPage] = useState(1);
    const [categoriesPageSize, setCategoriesPageSize] = useState(10);

    // Category Action Modals
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [editingCategory, setEditingCategory] = useState(null);
    const [categoryFormData, setCategoryFormData] = useState({
        name: "",
        description: "",
        status: "active"
    });
    const [categoryFormLoading, setCategoryFormLoading] = useState(false);
    const [selectedCategoryForDelete, setSelectedCategoryForDelete] = useState(null);
    const [deleteCategoryLoading, setDeleteCategoryLoading] = useState(false);

    // ------------------------------------------------------------------------
    // DATA FETCHING: CATEGORIES
    // ------------------------------------------------------------------------
    const fetchCategories = useCallback(async () => {
        setCategoriesLoading(true);
        try {
            const res = await categoryService.list({
                search: debouncedCategoriesSearch,
                status: categoriesStatusFilter,
                page: categoriesPage,
                pageSize: categoriesPageSize
            });
            if (res.success) {
                setCategories(res.data || []);
                setCategoriesTotal(res.total || 0);
            }
        } catch (err) {
            console.error("Failed to load categories:", err);
            showError(err.response?.data?.message || "Failed to load categories");
        } finally {
            setCategoriesLoading(false);
        }
    }, [debouncedCategoriesSearch, categoriesStatusFilter, categoriesPage, categoriesPageSize]);

    // Fetch full active categories for item dropdown
    const fetchAllCategories = useCallback(async () => {
        try {
            const res = await categoryService.list({ all: "true" });
            if (res.success) {
                setAllCategoriesList(res.data || []);
            }
        } catch (err) {
            console.error("Failed to load category dropdown options:", err);
        }
    }, []);

    // ------------------------------------------------------------------------
    // DATA FETCHING: ITEMS (PRODUCTS)
    // ------------------------------------------------------------------------
    const fetchItems = useCallback(async () => {
        setItemsLoading(true);
        try {
            const res = await itemService.list({
                search: debouncedItemsSearch,
                category_id: itemsCategoryFilter,
                status: itemsStatusFilter,
                page: itemsPage,
                pageSize: itemsPageSize
            });
            if (res.success) {
                let fetched = res.data || [];
                // Apply client-side stock filter if needed
                if (itemsStockFilter === "in_stock") {
                    fetched = fetched.filter((i) => Number(i.stockCount) > 9);
                } else if (itemsStockFilter === "low_stock") {
                    fetched = fetched.filter((i) => Number(i.stockCount) > 0 && Number(i.stockCount) <= 9);
                } else if (itemsStockFilter === "out_of_stock") {
                    fetched = fetched.filter((i) => Number(i.stockCount) <= 0);
                }
                setItems(fetched);
                setItemsTotal(res.total || 0);
            }
        } catch (err) {
            console.error("Failed to load items:", err);
            showError(err.response?.data?.message || "Failed to load items");
        } finally {
            setItemsLoading(false);
        }
    }, [debouncedItemsSearch, itemsCategoryFilter, itemsStatusFilter, itemsStockFilter, itemsPage, itemsPageSize]);

    useEffect(() => {
        fetchAllCategories();
    }, [fetchAllCategories]);

    useEffect(() => {
        if (activeTab === "categories") {
            fetchCategories();
        } else {
            fetchItems();
        }
    }, [activeTab, fetchCategories, fetchItems]);

    // ------------------------------------------------------------------------
    // CATEGORY HANDLERS
    // ------------------------------------------------------------------------
    const openAddCategoryModal = () => {
        setEditingCategory(null);
        setCategoryFormData({
            name: "",
            description: "",
            status: "active"
        });
        setShowCategoryModal(true);
    };

    const openEditCategoryModal = (cat) => {
        setEditingCategory(cat);
        setCategoryFormData({
            name: cat.name || "",
            description: cat.description || "",
            status: cat.status || "active"
        });
        setShowCategoryModal(true);
    };

    const handleSaveCategory = async (e) => {
        e.preventDefault();
        if (!categoryFormData.name.trim()) {
            showError("Category name is required");
            return;
        }

        setCategoryFormLoading(true);
        try {
            if (editingCategory) {
                await categoryService.update(editingCategory.id, categoryFormData);
                showSuccess(`Category "${categoryFormData.name}" updated successfully.`);
            } else {
                await categoryService.create(categoryFormData);
                showSuccess(`Category "${categoryFormData.name}" created successfully.`);
            }
            setShowCategoryModal(false);
            fetchCategories();
            fetchAllCategories();
        } catch (err) {
            showError(err.response?.data?.message || "Failed to save category");
        } finally {
            setCategoryFormLoading(false);
        }
    };

    const handleToggleCategoryStatus = async (cat) => {
        const nextStatus = cat.status === "active" ? "inactive" : "active";
        try {
            await categoryService.update(cat.id, { ...cat, status: nextStatus });
            showSuccess(`Category status updated to ${nextStatus}.`);
            fetchCategories();
            fetchAllCategories();
        } catch (err) {
            showError(err.response?.data?.message || "Failed to toggle status");
        }
    };

    const confirmDeleteCategory = async () => {
        if (!selectedCategoryForDelete) return;
        setDeleteCategoryLoading(true);
        try {
            await categoryService.delete(selectedCategoryForDelete.id);
            showSuccess(`Category "${selectedCategoryForDelete.name}" deleted.`);
            setSelectedCategoryForDelete(null);
            fetchCategories();
            fetchAllCategories();
            if (activeTab === "items") fetchItems();
        } catch (err) {
            showError(err.response?.data?.message || "Failed to delete category");
        } finally {
            setDeleteCategoryLoading(false);
        }
    };

    // ------------------------------------------------------------------------
    // ITEM (PRODUCT) HANDLERS
    // ------------------------------------------------------------------------
    const handleToggleItemStatus = async (item) => {
        const nextStatus = item.status === "active" ? "inactive" : "active";
        try {
            await itemService.update(item.id, { ...item, status: nextStatus });
            showSuccess(`Item "${item.name}" status updated to ${nextStatus}.`);
            fetchItems();
        } catch (err) {
            showError(err.response?.data?.message || "Failed to toggle item status");
        }
    };

    const confirmDeleteItem = async () => {
        if (!selectedItemForDelete) return;
        setDeleteItemLoading(true);
        try {
            await itemService.delete(selectedItemForDelete.id);
            showSuccess(`Item "${selectedItemForDelete.name}" deleted successfully.`);
            setSelectedItemForDelete(null);
            fetchItems();
            fetchCategories();
        } catch (err) {
            showError(err.response?.data?.message || "Failed to delete item");
        } finally {
            setDeleteItemLoading(false);
        }
    };

    // Filter Items by Category shortcut from Categories tab
    const viewCategoryItems = (catId) => {
        setItemsCategoryFilter(String(catId));
        switchTab("items");
    };

    // ------------------------------------------------------------------------
    // EXPORT DATA PREPARATION
    // ------------------------------------------------------------------------
    const exportColumns = useMemo(() => {
        if (activeTab === "categories") {
            return [
                { header: "ID", key: "id", width: 10 },
                { header: "Category Name", key: "name", width: 30 },
                { header: "Description", key: "description", width: 40 },
                { header: "Total Items", key: "itemCount", width: 15 },
                { header: "Status", key: "status", width: 15 },
                { header: "Created Date", key: "created_date_time", width: 20 },
                { header: "Updated Date", key: "update_date_time", width: 20 }
            ];
        }
        return [
            { header: "ID", key: "id", width: 10 },
            { header: "Item Name", key: "name", width: 30 },
            { header: "Category", key: "category_name", width: 20 },
            { header: "Description", key: "description", width: 40 },
            { header: "Base Price (₹)", key: "price", width: 15 },
            { header: "Discount (%)", key: "discountPercentage", width: 15 },
            { header: "Tax / GST (%)", key: "taxPercentage", width: 15 },
            { header: "Final Price (₹)", key: "finalPrice", width: 18 },
            { header: "Stock Count", key: "stockCount", width: 15 },
            { header: "Status", key: "status", width: 15 },
            { header: "Image URL", key: "image", width: 50 },
            { header: "Created Date", key: "created_date_time", width: 20 }
        ];
    }, [activeTab]);

    const fetchExportData = useCallback(async () => {
        if (activeTab === "categories") {
            const res = await categoryService.list({ all: "true", search: categoriesSearch, status: categoriesStatusFilter });
            return res.data || [];
        }
        const res = await itemService.list({ all: "true", search: itemsSearch, category_id: itemsCategoryFilter, status: itemsStatusFilter });
        return res.data || [];
    }, [activeTab, categoriesSearch, categoriesStatusFilter, itemsSearch, itemsCategoryFilter, itemsStatusFilter]);

    return (
        <div className="min-h-screen bg-slate-50/60 pb-16">
            {/* TOP HEADER & NOTICE BANNER */}
            <div className="bg-white border-b border-gray-200">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                        <div>
                            <div className="flex items-center gap-2.5">
                                <span className="p-2 bg-green-50 text-green-700 rounded-lg border border-green-200">
                                    {activeTab === "categories" ? (
                                        <Tag size={22} className="stroke-[2.2]" />
                                    ) : (
                                        <Package size={22} className="stroke-[2.2]" />
                                    )}
                                </span>
                                <div>
                                    <h1 className="text-xl font-bold text-gray-900 tracking-tight">
                                        {activeTab === "categories" ? "Product Categories" : "Products & Inventory"}
                                    </h1>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        {activeTab === "categories"
                                            ? "Manage categories, classifications, and item associations."
                                            : "Manage item catalogue, category classification, live pricing, and stock levels."}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Top Action Buttons */}
                        <div className="flex items-center gap-2.5 flex-wrap">
                            <ExcelExport
                                fetchData={fetchExportData}
                                columns={exportColumns}
                                fileName={`herbs-green-${activeTab}-${new Date().toISOString().slice(0, 10)}`}
                                type={activeTab === "categories" ? "Categories" : "Products"}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 hover:text-gray-900 transition shadow-sm"
                            />

                            {activeTab === "items" ? (
                                <button
                                    type="button"
                                    onClick={() => navigate("/addproduct")}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 shadow-sm transition"
                                >
                                    <Plus size={15} />
                                    <span>Add Product</span>
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={openAddCategoryModal}
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 shadow-sm transition"
                                >
                                    <Plus size={15} />
                                    <span>Add Category</span>
                                </button>
                            )}
                        </div>
                    </div>

                    {/* ALERT NOTICES */}
                    {notice && (
                        <div className="mt-4 flex items-center justify-between p-3.5 text-xs text-green-800 bg-green-50 border border-green-200 rounded-lg animate-fadeIn">
                            <div className="flex items-center gap-2 font-medium">
                                <CheckCircle2 size={16} className="text-green-600 shrink-0" />
                                <span>{notice}</span>
                            </div>
                            <button onClick={() => setNotice("")} className="text-green-600 hover:text-green-800">
                                <X size={14} />
                            </button>
                        </div>
                    )}
                    {error && (
                        <div className="mt-4 flex items-center justify-between p-3.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-lg animate-fadeIn">
                            <div className="flex items-center gap-2 font-medium">
                                <AlertCircle size={16} className="text-rose-600 shrink-0" />
                                <span>{error}</span>
                            </div>
                            <button onClick={() => setError("")} className="text-rose-600 hover:text-rose-800">
                                <X size={14} />
                            </button>
                        </div>
                    )}

                    {/* NAVIGATION TABS: PRODUCTS (ITEMS) vs CATEGORIES */}
                    <div className="mt-6 flex border-b border-gray-200 space-x-8">
                        <button
                            type="button"
                            onClick={() => switchTab("items")}
                            className={`pb-3.5 px-1 border-b-2 text-sm font-semibold flex items-center gap-2 transition-colors ${
                                activeTab === "items"
                                    ? "border-green-600 text-green-700"
                                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                            }`}
                        >
                            <Package size={17} />
                            <span>Products / Items</span>
                            <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                    activeTab === "items"
                                        ? "bg-green-100 text-green-800"
                                        : "bg-gray-100 text-gray-600"
                                }`}
                            >
                                {itemsTotal}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => switchTab("categories")}
                            className={`pb-3.5 px-1 border-b-2 text-sm font-semibold flex items-center gap-2 transition-colors ${
                                activeTab === "categories"
                                    ? "border-green-600 text-green-700"
                                    : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                            }`}
                        >
                            <Tag size={17} />
                            <span>Categories</span>
                            <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                    activeTab === "categories"
                                        ? "bg-green-100 text-green-800"
                                        : "bg-gray-100 text-gray-600"
                                }`}
                            >
                                {categoriesTotal}
                            </span>
                        </button>
                    </div>
                </div>
            </div>

            {/* TAB CONTENT CONTAINER */}
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">
                {/* ========================================================== */}
                {/* TAB 1: PRODUCTS / ITEMS                                   */}
                {/* ========================================================== */}
                {activeTab === "items" && (
                    <div className="space-y-4">
                        {/* Filters Bar */}
                        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
                            <div className="flex-1 flex flex-col sm:flex-row gap-3">
                                {/* Search */}
                                <div className="relative flex-1">
                                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="text"
                                        value={itemsSearch}
                                        onChange={(e) => {
                                            setItemsSearch(e.target.value);
                                            setItemsPage(1);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                setDebouncedItemsSearch(itemsSearch);
                                            }
                                        }}
                                        placeholder="Search by name, description, category..."
                                        className="w-full pl-9 pr-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-gray-50/50"
                                    />
                                    {itemsSearch && (
                                        <button
                                            onClick={() => {
                                                setItemsSearch("");
                                                setDebouncedItemsSearch("");
                                                setItemsPage(1);
                                            }}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                            title="Clear search"
                                        >
                                            <X size={14} />
                                        </button>
                                    )}
                                </div>

                                {/* Category Filter */}
                                <div className="w-full sm:w-48">
                                    <select
                                        value={itemsCategoryFilter}
                                        onChange={(e) => {
                                            setItemsCategoryFilter(e.target.value);
                                            setItemsPage(1);
                                        }}
                                        className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-white"
                                    >
                                        <option value="all">All Categories</option>
                                        {allCategoriesList.map((cat) => (
                                            <option key={cat.id} value={cat.id}>
                                                {cat.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {/* Status Filter */}
                                <div className="w-full sm:w-36">
                                    <select
                                        value={itemsStatusFilter}
                                        onChange={(e) => {
                                            setItemsStatusFilter(e.target.value);
                                            setItemsPage(1);
                                        }}
                                        className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-white"
                                    >
                                        <option value="all">All Statuses</option>
                                        <option value="active">Active</option>
                                        <option value="inactive">Inactive</option>
                                    </select>
                                </div>

                                {/* Stock Level Filter */}
                                <div className="w-full sm:w-36">
                                    <select
                                        value={itemsStockFilter}
                                        onChange={(e) => {
                                            setItemsStockFilter(e.target.value);
                                            setItemsPage(1);
                                        }}
                                        className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-white"
                                    >
                                        <option value="all">All Stock Levels</option>
                                        <option value="in_stock">In Stock (10+)</option>
                                        <option value="low_stock">Low Stock (1-9)</option>
                                        <option value="out_of_stock">Out of Stock (0)</option>
                                    </select>
                                </div>
                            </div>

                            <button
                                onClick={fetchItems}
                                title="Refresh items"
                                className="p-2 text-gray-500 hover:text-green-700 hover:bg-green-50 border border-gray-300 rounded-lg transition self-end md:self-auto"
                            >
                                <RefreshCw size={15} className={itemsLoading ? "animate-spin" : ""} />
                            </button>
                        </div>

                        {/* ITEMS TABLE */}
                        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                                            <th className="py-3 px-3 w-12 text-center">S.No</th>
                                            <th className="py-3 px-4">Item / Product</th>
                                            <th className="py-3 px-3">Category</th>
                                            <th className="py-3 px-3 text-right">Base Price</th>
                                            <th className="py-3 px-3 text-center">Discount</th>
                                            <th className="py-3 px-3 text-center">Tax / GST</th>
                                            <th className="py-3 px-3 text-right">Final Price</th>
                                            <th className="py-3 px-3 text-center">Stock</th>
                                            <th className="py-3 px-3 text-center">Status</th>
                                            <th className="py-3 px-4 text-center">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                                        {itemsLoading ? (
                                            <tr>
                                                <td colSpan="10" className="py-12 text-center text-gray-500">
                                                    <div className="flex flex-col items-center justify-center gap-2">
                                                        <RefreshCw size={24} className="animate-spin text-green-600" />
                                                        <span className="text-xs font-medium">Loading items catalogue...</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : items.length === 0 ? (
                                            <tr>
                                                <td colSpan="10" className="py-12 text-center text-gray-500">
                                                    <div className="flex flex-col items-center justify-center gap-2">
                                                        <Package size={36} className="text-gray-300 stroke-[1.5]" />
                                                        <p className="text-sm font-semibold text-gray-700">No items found</p>
                                                        <p className="text-xs text-gray-400">
                                                            {itemsSearch || itemsCategoryFilter !== "all" || itemsStatusFilter !== "all"
                                                                ? "Try clearing filters to see existing items."
                                                                : "Click 'Add Product' to record your first product."}
                                                        </p>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            items.map((item, idx) => {
                                                const sNo = (itemsPage - 1) * itemsPageSize + idx + 1;
                                                const stock = Number(item.stockCount) || 0;

                                                return (
                                                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                                                        {/* S.No */}
                                                        <td className="py-3.5 px-3 text-center font-semibold text-gray-500">
                                                            {sNo}
                                                        </td>

                                                        {/* Product Image & Name */}
                                                        <td className="py-3.5 px-4">
                                                            <div className="flex items-center gap-3">
                                                                {item.image ? (
                                                                    <img
                                                                        src={getImageUrl(item.image, item.update_date_time || item.created_date_time)}
                                                                        alt={item.name}
                                                                        onClick={() => setSelectedItemForView(item)}
                                                                        className="w-10 h-10 object-cover rounded-lg border border-gray-200 cursor-pointer hover:opacity-85 transition shrink-0 bg-white shadow-xs"
                                                                        onError={(e) => {
                                                                            e.target.onerror = null;
                                                                            e.target.src = "https://placehold.co/80x80/e2e8f0/64748b?text=Item";
                                                                        }}
                                                                    />
                                                                ) : (
                                                                    <div
                                                                        onClick={() => setSelectedItemForView(item)}
                                                                        className="w-10 h-10 rounded-lg bg-green-50 border border-green-200 flex items-center justify-center text-green-700 shrink-0 cursor-pointer shadow-xs"
                                                                    >
                                                                        <Package size={18} />
                                                                    </div>
                                                                )}
                                                                <div className="min-w-0">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setSelectedItemForView(item)}
                                                                        className="font-bold text-gray-900 hover:text-green-700 transition text-left truncate block max-w-xs"
                                                                    >
                                                                        {item.name}
                                                                    </button>
                                                                    {item.description && (
                                                                        <p className="text-[11px] text-gray-500 truncate max-w-xs mt-0.5">
                                                                            {item.description}
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </td>

                                                        {/* Category */}
                                                        <td className="py-3.5 px-3">
                                                            {item.category_name ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setItemsCategoryFilter(String(item.category_id))}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition"
                                                                    title="Filter items in this category"
                                                                >
                                                                    <Tag size={10} />
                                                                    <span>{item.category_name}</span>
                                                                </button>
                                                            ) : (
                                                                <span className="text-gray-400 text-xs italic">Uncategorized</span>
                                                            )}
                                                        </td>

                                                        {/* Base Price */}
                                                        <td className="py-3.5 px-3 text-right font-medium text-gray-700">
                                                            {formatCurrency(item.price)}
                                                        </td>

                                                        {/* Discount */}
                                                        <td className="py-3.5 px-3 text-center">
                                                            {Number(item.discountPercentage) > 0 ? (
                                                                <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                                    {Number(item.discountPercentage)}%
                                                                </span>
                                                            ) : (
                                                                <span className="text-gray-400 text-xs">0%</span>
                                                            )}
                                                        </td>

                                                        {/* Tax */}
                                                        <td className="py-3.5 px-3 text-center">
                                                            {Number(item.taxPercentage) > 0 ? (
                                                                <span className="inline-block px-2 py-0.5 rounded text-[11px] font-medium bg-purple-50 text-purple-700 border border-purple-200">
                                                                    {Number(item.taxPercentage)}%
                                                                </span>
                                                            ) : (
                                                                <span className="text-gray-400 text-xs">0%</span>
                                                            )}
                                                        </td>

                                                        {/* Final Calculated Net Price */}
                                                        <td className="py-3.5 px-3 text-right font-bold text-green-700">
                                                            {formatCurrency(item.finalPrice ?? item.price)}
                                                        </td>

                                                        {/* Stock Count */}
                                                        <td className="py-3.5 px-3 text-center">
                                                            {stock <= 0 ? (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                                                                    Out of Stock (0)
                                                                </span>
                                                            ) : stock < 10 ? (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
                                                                    Low ({stock})
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                                                    {stock} units
                                                                </span>
                                                            )}
                                                        </td>

                                                        {/* Status */}
                                                        <td className="py-3.5 px-3 text-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleItemStatus(item)}
                                                                title="Click to toggle status"
                                                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                                                                    item.status === "active"
                                                                        ? "bg-green-100 text-green-800 hover:bg-green-200"
                                                                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                                                }`}
                                                            >
                                                                <span
                                                                    className={`w-1.5 h-1.5 rounded-full ${
                                                                        item.status === "active" ? "bg-green-600" : "bg-gray-400"
                                                                    }`}
                                                                />
                                                                <span className="capitalize">{item.status || "active"}</span>
                                                            </button>
                                                        </td>

                                                        {/* Actions */}
                                                        <td className="py-3.5 px-4 text-center">
                                                            <div className="flex items-center justify-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setSelectedItemForView(item)}
                                                                    title="View Details"
                                                                    className="p-1.5 text-gray-500 hover:text-green-700 hover:bg-green-50 rounded-md transition"
                                                                >
                                                                    <Eye size={15} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => navigate(`/addproduct?id=${item.id}`, { state: { item } })}
                                                                    title="Edit Product"
                                                                    className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded-md transition"
                                                                >
                                                                    <Pencil size={15} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setSelectedItemForDelete(item)}
                                                                    title="Delete Item"
                                                                    className="p-1.5 text-gray-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition"
                                                                >
                                                                    <Trash2 size={15} />
                                                                </button>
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
                            <Pagination
                                currentPage={itemsPage}
                                totalItems={itemsTotal}
                                pageSize={itemsPageSize}
                                onPageChange={(p) => setItemsPage(p)}
                                onPageSizeChange={(s) => {
                                    setItemsPageSize(s);
                                    setItemsPage(1);
                                }}
                                itemLabel="products"
                            />
                        </div>
                    </div>
                )}

                {/* ========================================================== */}
                {/* TAB 2: CATEGORIES                                         */}
                {/* ========================================================== */}
                {activeTab === "categories" && (
                    <div className="space-y-4">
                        {/* Filters Bar */}
                        <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                            <div className="flex-1 flex flex-col sm:flex-row gap-3">
                                {/* Search */}
                                <div className="relative flex-1">
                                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input
                                        type="text"
                                        value={categoriesSearch}
                                        onChange={(e) => {
                                            setCategoriesSearch(e.target.value);
                                            setCategoriesPage(1);
                                        }}
                                        onKeyDown={(e) => {
                                            if (e.key === "Enter") {
                                                e.preventDefault();
                                                setDebouncedCategoriesSearch(categoriesSearch);
                                            }
                                        }}
                                        placeholder="Search categories by name or description..."
                                        className="w-full pl-9 pr-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-gray-50/50"
                                    />
                                    {categoriesSearch && (
                                        <button
                                            onClick={() => {
                                                setCategoriesSearch("");
                                                setDebouncedCategoriesSearch("");
                                                setCategoriesPage(1);
                                            }}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                                            title="Clear search"
                                        >
                                            <X size={14} />
                                        </button>
                                    )}
                                </div>

                                {/* Status Filter */}
                                <div className="w-full sm:w-40">
                                    <select
                                        value={categoriesStatusFilter}
                                        onChange={(e) => {
                                            setCategoriesStatusFilter(e.target.value);
                                            setCategoriesPage(1);
                                        }}
                                        className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500 bg-white"
                                    >
                                        <option value="all">All Statuses</option>
                                        <option value="active">Active</option>
                                        <option value="inactive">Inactive</option>
                                    </select>
                                </div>
                            </div>

                            <button
                                onClick={fetchCategories}
                                title="Refresh categories"
                                className="p-2 text-gray-500 hover:text-green-700 hover:bg-green-50 border border-gray-300 rounded-lg transition self-end sm:self-auto"
                            >
                                <RefreshCw size={15} className={categoriesLoading ? "animate-spin" : ""} />
                            </button>
                        </div>

                        {/* CATEGORIES TABLE */}
                        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="bg-gray-50/80 border-b border-gray-200 text-[11px] font-bold text-gray-600 uppercase tracking-wider">
                                            <th className="py-3 px-3 w-12 text-center">S.No</th>
                                            <th className="py-3 px-4">Category Name</th>
                                            <th className="py-3 px-4">Description</th>
                                            <th className="py-3 px-3 text-center">Items Assigned</th>
                                            <th className="py-3 px-3 text-center">Status</th>
                                            <th className="py-3 px-4 text-center">Created Date</th>
                                            <th className="py-3 px-4 text-center">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                                        {categoriesLoading ? (
                                            <tr>
                                                <td colSpan="7" className="py-12 text-center text-gray-500">
                                                    <div className="flex flex-col items-center justify-center gap-2">
                                                        <RefreshCw size={24} className="animate-spin text-green-600" />
                                                        <span className="text-xs font-medium">Loading categories...</span>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : categories.length === 0 ? (
                                            <tr>
                                                <td colSpan="7" className="py-12 text-center text-gray-500">
                                                    <div className="flex flex-col items-center justify-center gap-2">
                                                        <Tag size={36} className="text-gray-300 stroke-[1.5]" />
                                                        <p className="text-sm font-semibold text-gray-700">No categories found</p>
                                                        <p className="text-xs text-gray-400">
                                                            {categoriesSearch || categoriesStatusFilter !== "all"
                                                                ? "Try adjusting your search criteria."
                                                                : "Click 'Add Category' to organize your products."}
                                                        </p>
                                                    </div>
                                                </td>
                                            </tr>
                                        ) : (
                                            categories.map((cat, idx) => {
                                                const sNo = (categoriesPage - 1) * categoriesPageSize + idx + 1;
                                                const count = Number(cat.itemCount) || 0;

                                                return (
                                                    <tr key={cat.id} className="hover:bg-slate-50/70 transition-colors">
                                                        {/* S.No */}
                                                        <td className="py-3.5 px-3 text-center font-semibold text-gray-500">
                                                            {sNo}
                                                        </td>

                                                        {/* Category Name */}
                                                        <td className="py-3.5 px-4">
                                                            <div className="flex items-center gap-2.5">
                                                                <span className="p-1.5 bg-green-50 text-green-700 rounded-md border border-green-200">
                                                                    <Tag size={14} />
                                                                </span>
                                                                <span className="font-bold text-gray-900">{cat.name}</span>
                                                            </div>
                                                        </td>

                                                        {/* Description */}
                                                        <td className="py-3.5 px-4 text-gray-600 max-w-sm truncate">
                                                            {cat.description || <span className="text-gray-400 italic">No description</span>}
                                                        </td>

                                                        {/* Items Assigned */}
                                                        <td className="py-3.5 px-3 text-center">
                                                            {count > 0 ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => viewCategoryItems(cat.id)}
                                                                    title="View items in this category"
                                                                    className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100 transition"
                                                                >
                                                                    <Package size={11} />
                                                                    <span>{count} {count === 1 ? "item" : "items"}</span>
                                                                </button>
                                                            ) : (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-100 text-gray-500">
                                                                    0 items
                                                                </span>
                                                            )}
                                                        </td>

                                                        {/* Status */}
                                                        <td className="py-3.5 px-3 text-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleToggleCategoryStatus(cat)}
                                                                title="Click to toggle status"
                                                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition cursor-pointer ${
                                                                    cat.status === "active"
                                                                        ? "bg-green-100 text-green-800 hover:bg-green-200"
                                                                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                                                                }`}
                                                            >
                                                                <span
                                                                    className={`w-1.5 h-1.5 rounded-full ${
                                                                        cat.status === "active" ? "bg-green-600" : "bg-gray-400"
                                                                    }`}
                                                                />
                                                                <span className="capitalize">{cat.status || "active"}</span>
                                                            </button>
                                                        </td>

                                                        {/* Created Date */}
                                                        <td className="py-3.5 px-4 text-center text-gray-500">
                                                            {formatDate(cat.created_date_time)}
                                                        </td>

                                                        {/* Actions */}
                                                        <td className="py-3.5 px-4 text-center">
                                                            <div className="flex items-center justify-center gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditCategoryModal(cat)}
                                                                    title="Edit Category"
                                                                    className="p-1.5 text-gray-500 hover:text-blue-700 hover:bg-blue-50 rounded-md transition"
                                                                >
                                                                    <Pencil size={15} />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setSelectedCategoryForDelete(cat)}
                                                                    title="Delete Category"
                                                                    className="p-1.5 text-gray-500 hover:text-rose-700 hover:bg-rose-50 rounded-md transition"
                                                                >
                                                                    <Trash2 size={15} />
                                                                </button>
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
                            <Pagination
                                currentPage={categoriesPage}
                                totalItems={categoriesTotal}
                                pageSize={categoriesPageSize}
                                onPageChange={(p) => setCategoriesPage(p)}
                                onPageSizeChange={(s) => {
                                    setCategoriesPageSize(s);
                                    setCategoriesPage(1);
                                }}
                                itemLabel="categories"
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* ============================================================== */}
            {/* MODAL 1: ADD / EDIT CATEGORY                                   */}
            {/* ============================================================== */}
            {showCategoryModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
                    <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-md overflow-hidden">
                        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/70">
                            <div className="flex items-center gap-2">
                                <span className="p-1.5 bg-green-100 text-green-700 rounded-md">
                                    <Tag size={16} />
                                </span>
                                <h3 className="font-bold text-gray-900 text-sm">
                                    {editingCategory ? "Edit Category" : "Add New Category"}
                                </h3>
                            </div>
                            <button
                                onClick={() => setShowCategoryModal(false)}
                                className="text-gray-400 hover:text-gray-600 transition"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <form onSubmit={handleSaveCategory} className="p-5 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                                    Category Name <span className="text-rose-600">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={categoryFormData.name}
                                    onChange={(e) => setCategoryFormData({ ...categoryFormData, name: e.target.value })}
                                    placeholder="e.g. Herbal Teas, Essential Oils, Organic Powders"
                                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                                    Description
                                </label>
                                <textarea
                                    rows="3"
                                    value={categoryFormData.description}
                                    onChange={(e) => setCategoryFormData({ ...categoryFormData, description: e.target.value })}
                                    placeholder="Optional description of this product category..."
                                    className="w-full px-3 py-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-green-500"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">
                                    Status
                                </label>
                                <div className="flex items-center gap-4 text-xs font-medium text-gray-700 pt-1">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="radio"
                                            name="catStatus"
                                            value="active"
                                            checked={categoryFormData.status === "active"}
                                            onChange={() => setCategoryFormData({ ...categoryFormData, status: "active" })}
                                            className="text-green-600 focus:ring-green-500"
                                        />
                                        <span>Active</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="radio"
                                            name="catStatus"
                                            value="inactive"
                                            checked={categoryFormData.status === "inactive"}
                                            onChange={() => setCategoryFormData({ ...categoryFormData, status: "inactive" })}
                                            className="text-green-600 focus:ring-green-500"
                                        />
                                        <span>Inactive</span>
                                    </label>
                                </div>
                            </div>

                            <div className="pt-2 flex items-center justify-end gap-2 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowCategoryModal(false)}
                                    className="px-4 py-2 text-xs font-semibold text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={categoryFormLoading}
                                    className="rounded-lg bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 transition flex items-center gap-1.5 disabled:opacity-50 shadow-sm"
                                >
                                    {categoryFormLoading && <RefreshCw size={13} className="animate-spin" />}
                                    <span>{editingCategory ? "Update Category" : "Create Category"}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* MODAL 2: DELETE CATEGORY CONFIRMATION                          */}
            {/* ============================================================== */}
            {selectedCategoryForDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
                    <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-sm overflow-hidden p-5">
                        <div className="flex items-center gap-3 text-rose-600">
                            <span className="p-2 bg-rose-50 rounded-lg border border-rose-200">
                                <AlertCircle size={20} />
                            </span>
                            <h3 className="font-bold text-gray-900 text-sm">Delete Category</h3>
                        </div>
                        <p className="text-xs text-gray-600 mt-3 leading-relaxed">
                            Are you sure you want to delete category{" "}
                            <span className="font-bold text-gray-800">"{selectedCategoryForDelete.name}"</span>?
                            {Number(selectedCategoryForDelete.itemCount) > 0 && (
                                <span className="block mt-1 font-semibold text-amber-700">
                                    Notice: {selectedCategoryForDelete.itemCount} items currently assigned to this category will become uncategorized.
                                </span>
                            )}
                        </p>
                        <div className="mt-5 flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedCategoryForDelete(null)}
                                className="px-3.5 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deleteCategoryLoading}
                                onClick={confirmDeleteCategory}
                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition flex items-center gap-1.5 disabled:opacity-50"
                            >
                                {deleteCategoryLoading && <RefreshCw size={13} className="animate-spin" />}
                                <span>Delete Category</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* MODAL 3: VIEW ITEM DETAILS                                     */}
            {/* ============================================================== */}
            {selectedItemForView && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
                    <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-lg overflow-hidden">
                        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between bg-gray-50/70">
                            <h3 className="font-bold text-gray-900 text-sm">Product Details</h3>
                            <button
                                onClick={() => setSelectedItemForView(null)}
                                className="text-gray-400 hover:text-gray-600 transition"
                            >
                                <X size={18} />
                            </button>
                        </div>

                        <div className="p-5 space-y-4">
                            {/* Image Header */}
                            {selectedItemForView.image ? (
                                <div className="w-full h-48 rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
                                    <img
                                        src={getImageUrl(selectedItemForView.image, selectedItemForView.update_date_time || selectedItemForView.created_date_time)}
                                        alt={selectedItemForView.name}
                                        className="w-full h-full object-contain"
                                        onError={(e) => {
                                            e.target.onerror = null;
                                            e.target.src = "https://placehold.co/400x200/e2e8f0/64748b?text=No+Image";
                                        }}
                                    />
                                </div>
                            ) : null}

                            <div>
                                <div className="flex items-center gap-2">
                                    <h4 className="font-bold text-gray-900 text-base">{selectedItemForView.name}</h4>
                                    <span
                                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            selectedItemForView.status === "active"
                                                ? "bg-green-100 text-green-800"
                                                : "bg-gray-100 text-gray-600"
                                        }`}
                                    >
                                        {selectedItemForView.status}
                                    </span>
                                </div>
                                {selectedItemForView.category_name && (
                                    <p className="text-xs text-blue-700 font-semibold mt-0.5">
                                        Category: {selectedItemForView.category_name}
                                    </p>
                                )}
                                {selectedItemForView.description && (
                                    <p className="text-xs text-gray-600 mt-2 leading-relaxed">
                                        {selectedItemForView.description}
                                    </p>
                                )}
                            </div>

                            {/* Pricing Breakdown Card */}
                            <div className="p-3.5 bg-slate-50 border border-gray-200 rounded-lg text-xs space-y-1.5">
                                <div className="flex justify-between text-gray-600">
                                    <span>Base Price:</span>
                                    <span className="font-semibold text-gray-900">{formatCurrency(selectedItemForView.price)}</span>
                                </div>
                                <div className="flex justify-between text-amber-700">
                                    <span>Discount ({Number(selectedItemForView.discountPercentage)}%):</span>
                                    <span className="font-semibold">
                                        -{formatCurrency(selectedItemForView.discountAmount ?? 0)}
                                    </span>
                                </div>
                                <div className="flex justify-between text-purple-700">
                                    <span>Tax ({Number(selectedItemForView.taxPercentage)}%):</span>
                                    <span className="font-semibold">
                                        +{formatCurrency(selectedItemForView.taxAmount ?? 0)}
                                    </span>
                                </div>
                                <div className="border-t border-gray-200 pt-1.5 flex justify-between font-bold text-sm text-green-700">
                                    <span>Final Effective Price:</span>
                                    <span>{formatCurrency(selectedItemForView.finalPrice ?? selectedItemForView.price)}</span>
                                </div>
                            </div>

                            {/* Inventory & Meta */}
                            <div className="grid grid-cols-2 gap-3 text-xs text-gray-600">
                                <div>
                                    <span className="text-gray-400 block text-[11px]">Stock Count:</span>
                                    <span className="font-semibold text-gray-900">{selectedItemForView.stockCount} units</span>
                                </div>
                                <div>
                                    <span className="text-gray-400 block text-[11px]">Created At:</span>
                                    <span className="font-semibold text-gray-900">{formatDate(selectedItemForView.created_date_time)}</span>
                                </div>
                            </div>

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const item = selectedItemForView;
                                        setSelectedItemForView(null);
                                        navigate(`/addproduct?id=${item.id}`, { state: { item } });
                                    }}
                                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition"
                                >
                                    Edit Product
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setSelectedItemForView(null)}
                                    className="px-3.5 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* MODAL 5: DELETE ITEM CONFIRMATION                              */}
            {/* ============================================================== */}
            {selectedItemForDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-fadeIn">
                    <div className="bg-white rounded-xl shadow-xl border border-gray-200 w-full max-w-sm overflow-hidden p-5">
                        <div className="flex items-center gap-3 text-rose-600">
                            <span className="p-2 bg-rose-50 rounded-lg border border-rose-200">
                                <AlertCircle size={20} />
                            </span>
                            <h3 className="font-bold text-gray-900 text-sm">Delete Item</h3>
                        </div>
                        <p className="text-xs text-gray-600 mt-3 leading-relaxed">
                            Are you sure you want to permanently delete item{" "}
                            <span className="font-bold text-gray-800">"{selectedItemForDelete.name}"</span>?
                            This action cannot be undone.
                        </p>
                        <div className="mt-5 flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setSelectedItemForDelete(null)}
                                className="px-3.5 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deleteItemLoading}
                                onClick={confirmDeleteItem}
                                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700 transition flex items-center gap-1.5 disabled:opacity-50"
                            >
                                {deleteItemLoading && <RefreshCw size={13} className="animate-spin" />}
                                <span>Delete Item</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
