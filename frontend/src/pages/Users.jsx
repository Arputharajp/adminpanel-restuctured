/**
 * ============================================================================
 * ADMIN USER MANAGEMENT PAGE (frontend/src/pages/Users.jsx)
 * ============================================================================
 * 
 * Exclusively available to Administrator accounts:
 *   - User List with search, filtering, and pagination
 *   - Add User (name, email, mobile, password, role, status)
 *   - Edit User (name, email, mobile, role, status)
 *   - Reset Password (direct admin password override with bcrypt)
 *   - Block / Unblock User (toggles status, preventing login)
 * ============================================================================
 */

import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Users as UsersIcon,
  UserPlus,
  Search,
  Pencil,
  KeyRound,
  Ban,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  X,
  Shield,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Mail,
  Phone,
} from "lucide-react";

import Pagination from "../components/Pagination";
import ExcelExport from "../components/ExcelExport";
import userService from "../services/userService";
import authService from "../services/authService";

// Native Chromium/WebKit text masking support (-webkit-text-security: disc)
// Masks input without declaring type="password", preventing browser credential managers from autofilling
const SUPPORTS_TEXT_SECURITY =
  typeof window !== "undefined" &&
  typeof CSS !== "undefined" &&
  typeof CSS.supports === "function" &&
  CSS.supports("-webkit-text-security", "disc");

const SHARED_ACCESS_PAGES = [
  { key: "dashboard", label: "Dashboard" },
  { key: "products", label: "Products" },
  { key: "categories", label: "Categories" },
  { key: "product-gallery", label: "Product Gallery" },
  { key: "inventory", label: "Inventory" },
  { key: "customers", label: "Customers" },
  { key: "payments", label: "Payments" },
  { key: "vouchers", label: "Vouchers" },
  { key: "documents", label: "Documents" },
  { key: "reports", label: "Voucher Reports" },
  { key: "financial-year-report", label: "FY Report" },
  { key: "notifications", label: "Notifications" },
  { key: "geo-map", label: "Geo Map" },
  { key: "jobs", label: "Jobs" },
  { key: "candidates", label: "Candidates" },
  { key: "contact-forms", label: "Contact Forms" },
  { key: "investors", label: "Investors" },
];

const ALL_SHARED_PAGE_KEYS = SHARED_ACCESS_PAGES.map((p) => p.key);

const ADMIN_ONLY_PAGES = [
  "Websites",
  "Users",
  "Financial Years",
  "Companies",
  "Voucher Heads",
];

