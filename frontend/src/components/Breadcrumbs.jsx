import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight, House } from "lucide-react";
import geoService from "../services/geoService";

export default function Breadcrumbs() {
  const { pathname, search } = useLocation();
  const cleanPath = pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
  const searchParams = new URLSearchParams(search);
  const countryId = searchParams.get("country_id");
  const stateId = searchParams.get("state_id");
  const cityId = searchParams.get("city_id");

  const [geoLabels, setGeoLabels] = useState({ country: "", state: "", city: "" });

  useEffect(() => {
    if (!cleanPath.startsWith("/geo-map")) return;
    let active = true;
    const loadGeoLabels = async () => {
      try {
        const [cRes, sRes, ciRes] = await Promise.all([
          countryId && countryId !== "all" ? geoService.getCountryById(countryId) : Promise.resolve(null),
          stateId && stateId !== "all" ? geoService.getStateById(stateId) : Promise.resolve(null),
          cityId && cityId !== "all" ? geoService.getCityById(cityId) : Promise.resolve(null),
        ]);
        if (!active) return;
        setGeoLabels({
          country: cRes?.data?.name || "",
          state: sRes?.data?.name || "",
          city: ciRes?.data?.name || "",
        });
      } catch {
        if (active) setGeoLabels({ country: "", state: "", city: "" });
      }
    };
    loadGeoLabels();
    return () => {
      active = false;
    };
  }, [cleanPath, countryId, stateId, cityId]);

  // On the main Dashboard or login, no breadcrumb is needed
  if (pathname === "/" || pathname === "/dashboard" || pathname === "/login") {
    return null;
  }

  // Normalize pathname: remove trailing slash if not root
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
  } else if (cleanPath === "/item-types/add") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Item Types", to: "/item-types" },
      { label: "Add Item Type" },
    ];
  } else if (cleanPath.startsWith("/item-types/edit")) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Item Types", to: "/item-types" },
      { label: "Edit Item Type" },
    ];
  } else if (cleanPath === "/item-types") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Item Types" },
    ];
  } else if (cleanPath === "/locations/add") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Locations", to: "/locations" },
      { label: "Add Location" },
    ];
  } else if (cleanPath.startsWith("/locations/edit")) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Locations", to: "/locations" },
      { label: "Edit Location" },
    ];
  } else if (cleanPath === "/locations") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Locations" },
    ];
  } else if (cleanPath === "/location-types/add") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Locations", to: "/locations" },
      { label: "Location Types", to: "/location-types" },
      { label: "Add Location Type" },
    ];
  } else if (cleanPath.startsWith("/location-types/edit")) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Locations", to: "/locations" },
      { label: "Location Types", to: "/location-types" },
      { label: "Edit Location Type" },
    ];
  } else if (cleanPath === "/location-types") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Locations", to: "/locations" },
      { label: "Location Types" },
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
  } else if (cleanPath === "/users/add") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Users", to: "/users" },
      { label: "Add User" },
    ];
  } else if (cleanPath.startsWith("/users/edit")) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Users", to: "/users" },
      { label: "Edit User" },
    ];
  } else if (cleanPath === "/users") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "User Management" },
    ];
  } else if (cleanPath === "/jobs/add") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Jobs", to: "/jobs" },
      { label: "Add Job" },
    ];
  } else if (cleanPath.startsWith("/jobs/edit")) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Jobs", to: "/jobs" },
      { label: "Edit Job" },
    ];
  } else if (cleanPath === "/jobs") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Jobs" },
    ];
  } else if (cleanPath === "/candidates/add") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Candidates", to: "/candidates" },
      { label: "Add Candidate" },
    ];
  } else if (cleanPath.startsWith("/candidates/edit")) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Candidates", to: "/candidates" },
      { label: "Edit Candidate" },
    ];
  } else if (cleanPath === "/candidates") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Candidates" },
    ];
  } else if (cleanPath === "/contact-forms/add") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Contact Forms", to: "/contact-forms" },
      { label: "Add Contact" },
    ];
  } else if (cleanPath.startsWith("/contact-forms/edit")) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Contact Forms", to: "/contact-forms" },
      { label: "Edit Contact" },
    ];
  } else if (cleanPath === "/contact-forms") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Contact Forms" },
    ];
  } else if (cleanPath === "/investors/add") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Investors", to: "/investors" },
      { label: "Add Investor" },
    ];
  } else if (cleanPath.startsWith("/investors/edit")) {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Investors", to: "/investors" },
      { label: "Edit Investor" },
    ];
  } else if (cleanPath === "/investors") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Investors" },
    ];
  } else if (cleanPath === "/geo-map") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Countries" },
    ];
  } else if (cleanPath === "/geo-map/states") {
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Countries", to: "/geo-map" },
      ...(geoLabels.country ? [{ label: geoLabels.country, to: `/geo-map/states?country_id=${countryId}` }] : []),
      { label: "States" },
    ];
  } else if (cleanPath === "/geo-map/cities") {
    const statesUrl = countryId && countryId !== "all" ? `/geo-map/states?country_id=${countryId}` : "/geo-map/states";
    crumbs = [
      { label: "Dashboard", to: "/dashboard" },
      { label: "Countries", to: "/geo-map" },
      ...(geoLabels.country ? [{ label: geoLabels.country, to: statesUrl }] : []),
      { label: geoLabels.state ? `States (${geoLabels.state})` : "States", to: statesUrl },
      { label: geoLabels.city ? `Cities (${geoLabels.city})` : "Cities" },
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
