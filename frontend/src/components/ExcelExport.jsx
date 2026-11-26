import { useState } from "react";
import * as XLSX from "xlsx";

const ExcelExport = ({
    fetchData,
    data: directData,
    columns = [],
    type = "Export",
    fileName: customFileName,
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

            // 3. Create worksheet directly from arrays
            const worksheet = XLSX.utils.aoa_to_sheet([
                headers,
                ...rows,
            ]);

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

            // Set header row height
            worksheet["!rows"] = [{ hpt: 24 }];

            // Auto-calculate column widths
            worksheet["!cols"] = headers.map((header, index) => {
                const maxContentLength = rows.reduce(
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

            // 4. Create workbook
            const workbook = XLSX.utils.book_new();

            const sheetName = String(type || "Data")
                .replace(/[\\/?*:[\]]/g, "_")
                .slice(0, 31);

            XLSX.utils.book_append_sheet(
                workbook,
                worksheet,
                sheetName
            );

            // 5. Filename: DD-MM-YYYY
            const currentDate = new Date()
                .toLocaleDateString("en-GB")
                .replace(/\//g, "-");

            let fileName = customFileName || `${type}-${currentDate}.xlsx`;
            if (!fileName.toLowerCase().endsWith(".xlsx")) {
                fileName += ".xlsx";
            }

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
