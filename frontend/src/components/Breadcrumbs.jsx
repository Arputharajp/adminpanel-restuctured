import React from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight, House } from "lucide-react";

export default function Breadcrumbs() {
  const { pathname, search } = useLocation();

  // On the main Dashboard or login, no breadcrumb is needed
  if (pathname === "/" || pathname === "/dashboard" || pathname === "/login") {
    return null;
  }

  // Normalize pathname: remove trailing slash if not root
  const cleanPath = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const searchParams = new URLSearchParams(search);
  const tabParam = searchParams.get("tab");
  const hasEditParam = searchParams.has("id") || searchParams.has("edit");

  let crumbs = [];

  // 1. Dynamic route matching
  if (
    cleanPath === "/categories" ||
    cleanPath === "/category" ||
    (cleanPath === "/products" && tabParam === "categories")
  ) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Products", to: "/products" },
      { label: "Categories" },
    ];
  } else if (cleanPath === "/products") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Products" },
    ];
  } else if (
    cleanPath === "/product-gallery" ||
    cleanPath === "/gallery" ||
    cleanPath === "/products/gallery"
  ) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Products", to: "/products" },
      { label: "Product Gallery" },
    ];
  } else if (
    cleanPath.startsWith("/product/edit") ||
    cleanPath.startsWith("/products/edit") ||
    cleanPath.startsWith("/editproduct") ||
    (cleanPath === "/addproduct" && hasEditParam)
  ) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Products", to: "/products" },
      { label: "Edit Product" },
    ];
  } else if (cleanPath === "/addproduct" || cleanPath === "/product/add" || cleanPath === "/products/add") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Products", to: "/products" },
      { label: "Add Product" },
    ];
  } else if (
    cleanPath === "/company/add" ||
    cleanPath === "/companies/add" ||
    cleanPath === "/addcompany"
  ) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Companies", to: "/company" },
      { label: "Add Company" },
    ];
  } else if (
    cleanPath.startsWith("/company/edit") ||
    cleanPath.startsWith("/companies/edit") ||
    cleanPath.startsWith("/editcompany")
  ) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Companies", to: "/company" },
      { label: "Edit Company" },
    ];
  } else if (cleanPath === "/company" || cleanPath === "/companies") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Companies" },
    ];
  } else if (
    cleanPath === "/vouchers/add" ||
    cleanPath === "/voucher/add" ||
    cleanPath === "/addvoucher" ||
    cleanPath === "/entries/add"
  ) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Vouchers", to: "/vouchers" },
      { label: "New Voucher" },
    ];
  } else if (
    cleanPath.startsWith("/vouchers/edit") ||
    cleanPath.startsWith("/voucher/edit") ||
    cleanPath.startsWith("/editvoucher") ||
    cleanPath.startsWith("/entries/edit")
  ) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Vouchers", to: "/vouchers" },
      { label: "Edit Voucher" },
    ];
  } else if (
    cleanPath === "/reports" ||
    cleanPath === "/report" ||
    cleanPath === "/voucher-reports" ||
    cleanPath === "/voucher/reports"
  ) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Vouchers", to: "/vouchers" },
      { label: "Voucher Reports" },
    ];
  } else if (
    cleanPath === "/financial-year-report" ||
    cleanPath === "/financialyearreport" ||
    cleanPath === "/voucher-fy-report" ||
    cleanPath === "/voucher/fy-report"
  ) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Vouchers", to: "/vouchers" },
      { label: "Financial Year Report" },
    ];
  } else if (cleanPath === "/vouchers" || cleanPath === "/voucher" || cleanPath === "/entries") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Vouchers" },
    ];
  } else if (cleanPath === "/voucher-heads" || cleanPath === "/voucherheads") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Voucher Heads" },
    ];
  } else if (cleanPath === "/finance-year" || cleanPath === "/financeYear") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Financial Year" },
    ];
  } else if (cleanPath === "/inventory") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Inventory & Warehouses" },
    ];
  } else if (cleanPath === "/customers" || cleanPath === "/management/customers") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Customers" },
    ];
  } else if (cleanPath === "/payments" || cleanPath === "/management/payments") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Payments" },
    ];
  } else if (cleanPath === "/documents/add" || cleanPath === "/document/add" || cleanPath === "/adddocument") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Documents", to: "/documents" },
      { label: "New Document" },
    ];
  } else if (cleanPath.startsWith("/documents/edit") || cleanPath.startsWith("/document/edit")) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Documents", to: "/documents" },
      { label: "Edit Document" },
    ];
  } else if (cleanPath === "/documents" || cleanPath === "/document") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Documents" },
    ];
  } else if (cleanPath === "/users") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "User Management" },
    ];
  } else if (cleanPath === "/notifications" || cleanPath === "/account/notifications") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Notifications" },
    ];
  } else {
    // Intelligent fallback from path segment
    const segment = cleanPath.split("/").filter(Boolean).pop() || "Page";
    const formatted = segment
      .replace(/[-_]/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: formatted },
    ];
  }

  return (
    <nav aria-label="Breadcrumb" className="mb-3 flex min-w-0 items-center">
      <ol className="flex min-w-0 flex-wrap items-center gap-1.5 text-sm">
        {crumbs.map((crumb, index) => {
          const isCurrent = index === crumbs.length - 1;
          return (
            <li key={`${crumb.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
              {index > 0 && <ChevronRight size={15} className="shrink-0 text-slate-400" aria-hidden="true" />}
              {crumb.to && !isCurrent ? (
                <Link
                  to={crumb.to}
                  className="inline-flex items-center gap-1.5 rounded text-slate-500 transition hover:text-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-slate-400 dark:hover:text-emerald-400"
                >
                  {index === 0 && <House size={14} aria-hidden="true" />}
                  <span>{crumb.label}</span>
                </Link>
              ) : (
                <span aria-current="page" className="truncate font-semibold text-emerald-700 dark:text-emerald-400">
                  {crumb.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