function RolePageAccessPreview({ role, status, allowedPages = ALL_SHARED_PAGE_KEYS, onTogglePage, onSelectAll, onClearAll }) {
  const isAdminRole = String(role || "").toLowerCase() === "admin";
  const isInactive = String(status || "").toLowerCase() !== "active";
  const selectedSet = new Set(Array.isArray(allowedPages) ? allowedPages : ALL_SHARED_PAGE_KEYS);

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-slate-700/80 dark:bg-slate-800/40">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Accessible Pages ({isAdminRole ? "Admin — Full Access" : `Accountant — ${selectedSet.size}/${SHARED_ACCESS_PAGES.length} Selected`})
        </span>
        <div className="flex items-center gap-2">
          {!isAdminRole && typeof onSelectAll === "function" && (
            <>
              <button
                type="button"
                onClick={onSelectAll}
                className="text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
              >
                Select All
              </button>
              <span className="text-slate-300 dark:text-slate-600">|</span>
              <button
                type="button"
                onClick={onClearAll}
                className="text-[11px] font-semibold text-slate-500 hover:underline dark:text-slate-400"
              >
                Clear
              </button>
            </>
          )}
          {isInactive && (
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              Account Blocked (Login Disabled)
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {SHARED_ACCESS_PAGES.map((page) => {
          const checked = isAdminRole || selectedSet.has(page.key);
          if (isAdminRole || typeof onTogglePage !== "function") {
            return (
              <span
                key={page.key}
                className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 border border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50"
              >
                {page.label}
              </span>
            );
          }
          return (
            <label
              key={page.key}
              className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium border cursor-pointer select-none transition ${
                checked
                  ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700"
                  : "bg-white text-slate-500 border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onTogglePage(page.key)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>{page.label}</span>
            </label>
          );
        })}
        {ADMIN_ONLY_PAGES.map((page) => (
          <span
            key={page}
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-medium border ${
              isAdminRole
                ? "bg-emerald-50 text-emerald-700 border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50"
                : "bg-slate-100 text-slate-400 border-slate-200 line-through dark:bg-slate-800 dark:text-slate-500 dark:border-slate-700"
            }`}
            title={isAdminRole ? "Accessible" : "Admin-only"}
          >
            {page}
          </span>
        ))}
      </div>
    </div>
  );
}

export default function Users() {
  const navigate = useNavigate();
  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser() || {});
  const isAdmin = (currentUser.role || "").toLowerCase() === "admin" || authService.isAdmin();

  // Reactive listener to authService profile updates and fresh server profile verification
  useEffect(() => {
    const syncUser = () => {
      setCurrentUser(authService.getCurrentUser() || {});
    };
    window.addEventListener("user-profile-updated", syncUser);

    // Fetch and verify fresh user profile directly from authService
    if (authService.isAuthenticated()) {
      authService.getProfile().then((res) => {
        if (res?.user) {
          setCurrentUser(res.user);
        }
      }).catch((err) => {
        if (err?.response?.status === 401) {
          authService.logout();
          window.location.href = "/login";
        }
      });
    }

    return () => window.removeEventListener("user-profile-updated", syncUser);
  }, []);

  const [users, setUsers] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filters & Search
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  // Form states
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    mobile: "",
    password: "",
    role: "Accountant",
    status: "active",
  });

  const [resetPasswordData, setResetPasswordData] = useState({
    newPassword: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState("");

  // Fetch users with backend search, filters, and pagination
  const fetchUsers = async (
    page = currentPage,
    currentSize = pageSize,
    query = search,
    role = roleFilter,
    status = statusFilter
  ) => {
    setLoading(true);
    setError("");
    try {
      const res = await userService.getUsers({
        page,
        pageSize: currentSize,
        search: query.trim(),
        role,
        status,
      });
      if (res?.success) {
        setUsers(res.users || []);
        setTotalUsers(res.total ?? (res.users || []).length);
      } else {
        setError(res?.message || "Failed to load users");
      }
    } catch (err) {
      if (err?.response?.status === 401) {
        authService.logout();
        window.location.href = "/login";
        return;
      }
      setError(err?.response?.data?.message || "Failed to connect to users service");
    } finally {
      setLoading(false);
    }
  };

  // Debounced backend query on filter, search, or pagination changes
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchUsers(currentPage, pageSize, search, roleFilter, statusFilter);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, roleFilter, statusFilter, currentPage, pageSize]);

  // Handlers for search/filter input changes that reset page to 1
  const handleSearchChange = (value) => {
    setSearch(value);
    setCurrentPage(1);
  };

  const handleRoleChange = (value) => {
    setRoleFilter(value);
    setCurrentPage(1);
  };

  const handleStatusChange = (value) => {
    setStatusFilter(value);
    setCurrentPage(1);
  };

  // Flash notification helper
  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(""), 3500);
  };

  // --- Handlers: Add User ---
  const handleOpenAdd = () => {
    navigate("/users/add");
  };

  // Keep Add User form strictly blank whenever modal is opened
  useEffect(() => {
    if (showAddModal) {
      setFormData({
        name: "",
        email: "",
        mobile: "",
        password: "",
        role: "Accountant",
        status: "active",
        allowed_pages: [...ALL_SHARED_PAGE_KEYS],
      });
      setModalError("");
      setShowPassword(false);
    }
  }, [showAddModal]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setModalError("");

    if (!formData.name.trim() || !formData.email.trim() || !formData.password.trim()) {
      setModalError("Name, email, and password are required");
      return;
    }

    if (formData.password.length < 4) {
      setModalError("Password must be at least 4 characters long");
      return;
    }

    setModalLoading(true);
    try {
      const res = await userService.addUser(formData);
      if (res?.success) {
        setShowAddModal(false);
        showToast(res.message || "User created successfully!");
        fetchUsers();
      } else {
        setModalError(res?.message || "Failed to create user");
      }
    } catch (err) {
      setModalError(err?.response?.data?.message || "Error creating user");
    } finally {
      setModalLoading(false);
    }
  };

  // --- Handlers: Edit User ---
  const isEditingSelf = Boolean(
    selectedUser && (
      authService.isSelf(selectedUser) ||
      Number(selectedUser.id) === Number(currentUser.id) ||
      (selectedUser.email && currentUser.email && selectedUser.email.toLowerCase() === currentUser.email.toLowerCase())
    )
  );

  const parseAllowedPages = (raw) => {
    if (Array.isArray(raw)) return raw;
    if (typeof raw === "string" && raw.trim()) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    return [...ALL_SHARED_PAGE_KEYS];
  };

  const handleToggleAllowedPage = (pageKey) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.allowed_pages) ? prev.allowed_pages : [...ALL_SHARED_PAGE_KEYS];
      const next = current.includes(pageKey)
        ? current.filter((k) => k !== pageKey)
        : [...current, pageKey];
      return { ...prev, allowed_pages: next };
    });
  };

  const handleOpenEdit = (user) => {
    navigate(`/users/edit/${user.id}`, { state: { user } });
  };

  const handleUpdateUser = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setModalError("");

    if (!formData.name.trim() || !formData.email.trim()) {
      setModalError("Name and email are required");
      return;
    }

    if (isEditingSelf && formData.role && formData.role.toLowerCase() !== (selectedUser.role || "").toLowerCase()) {
      setModalError("You cannot change your own role.");
      return;
    }

    const effectiveRole = isEditingSelf ? (selectedUser.role || "admin") : formData.role;
    const payload = {
      ...formData,
      role: effectiveRole,
      status: isEditingSelf ? (selectedUser.status || "active") : formData.status,
      allowed_pages:
        String(effectiveRole).toLowerCase() === "admin"
          ? null
          : Array.isArray(formData.allowed_pages)
            ? formData.allowed_pages
            : [...ALL_SHARED_PAGE_KEYS],
    };

    setModalLoading(true);
    try {
      const res = await userService.editUser(selectedUser.id, payload);
      if (res?.success) {
        setShowEditModal(false);
        showToast(res.message || "User updated successfully!");

        // If editing self, synchronize authService and reactive state immediately
        if (isEditingSelf && res?.user) {
          authService.setCurrentUser(res.user);
          setCurrentUser(res.user);
        }

        fetchUsers();
      } else {
        setModalError(res?.message || "Failed to update user");
      }
    } catch (err) {
      if (err?.response?.status === 401) {
        authService.logout();
        window.location.href = "/login";
        return;
      }
      setModalError(err?.response?.data?.message || "Error updating user");
    } finally {
      setModalLoading(false);
    }
  };

  // --- Handlers: Reset Password ---
  const handleOpenReset = (user) => {
    setSelectedUser(user);
    setResetPasswordData({
      newPassword: "",
      confirmPassword: "",
    });
    setModalError("");
    setShowPassword(false);
    setShowResetModal(true);
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    if (!selectedUser) return;
    setModalError("");

    if (!resetPasswordData.newPassword) {
      setModalError("Please enter a new password");
      return;
    }

    if (resetPasswordData.newPassword.length < 4) {
      setModalError("Password must be at least 4 characters long");
      return;
    }

    if (resetPasswordData.newPassword !== resetPasswordData.confirmPassword) {
      setModalError("Passwords do not match");
      return;
    }

    setModalLoading(true);
    try {
      const res = await userService.resetUserPassword(selectedUser.id, resetPasswordData.newPassword);
      if (res?.success) {
        setShowResetModal(false);
        if (isEditingSelf) {
          showToast("Your administrator password was reset successfully. Your session remains valid.");
        } else {
          showToast(res.message || `Password reset for ${selectedUser.name}!`);
        }
      } else {
        setModalError(res?.message || "Failed to reset password");
      }
    } catch (err) {
      if (err?.response?.status === 401) {
        authService.logout();
        window.location.href = "/login";
        return;
      }
      setModalError(err?.response?.data?.message || "Error resetting password");
    } finally {
      setModalLoading(false);
    }
  };

  // --- Handlers: Toggle Block / Active ---
  const handleOpenBlock = (user) => {
    if (authService.isSelf(user)) {
      showToast("You cannot block your own administrator account.");
      return;
    }
    setSelectedUser(user);
    setShowBlockModal(true);
  };

  const handleConfirmBlock = async () => {
    if (!selectedUser) return;
    if (authService.isSelf(selectedUser)) {
      showToast("You cannot block your own administrator account.");
      setShowBlockModal(false);
      return;
    }
    setModalLoading(true);
    try {
      const res = await userService.toggleUserBlock(selectedUser.id);
      if (res?.success) {
        setShowBlockModal(false);
        showToast(res.message);
        fetchUsers();
      } else {
        showToast(res?.message || "Failed to update status");
      }
    } catch (err) {
      if (err?.response?.status === 401) {
        authService.logout();
        window.location.href = "/login";
        return;
      }
      showToast(err?.response?.data?.message || "Error toggling block status");
    } finally {
      setModalLoading(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl p-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400">
          <ShieldAlert size={32} />
        </div>
        <h2 className="mt-4 text-xl font-bold text-slate-900 dark:text-slate-100">
          Access Restricted
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          The User Management module is exclusively available to system Administrators.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Toast Notification Banner */}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200 animate-fadeIn">
          <CheckCircle2 size={18} className="shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{notice}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
              User Management
            </h1>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              Admin Only
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create and edit portal accounts (Admin & Accountant), reset credentials, and control access permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExcelExport
            type="Users"
            data={users}
            columns={[
              { header: "Name", key: "name" },
              { header: "Email", key: "email" },
              { header: "Mobile", key: "mobile" },
              { header: "Role", key: "role" },
              { header: "Status", key: "status" },
              {
                header: "Created Date",
                accessor: (r) => (r.createdDateTime ? new Date(r.createdDateTime).toLocaleDateString("en-IN") : "-")
              },
            ]}
            fetchData={async () => {
              const res = await userService.getUsers({
                search: search.trim(),
                role: roleFilter,
                status: statusFilter,
                pageSize: 5000,
                all: true,
              });
              return res?.users || users;
            }}
          />

          <button
            type="button"
            onClick={fetchUsers}
            disabled={loading}
            className="btn"
            title="Refresh user list"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleOpenAdd}
            className="btn-primary"
          >
            <UserPlus size={16} />
            <span>Add User</span>
          </button>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
          <AlertCircle size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search by name, email, mobile, or role..."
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

          {/* Filter dropdowns */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <label htmlFor="user-role-filter">Role:</label>
              <select
                id="user-role-filter"
                value={roleFilter}
                onChange={(e) => handleRoleChange(e.target.value)}
                className="input w-auto py-1.5 text-xs"
              >
                <option value="all">All Roles</option>
                <option value="admin">admin</option>
                <option value="Accountant">Accountant</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <label htmlFor="user-status-filter">Status:</label>
              <select
                id="user-status-filter"
                value={statusFilter}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="input w-auto py-1.5 text-xs"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="deactive">Deactive / Blocked</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Users Data Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 dark:bg-slate-800/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold w-14">S.No</th>
                <th className="px-4 py-3 font-semibold">User</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Mobile</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading && !users.length ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <RefreshCw size={24} className="mx-auto mb-2 animate-spin text-brand-600" />
                    <span>Loading users from database...</span>
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <UsersIcon size={32} className="mx-auto mb-2 text-slate-400 opacity-60" />
                    <p className="font-semibold">No users match your criteria</p>
                    <p className="mt-1 text-xs">Try clearing filters or search keyword.</p>
                  </td>
                </tr>
              ) : (
                users.map((user, index) => {
                  const isBlocked = ["blocked", "deactive", "inactive"].includes((user.status || "active").toLowerCase());
                  const isSelf = authService.isSelf(user) || Number(user.id) === Number(currentUser.id) ||
                    Boolean(user.email && currentUser.email && user.email.toLowerCase() === currentUser.email.toLowerCase());
                  const initials = (user.name || "U")
                    .split(" ")
                    .filter(Boolean)
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase();

                  return (
                    <tr
                      key={user.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      {/* S.No */}
                      <td className="px-4 py-3 font-medium text-slate-500 dark:text-slate-400">
                        {(currentPage - 1) * pageSize + index + 1}
                      </td>

                      {/* Name & Email */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-100 text-xs font-bold text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                            {initials}
                          </span>
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {user.name}
                              {isSelf && (
                                <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                  You
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-400 truncate flex items-center gap-1 mt-0.5">
                              <Mail size={12} />
                              {user.email || user.userName || "No email"}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider ${
                            (user.role || "").toLowerCase() === "admin"
                              ? "bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300"
                              : "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          }`}
                        >
                          {(user.role || "").toLowerCase() === "admin" ? "admin" : "Accountant"}
                        </span>
                      </td>

                      {/* Mobile */}
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                        {user.mobile && user.mobile !== "-" ? (
                          <span className="flex items-center gap-1">
                            <Phone size={12} className="text-slate-400" />
                            {user.mobile}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        {isBlocked ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                            <Ban size={12} /> Deactive
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                            <CheckCircle2 size={12} /> Active
                          </span>
                        )}
                      </td>

                      {/* Action buttons */}
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Edit User Button */}
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(user)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                            title="Edit user details"
                          >
                            <Pencil size={14} />
                          </button>

                          {/* Reset Password Button */}
                          <button
                            type="button"
                            onClick={() => handleOpenReset(user)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-amber-600 transition hover:bg-amber-50 hover:text-amber-700 dark:border-slate-700 dark:text-amber-400 dark:hover:bg-amber-950/40"
                            title="Reset password"
                          >
                            <KeyRound size={14} />
                          </button>

                          {/* Block / Unblock Toggle Button */}
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => handleOpenBlock(user)}
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                              isBlocked
                                ? "border-emerald-200 text-emerald-600 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                                : "border-rose-200 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
                            } disabled:cursor-not-allowed disabled:opacity-30`}
                            title={isSelf ? "You cannot block yourself" : isBlocked ? "Activate user" : "Deactivate user"}
                          >
                            <Ban size={14} />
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

        {/* Unified Pagination */}
        <div className="border-t border-slate-100 dark:border-slate-800">
          <Pagination
            currentPage={currentPage}
            totalItems={totalUsers}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[10, 25, 50, 100]}
            itemLabel="users"
          />
        </div>
      </div>

      {/* ====================================================================
          1. ADD USER MODAL
      ==================================================================== */}
      {showAddModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowAddModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300">
                  <UserPlus size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100">Add New User</h3>
                  <p className="text-xs text-slate-400">Create Accountant or Administrator login</p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                onClick={() => setShowAddModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle size={16} className="shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateUser} autoComplete="off" className="mt-4 space-y-3.5">
              {/* Offscreen decoy inputs intercept browser autofill and prevent credential dumping */}
              <div
                style={{
                  position: "absolute",
                  top: -9999,
                  left: -9999,
                  width: 0,
                  height: 0,
                  overflow: "hidden",
                  opacity: 0,
                  pointerEvents: "none",
                }}
                aria-hidden="true"
              >
                <input type="text" name="chrome_prevent_autofill_username" tabIndex={-1} autoComplete="username" defaultValue="" />
                <input type="password" name="chrome_prevent_autofill_password" tabIndex={-1} autoComplete="current-password" defaultValue="" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  name="new_user_full_name"
                  autoComplete="off"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. John Doe"
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Email Address *
                </label>
                <input
                  type="text"
                  inputMode="email"
                  name="herbs_new_member_email"
                  autoComplete="new-off"
                  autoCapitalize="none"
                  spellCheck={false}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="name@example.com"
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Mobile Number (Optional)
                </label>
                <input
                  type="tel"
                  name="new_user_mobile"
                  autoComplete="off"
                  value={formData.mobile}
                  onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                  placeholder="+91 98765 43210"
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Temporary Password *
                </label>
                <div className="relative">
                  <input
                    type={SUPPORTS_TEXT_SECURITY ? "text" : (showPassword ? "text" : "password")}
                    style={SUPPORTS_TEXT_SECURITY ? { WebkitTextSecurity: showPassword ? "none" : "disc" } : undefined}
                    name="herbs_new_member_temporary_key"
                    autoComplete="new-off"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-form-type="other"
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Min. 4 characters"
                    className="input text-sm pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Role
                  </label>
                  <select
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className="input text-sm"
                  >
                    <option value="admin">admin</option>
                    <option value="Accountant">Accountant</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Initial Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="input text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="deactive">Deactive / Blocked</option>
                  </select>
                </div>
              </div>

              <RolePageAccessPreview
                role={formData.role}
                status={formData.status}
                allowedPages={formData.allowed_pages}
                onTogglePage={handleToggleAllowedPage}
                onSelectAll={() => setFormData((prev) => ({ ...prev, allowed_pages: [...ALL_SHARED_PAGE_KEYS] }))}
                onClearAll={() => setFormData((prev) => ({ ...prev, allowed_pages: [] }))}
              />

              <div className="mt-6 flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="btn-primary"
                >
                  {modalLoading ? "Creating..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ====================================================================
          2. EDIT USER MODAL
      ==================================================================== */}
      {showEditModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowEditModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-300">
                  <Pencil size={18} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100">Edit User Details</h3>
                  <p className="text-xs text-slate-400">ID #{selectedUser?.id}</p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                onClick={() => setShowEditModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle size={16} className="shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleUpdateUser} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="input text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={formData.mobile}
                  onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                  className="input text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Role
                    </label>
                    {isEditingSelf && (
                      <span className="text-[10px] font-medium text-amber-600 dark:text-amber-400">
                        (Cannot change own role)
                      </span>
                    )}
                  </div>
                  <select
                    value={formData.role}
                    disabled={isEditingSelf}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                    className={`input text-sm ${
                      isEditingSelf
                        ? "cursor-not-allowed bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 opacity-80"
                        : ""
                    }`}
                    title={isEditingSelf ? "Administrators cannot change their own role" : "Select user role"}
                  >
                    <option value="admin">admin</option>
                    <option value="Accountant">Accountant</option>
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Status
                    </label>
                    {isEditingSelf && (
                      <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                        (Active)
                      </span>
                    )}
                  </div>
                  <select
                    value={formData.status}
                    disabled={isEditingSelf}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className={`input text-sm ${
                      isEditingSelf
                        ? "cursor-not-allowed bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 opacity-80"
                        : ""
                    }`}
                    title={isEditingSelf ? "You cannot block or deactivate your own account" : "Select user status"}
                  >
                    <option value="active">Active</option>
                    <option value="deactive">Deactive / Blocked</option>
                  </select>
                </div>
              </div>

              <RolePageAccessPreview
                role={formData.role}
                status={formData.status}
                allowedPages={formData.allowed_pages}
                onTogglePage={handleToggleAllowedPage}
                onSelectAll={() => setFormData((prev) => ({ ...prev, allowed_pages: [...ALL_SHARED_PAGE_KEYS] }))}
                onClearAll={() => setFormData((prev) => ({ ...prev, allowed_pages: [] }))}
              />

              <div className="mt-6 flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="btn-primary"
                >
                  {modalLoading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ====================================================================
          3. RESET PASSWORD MODAL
      ==================================================================== */}
      {showResetModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowResetModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
                  <KeyRound size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100">Reset Password</h3>
                  <p className="text-xs text-slate-400">
                    For {selectedUser?.name} {isEditingSelf && <span className="font-semibold text-brand-600 dark:text-brand-400">(Your Account)</span>}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="icon-btn text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                onClick={() => setShowResetModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            {modalError && (
              <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle size={16} className="shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleConfirmReset} autoComplete="off" className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  New Password *
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={resetPasswordData.newPassword}
                    onChange={(e) =>
                      setResetPasswordData({ ...resetPasswordData, newPassword: e.target.value })
                    }
                    placeholder="Min. 4 characters"
                    className="input text-sm pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Confirm Password *
                </label>
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={resetPasswordData.confirmPassword}
                  onChange={(e) =>
                    setResetPasswordData({ ...resetPasswordData, confirmPassword: e.target.value })
                  }
                  placeholder="Repeat new password"
                  className="input text-sm"
                />
              </div>

              <div className="mt-6 flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowResetModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="btn-primary"
                >
                  {modalLoading ? "Resetting..." : "Reset Password"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* ====================================================================
          4. BLOCK / UNBLOCK CONFIRMATION MODAL
      ==================================================================== */}
      {showBlockModal && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm animate-fadeIn"
          onMouseDown={() => setShowBlockModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900 animate-scaleUp"
            onMouseDown={(e) => e.stopPropagation()}
          >
            {selectedUser?.status === "blocked" ? (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
                <CheckCircle2 size={24} />
              </div>
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <Ban size={24} />
              </div>
            )}

            <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-slate-100">
              {selectedUser?.status === "blocked" ? "Unblock User Account" : "Block User Account"}
            </h3>

            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              {selectedUser?.status === "blocked"
                ? `Are you sure you want to unblock "${selectedUser?.name}"? They will regain access to sign in to the portal.`
                : `Are you sure you want to block "${selectedUser?.name}"? They will immediately be denied access and will not be able to log in.`}
            </p>

            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                className="btn"
                onClick={() => setShowBlockModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={modalLoading}
                onClick={handleConfirmBlock}
                className={
                  selectedUser?.status === "blocked"
                    ? "btn-primary"
                    : "btn bg-rose-600 text-white hover:bg-rose-700"
                }
              >
                {modalLoading
                  ? "Processing..."
                  : selectedUser?.status === "blocked"
                  ? "Yes, Unblock"
                  : "Yes, Block Account"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

