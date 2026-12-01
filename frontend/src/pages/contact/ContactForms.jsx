import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Mail,
  Plus,
  Search,
  RefreshCw,
  Pencil,
  Trash2,
  MapPin,
  Building2,
  Globe,
  Phone,
  AlertCircle,
  CheckCircle2,
  X,
} from "lucide-react";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import contactFormService from "../../services/contactFormService";
import companyService from "../../services/companyService";
import { GetWebsites } from "../../services/websiteService";

export default function ContactForms() {
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [websites, setWebsites] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState("all");
  const [websiteFilter, setWebsiteFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cfRes, compRes, webRes] = await Promise.all([
        contactFormService.getContactForms({ all: "true" }),
        companyService.getCompanies({ all: true }),
        GetWebsites({ all: true }),
      ]);
      if (cfRes?.success === false) {
        setError(cfRes?.message || "Failed to load contact forms.");
      }
      setItems(cfRes?.data || []);
      setCompanies(compRes?.data || compRes?.companies || []);
      setWebsites(webRes?.data || webRes?.websites || []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load contact forms.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((row) => {
      const normStatus = String(row.status || "active").toLowerCase();
      if (statusFilter !== "all" && normStatus !== statusFilter) return false;
      if (companyFilter !== "all" && String(row.company_id) !== String(companyFilter)) return false;
      if (websiteFilter !== "all" && String(row.website_id) !== String(websiteFilter)) return false;

      if (q) {
        const match =
          String(row.name || "").toLowerCase().includes(q) ||
          String(row.email || "").toLowerCase().includes(q) ||
          String(row.mobile || row.phone || "").toLowerCase().includes(q) ||
          String(row.whatsapp || "").toLowerCase().includes(q) ||
          String(row.description || "").toLowerCase().includes(q) ||
          String(row.city_name || "").toLowerCase().includes(q) ||
          String(row.company_name || "").toLowerCase().includes(q) ||
          String(row.website_name || "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [items, search, companyFilter, websiteFilter, statusFilter]);

  const hasActiveFilters = Boolean(
    search.trim() || companyFilter !== "all" || websiteFilter !== "all" || statusFilter !== "all"
  );

  const resetFilters = () => {
    setSearch("");
    setCompanyFilter("all");
    setWebsiteFilter("all");
    setStatusFilter("all");
    setCurrentPage(1);
  };

  const totalItems = filteredItems.length;
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredItems.slice(start, start + pageSize);
  }, [filteredItems, currentPage, pageSize]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await contactFormService.deleteContactForm(deleteTarget.id);
      if (res?.success) {
        setNotice(`Contact inquiry "${deleteTarget.name}" deleted successfully.`);
        setTimeout(() => setNotice(""), 3500);
        setDeleteTarget(null);
        loadData();
      } else {
        setError(res?.message || "Failed to delete contact inquiry.");
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to delete contact inquiry.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Mail className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-bold text-slate-900">Contact Forms</h1>
              <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {totalItems} {totalItems === 1 ? "inquiry" : "inquiries"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              View and manage contact form inquiries submitted from websites and companies
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadData}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <ExcelExport
            data={filteredItems}
            type="contact_forms"
            columns={[
              { header: "S.No", key: "__sno" },
              { header: "Name", key: "name" },
              { header: "Email", key: "email" },
              { header: "Code", key: "country_code" },
              { header: "Mobile", key: "mobile" },
              { header: "WhatsApp", key: "whatsapp" },
              { header: "City", key: "city_name" },
              { header: "Description", key: "description" },
              { header: "Company", key: "company_name" },
              { header: "Website", key: "website_name" },
              { header: "Status", key: "status" },
            ]}
            filterSummary={{
              status: statusFilter === "all" ? "All" : statusFilter,
              totalLabel: "Total Inquiries",
              totalCount: filteredItems.length,
            }}
          />

          <button
            onClick={() => navigate("/contact-forms/add")}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Contact
          </button>
        </div>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError("")} className="text-rose-500 hover:text-rose-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notice}</span>
          </div>
          <button onClick={() => setNotice("")} className="text-emerald-500 hover:text-emerald-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search name, email, phone, message..."
              className="w-full pl-9 pr-8 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCurrentPage(1);
                }}
                title="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          >
            <option value="all">All Companies</option>
            {companies.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={websiteFilter}
            onChange={(e) => {
              setWebsiteFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          >
            <option value="all">All Websites</option>
            {websites.map((w) => (
              <option key={w.id} value={w.id}>
                {w.website_name || w.name || w.domain}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {hasActiveFilters && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 hover:text-rose-700"
            >
              <X className="w-3.5 h-3.5" />
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                <th className="px-4 py-3">S.No</th>
                <th className="px-4 py-3">Name &amp; Email</th>
                <th className="px-4 py-3">Phone / WhatsApp</th>
                <th className="px-4 py-3">City</th>
                <th className="px-4 py-3">Message</th>
                <th className="px-4 py-3">Company / Website</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    Loading contact forms...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    No contact form submissions found.
                  </td>
                </tr>
              ) : (
                paginatedItems.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 text-slate-500 font-medium">
                      {(currentPage - 1) * pageSize + idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{row.name}</div>
                      <div className="text-[11px] text-slate-500">{row.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-slate-700">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>
                          {row.country_code ? `${row.country_code} ` : ""}
                          {row.mobile || row.phone || "—"}
                        </span>
                      </div>
                      {row.whatsapp && (
                        <div className="text-[11px] text-emerald-700 mt-0.5">
                          WA: {row.country_code ? `${row.country_code} ` : ""}{row.whatsapp}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="inline-flex items-center gap-1 text-slate-700">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{row.city_name || "—"}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="text-slate-600 line-clamp-2">{row.description || "—"}</p>
                    </td>
                    <td className="px-4 py-3">
                      {row.company_name && (
                        <div className="inline-flex items-center gap-1 text-slate-700">
                          <Building2 className="w-3 h-3 text-slate-400" />
                          <span>{row.company_name}</span>
                        </div>
                      )}
                      {row.website_name && (
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
                          <Globe className="w-3 h-3 text-slate-400" />
                          <span>{row.website_name}</span>
                        </div>
                      )}
                      {!row.company_name && !row.website_name && (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${row.status === "active"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : "bg-slate-100 text-slate-600 border border-slate-200"
                          }`}
                      >
                        {row.status === "active" ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => navigate(`/contact-forms/edit/${row.id}`)}
                          title="Edit Contact"
                          className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(row)}
                          title="Delete Contact"
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalItems > 0 && (
          <div className="border-t border-slate-100 px-4 py-3">
            <Pagination
              currentPage={currentPage}
              totalItems={totalItems}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
            />
          </div>
        )}
      </div>

      {/* Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Delete Contact Inquiry</h3>
                <p className="text-xs text-slate-500">This action cannot be undone.</p>
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Are you sure you want to delete{" "}
              <span className="font-semibold text-slate-900">{deleteTarget.name}</span>?
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="px-4 py-2 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 text-xs font-semibold text-white bg-rose-600 rounded-lg hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
