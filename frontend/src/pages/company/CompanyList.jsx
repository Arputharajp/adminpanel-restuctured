/**
 * ============================================================================
 * COMPANY MANAGEMENT LIST VIEW (frontend/src/pages/CompanyList.jsx)
 * ============================================================================
 * 
 * Features:
 *   - Directly connected to MySQL `company` table
 *   - NO popup modals for add/edit - navigates to dedicated form pages
 *   - Sequential S.No calculation across pagination
 *   - Search and status filter
 *   - Delete confirmation dialog
 *   - Unified Pagination
 * ============================================================================
 */

import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Plus,
  Search,
  X,
  Pencil,
  Trash2,
  ExternalLink,
  Mail,
  Phone,
  MessageSquare,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  UserCheck
} from "lucide-react";
import { createPortal } from "react-dom";

import Pagination from "../../components/Pagination";
import ExcelExport from "../../components/ExcelExport";
import companyService from "../../services/companyService";
import authService from "../../services/authService";

export default function CompanyList() {
  const navigate = useNavigate();
  const currentUser = authService.getCurrentUser() || {};
  const isAdmin = (currentUser.role || "").toLowerCase() === "admin";

  const [companies, setCompanies] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filters & Search
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Delete modal state (only for deletion confirmation, not for add/edit)
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  // Notification toast helper
  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  // Fetch companies from backend
  const fetchCompanies = async (
    page = currentPage,
    size = pageSize,
    query = search,
    status = statusFilter
  ) => {
    setLoading(true);
    setError("");
    try {
      const res = await companyService.getCompanies({
        page,
        pageSize: size,
        search: query.trim(),
        status
      });

      if (res?.success) {
        setCompanies(res.data || []);
        setTotalItems(res.total ?? (res.data || []).length);
      } else {
        setError(res?.message || "Failed to load company records");
      }
    } catch (err) {
      setError(
        err?.response?.data?.message || "Failed to connect to company service"
      );
    } finally {
      setLoading(false);
    }
  };

  // Debounced fetch on filter/search change
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCompanies(currentPage, pageSize, search, statusFilter);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, statusFilter, currentPage, pageSize]);

  // Handle Search Input Change
  const handleSearchChange = (val) => {
    setSearch(val);
    setCurrentPage(1);
  };

  // Handle Status Filter Change
  const handleStatusChange = (val) => {
    setStatusFilter(val);
    setCurrentPage(1);
  };

  // Navigation to Separate Add Form Page (NO POPUP MODAL)
  const handleGoToAdd = () => {
    navigate("/company/add");
  };

  // Navigation to Separate Edit Form Page (NO POPUP MODAL, clean URL without ID in address bar)
  const handleGoToEdit = (company) => {
    sessionStorage.setItem("activeEditCompanyId", String(company.id));
    navigate("/company/edit", { state: { id: company.id, company } });
  };

  // Open Delete Modal
  const handleOpenDelete = (company) => {
    setSelectedCompany(company);
    setDeleteError("");
    setShowDeleteModal(true);
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    if (!selectedCompany) return;
    setDeleteLoading(true);
    setDeleteError("");

    try {
      const res = await companyService.deleteCompany(selectedCompany.id);
      if (res?.success) {
        setShowDeleteModal(false);
        showToast(res.message || "Company deleted successfully");
        fetchCompanies();
      } else {
        setDeleteError(res?.message || "Failed to delete company");
      }
    } catch (err) {
      setDeleteError(
        err?.response?.data?.message || "Error deleting company"
      );
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {notice && (
        <div className="fixed top-5 right-5 z-[9999] flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-medium text-white shadow-xl animate-fadeIn">
          <CheckCircle2 size={18} />
          <span>{notice}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Company Management
            </h1>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
              {totalItems} total
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Registered corporate organizations and company master records from database
          </p>
        </div>

        {/* Action: Export & Go to Separate Add Form Page */}
        <div className="flex flex-wrap items-center gap-2">
          <ExcelExport
            type="Companies"
            data={companies}
            columns={[
              { header: "Company Name", key: "name" },
              { header: "Code", key: "code" },
              { header: "Email", key: "email" },
              { header: "Phone", key: "phone" },
              { header: "Website", key: "website" },
              { header: "Admin In-Charge", accessor: (r) => r.adminUserName || "-" },
              { header: "Status", key: "status" },
              {
                header: "Created Date",
                accessor: (r) => (r.createdDateTime ? new Date(r.createdDateTime).toLocaleDateString("en-IN") : "-")
              },
            ]}
            fetchData={async () => {
              const res = await companyService.getCompanies({
                search,
                status: statusFilter !== "all" ? statusFilter : undefined,
                pageSize: 5000,
              });
              return res?.data || companies;
            }}
          />

          {isAdmin && (
            <button
              type="button"
              onClick={handleGoToAdd}
              className="btn-primary inline-flex items-center gap-2"
            >
              <Plus size={16} />
              <span>Add Company</span>
            </button>
          )}
        </div>
      </div>

      {/* Global Error Banner */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchCompanies()}
            className="ml-auto text-xs font-semibold underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Search box */}
          <div className="relative flex-1">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search companies by name, email, website, phone..."
              className="input pl-10 text-sm"
            />
            {search && (
              <button
                type="button"
                onClick={() => handleSearchChange("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Status filter dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-500">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => handleStatusChange(e.target.value)}
              className="input w-auto py-1.5 text-xs font-medium"
            >
              <option value="all">All Status</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>
          </div>
        </div>
      </div>

      {/* Data Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold w-14">S.No</th>
                <th className="px-4 py-3 font-semibold">Company Name</th>
                <th className="px-4 py-3 font-semibold">Website</th>
                <th className="px-4 py-3 font-semibold">Contact Details</th>
                <th className="px-4 py-3 font-semibold">WhatsApp</th>
                <th className="px-4 py-3 font-semibold">Admin In-Charge</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading && !companies.length ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <RefreshCw size={24} className="mx-auto mb-2 animate-spin text-emerald-600" />
                    <span>Loading company database records...</span>
                  </td>
                </tr>
              ) : companies.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <Building2 size={36} className="mx-auto mb-2 text-slate-400 opacity-60" />
                    <p className="font-semibold text-slate-700 dark:text-slate-200">
                      No companies match your criteria
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Try clearing filters or click "Add Company" to register a new corporate entity.
                    </p>
                  </td>
                </tr>
              ) : (
                companies.map((comp, index) => {
                  const sNo = (currentPage - 1) * pageSize + index + 1;
                  const isActive = (comp.status || "active").toLowerCase() === "active";

                  return (
                    <tr
                      key={comp.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      {/* S.No */}
                      <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">
                        {sNo}
                      </td>

                      {/* Company Name */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {comp.logo ? (
                            <img
                              src={comp.logo}
                              alt={comp.name}
                              className="h-9 w-9 shrink-0 rounded-xl object-contain border border-slate-200 bg-white p-0.5 shadow-sm dark:border-slate-700 dark:bg-slate-800"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                                const fallback = e.currentTarget.nextElementSibling;
                                if (fallback) fallback.classList.remove("hidden");
                              }}
                            />
                          ) : null}
                          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 ${comp.logo ? "hidden" : ""}`}>
                            <Building2 size={18} />
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {comp.name}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              ID #{comp.id}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Website */}
                      <td className="px-4 py-3">
                        {comp.website ? (
                          <a
                            href={
                              comp.website.startsWith("http")
                                ? comp.website
                                : `https://${comp.website}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            <span className="max-w-[140px] truncate">{comp.website}</span>
                            <ExternalLink size={12} className="shrink-0" />
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      {/* Contact: Email & Mobile */}
                      <td className="px-4 py-3 text-xs">
                        <div className="space-y-0.5">
                          {comp.email ? (
                            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                              <Mail size={12} className="text-slate-400 shrink-0" />
                              <span className="max-w-[160px] truncate">{comp.email}</span>
                            </div>
                          ) : null}
                          {comp.mobile ? (
                            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                              <Phone size={12} className="text-slate-400 shrink-0" />
                              <span>{comp.mobile}</span>
                            </div>
                          ) : null}
                          {!comp.email && !comp.mobile && (
                            <span className="text-slate-400">—</span>
                          )}
                        </div>
                      </td>

                      {/* WhatsApp */}
                      <td className="px-4 py-3 text-xs">
                        {comp.whatsapp ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                            <MessageSquare size={12} />
                            {comp.whatsapp}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Admin User */}
                      <td className="px-4 py-3 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                          <UserCheck size={13} className="text-slate-400" />
                          {comp.adminUserName || `User #${comp.adminUserId}`}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <CheckCircle2 size={12} />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            <XCircle size={12} />
                            Inactive
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* EDIT BUTTON: Navigates to Separate Form Page (NO POPUP MODAL) */}
                          <button
                            type="button"
                            onClick={() => handleGoToEdit(comp)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="Edit company on dedicated form page"
                          >
                            <Pencil size={14} />
                          </button>

                          {/* DELETE BUTTON */}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => handleOpenDelete(comp)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 text-rose-600 transition hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
                              title="Delete company"
                            >
                              <Trash2 size={14} />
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

        {/* Unified Pagination */}
        <div className="border-t border-slate-100 dark:border-slate-800">
          <Pagination
            currentPage={currentPage}
            totalItems={totalItems}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="companies"
          />
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedCompany && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowDeleteModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  Delete Company
                </h3>
                <p className="text-xs text-slate-400">Permanent database action</p>
              </div>
            </div>

            {deleteError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle size={16} className="shrink-0" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="mt-4 text-sm text-slate-600 dark:text-slate-300">
              <p>
                Are you sure you want to delete the company{" "}
                <strong className="text-slate-900 dark:text-slate-100">
                  "{selectedCompany.name}"
                </strong>
                ?
              </p>
              <p className="mt-2 text-xs text-slate-400">
                This will permanently remove the company record from the database.
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                className="btn"
                onClick={() => setShowDeleteModal(false)}
                disabled={deleteLoading}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteLoading}
                className="btn bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-700"
              >
                {deleteLoading ? "Deleting..." : "Delete Company"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

