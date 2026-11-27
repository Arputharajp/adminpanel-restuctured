import { useState } from "react";
import * as XLSX from "xlsx";

const ExcelExport = ({
    fetchData,
    data: directData,
    columns = [],
    type = "Export",
    fileName: customFileName,
    filterSummary,
    className,
    style,
}) => {
    const [loading, setLoading] = useState(false);

    const handleExport = async () => {
        if (loading) return;

        try {
            setLoading(true);

            // 1. Fetch all records or use direct data prop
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

            // Fallback to direct data prop if fetchData didn't return an array
            if (!Array.isArray(data) || data.length === 0) {
                if (Array.isArray(directData) && directData.length > 0) {
                    data = directData;
                }
            }

            if (!data || data.length === 0) {
                alert("No data available to export.");
                return;
            }

            // Capitalize first letter of each word in header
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
                        // Keep uppercase abbreviations intact (e.g. SKU, MRP, ID, UPI, FY, GST, INR)
                        if (word.length > 1 && word === word.toUpperCase()) {
                            return word;
                        }
                        return word.charAt(0).toUpperCase() + word.slice(1);
                    })
                    .join(" ");
            };

            // 2. Prepare formatted headers and rows for export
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
                columns.map((column, colIndex) => {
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

                    // Special auto-handling for S.No / Serial Number if missing, undefined or NaN
                    const headerClean = String(column.header || column.label || column.name || "").toLowerCase().replace(/[^a-z]/g, "");
                    if ((headerClean === "sno" || headerClean === "slno" || headerClean === "serialno") && (value === undefined || value === null || Number.isNaN(value) || value === "-")) {
                        value = rowIndex + 1;
                    }

                    // Prevent NaN from producing #VALUE! error in Excel
                    if (typeof value === "number" && isNaN(value)) {
                        value = "-";
                    }

                    if (value === null || value === undefined || value === "") {
                        return "-";
                    }

                    if (typeof value === "object") {
                        return JSON.stringify(value);
                    }

                    return value;
                })
            );

            // 3. Build Overall Total row for numeric total/amount/qty columns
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

            let hasAnyTotal = false;
            const totalRow = headers.map((header, colIndex) => {
                if (colIndex === 0) return "OVERALL TOTAL";
                if (!shouldSumColumn(header)) return "";
                let sum = 0;
                let foundNumeric = false;
                for (const r of rows) {
                    const cell = r[colIndex];
                    const num = typeof cell === "number" ? cell : (typeof cell === "string" && /^-?\d+(\.\d+)?$/.test(cell.trim()) ? Number(cell.trim()) : NaN);
                    if (Number.isFinite(num)) {
                        sum += num;
                        foundNumeric = true;
                    }
                }
                if (!foundNumeric) return "";
                hasAnyTotal = true;
                return Number(sum.toFixed(2));
            });

            // 4. Build optional bottom filter summary rows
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
                summaryBlock.push(["FILTER SUMMARY"]);
                if (resolvedSummary.fromDate !== undefined) {
                    summaryBlock.push(["From Date", resolvedSummary.fromDate || "All"]);
                }
                if (resolvedSummary.toDate !== undefined) {
                    summaryBlock.push(["To Date", resolvedSummary.toDate || "All"]);
                }
                if (resolvedSummary.status !== undefined) {
                    summaryBlock.push(["Status", resolvedSummary.status || "All"]);
                }
                if (resolvedSummary.financialYear !== undefined) {
                    summaryBlock.push(["Financial Year", resolvedSummary.financialYear || "All"]);
                }
                summaryBlock.push([
                    resolvedSummary.totalLabel || "Total Number of Documents",
                    resolvedSummary.totalCount !== undefined ? resolvedSummary.totalCount : rows.length
                ]);
            } else {
                summaryBlock.push([]);
                summaryBlock.push(["SUMMARY"]);
                summaryBlock.push(["Exported Date", `${currentDate} ${hh}:${min}:${ss}`]);
                summaryBlock.push(["Total Records", rows.length]);
            }

            const allSheetRows = [
                headers,
                ...rows,
                ...(hasAnyTotal ? [[], totalRow] : []),
                ...summaryBlock,
            ];

            // 5. Create worksheet directly from arrays
            const worksheet = XLSX.utils.aoa_to_sheet(allSheetRows);

            // Apply bold styling and formatting to row 0 (headers)
            headers.forEach((_, colIndex) => {
                const cellRef = XLSX.utils.encode_cell({ c: colIndex, r: 0 });
                if (worksheet[cellRef]) {
                    worksheet[cellRef].s = {
                        font: {
                            name: "Calibri",
                            sz: 11,
                            bold: true,
                            color: { rgb: "000000" },
                        },
                        alignment: {
                            vertical: "center",
                            horizontal: "left",
                        },
                    };
                }
            });

            // Style Overall Total row if present
            if (hasAnyTotal) {
                const totalRowIndex = rows.length + 2;
                headers.forEach((_, colIndex) => {
                    const totalCellRef = XLSX.utils.encode_cell({ c: colIndex, r: totalRowIndex });
                    if (worksheet[totalCellRef]) {
                        worksheet[totalCellRef].s = {
                            font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "000000" } },
                        };
                    }
                });
            }

            // Style summary title row
            const summaryTitleRowIndex = rows.length + (hasAnyTotal ? 4 : 2);
            const summaryTitleRef = XLSX.utils.encode_cell({ c: 0, r: summaryTitleRowIndex });
            if (worksheet[summaryTitleRef]) {
                worksheet[summaryTitleRef].s = {
                    font: { name: "Calibri", sz: 11, bold: true, color: { rgb: "000000" } },
                };
            }

            // Set header row height
            worksheet["!rows"] = [{ hpt: 24 }];

            // Auto-calculate column widths
            worksheet["!cols"] = headers.map((header, index) => {
                const maxContentLength = allSheetRows.reduce(
                    (max, row) =>
                        Math.max(
                            max,
                            String(row[index] || "").length
                        ),
                    String(header || "").length
                );

                return {
                    wch: Math.min(
                        Math.max(maxContentLength + 3, 10),
                        60
                    ),
                };
            });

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

    return (
        <button
            type="button"
            onClick={handleExport}
            disabled={loading}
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
    );
};

export default ExcelExport;
