/**
 * ============================================================================
 * DOCUMENT MANAGEMENT VIEW (frontend/src/pages/Document.jsx)
 * ============================================================================
 * 
 * Styled like Voucher.jsx with full document functions:
 *   - Supports document types: Sale, Purchase, Delivery Challan
 *   - Real-time search, filters (Type, Company, Fiscal Year, Status, Date range)
 *   - Summary cards with Net Amount / Grand Total (green/red conditional styling)
 *   - Table with sequential S.No, reference numbers, item counts, financial totals
 *   - View Modal displaying full document details and linked document_items[]
 *   - Add Document Modal with full line-items builder (auto price, tax, discount)
 *   - Delete Confirmation Modal (executes checked delete of items + document)
 *   - Excel export & pagination controls
 * ============================================================================
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  FileText,
  Plus,
  Search,
  X,
  Trash2,
  Eye,
  Pencil,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Building2,
  Tag,
  ArrowDownLeft,
  ArrowUpRight,
  Truck,
  IndianRupee,
  Layers,
  HelpCircle,
  ChevronDown,
  Play
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import documentService from "../../services/documentService";
import authService from "../../services/authService";
import { formatVoucherDisplayDate, formatVoucherCurrency, getLocalDateString } from "../../helper";

function CompanyMultiSelect({ options = [], selectedIds = [], onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const filtered = options.filter((c) =>
    String(c.name || "").toLowerCase().includes(searchTerm.toLowerCase())
  );
  const allSelected = options.length > 0 && selectedIds.length === options.length;

  const toggleItem = (id) => {
    const strId = String(id);
    if (selectedIds.includes(strId)) {
      onChange(selectedIds.filter((item) => item !== strId));
    } else {
      onChange([...selectedIds, strId]);
    }
  };

  const getSummaryText = () => {
    if (selectedIds.length === 0 || allSelected) return "All Companies";
    if (selectedIds.length === 1) {
      const found = options.find((c) => String(c.id) === String(selectedIds[0]));
      return found ? found.name : "1 Selected";
    }
    return `${selectedIds.length} Companies`;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
      >
        <span className="truncate">{getSummaryText()}</span>
        <ChevronDown size={14} className={`ml-1 shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>

      {isOpen && (
        <div className="absolute z-50 mt-1 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
          {options.length > 5 && (
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search company..."
              className="mb-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          )}
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 mb-1.5 text-[11px] dark:border-slate-800">
            <button
              type="button"
              onClick={() => onChange(allSelected ? [] : options.map((c) => String(c.id)))}
              className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
            >
              {allSelected ? "Unselect All" : "Select All"}
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-slate-500 hover:text-slate-700 dark:text-slate-400"
              >
                Clear
              </button>
            )}
          </div>
          <div className="max-h-48 overflow-y-auto space-y-0.5">
            {filtered.length === 0 ? (
              <p className="py-2 text-center text-[11px] text-slate-400">No companies found</p>
            ) : (
              filtered.map((c) => {
                const checked = selectedIds.includes(String(c.id));
                return (
                  <label
                    key={c.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleItem(c.id)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="truncate text-slate-700 dark:text-slate-200">{c.name}</span>
                  </label>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function DocumentPage() {
  const navigate = useNavigate();
  const currentUser = authService.getCurrentUser() || {};
  const isAdmin = (currentUser.role || "").toLowerCase() === "admin";

  // State
  const [documents, setDocuments] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState(null);
  const [summary, setSummary] = useState({
    total_sub: 0,
    total_discount: 0,
    total_tax: 0,
    grand_total: 0
  });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Metadata dropdowns
  const [metadata, setMetadata] = useState({
    types: [],
    statuses: [],
    companies: [],
    financeYears: [],
    items: []
  });

  // Filters
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all"); // 'all' | 'sale' | 'purchase' | 'delivery challan'
  const [selectedCompanies, setSelectedCompanies] = useState([]);
  const [companySummaries, setCompanySummaries] = useState([]);
  const [fyFilter, setFyFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals
  const [viewDocument, setViewDocument] = useState(null);
  const [viewLoading, setViewLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Load Metadata
  const loadMetadata = useCallback(async () => {
    try {
      const res = await documentService.getMetadata();
      if (res?.data) {
        setMetadata(res.data);
      }
    } catch (err) {
      console.error("Failed to load metadata:", err);
    }
  }, []);

  // Helper snapshot of current filter inputs
  const getFilterSnapshot = useCallback(() => ({
    search: search.trim() || undefined,
    type: typeFilter !== "all" ? typeFilter : undefined,
    company_ids: selectedCompanies.length > 0 ? selectedCompanies.join(",") : undefined,
    finance_year_id: fyFilter !== "all" ? fyFilter : undefined,
    status: statusFilter !== "all" ? statusFilter : undefined,
    from_date: startDate || undefined,
    to_date: endDate || undefined
  }), [search, typeFilter, selectedCompanies, fyFilter, statusFilter, startDate, endDate]);

  // Load Documents from API
  const loadDocuments = useCallback(async (filtersToUse, pageToUse = currentPage, sizeToUse = pageSize) => {
    try {
      setLoading(true);
      setError("");

      const active = filtersToUse || appliedFilters || getFilterSnapshot();

      const res = await documentService.getDocuments({
        page: pageToUse,
        limit: sizeToUse,
        ...active
      });

      if (res?.success) {
        setDocuments(res.data || []);
        setTotalItems(res.total || 0);

        // Overall summary across the entire filtered dataset
        const overallSummary = res.summary || (res.total_sub !== undefined ? {
          total_sub: res.total_sub,
          total_discount: res.total_discount,
          total_tax: res.total_tax,
          grand_total: res.grand_total ?? res.total_amount
        } : null);

        if (overallSummary) {
          setSummary({
            total_sub: Number(overallSummary.total_sub) || 0,
            total_discount: Number(overallSummary.total_discount) || 0,
            total_tax: Number(overallSummary.total_tax) || 0,
            grand_total: Number(overallSummary.grand_total) || 0
          });
        } else if (pageToUse === 1 || !hasLoaded) {
          // If backend didn't provide overall summary, fetch all matching rows once
          // so cards represent the ENTIRE filtered dataset across all pages, NOT just page 1!
          try {
            const allRes = await documentService.getDocuments({ ...active, all: true });
            const allRows = allRes?.data || [];
            const sub = allRows.reduce((acc, r) => acc + (Number(r.total_sub) || 0), 0);
            const disc = allRows.reduce((acc, r) => acc + (Number(r.total_discount) || 0), 0);
            const tax = allRows.reduce((acc, r) => acc + (Number(r.total_tax) || 0), 0);
            const grand = allRows.reduce((acc, r) => acc + (Number(r.grand_total) || 0), 0);
            setSummary({
              total_sub: Number(sub.toFixed(2)),
              total_discount: Number(disc.toFixed(2)),
              total_tax: Number(tax.toFixed(2)),
              grand_total: Number(grand.toFixed(2))
            });
          } catch (fetchErr) {
            console.warn("Could not fetch overall summary across all rows:", fetchErr);
          }
        }

        const selectedIdsList = active.company_ids
          ? String(active.company_ids).split(",").map((id) => id.trim()).filter(Boolean)
          : [];

        if (selectedIdsList.length > 1) {
          try {
            const allRes = await documentService.getDocuments({ ...active, all: true });
            const allRows = allRes?.data || [];
            const grouped = new Map();
            selectedIdsList.forEach((cid) => {
              const compObj = (metadata?.companies || []).find((c) => String(c.id) === String(cid));
              grouped.set(String(cid), {
                company_id: cid,
                company_name: compObj ? compObj.name : `Company #${cid}`,
                count: 0,
                total_sub: 0,
                total_discount: 0,
                total_tax: 0,
                grand_total: 0
              });
            });
            for (const r of allRows) {
              const key = String(r.company_id || "0");
              if (!grouped.has(key)) {
                grouped.set(key, {
                  company_id: key,
                  company_name: r.company_name || `Company #${key}`,
                  count: 0,
                  total_sub: 0,
                  total_discount: 0,
                  total_tax: 0,
                  grand_total: 0
                });
              }
              const entry = grouped.get(key);
              entry.count += 1;
              entry.total_sub += Number(r.total_sub) || 0;
              entry.total_discount += Number(r.total_discount) || 0;
              entry.total_tax += Number(r.total_tax) || 0;
              entry.grand_total += Number(r.grand_total) || 0;
            }
            setCompanySummaries(Array.from(grouped.values()));
          } catch (groupErr) {
            console.warn("Could not compute company-wise totals:", groupErr);
            setCompanySummaries([]);
          }
        } else {
          setCompanySummaries([]);
        }

        setHasLoaded(true);
      } else {
        setDocuments([]);
        setTotalItems(0);
        setCompanySummaries([]);
        setSummary({
          total_sub: 0,
          total_discount: 0,
          total_tax: 0,
          grand_total: 0
        });
      }
    } catch (err) {
      console.error("Failed to load documents:", err);
      setError(err?.response?.data?.message || err.message || "Failed to load documents");
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, currentPage, pageSize, getFilterSnapshot]);

  // Debounced auto-search on typing in search bar
  useEffect(() => {
    if (!hasLoaded) return;
    const timer = setTimeout(() => {
      const cleanSearch = search.trim() || undefined;
      setAppliedFilters((prev) => {
        const currentSearch = prev?.search;
        if (currentSearch === cleanSearch) return prev;
        const updated = {
          ...(prev || getFilterSnapshot()),
          search: cleanSearch
        };
        setCurrentPage(1);
        loadDocuments(updated, 1, pageSize);
        return updated;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [search, hasLoaded, pageSize, loadDocuments, getFilterSnapshot]);

  // Click handler for Load button
  const handleLoadDocuments = () => {
    if (startDate && endDate && startDate > endDate) {
      setError("From date cannot be later than To date.");
      return;
    }
    setError("");
    const snapshot = getFilterSnapshot();
    setAppliedFilters(snapshot);
    setCurrentPage(1);
    loadDocuments(snapshot, 1, pageSize);
  };

  // Click handler for top Refresh button
  const handleRefresh = () => {
    if (hasLoaded) {
      loadDocuments(appliedFilters, currentPage, pageSize);
    } else {
      handleLoadDocuments();
    }
  };

  // Pagination Change Handlers
  const handlePageChange = (page) => {
    setCurrentPage(page);
    if (hasLoaded) {
      loadDocuments(appliedFilters, page, pageSize);
    }
  };

  const handlePageSizeChange = (size) => {
    setPageSize(size);
    setCurrentPage(1);
    if (hasLoaded) {
      loadDocuments(appliedFilters, 1, size);
    }
  };

  // Type Switcher pill click handler
  const handleTypePillClick = (nextType) => {
    setTypeFilter(nextType);
    if (hasLoaded) {
      const updated = {
        ...(appliedFilters || {}),
        type: nextType !== "all" ? nextType : undefined
      };
      setAppliedFilters(updated);
      setCurrentPage(1);
      loadDocuments(updated, 1, pageSize);
    }
  };

  // Reset Filters
  const handleResetFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setSelectedCompanies([]);
    setCompanySummaries([]);
    setFyFilter("all");
    setStatusFilter("all");
    setStartDate("");
    setEndDate("");
    setCurrentPage(1);
    setAppliedFilters(null);
    setHasLoaded(false);
    setDocuments([]);
    setTotalItems(0);
    setSummary({
      total_sub: 0,
      total_discount: 0,
      total_tax: 0,
      grand_total: 0
    });
  };

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  // Handle Delete Document
  const handleDeleteDocument = async () => {
    if (!deleteTarget) return;
    try {
      setSubmitting(true);
      const res = await documentService.deleteDocument(deleteTarget.id);
      if (res?.success) {
        setNotice(`Document ${deleteTarget.document_reference_number || deleteTarget.id} deleted successfully.`);
        setTimeout(() => setNotice(""), 4000);
        setDeleteTarget(null);
        if (hasLoaded) {
          loadDocuments(appliedFilters, currentPage, pageSize);
        }
      }
    } catch (err) {
      console.error("Delete document error:", err);
      alert(err?.response?.data?.message || err.message || "Failed to delete document");
    } finally {
      setSubmitting(false);
    }
  };

  // Handle View Document Details (fetches full document with linked items)
  const handleViewDocument = async (doc) => {
    try {
      setViewLoading(true);
      setViewDocument(doc);
      const res = await documentService.getDocumentById(doc.id);
      if (res?.data) {
        setViewDocument(res.data);
      }
    } catch (err) {
      console.error("Failed to load document details:", err);
    } finally {
      setViewLoading(false);
    }
  };

  // Type badge styling helper
  const getTypeBadge = (type) => {
    const t = String(type || "").toLowerCase();
    if (t === "sale") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
          <ArrowDownLeft size={12} />
          <span>SALE</span>
        </span>
      );
    }
    if (t === "purchase") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800 dark:bg-blue-950/60 dark:text-blue-300">
          <ArrowUpRight size={12} />
          <span>PURCHASE</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
        <Truck size={12} />
        <span>DELIVERY CHALLAN</span>
      </span>
    );
  };

  return (
    <div className="space-y-6 p-4 sm:p-6 lg:p-8">
      {/* 1. Header with Title & Action Buttons */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-md shadow-emerald-600/20">
              <FileText size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                  Documents
                </h1>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  {hasLoaded ? `${totalItems} total` : "Ready to load"}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sales invoices, purchase orders, delivery challans and itemized records
              </p>
            </div>
          </div>
        </div>

        {/* Top Right Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>

          <ExcelExport
            type="Documents"
            fileName="DOCUMENT_REPORT"
            data={documents}
            filterSummary={() => {
              const active = getFilterSnapshot();
              const fyObj = (metadata?.financeYears || []).find(
                (fy) => String(fy.id) === String(active.finance_year_id)
              );
              const selectedIds = active.company_ids
                ? String(active.company_ids).split(",").map((id) => id.trim()).filter(Boolean)
                : [];
              const selectedNames = selectedIds
                .map((id) => (metadata?.companies || []).find((c) => String(c.id) === String(id))?.name)
                .filter(Boolean);
              return {
                fromDate: active.from_date || "All",
                toDate: active.to_date || "All",
                companyName: selectedNames.length > 0 ? selectedNames.join(", ") : "All",
                status: active.status && active.status !== "all" ? String(active.status).toUpperCase() : "All",
                financialYear: fyObj ? (fyObj.name || fyObj.code) : "All",
                totalLabel: "Total Number of Documents",
                totalCount: totalItems || documents.length
              };
            }}
            groupTotalBy={
              selectedCompanies.length > 1
                ? "company_name"
                : undefined
            }
            columns={[
              { header: "S.No", key: "sno" },
              { header: "Date", accessor: (r) => r.date || "-" },
              { header: "Company Name", accessor: (r) => r.company_name || "-" },
              { header: "Document ID", accessor: (r) => r.document_id || "-" },
              { header: "Item", accessor: (r) => r.item_name || "-" },
              { header: "Qty", accessor: (r) => (r.qty !== undefined && r.qty !== null ? Number(r.qty) : 0) },
              { header: "Total", accessor: (r) => Number(r.total) || 0 },
              { header: "Tax Percent", accessor: (r) => Number(r.tax_percent) || 0 },
              { header: "Tax Amount", accessor: (r) => Number(r.tax_amount) || 0 },
              { header: "Subtotal", accessor: (r) => Number(r.subtotal) || 0 }
            ]}
            fetchData={async () => {
              const active = getFilterSnapshot();
              const res = await documentService.getDocuments({
                ...active,
                all: true,
                includeItems: true
              });
              let docs = res?.data || documents || [];
              if (selectedCompanies.length > 0) {
                const selectedSet = new Set(selectedCompanies.map((id) => String(id)));
                const orderMap = new Map(selectedCompanies.map((id, idx) => [String(id), idx]));
                docs = docs
                  .filter((d) => selectedSet.has(String(d.company_id)))
                  .sort((a, b) => (orderMap.get(String(a.company_id)) ?? 999) - (orderMap.get(String(b.company_id)) ?? 999));
              }
              const rows = [];
              for (const doc of docs) {
                const rawDate = doc.document_date || doc.date;
                const formattedDate = rawDate ? formatVoucherDisplayDate(rawDate) || "-" : "-";
                const docIdLabel = doc.document_reference_number || doc.id || "-";
                const items = Array.isArray(doc.items) ? doc.items : [];

                if (items.length === 0) {
                  rows.push({
                    date: formattedDate,
                    company_name: doc.company_name || "-",
                    document_id: docIdLabel,
                    item_name: "-",
                    qty: 0,
                    total: Number(doc.grand_total) || 0,
                    tax_percent: 0,
                    tax_amount: Number(doc.total_tax) || 0,
                    subtotal: Number(doc.total_sub) || 0
                  });
                } else {
                  for (const item of items) {
                    const price = Math.max(0, Number(item.price) || 0);
                    const qty = Math.max(0, Number(item.quantity) || 0);
                    const discPct = Math.max(0, Math.min(100, Number(item.discountPercentage) || 0));
                    const taxPct = Math.max(0, Math.min(100, Number(item.taxPercentage) || 0));
                    const gross = price * qty;
                    const isInclusive = Boolean(item.inclusive_tax);
                    let subtotal;
                    let taxAmount;
                    let lineTotal;
                    if (isInclusive) {
                      const netAfterDisc = Math.max(0, gross * (1 - discPct / 100));
                      subtotal = taxPct > 0 ? netAfterDisc / (1 + taxPct / 100) : netAfterDisc;
                      taxAmount = Math.max(0, netAfterDisc - subtotal);
                      lineTotal = item.total !== undefined && item.total !== null ? Number(item.total) : netAfterDisc;
                    } else {
                      subtotal = Math.max(0, gross * (1 - discPct / 100));
                      taxAmount = subtotal * (taxPct / 100);
                      lineTotal = item.total !== undefined && item.total !== null ? Number(item.total) : (subtotal + taxAmount);
                    }
                    rows.push({
                      date: formattedDate,
                      company_name: doc.company_name || "-",
                      document_id: docIdLabel,
                      item_name: item.item_name || `Item #${item.item_id}`,
                      qty,
                      total: Number(lineTotal.toFixed(2)),
                      tax_percent: taxPct,
                      tax_amount: Number(taxAmount.toFixed(2)),
                      subtotal: Number(subtotal.toFixed(2))
                    });
                  }
                }
              }
              return rows;
            }}
          />

          <button
            type="button"
            onClick={() => navigate("/documents/add")}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 shadow-emerald-600/20"
          >
            <Plus size={16} />
            <span>New Document</span>
          </button>
        </div>
      </div>

      {/* Notice Toast */}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. Type Switcher Navigation Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => handleTypePillClick("all")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              typeFilter === "all"
                ? "bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Layers size={14} />
            <span>All Documents</span>
          </button>

          <button
            type="button"
            onClick={() => handleTypePillClick("sale")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              typeFilter === "sale"
                ? "bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <ArrowDownLeft size={14} />
            <span>Sales</span>
          </button>

          <button
            type="button"
            onClick={() => handleTypePillClick("purchase")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              typeFilter === "purchase"
                ? "bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <ArrowUpRight size={14} />
            <span>Purchases</span>
          </button>

          <button
            type="button"
            onClick={() => handleTypePillClick("delivery challan")}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              typeFilter === "delivery challan"
                ? "bg-white text-emerald-700 shadow-sm dark:bg-slate-900 dark:text-emerald-400"
                : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            }`}
          >
            <Truck size={14} />
            <span>Delivery Challans</span>
          </button>
        </div>
      </div>

      {/* 4. Search and Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Keyword Search */}
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleLoadDocuments();
                }
              }}
              placeholder="Search reference number (SAL-..., PUR-...), type, company name, notes..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-9 py-2 text-xs text-slate-800 outline-none transition focus:border-emerald-500 focus:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  if (hasLoaded) {
                    const updated = {
                      ...(appliedFilters || getFilterSnapshot()),
                      search: undefined
                    };
                    setAppliedFilters(updated);
                    setCurrentPage(1);
                    loadDocuments(updated, 1, pageSize);
                  }
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                title="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Filter Dropdowns Grid */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 pt-2 border-t border-slate-100 dark:border-slate-800">
          {/* Type Filter */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">Type</label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">All Types</option>
              <option value="sale">Sale</option>
              <option value="purchase">Purchase</option>
              <option value="delivery challan">Delivery Challan</option>
            </select>
          </div>

          {/* Company Filter (Multi-select) */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">Company</label>
            <CompanyMultiSelect
              options={metadata.companies || []}
              selectedIds={selectedCompanies}
              onChange={setSelectedCompanies}
            />
          </div>

          {/* Fiscal Year Filter */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">Fiscal Year</label>
            <select
              value={fyFilter}
              onChange={(e) => setFyFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">All Fiscal Years</option>
              {metadata.financeYears.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} {f.code ? `(${f.code})` : ""} {Number(f.currentYear) === 1 ? "(Active)" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>

          {/* From Date */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">From Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                const nextStart = e.target.value;
                setStartDate(nextStart);
                if (nextStart && endDate && nextStart > endDate) {
                  setError("From date cannot be later than To date.");
                  return;
                }
                setError("");
                if (hasLoaded) {
                  const updated = {
                    ...(appliedFilters || getFilterSnapshot()),
                    from_date: nextStart || undefined,
                    to_date: endDate || undefined
                  };
                  setAppliedFilters(updated);
                  setCurrentPage(1);
                  loadDocuments(updated, 1, pageSize);
                }
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

          {/* To Date */}
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">To Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                const nextEnd = e.target.value;
                setEndDate(nextEnd);
                if (startDate && nextEnd && startDate > nextEnd) {
                  setError("From date cannot be later than To date.");
                  return;
                }
                setError("");
                if (hasLoaded) {
                  const updated = {
                    ...(appliedFilters || getFilterSnapshot()),
                    from_date: startDate || undefined,
                    to_date: nextEnd || undefined
                  };
                  setAppliedFilters(updated);
                  setCurrentPage(1);
                  loadDocuments(updated, 1, pageSize);
                }
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Load & Action Button Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">
            {hasLoaded ? (
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Loaded {documents.length} of {totalItems} records for current filter
              </span>
            ) : (
              <span>
                Configure your search or filters above and click <strong className="text-emerald-600 dark:text-emerald-400">Load</strong> to view documents
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition"
            >
              <X size={13} />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={handleLoadDocuments}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 shadow-emerald-600/20 active:scale-95 disabled:opacity-60"
            >
              <Play size={13} className={loading ? "animate-spin" : "fill-white"} />
              <span>{loading ? "Loading..." : "Load"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 5. Main Documents Table or Ready to Load Placeholder */}
      {!hasLoaded ? (
        loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <RefreshCw size={28} className="mx-auto mb-3 animate-spin text-emerald-600" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              Loading documents for selected filters...
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-12 text-center dark:border-slate-800 dark:bg-slate-900/50">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 shadow-sm dark:bg-emerald-950/60 dark:text-emerald-400">
              <FileText size={28} />
            </div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-200">
              Documents Ready to Load
            </h3>
            <p className="mx-auto mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              Choose your search query, type, or filters above, then click{" "}
              <strong className="text-emerald-600 dark:text-emerald-400">&quot;Load&quot;</strong> to display the document records table.
            </p>
          </div>
        )
      ) : (
        <div className="space-y-6">
          {/* 4 Financial Summary Metric Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* 1. Total SubTotal */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 transition hover:shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Total SubTotal
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
                    {formatVoucherCurrency(summary.total_sub)}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <FileText size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Gross line items subtotal
              </p>
            </div>

            {/* 2. Total discount */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 transition hover:shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Total discount
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-rose-600 dark:text-rose-400">
                    - {formatVoucherCurrency(summary.total_discount)}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                  <Tag size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Total item discounts deducted
              </p>
            </div>

            {/* 3. Total Tax */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 transition hover:shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Total Tax
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-blue-600 dark:text-blue-400">
                    + {formatVoucherCurrency(summary.total_tax)}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400">
                  <Layers size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Total item taxes applied
              </p>
            </div>

            {/* 4. Total Amount */}
            <div className="rounded-2xl border border-emerald-200/60 bg-emerald-50/30 p-5 shadow-sm dark:border-emerald-900/50 dark:bg-emerald-950/20 transition hover:shadow-md">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Total Amount
                  </p>
                  <h3 className="mt-1 text-xl font-bold text-emerald-600 dark:text-emerald-400">
                    {formatVoucherCurrency(summary.grand_total)}
                  </h3>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300">
                  <IndianRupee size={22} />
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                Net grand total (Subtotal - Discount + Tax)
              </p>
            </div>
          </div>

          {companySummaries.length > 1 && (
            <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Company-wise Overall Totals
                </h4>
                <span className="text-[11px] text-slate-400">{companySummaries.length} companies selected</span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {companySummaries.map((cs, idx) => (
                  <div
                    key={cs.company_id || idx}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                        {idx + 1}. {cs.company_name}
                      </span>
                      <span className="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                        {cs.count} docs
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                      <div className="text-slate-500">Subtotal:</div>
                      <div className="text-right font-semibold text-slate-700 dark:text-slate-200">{formatVoucherCurrency(cs.total_sub)}</div>
                      <div className="text-slate-500">Discount:</div>
                      <div className="text-right font-semibold text-amber-600 dark:text-amber-400">- {formatVoucherCurrency(cs.total_discount)}</div>
                      <div className="text-slate-500">Tax:</div>
                      <div className="text-right font-semibold text-sky-600 dark:text-sky-400">+ {formatVoucherCurrency(cs.total_tax)}</div>
                      <div className="font-bold text-emerald-700 dark:text-emerald-400 border-t border-slate-200 pt-1 dark:border-slate-700">Overall Total:</div>
                      <div className="text-right font-bold text-emerald-600 dark:text-emerald-400 border-t border-slate-200 pt-1 dark:border-slate-700">{formatVoucherCurrency(cs.grand_total)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Table Container */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-3 text-center w-12">S.No</th>
                  <th className="py-3 px-3">Date</th>
                  <th className="py-3 px-3">Reference No</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Doc Type</th>
                  <th className="py-3 px-3">Company</th>
                  <th className="py-3 px-3 text-center">Items</th>
                  <th className="py-3 px-3 text-right">Subtotal</th>
                  <th className="py-3 px-3 text-right">Discount</th>
                  <th className="py-3 px-3 text-right">Tax</th>
                  <th className="py-3 px-3 text-right">Grand Total</th>
                  <th className="py-3 px-3 text-center">Status</th>
                  <th className="py-3 px-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={13} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <RefreshCw size={24} className="animate-spin text-emerald-600" />
                        <span>Loading documents...</span>
                      </div>
                    </td>
                  </tr>
                ) : documents.length === 0 ? (
                  <tr>
                    <td colSpan={13} className="py-12 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <FileText size={32} className="opacity-30" />
                        <span className="font-medium text-slate-600 dark:text-slate-300">No documents found</span>
                        <span className="text-xs text-slate-400">Try adjusting your filters or click "New Document" to create one</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  documents.map((doc, idx) => {
                    const sNo = (currentPage - 1) * pageSize + idx + 1;
                    return (
                      <tr
                        key={doc.id}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition"
                      >
                        <td className="py-3 px-3 text-center font-medium text-slate-500">
                          {sNo}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatVoucherDisplayDate(doc.document_date || doc.date || doc.created_date_time)}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {doc.document_reference_number || `DOC-${doc.id}`}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {getTypeBadge(doc.type)}
                        </td>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {doc.document_type || "Tax Invoice"}
                        </td>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300">
                          <div className="font-medium">{doc.company_name || "-"}</div>
                          {doc.finance_year_name && (
                            <span className="text-[10px] text-slate-400">{doc.finance_year_name}</span>
                          )}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="inline-flex items-center justify-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                            {doc.total_item || 0}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatVoucherCurrency(doc.total_sub)}
                        </td>
                        <td className="py-3 px-3 text-right text-slate-500 whitespace-nowrap">
                          {Number(doc.total_discount) > 0 ? formatVoucherCurrency(doc.total_discount) : "₹0.00"}
                        </td>
                        <td className="py-3 px-3 text-right text-slate-500 whitespace-nowrap">
                          {Number(doc.total_tax) > 0 ? formatVoucherCurrency(doc.total_tax) : "₹0.00"}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {formatVoucherCurrency(doc.grand_total)}
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            doc.status === "active"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200/60"
                              : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                          }`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${doc.status === "active" ? "bg-emerald-500" : "bg-slate-400"}`} />
                            <span className="capitalize">{doc.status || "active"}</span>
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleViewDocument(doc)}
                              title="View Document Details"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition"
                            >
                              <Eye size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                sessionStorage.setItem("activeEditDocumentId", String(doc.id));
                                navigate("/documents/edit", { state: { id: doc.id, document: doc } });
                              }}
                              title="Edit Document"
                              className="rounded-lg p-1.5 text-blue-500 hover:bg-blue-50 hover:text-blue-700 dark:hover:bg-blue-950/40 transition"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(doc)}
                              title="Delete Document"
                              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/40 transition"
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

          {/* Table Footer with Pagination */}
          <div className="border-t border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
            <Pagination
              currentPage={currentPage}
              totalItems={totalItems}
              pageSize={pageSize}
              itemLabel="documents"
              onPageChange={handlePageChange}
              onPageSizeChange={handlePageSizeChange}
            />
          </div>
        </div>
      </div>
      )}

      {/* 6. VIEW DOCUMENT DETAILS MODAL */}
      {viewDocument && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs overflow-y-auto">
          <div className="my-8 w-full max-w-3xl rounded-2xl bg-white shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-850">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                  <FileText size={18} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {viewDocument.document_reference_number || `DOC-${viewDocument.id}`}
                    </h3>
                    {getTypeBadge(viewDocument.type)}
                  </div>
                  <span className="text-xs text-slate-500">
                    {viewDocument.document_type || "Tax Invoice"} · {formatVoucherDisplayDate(viewDocument.document_date || viewDocument.date || viewDocument.created_date_time)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewDocument(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
              >
                <X size={18} />
              </button>
            </div>

            {/* Details Content */}
            <div className="p-6 space-y-6">
              {/* Header Info Grid */}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-5 rounded-xl bg-slate-50 p-4 text-xs dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Company</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{viewDocument.company_name || "-"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Fiscal Year</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{viewDocument.finance_year_name || "-"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Document Date</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{formatVoucherDisplayDate(viewDocument.document_date || viewDocument.date || viewDocument.created_date_time)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Created By</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{viewDocument.creator_name || viewDocument.creator_username || "Admin"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Status</span>
                  <span className="font-semibold capitalize text-emerald-600 dark:text-emerald-400">{viewDocument.status || "active"}</span>
                </div>
              </div>

              {/* Linked Items Table */}
              <div className="space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  Itemized Breakdown ({viewDocument.items?.length || viewDocument.total_item || 0} items)
                </span>
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 uppercase tracking-wider text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
                      <tr>
                        <th className="py-2.5 px-3">Item</th>
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3 text-center">Scale</th>
                        <th className="py-2.5 px-3 text-center">Qty</th>
                        <th className="py-2.5 px-3 text-right">Unit Price</th>
                        <th className="py-2.5 px-3 text-right">Discount</th>
                        <th className="py-2.5 px-3 text-right">Tax</th>
                        <th className="py-2.5 px-3 text-right">GST Amount</th>
                        <th className="py-2.5 px-3 text-right">Net Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {viewLoading ? (
                        <tr>
                          <td colSpan={9} className="py-8 text-center text-slate-400">
                            <div className="flex items-center justify-center gap-2">
                              <RefreshCw size={16} className="animate-spin text-emerald-600" />
                              <span>Loading line items...</span>
                            </div>
                          </td>
                        </tr>
                      ) : Array.isArray(viewDocument.items) && viewDocument.items.length > 0 ? (
                        viewDocument.items.map((item, i) => (
                          <tr key={item.id || i}>
                            <td className="py-2.5 px-3 font-medium text-slate-800 dark:text-slate-200">
                              <div className="flex items-center gap-2">
                                {item.item_image && (
                                  <img
                                    src={item.item_image}
                                    alt={item.item_name}
                                    className="h-7 w-7 rounded object-cover border border-slate-200"
                                  />
                                )}
                                <span>{item.item_name || `Item #${item.item_id}`}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-slate-500">{item.description || "-"}</td>
                            <td className="py-2.5 px-3 text-center text-slate-600 dark:text-slate-400 capitalize">
                              {item.scale_name ? (
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                  {item.scale_name}
                                </span>
                              ) : (
                                "-"
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold text-slate-800 dark:text-slate-200">
                              {Number(item.quantity) || 1}
                            </td>
                            <td className="py-2.5 px-3 text-right font-medium">{formatVoucherCurrency(item.price)}</td>
                            <td className="py-2.5 px-3 text-right text-slate-500">{Number(item.discountPercentage) || 0}%</td>
                            <td className="py-2.5 px-3 text-right text-slate-500">
                              {Number(item.taxPercentage) || 0}%
                              {Boolean(item.inclusive_tax) && (
                                <span className="ml-1 text-[10px] font-semibold text-emerald-600">(Incl.)</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-700 dark:text-slate-300 font-medium">
                              {formatVoucherCurrency((() => {
                                const gross = Math.max(0, Number(item.price) || 0) * Math.max(1, Number(item.quantity) || 1);
                                const discPct = Math.max(0, Math.min(100, Number(item.discountPercentage) || 0));
                                const taxPct = Math.max(0, Math.min(100, Number(item.taxPercentage) || 0));
                                if (Boolean(item.inclusive_tax)) {
                                  const base = taxPct > 0 ? gross / (1 + taxPct / 100) : gross;
                                  const taxable = Math.max(0, base * (1 - discPct / 100));
                                  const netTotal = Math.max(0, gross * (1 - discPct / 100));
                                  return Math.max(0, netTotal - taxable);
                                }
                                return Math.max(0, gross * (1 - discPct / 100)) * (taxPct / 100);
                              })())}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-slate-900 dark:text-slate-100">
                              {formatVoucherCurrency(item.total)}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={9} className="py-4 text-center text-slate-400">
                            No line items recorded for this document
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Totals Summary */}
              <div className="flex flex-col items-end gap-1.5 text-xs border-t border-slate-200 pt-3 dark:border-slate-800">
                <div className="flex justify-between w-60">
                  <span className="text-slate-500">Subtotal:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">{formatVoucherCurrency(viewDocument.total_sub)}</span>
                </div>
                <div className="flex justify-between w-60">
                  <span className="text-slate-500">Discount:</span>
                  <span className="font-semibold text-rose-600">- {formatVoucherCurrency(viewDocument.total_discount)}</span>
                </div>
                <div className="flex justify-between w-60">
                  <span className="text-slate-500">Tax:</span>
                  <span className="font-semibold text-blue-600">+ {formatVoucherCurrency(viewDocument.total_tax)}</span>
                </div>
                <div className="flex justify-between w-60 text-sm font-bold text-slate-900 dark:text-slate-100 border-t border-slate-200 pt-1.5 dark:border-slate-700">
                  <span>Grand Total:</span>
                  <span className="text-emerald-600 dark:text-emerald-400">{formatVoucherCurrency(viewDocument.grand_total)}</span>
                </div>
              </div>

              {/* Notes */}
              {(viewDocument.private_note || viewDocument.public_note) && (
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                  {viewDocument.public_note && (
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Public Note:</span>
                      <p className="text-slate-500">{viewDocument.public_note}</p>
                    </div>
                  )}
                  {viewDocument.private_note && (
                    <div>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">Private Note:</span>
                      <p className="text-slate-500">{viewDocument.private_note}</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 px-6 py-3.5 dark:border-slate-800 bg-slate-50 dark:bg-slate-850">
              <button
                type="button"
                onClick={() => {
                  const docToEdit = viewDocument;
                  setViewDocument(null);
                  sessionStorage.setItem("activeEditDocumentId", String(docToEdit.id));
                  navigate("/documents/edit", { state: { id: docToEdit.id, document: docToEdit } });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 transition"
              >
                <Pencil size={13} />
                <span>Edit Document</span>
              </button>
              <button
                type="button"
                onClick={() => setViewDocument(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. DELETE CONFIRMATION DIALOG */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-3 text-rose-600">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-100 dark:bg-rose-950/60">
                <Trash2 size={20} />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Delete Document?
              </h3>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-400">
              Are you sure you want to delete document{" "}
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {deleteTarget.document_reference_number || `DOC-${deleteTarget.id}`}
              </span>
              ? All associated line items linked to this document will be permanently deleted. This action cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleDeleteDocument}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-700 disabled:opacity-50"
              >
                {submitting && <RefreshCw size={13} className="animate-spin" />}
                <span>{submitting ? "Deleting..." : "Delete Permanently"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}