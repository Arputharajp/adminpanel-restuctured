
import React, { useState, useEffect } from "react";
import { NavLink } from "react-router-dom";
import {
    LayoutDashboard,
    Package,
    Warehouse,
    Users,
    CreditCard,
    UserCog,
    CalendarRange,
    Building2,
    Receipt,
    Tag,
    FileSpreadsheet,
    Images,
    FileText,
    Globe,
    Briefcase,
    UserCheck,
    Mail,
    TrendingUp,
    Layers,
    MapPin,
} from "lucide-react";

import logo from "../assets/img/herbs-green-logo.jpg";
import authService from "../services/authService";

const Sidebar = ({ open, onClose }) => {
    const [user, setUser] = useState(() => authService.getCurrentUser() || {});

    useEffect(() => {
        const handleUpdate = () => {
            setUser(authService.getCurrentUser() || {});
        };
        window.addEventListener("user-profile-updated", handleUpdate);
        return () => window.removeEventListener("user-profile-updated", handleUpdate);
    }, []);

    const isAdmin = (user.role || "").toLowerCase() === "admin";
    const linkClass = ({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${isActive
            ? "bg-emerald-50 font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
            : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        }`;

    return (
        <>
            {/* Mobile Overlay */}
            {open && (
                <div
                    onClick={() => onClose?.()}
                    className="fixed inset-0 z-40 bg-black/40 md:hidden"
                />
            )}

            {/* Sidebar */}
            <aside
                className={`fixed left-0 top-0 z-50 flex h-screen w-64 flex-col
                    border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900
                    transition-transform duration-300
                    ${open ? "translate-x-0" : "-translate-x-full"}`}
            >
                {/* Logo */}
                <div className="flex shrink-0 flex-col items-center justify-center border-b border-slate-200 dark:border-slate-800 px-3 py-4">
                    <img
                        src={logo}
                        alt="Herbs Green Logo"
                        className="h-48 w-48 shrink-0 object-cover scale-105 rounded-full shadow-md bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700"
                    />
                    <div className="mt-2 flex flex-col items-center text-center">
                        <span className="font-bold text-lg tracking-tight text-slate-800 dark:text-slate-100 leading-tight">Herbs Green</span>
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Admin Panel</span>
                    </div>
                </div>

                {/* Navigation */}
                <nav className="flex-1 space-y-2 overflow-y-auto p-3">
                    {/* Dashboard */}
                    {authService.canAccessPage("dashboard") && (
                    <NavLink
                        to="/dashboard"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <LayoutDashboard size={18} />
                        <span>Dashboard</span>
                    </NavLink>
                    )}

                    {/* Products - Opens Product Table */}
                    {authService.canAccessPage("products") && (
                    <NavLink
                        to="/products"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <Package size={18} />
                        <span>Products</span>
                    </NavLink>
                    )}

                    {/* Categories - Category Management */}
                    {authService.canAccessPage("categories") && (
                    <NavLink
                        to="/categories"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <Tag size={18} />
                        <span>Categories</span>
                    </NavLink>
                    )}

                    {/* Item Types */}
                    {authService.canAccessPage("item-types") && (
                    <NavLink
                        to="/item-types"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <Layers size={18} />
                        <span>Item Types</span>
                    </NavLink>
                    )}

                    {/* Locations & Location Types */}
                    {authService.canAccessPage("locations") && (
                    <NavLink
                        to="/locations"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <MapPin size={18} />
                        <span>Locations</span>
                    </NavLink>
                    )}

                    {/* Product Gallery - Showcase product images and video */}
                    {authService.canAccessPage("product-gallery") && (
                    <NavLink
                        to="/product-gallery"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <Images size={18} />
                        <span>Product Gallery</span>
                    </NavLink>
                    )}

                    {/* Inventory & Warehouses */}
                    {authService.canAccessPage("inventory") && (
                    <NavLink
                        to="/inventory"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <Warehouse size={18} />
                        <span>Inventory &amp; Warehouses</span>
                    </NavLink>
                    )}

                    {/* Business section */}
                    {["customers", "payments", "vouchers", "documents", "reports", "financial-year-report", "jobs", "candidates", "contact-forms", "investors"].some((k) => authService.canAccessPage(k)) && (
                    <div className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                        Business
                    </div>
                    )}

                    {authService.canAccessPage("customers") && (
                    <NavLink
                        to="/customers"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <Users size={18} />
                        <span>Customers</span>
                    </NavLink>
                    )}

                    {authService.canAccessPage("payments") && (
                    <NavLink
                        to="/payments"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <CreditCard size={18} />
                        <span>Payments</span>
                    </NavLink>
                    )}

                    {/* Voucher - Accessible to both Accountant and Admin */}
                    {authService.canAccessPage("vouchers") && (
                    <NavLink
                        to="/vouchers"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <Receipt size={18} />
                        <span>Voucher</span>
                    </NavLink>
                    )}

                    {/* Document - Sale, Purchase, Delivery Challan */}
                    {authService.canAccessPage("documents") && (
                    <NavLink
                        to="/documents"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <FileText size={18} />
                        <span>Document</span>
                    </NavLink>
                    )}

                    {/* Reports - Accounting and Statement Generation */}
                    {authService.canAccessPage("reports") && (
                    <NavLink
                        to="/reports"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <FileSpreadsheet size={18} />
                        <span>Reports</span>
                    </NavLink>
                    )}

                    {/* Financial Year Report */}
                    {authService.canAccessPage("financial-year-report") && (
                    <NavLink
                        to="/financial-year-report"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <CalendarRange size={18} />
                        <span>FY Report</span>
                    </NavLink>
                    )}

                    {/* Jobs & Company Postings */}
                    {authService.canAccessPage("jobs") && (
                    <NavLink
                        to="/jobs"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <Briefcase size={18} />
                        <span>Jobs</span>
                    </NavLink>
                    )}

                    {/* Candidates */}
                    {authService.canAccessPage("candidates") && (
                    <NavLink
                        to="/candidates"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <UserCheck size={18} />
                        <span>Candidates</span>
                    </NavLink>
                    )}

                    {/* Contact Forms */}
                    {authService.canAccessPage("contact-forms") && (
                    <NavLink
                        to="/contact-forms"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <Mail size={18} />
                        <span>Contact Forms</span>
                    </NavLink>
                    )}

                    {/* Investors */}
                    {authService.canAccessPage("investors") && (
                    <NavLink
                        to="/investors"
                        className={linkClass}
                        onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                    >
                        <TrendingUp size={18} />
                        <span>Investors</span>
                    </NavLink>
                    )}

                    {/* Admin section - Visible strictly to Admin role */}
                    {isAdmin && (
                        <>
                            <div className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                Administration
                            </div>

                            <NavLink
                                to="/websites"
                                className={linkClass}
                                onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                            >
                                <Globe size={18} />
                                <span>Websites</span>
                            </NavLink>

                            <NavLink
                                to="/users"
                                className={linkClass}
                                onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                            >
                                <UserCog size={18} />
                                <span>Users</span>
                            </NavLink>

                            <NavLink
                                to="/finance-year"
                                className={linkClass}
                                onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                            >
                                <CalendarRange size={18} />
                                <span>Financial Year</span>
                            </NavLink>

                            <NavLink
                                to="/company"
                                className={linkClass}
                                onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                            >
                                <Building2 size={18} />
                                <span>Company</span>
                            </NavLink>

                            <NavLink
                                to="/voucher-heads"
                                className={linkClass}
                                onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) onClose?.(); }}
                            >
                                <Tag size={18} />
                                <span>Voucher Heads</span>
                            </NavLink>
                        </>
                    )}
                </nav>
            </aside>
        </>
    );
};

export default Sidebar;
