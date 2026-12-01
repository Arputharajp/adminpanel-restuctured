import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  UserPlus,
  Pencil,
  Save,
  Eye,
  EyeOff,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

import userService from "../services/userService";
import authService from "../services/authService";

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

export default function UserForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isEdit = Boolean(id);

  const [currentUser, setCurrentUser] = useState(() => authService.getCurrentUser() || {});
  const [selectedUser, setSelectedUser] = useState(location.state?.user || null);
  const [loadingUser, setLoadingUser] = useState(isEdit && !location.state?.user);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [formData, setFormData] = useState(() => {
    const u = location.state?.user;
    if (isEdit && u) {
      return {
        name: u.name || "",
        email: u.email || "",
        mobile: u.mobile && u.mobile !== "-" ? u.mobile : "",
        password: "",
        role: (u.role || "").toLowerCase() === "admin" ? "admin" : "Accountant",
        status: (u.status || "").toLowerCase() === "inactive" ? "inactive" : "active",
        allowed_pages: parseAllowedPages(u.allowed_pages),
      };
    }
    return {
      name: "",
      email: "",
      mobile: "",
      password: "",
      role: "Accountant",
      status: "active",
      allowed_pages: [...ALL_SHARED_PAGE_KEYS],
    };
  });

  useEffect(() => {
    if (!isEdit || selectedUser) return;
    let active = true;
    const loadUser = async () => {
      setLoadingUser(true);
      setError("");
      try {
        const res = await userService.getUsers({ all: true });
        if (!active) return;
        const list = res?.users || [];
        const found = list.find((u) => String(u.id) === String(id));
        if (!found) {
          setError("User not found.");
        } else {
          setSelectedUser(found);
          setFormData({
            name: found.name || "",
            email: found.email || "",
            mobile: found.mobile && found.mobile !== "-" ? found.mobile : "",
            password: "",
            role: (found.role || "").toLowerCase() === "admin" ? "admin" : "Accountant",
            status: (found.status || "").toLowerCase() === "inactive" ? "inactive" : "active",
            allowed_pages: parseAllowedPages(found.allowed_pages),
          });
        }
      } catch (err) {
        if (active) {
          setError(err?.response?.data?.message || "Failed to load user details.");
        }
      } finally {
        if (active) setLoadingUser(false);
      }
    };
    loadUser();
    return () => {
      active = false;
    };
  }, [id, isEdit, selectedUser]);

  const isEditingSelf = Boolean(
    isEdit &&
      selectedUser &&
      (authService.isSelf(selectedUser) ||
        Number(selectedUser.id) === Number(currentUser.id) ||
        (selectedUser.email &&
          currentUser.email &&
          selectedUser.email.toLowerCase() === currentUser.email.toLowerCase()))
  );

  const isAdminRole = String(formData.role || "").toLowerCase() === "admin";
  const isInactive = String(formData.status || "").toLowerCase() !== "active";
  const selectedSet = new Set(
    Array.isArray(formData.allowed_pages) ? formData.allowed_pages : ALL_SHARED_PAGE_KEYS
  );

  const handleTogglePage = (pageKey) => {
    setFormData((prev) => {
      const current = Array.isArray(prev.allowed_pages)
        ? prev.allowed_pages
        : [...ALL_SHARED_PAGE_KEYS];
      const next = current.includes(pageKey)
        ? current.filter((k) => k !== pageKey)
        : [...current, pageKey];
      return { ...prev, allowed_pages: next };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!formData.name.trim() || !formData.email.trim()) {
      setError("Name and email address are required.");
      return;
    }

    if (!isEdit) {
      if (!formData.password.trim()) {
        setError("Password is required.");
        return;
      }
      if (formData.password.length < 4) {
        setError("Password must be at least 4 characters long.");
        return;
      }
    }

    if (
      isEditingSelf &&
      formData.role &&
      formData.role.toLowerCase() !== (selectedUser?.role || "").toLowerCase()
    ) {
      setError("You cannot change your own role.");
      return;
    }

    setSaving(true);
    try {
      if (isEdit) {
        const effectiveRole = isEditingSelf
          ? selectedUser?.role || "admin"
          : formData.role;
        const payload = {
          name: formData.name.trim(),
          email: formData.email.trim(),
          mobile: formData.mobile,
          role: effectiveRole,
          status: isEditingSelf ? selectedUser?.status || "active" : formData.status,
          allowed_pages:
            String(effectiveRole).toLowerCase() === "admin"
              ? null
              : Array.isArray(formData.allowed_pages)
                ? formData.allowed_pages
                : [...ALL_SHARED_PAGE_KEYS],
        };
        const res = await userService.editUser(id, payload);
        if (res?.success) {
          if (isEditingSelf && res?.user) {
            authService.setCurrentUser(res.user);
            setCurrentUser(res.user);
          }
          navigate("/users");
        } else {
          setError(res?.message || "Failed to update user.");
        }
      } else {
        const payload = {
          name: formData.name.trim(),
          email: formData.email.trim(),
          mobile: formData.mobile,
          password: formData.password,
          role: formData.role,
          status: formData.status,
          allowed_pages:
            String(formData.role).toLowerCase() === "admin"
              ? null
              : Array.isArray(formData.allowed_pages)
                ? formData.allowed_pages
                : [...ALL_SHARED_PAGE_KEYS],
        };
        const res = await userService.addUser(payload);
        if (res?.success) {
          navigate("/users");
        } else {
          setError(res?.message || "Failed to create user.");
        }
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to save user.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/users")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Back to Users"
          >
            <ArrowLeft size={18} />
          </button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
              {isEdit ? `Edit User Details${id ? ` (ID #${id})` : ""}` : "Add New User"}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEdit
                ? "Update user profile, role, account status, and page access permissions"
                : "Create a new administrator or accountant account and configure page access"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate("/users")}
          className="btn self-start sm:self-auto"
        >
          Cancel
        </button>
      </div>

      {loadingUser ? (
        <div className="card flex items-center justify-center py-16 text-sm text-slate-500 gap-2">
          <RefreshCw size={16} className="animate-spin text-emerald-600" />
          <span>Loading user details...</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} autoComplete="off" className="card space-y-5">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Full Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Arjun Kumar"
                className="input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Email Address <span className="text-rose-500">*</span>
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="user@herbsgreen.com"
                className="input text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Mobile Number
              </label>
              <input
                type="text"
                value={formData.mobile}
                onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                placeholder="+91 98765 43210"
                className="input text-sm"
              />
            </div>

            {!isEdit && (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                  Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder="Minimum 4 characters"
                    className="input text-sm pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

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
              >
                <option value="active">Active</option>
                <option value="inactive">Deactive / Blocked</option>
              </select>
            </div>
          </div>

          {/* Page Access Permissions */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700/80 dark:bg-slate-800/40">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                Accessible Pages (
                {isAdminRole
                  ? "Admin — Full Access"
                  : `Accountant — ${selectedSet.size}/${SHARED_ACCESS_PAGES.length} Selected`}
                )
              </span>
              <div className="flex items-center gap-2">
                {!isAdminRole && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({
                          ...prev,
                          allowed_pages: [...ALL_SHARED_PAGE_KEYS],
                        }))
                      }
                      className="text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300 dark:text-slate-600">|</span>
                    <button
                      type="button"
                      onClick={() =>
                        setFormData((prev) => ({ ...prev, allowed_pages: [] }))
                      }
                      className="text-xs font-semibold text-slate-500 hover:underline dark:text-slate-400"
                    >
                      Clear
                    </button>
                  </>
                )}
                {isInactive && (
                  <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                    Account Blocked (Login Disabled)
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {SHARED_ACCESS_PAGES.map((page) => {
                const checked = isAdminRole || selectedSet.has(page.key);
                if (isAdminRole) {
                  return (
                    <span
                      key={page.key}
                      className="inline-flex items-center rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 border border-emerald-200/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50"
                    >
                      {page.label}
                    </span>
                  );
                }
                return (
                  <label
                    key={page.key}
                    className={`inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium border cursor-pointer select-none transition ${
                      checked
                        ? "bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-700"
                        : "bg-white text-slate-500 border-slate-200 hover:border-slate-300 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-700"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleTogglePage(page.key)}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                    />
                    <span>{page.label}</span>
                  </label>
                );
              })}

              {ADMIN_ONLY_PAGES.map((page) => (
                <span
                  key={page}
                  className={`inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-medium border ${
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

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => navigate("/users")}
              className="btn"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary inline-flex items-center gap-2"
            >
              {isEdit ? <Save size={15} /> : <UserPlus size={15} />}
              <span>
                {saving
                  ? isEdit
                    ? "Saving..."
                    : "Creating..."
                  : isEdit
                    ? "Save Changes"
                    : "Create User"}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
