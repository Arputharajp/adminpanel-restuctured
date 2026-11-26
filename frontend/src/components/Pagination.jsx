/**
 * ============================================================================
 * UNIFIED PAGINATION COMPONENT (frontend/src/components/Pagination.jsx)
 * ============================================================================
 * 
 * Reusable, accessible, responsive pagination control used across all tables:
 *   - Products
 *   - Customers
 *   - Payments
 *   - Inventory & Stock Movements
 *   - Dashboard Reports
 * 
 * Features:
 *   - Clean "Showing X to Y of Z" status text
 *   - Selectable rows per page dropdown
 *   - Smart numbered page navigation with ellipsis windowing
 *   - Previous and Next navigation controls
 *   - Full dark mode & light mode support
 * ============================================================================
 */

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({
  currentPage = 1,
  totalItems = 0,
  pageSize = 10,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 25, 50, 100],
  itemLabel = "items",
  className = "",
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, totalItems);

  // Generate page numbers with smart ellipsis windowing
  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages = [];
    const showLeftEllipsis = safePage > 4;
    const showRightEllipsis = safePage < totalPages - 3;

    pages.push(1);

    if (showLeftEllipsis) {
      pages.push("ellipsis-left");
    }

    let start = Math.max(2, safePage - 1);
    let end = Math.min(totalPages - 1, safePage + 1);

    if (safePage <= 3) {
      start = 2;
      end = 4;
    } else if (safePage >= totalPages - 2) {
      start = totalPages - 3;
      end = totalPages - 1;
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    if (showRightEllipsis) {
      pages.push("ellipsis-right");
    }

    pages.push(totalPages);
    return pages;
  };

  const pageNumbers = getPageNumbers();

  return (
    <div
      className={`flex flex-col gap-3 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between ${className}`}
    >
      {/* Left side: Item range info and page size selector */}
      <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-400">
        <span>
          Showing <strong className="text-slate-800 dark:text-slate-200">{startItem}</strong> to{" "}
          <strong className="text-slate-800 dark:text-slate-200">{endItem}</strong> of{" "}
          <strong className="text-slate-800 dark:text-slate-200">{totalItems}</strong> {itemLabel}
        </span>

        {onPageSizeChange && pageSizeOptions?.length > 0 && (
          <div className="flex items-center gap-1.5 border-l border-slate-200 pl-3 dark:border-slate-800">
            <span className="hidden sm:inline">Rows per page:</span>
            <select
              aria-label={`Number of ${itemLabel} per page`}
              value={pageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                if (onPageChange) onPageChange(1);
              }}
              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 shadow-sm transition hover:border-slate-300 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right side: Navigation buttons */}
      <nav
        aria-label="Table pagination navigation"
        className="flex items-center justify-end gap-1"
      >
        {/* Previous Page Button */}
        <button
          type="button"
          onClick={() => onPageChange && onPageChange(safePage - 1)}
          disabled={safePage <= 1}
          aria-label="Previous page"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ChevronLeft size={14} />
          <span className="hidden sm:inline">Prev</span>
        </button>

        {/* Page Number Pills */}
        <div className="flex items-center gap-1">
          {pageNumbers.map((page, idx) => {
            if (typeof page === "string") {
              return (
                <span
                  key={`${page}-${idx}`}
                  className="px-1.5 text-slate-400 dark:text-slate-600 select-none"
                  aria-hidden="true"
                >
                  …
                </span>
              );
            }

            const isActive = safePage === page;
            return (
              <button
                key={page}
                type="button"
                onClick={() => onPageChange && onPageChange(page)}
                aria-current={isActive ? "page" : undefined}
                aria-label={`Go to page ${page}`}
                className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg px-2 text-xs font-semibold transition ${
                  isActive
                    ? "bg-brand-600 text-white shadow-sm hover:bg-brand-700 dark:bg-brand-500 dark:hover:bg-brand-600"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                }`}
              >
                {page}
              </button>
            );
          })}
        </div>

        {/* Next Page Button */}
        <button
          type="button"
          onClick={() => onPageChange && onPageChange(safePage + 1)}
          disabled={safePage >= totalPages}
          aria-label="Next page"
          className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight size={14} />
        </button>
      </nav>
    </div>
  );
}

