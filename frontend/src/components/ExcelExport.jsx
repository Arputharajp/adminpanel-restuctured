import { useState } from "react";
import * as XLSX from "xlsx";

const ExcelExport = ({
    fetchData,
    data: directData,
    columns = [],
    type = "Export",
    fileName: customFileName,
    filterSummary,
    groupTotalBy,
    className,
    style,
}) => {
    const [loading, setLoading] = useState(false);
    const [printing, setPrinting] = useState(false);

    const isPercentageColumn = (column) => {
        const headerText = String(column?.header || column?.label || column?.name || "").toLowerCase();
        const keyText = String(column?.key || (typeof column?.accessor === "string" ? column.accessor : "") || "").toLowerCase();
        return headerText.includes("%") || headerText.includes("percent") || keyText.includes("percent");
    };

    const isCurrencyAmountColumn = (headerText, column) => {
        if (isPercentageColumn(column)) return false;
        const h = String(headerText || "").toLowerCase();
        if (
            h === "s.no" ||
            h === "sno" ||
            h.includes("rate") ||
            h.includes("qty") ||
            h.includes("quantity") ||
            h.includes("count") ||
            h.includes("date") ||
            h.includes("id") ||
            h.includes("no") ||
            h.includes("phone") ||
            h.includes("mobile") ||
            h.includes("code") ||
            h.includes("status") ||
            h.includes("year")
        ) {
            return false;
        }
        return (
            h.includes("total") ||
            h.includes("amount") ||
            h.includes("subtotal") ||
            h.includes("tax") ||
            h.includes("gst") ||
            h.includes("discount") ||
            h.includes("paid") ||
            h.includes("balance") ||
            h.includes("price") ||
            h.includes("inr") ||
            h.includes("equiv") ||
            h.includes("debit") ||
            h.includes("credit") ||
            h.includes("salary") ||
            h.includes("fee") ||
            h.includes("cost") ||
            h.includes("revenue") ||
            h.includes("₹")
        );
    };

    const getCurrencyFormatForCode = (currencyCode = "INR") => {
        const code = String(currencyCode || "INR").trim().toUpperCase();
        const isINR = !code || code === "INR" || code === "RS" || code === "₹";
        return {
            isINR,
            excelNumFmt: isINR ? "#,##,##0.00" : "#,##0.00",
            locale: isINR ? "en-IN" : "en-US"
        };
    };

    const resolveRowCurrency = (rawRow, rowCells, headers, headerText) => {
        const h = String(headerText || "").toLowerCase();
        if (h.includes("inr") || h.includes("₹")) {
            return "INR";
        }
        if (rawRow && rawRow.currency) {
            return String(rawRow.currency).trim().toUpperCase();
        }
        const currColIdx = headers.findIndex((hdr) => String(hdr || "").trim().toLowerCase() === "currency");
        if (currColIdx >= 0 && rowCells && rowCells[currColIdx] && rowCells[currColIdx] !== "-") {
            return String(rowCells[currColIdx]).trim().toUpperCase();
        }
        return "INR";
    };

    const formatCurrencyNumber = (value, currencyCode = "INR") => {
        const num = typeof value === "number" ? value : Number(value);
        if (!Number.isFinite(num)) return value;
        const { locale } = getCurrencyFormatForCode(currencyCode);
        return new Intl.NumberFormat(locale, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(num);
    };

    const prepareReportData = async () => {
        let data = null;

        if (typeof fetchData === "function") {
            try {
                const res = await fetchData();
                if (Array.isArray(res)) {
                    data = res;
                } else if (res && Array.isArray(res.data)) {
                    data = res.data;
                } else if (res && Array.isArray(res.users)) {
                    data = res.users;
                } else if (res && Array.isArray(res.companies)) {
                    data = res.companies;
                } else if (res && Array.isArray(res.financeYears)) {
                    data = res.financeYears;
                } else if (res && Array.isArray(res.voucherHeads)) {
                    data = res.voucherHeads;
                } else if (res && Array.isArray(res.products)) {
                    data = res.products;
                } else if (res && Array.isArray(res.items)) {
                    data = res.items;
                } else if (res && Array.isArray(res.documents)) {
                    data = res.documents;
                }
            } catch (fetchErr) {
                console.warn("ExcelExport: fetchData error, falling back to data prop:", fetchErr);
            }
        }

        if (!Array.isArray(data) || data.length === 0) {
            if (Array.isArray(directData) && directData.length > 0) {
                data = directData;
            }
        }

        if (!data || data.length === 0) {
            return null;
        }

        const formatHeader = (val) => {
            if (!val) return "";
            const str = String(val).trim();
            const clean = str.replace(/[_-]+/g, " ");
            const spaced = clean.includes(" ")
                ? clean
                : clean.replace(/([a-z])([A-Z])/g, "$1 $2");

            return spaced
                .split(" ")
                .filter(Boolean)
                .map((word) => {
                    if (word.length > 1 && word === word.toUpperCase()) {
                        return word;
                    }
                    return word.charAt(0).toUpperCase() + word.slice(1);
                })
                .join(" ");
        };

        const headers = columns.map((column) => {
            const rawHeader =
                column.header ||
                column.label ||
                column.name ||
                column.key ||
                column.accessor;
            return formatHeader(rawHeader);
        });

        const rows = data.map((row, rowIndex) =>
            columns.map((column) => {
                let value;
                if (typeof column.accessor === "function") {
                    value = column.accessor(row, rowIndex, data);
                } else if (typeof column.selector === "function") {
                    value = column.selector(row, rowIndex, data);
                } else if (column.key !== undefined) {
                    value = row[column.key];
                } else if (column.accessor !== undefined) {
                    value = row[column.accessor];
                } else if (column.dataIndex !== undefined) {
                    value = row[column.dataIndex];
                }

                const headerClean = String(column.header || column.label || column.name || "").toLowerCase().replace(/[^a-z]/g, "");
                if ((headerClean === "sno" || headerClean === "slno" || headerClean === "serialno") && (value === undefined || value === null || Number.isNaN(value) || value === "-")) {
                    value = rowIndex + 1;
                }

                if (typeof value === "number" && isNaN(value)) {
                    value = "-";
                }

                if (value === null || value === undefined || value === "") {
                    return "-";
                }

                if (typeof value === "object") {
                    return JSON.stringify(value);
                }

                if (isPercentageColumn(column)) {
                    const cleaned = String(value).replace(/\s*%$/, "").trim();
                    if (cleaned !== "" && /^-?\d+(\.\d+)?$/.test(cleaned)) {
                        return `${Number(cleaned)} %`;
                    }
                }

                return value;
            })
        );

        const shouldSumColumn = (headerText) => {
            const h = String(headerText || "").toLowerCase();
            if (
                h === "s.no" ||
                h === "sno" ||
                h.includes("percent") ||
                h.includes("%") ||
                h.includes("rate") ||
                h.includes("date") ||
                h.includes("id") ||
                h.includes("no") ||
                h.includes("phone") ||
                h.includes("mobile") ||
                h.includes("code") ||
                h.includes("status") ||
                h.includes("year")
            ) {
                return false;
            }
            return (
                h.includes("total") ||
                h.includes("amount") ||
                h.includes("subtotal") ||
                h.includes("tax") ||
                h.includes("gst") ||
                h.includes("discount") ||
                h.includes("qty") ||
                h.includes("quantity") ||
                h.includes("paid") ||
                h.includes("balance") ||
                h.includes("price") ||
                h.includes("count")
            );
        };

        const computeTotalRow = (subsetRows, label = "OVERALL TOTAL") => {
            let foundAny = false;
            const row = headers.map((header, colIndex) => {
                if (colIndex === 2) return label;
                if (!shouldSumColumn(header)) return "";
                let sum = 0;
                let foundNumeric = false;
                for (const r of subsetRows) {
                    const cell = r[colIndex];
                    const num = typeof cell === "number" ? cell : (typeof cell === "string" && /^-?\d+(\.\d+)?$/.test(cell.trim()) ? Number(cell.trim()) : NaN);
                    if (Number.isFinite(num)) {
                        sum += num;
                        foundNumeric = true;
                    }
                }
                if (!foundNumeric) return "";
                foundAny = true;
                return Number(sum.toFixed(2));
            });
            return { row, foundAny };
        };

        const totalRows = [];
        if (groupTotalBy) {
            const grouped = new Map();
            rows.forEach((r, idx) => {
                const raw = data[idx];
                const rawGroup = typeof groupTotalBy === "function" ? groupTotalBy(raw, idx, r) : raw?.[groupTotalBy];
                const groupName = String(rawGroup || "Other").trim() || "Other";
                if (!grouped.has(groupName)) grouped.set(groupName, []);
                grouped.get(groupName).push(r);
            });

            if (grouped.size > 1) {
                for (const [groupName, groupRows] of grouped.entries()) {
                    const { row, foundAny } = computeTotalRow(groupRows, `OVERALL TOTAL (${groupName})`);
                    if (foundAny) totalRows.push(row);
                }
                const { row: grandRow, foundAny: hasGrand } = computeTotalRow(rows, "OVERALL TOTAL (ALL)");
                if (hasGrand) totalRows.push(grandRow);
            } else {
                const { row, foundAny } = computeTotalRow(rows, "OVERALL TOTAL");
                if (foundAny) totalRows.push(row);
            }
        } else {
            const { row, foundAny } = computeTotalRow(rows, "OVERALL TOTAL");
            if (foundAny) totalRows.push(row);
        }
        const hasAnyTotal = totalRows.length > 0;

        const now = new Date();
        const yyyy = now.getFullYear();
        const mm = String(now.getMonth() + 1).padStart(2, "0");
        const dd = String(now.getDate()).padStart(2, "0");
        const hh = String(now.getHours()).padStart(2, "0");
        const min = String(now.getMinutes()).padStart(2, "0");
        const ss = String(now.getSeconds()).padStart(2, "0");
        const currentDate = `${yyyy}-${mm}-${dd}`;
        const currentTimestamp = `${hh}-${min}-${ss}`;

        const resolvedSummary = typeof filterSummary === "function" ? filterSummary(data) : filterSummary;
        const summaryBlock = [];
        if (resolvedSummary && typeof resolvedSummary === "object") {
            summaryBlock.push([]);
            summaryBlock.push(["", "", "FILTER SUMMARY"]);
            if (resolvedSummary.fromDate !== undefined) {
                summaryBlock.push(["", "", "From Date", resolvedSummary.fromDate || "All"]);
            }
            if (resolvedSummary.toDate !== undefined) {
                summaryBlock.push(["", "", "To Date", resolvedSummary.toDate || "All"]);
            }
            if (resolvedSummary.companyName !== undefined) {
                summaryBlock.push(["", "", "Company Name", resolvedSummary.companyName || "All"]);
            }
            if (resolvedSummary.status !== undefined) {
                summaryBlock.push(["", "", "Status", resolvedSummary.status || "All"]);
            }
            if (resolvedSummary.financialYear !== undefined) {
                summaryBlock.push(["", "", "Financial Year", resolvedSummary.financialYear || "All"]);
            }
            summaryBlock.push([
                "",
                "",
                resolvedSummary.totalLabel || "Total Number of Documents",
                resolvedSummary.totalCount !== undefined ? resolvedSummary.totalCount : rows.length
            ]);
        } else {
            summaryBlock.push([]);
            summaryBlock.push(["", "", "SUMMARY"]);
            summaryBlock.push(["", "", "Exported Date", `${currentDate} ${hh}:${min}:${ss}`]);
            summaryBlock.push(["", "", "Total Records", rows.length]);
        }

        return { rawData: data, headers, rows, totalRows, hasAnyTotal, summaryBlock, currentDate, currentTimestamp };
    };

    const handleExport = async () => {
        if (loading || printing) return;

        try {
            setLoading(true);
            const prepared = await prepareReportData();
            if (!prepared) {
                alert("No data available to export.");
                return;
            }
            const { rawData, headers, rows, totalRows, hasAnyTotal, summaryBlock, currentDate, currentTimestamp } = prepared;

            const allSheetRows = [
                headers,
                ...rows,
                ...(hasAnyTotal ? [[], ...totalRows] : []),
                ...summaryBlock,
            ];

            // 5. Create worksheet directly from arrays
            const worksheet = XLSX.utils.aoa_to_sheet(allSheetRows);

            const thinBorder = {
                top: { style: "thin", color: { rgb: "CBD5E1" } },
                bottom: { style: "thin", color: { rgb: "CBD5E1" } },
                left: { style: "thin", color: { rgb: "CBD5E1" } },
                right: { style: "thin", color: { rgb: "CBD5E1" } },
            };

            // Apply bold styling and print-ready formatting to row 0 (headers)
            headers.forEach((_, colIndex) => {
                const cellRef = XLSX.utils.encode_cell({ c: colIndex, r: 0 });
                if (worksheet[cellRef]) {
                    worksheet[cellRef].s = {
                        font: {
                            name: "Calibri",
                            sz: 11,
                            bold: true,
                            color: { rgb: "0F172A" },
                        },
                        fill: {
                            patternType: "solid",
                            fgColor: { rgb: "E2E8F0" },
                        },
                        border: {
                            top: { style: "medium", color: { rgb: "64748B" } },
                            bottom: { style: "medium", color: { rgb: "64748B" } },
                            left: { style: "thin", color: { rgb: "CBD5E1" } },
                            right: { style: "thin", color: { rgb: "CBD5E1" } },
                        },
                        alignment: {
                            vertical: "center",
                            horizontal: "left",
                            wrapText: true,
                        },
                    };
                }
            });

            // Style data rows for clean grid & print readability
            for (let r = 1; r <= rows.length; r++) {
                const rawRow = rawData[r - 1];
                const rowCells = rows[r - 1];
                headers.forEach((headerText, colIndex) => {
                    const cellRef = XLSX.utils.encode_cell({ c: colIndex, r });
                    const cell = worksheet[cellRef];
                    if (cell) {
                        const isCurrencyCol = isCurrencyAmountColumn(headerText, columns[colIndex]);
                        const isNumeric = typeof cell.v === "number" || isPercentageColumn(columns[colIndex]);
                        let numFmt;
                        if (isCurrencyCol && typeof cell.v === "number") {
                            const rowCurrency = resolveRowCurrency(rawRow, rowCells, headers, headerText);
                            numFmt = getCurrencyFormatForCode(rowCurrency).excelNumFmt;
                            cell.t = "n";
                            cell.z = numFmt;
                        }
                        cell.s = {
                            font: { name: "Calibri", sz: 10, color: { rgb: "1E293B" } },
                            border: thinBorder,
                            ...(numFmt ? { numFmt } : {}),
                            alignment: {
                                vertical: "center",
                                horizontal: isNumeric ? "right" : "left",
                                wrapText: true,
                            },
                        };
                    }
                });
            }

            // Style Overall Total row(s) if present
            if (hasAnyTotal) {
                const nonInrRows = rawData.filter((r, idx) => resolveRowCurrency(r, rows[idx], headers, "") !== "INR").length;
                const defaultTotalFmt = nonInrRows > 0 && nonInrRows === rawData.length ? "#,##0.00" : "#,##,##0.00";
                totalRows.forEach((_, tIdx) => {
                    const totalRowIndex = rows.length + 2 + tIdx;
                    headers.forEach((headerText, colIndex) => {
                        const totalCellRef = XLSX.utils.encode_cell({ c: colIndex, r: totalRowIndex });
                        if (worksheet[totalCellRef]) {
                            const cell = worksheet[totalCellRef];
                            const isCurrencyCol = isCurrencyAmountColumn(headerText, columns[colIndex]);
                            const isNumeric = typeof cell.v === "number";
                            let numFmt;
                            if (isCurrencyCol && isNumeric) {
                                const hLower = String(headerText || "").toLowerCase();
                                numFmt = (hLower.includes("inr") || hLower.includes("₹")) ? "#,##,##0.00" : defaultTotalFmt;
                                cell.t = "n";
                                cell.z = numFmt;
                            }
                            cell.s = {
                                font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "0F172A" } },
                                fill: { patternType: "solid", fgColor: { rgb: tIdx === totalRows.length - 1 ? "E2E8F0" : "F1F5F9" } },
                                ...(numFmt ? { numFmt } : {}),
                                border: {
                                    top: { style: "thin", color: { rgb: "64748B" } },
                                    bottom: { style: "double", color: { rgb: "64748B" } },
                                    left: { style: "thin", color: { rgb: "CBD5E1" } },
                                    right: { style: "thin", color: { rgb: "CBD5E1" } },
                                },
                                alignment: {
                                    vertical: "center",
                                    horizontal: isNumeric ? "right" : "left",
                                },
                            };
                        }
                    });
                });
            }

            // Style summary block starting in 3rd column (col index 2 = C, value in col index 3 = D)
            const summaryTitleRowIndex = rows.length + (hasAnyTotal ? totalRows.length + 3 : 2);
            [2, 3].forEach((c) => {
                const summaryTitleRef = XLSX.utils.encode_cell({ c, r: summaryTitleRowIndex });
                if (!worksheet[summaryTitleRef]) {
                    worksheet[summaryTitleRef] = { t: "s", v: "" };
                }
                worksheet[summaryTitleRef].s = {
                    font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "0F172A" } },
                    fill: { patternType: "solid", fgColor: { rgb: "E2E8F0" } },
                    border: thinBorder,
                    alignment: { vertical: "center", horizontal: "left" },
                };
            });

            for (let r = summaryTitleRowIndex + 1; r < allSheetRows.length; r++) {
                const labelRef = XLSX.utils.encode_cell({ c: 2, r });
                const valueRef = XLSX.utils.encode_cell({ c: 3, r });
                if (worksheet[labelRef]) {
                    worksheet[labelRef].s = {
                        font: { name: "Calibri", sz: 10, bold: true, color: { rgb: "334155" } },
                        fill: { patternType: "solid", fgColor: { rgb: "F8FAFC" } },
                        border: thinBorder,
                        alignment: { vertical: "center", horizontal: "left" },
                    };
                }
                if (worksheet[valueRef]) {
                    const isNumeric = typeof worksheet[valueRef].v === "number";
                    worksheet[valueRef].s = {
                        font: { name: "Calibri", sz: 10, color: { rgb: "0F172A" } },
                        border: thinBorder,
                        alignment: { vertical: "center", horizontal: isNumeric ? "right" : "left" },
                    };
                }
            }

            // Set clean row heights for print readability
            worksheet["!rows"] = allSheetRows.map((_, rowIdx) => {
                if (rowIdx === 0) return { hpt: 26 };
                return { hpt: 20 };
            });

            // Auto-calculate column widths (at least 4 columns so summary cols C & D are sized)
            const totalCols = Math.max(headers.length, 4);
            worksheet["!cols"] = Array.from({ length: totalCols }, (_, index) => {
                const header = headers[index] || "";
                const maxContentLength = allSheetRows.reduce(
                    (max, row) =>
                        Math.max(
                            max,
                            String(row[index] ?? "").length
                        ),
                    String(header).length
                );

                return {
                    wch: Math.min(
                        Math.max(maxContentLength + 1, 4),
                        50
                    ),
                };
            });

            // Print-friendly Excel page setup (A4 Landscape, fit all columns on 1 page wide)
            worksheet["!pageSetup"] = {
                orientation: "landscape",
                paperSize: 9,
                fitToWidth: 1,
                fitToHeight: 0,
            };
            worksheet["!margins"] = {
                left: 0.3,
                right: 0.3,
                top: 0.4,
                bottom: 0.4,
                header: 0.2,
                footer: 0.2,
            };
            if (headers.length > 0) {
                worksheet["!autofilter"] = {
                    ref: XLSX.utils.encode_range({
                        s: { r: 0, c: 0 },
                        e: { r: rows.length, c: headers.length - 1 },
                    }),
                };
            }

            // 5. Create workbook
            const workbook = XLSX.utils.book_new();

            const sheetName = String(type || "Data")
                .replace(/[\\/?*:[\]]/g, "_")
                .slice(0, 31);

            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                sheetName
            );

            // 6. Filename: <TYPE>_REPORT_<YYYY-MM-DD>_<HH-MM-SS>.xlsx
            const rawBase = (customFileName ? String(customFileName).replace(/\.xlsx$/i, "") : String(type || "DATA"))
                .trim()
                .replace(/[^a-zA-Z0-9]+/g, "_")
                .replace(/^_+|_+$/g, "")
                .toUpperCase();
            const reportBase = rawBase.endsWith("_REPORT") ? rawBase : `${rawBase}_REPORT`;
            const fileName = `${reportBase}_${currentDate}_${currentTimestamp}.xlsx`;

            // 6. Download as a real XLSX workbook
            XLSX.writeFile(workbook, fileName, {
                bookType: "xlsx",
                compression: true,
                cellStyles: true,
            });

        } catch (error) {
            console.error("Excel export error:", error);

            alert(
                error.message ||
                `Unable to export ${type.toLowerCase()}s.`
            );
        } finally {
            setLoading(false);
        }
    };

    const escapeHtml = (val) =>
        String(val ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");

    const handlePrint = async () => {
        if (loading || printing) return;

        try {
            setPrinting(true);
            const prepared = await prepareReportData();
            if (!prepared) {
                alert("No data available to print.");
                return;
            }
            const { rawData, headers, rows, totalRows, hasAnyTotal, summaryBlock, currentDate } = prepared;

            const nonInrRows = rawData.filter((r, idx) => resolveRowCurrency(r, rows[idx], headers, "") !== "INR").length;
            const defaultTotalCurrency = nonInrRows > 0 && nonInrRows === rawData.length ? "USD" : "INR";

            const headerHtml = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
            const bodyHtml = rows
                .map((row, rowIdx) => {
                    const rawRow = rawData[rowIdx];
                    const cells = row
                        .map((val, colIndex) => {
                            const headerText = headers[colIndex];
                            const isCurrencyCol = isCurrencyAmountColumn(headerText, columns[colIndex]);
                            const isNum = typeof val === "number" || isPercentageColumn(columns[colIndex]);
                            let displayVal = val;
                            if (isCurrencyCol && typeof val === "number") {
                                const rowCurrency = resolveRowCurrency(rawRow, row, headers, headerText);
                                displayVal = formatCurrencyNumber(val, rowCurrency);
                            }
                            return `<td class="${isNum ? "num" : ""}">${escapeHtml(displayVal)}</td>`;
                        })
                        .join("");
                    return `<tr>${cells}</tr>`;
                })
                .join("");

            const totalHtml = hasAnyTotal
                ? totalRows
                    .map((tRow) => `<tr class="total-row">${tRow
                        .map((val, colIndex) => {
                            const headerText = headers[colIndex];
                            const isNum = typeof val === "number";
                            let displayVal = val;
                            if (isNum && isCurrencyAmountColumn(headerText, columns[colIndex])) {
                                const hLower = String(headerText || "").toLowerCase();
                                const totalCurrency = (hLower.includes("inr") || hLower.includes("₹")) ? "INR" : defaultTotalCurrency;
                                displayVal = formatCurrencyNumber(val, totalCurrency);
                            }
                            return `<td class="${isNum ? "num" : ""}">${escapeHtml(displayVal)}</td>`;
                        })
                        .join("")}</tr>`)
                    .join("")
                : "";

            const summaryRows = summaryBlock.filter((r) => Array.isArray(r) && r.length > 0);
            const summaryHtml = summaryRows.length
                ? `<table class="summary-table"><tbody>${summaryRows
                    .map((r, idx) => {
                        const label = r[2] ?? "";
                        const val = r[3] ?? "";
                        if (idx === 0) {
                            return `<tr class="summary-title"><th colspan="2">${escapeHtml(label)}</th></tr>`;
                        }
                        return `<tr><td class="summary-label">${escapeHtml(label)}</td><td class="${typeof val === "number" ? "num" : ""}">${escapeHtml(val)}</td></tr>`;
                    })
                    .join("")}</tbody></table>`
                : "";

            const titleText = `${String(type || "Report").toUpperCase()} REPORT`;
            const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>${escapeHtml(titleText)}</title>
<style>
  @page { size: A4 landscape; margin: 10mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: Calibri, Arial, sans-serif; color: #0f172a; margin: 0; padding: 12px; }
  .report-header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; border-bottom: 2px solid #334155; padding-bottom: 6px; }
  .report-title { font-size: 16px; font-weight: 700; margin: 0; }
  .report-date { font-size: 11px; color: #475569; }
  table { width: 100%; border-collapse: collapse; font-size: 11px; }
  th, td { border: 1px solid #334155; padding: 5px 7px; text-align: left; vertical-align: middle; }
  th { background-color: #e2e8f0; font-weight: 700; color: #0f172a; }
  td.num { text-align: right; }
  tr.total-row td { background-color: #f1f5f9; font-weight: 700; border-top: 2px solid #334155; border-bottom: 2px solid #334155; }
  .summary-table { width: auto; min-width: 320px; margin-top: 14px; }
  .summary-table tr.summary-title th { background-color: #e2e8f0; text-align: left; }
  .summary-table td.summary-label { background-color: #f8fafc; font-weight: 700; color: #334155; }
</style>
</head>
<body>
  <div class="report-header">
    <h1 class="report-title">${escapeHtml(titleText)}</h1>
    <span class="report-date">Printed: ${escapeHtml(currentDate)}</span>
  </div>
  <table>
    <thead><tr>${headerHtml}</tr></thead>
    <tbody>${bodyHtml}${totalHtml}</tbody>
  </table>
  ${summaryHtml}
</body>
</html>`;

            const iframe = document.createElement("iframe");
            iframe.style.position = "fixed";
            iframe.style.right = "0";
            iframe.style.bottom = "0";
            iframe.style.width = "0";
            iframe.style.height = "0";
            iframe.style.border = "0";
            document.body.appendChild(iframe);

            const doc = iframe.contentWindow.document;
            doc.open();
            doc.write(html);
            doc.close();

            const cleanup = () => {
                setTimeout(() => {
                    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
                }, 500);
            };

            iframe.contentWindow.focus();
            iframe.contentWindow.onafterprint = cleanup;
            iframe.contentWindow.print();
            setTimeout(cleanup, 2000);
        } catch (error) {
            console.error("Print error:", error);
            alert(error.message || `Unable to print ${type.toLowerCase()}s.`);
        } finally {
            setPrinting(false);
        }
    };

    const defaultStyle = {
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        padding: "8px 14px",
        border: "1px solid #16a34a",
        borderRadius: "8px",
        backgroundColor: "#fff",
        color: "#16a34a",
        cursor: loading ? "not-allowed" : "pointer",
        fontSize: "13px",
        fontWeight: "600",
        opacity: loading ? 0.7 : 1,
        boxShadow: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        transition: "all 0.15s ease",
    };

    const printStyle = {
        display: "inline-flex",
        alignItems: "center",
        gap: "8px",
        padding: "8px 14px",
        border: "1px solid #334155",
        borderRadius: "8px",
        backgroundColor: "#fff",
        color: "#334155",
        cursor: printing ? "not-allowed" : "pointer",
        fontSize: "13px",
        fontWeight: "600",
        opacity: printing ? 0.7 : 1,
        boxShadow: "0 1px 2px 0 rgba(0, 0, 0, 0.05)",
        transition: "all 0.15s ease",
    };

    return (
        <div className="inline-flex items-center gap-2">
            <button
                type="button"
                onClick={handleExport}
                disabled={loading || printing}
                className={className}
                style={style || (className ? undefined : defaultStyle)}
            >
                <i
                    className={`fa-solid ${
                        loading
                            ? "fa-spinner fa-spin"
                            : "fa-file-excel"
                    }`}
                />

                <span>{loading ? "Preparing Excel..." : "Export Excel"}</span>
            </button>

            <button
                type="button"
                onClick={handlePrint}
                disabled={loading || printing}
                style={printStyle}
            >
                <i
                    className={`fa-solid ${
                        printing
                            ? "fa-spinner fa-spin"
                            : "fa-print"
                    }`}
                />

                <span>{printing ? "Preparing Print..." : "Print"}</span>
            </button>
        </div>
    );
};

export default ExcelExport;
