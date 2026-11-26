/**
 * ============================================================================
 * FINANCIAL & TRANSACTION HELPER (frontend/src/helper.jsx)
 * ============================================================================
 * 
 * Centralized calculation utility for vouchers, accounting, and billing.
 * Formula:
 *   1. discountAmount = amount * (discount / 100)
 *   2. actualAmount = amount - discountAmount
 *   3. taxAmount = actualAmount * (tax / 100)
 *   4. totalAmount = actualAmount + taxAmount
 * ============================================================================
 */

function parseDecimalParts(val) {
    if (val === undefined || val === null) return null;
    if (typeof val === "number") {
        if (!Number.isFinite(val)) return null;
        if (Object.is(val, -0) || val === 0) return { int: 0n, scale: 0 };
    }
    const str = String(val).trim();
    if (!str) return null;

    const match = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(str);
    if (!match) return null;

    const sign = match[1] === "-" ? -1n : 1n;
    const intPart = match[2] || "";
    const fracPart = match[3] || match[4] || "";
    const exp = match[5] ? parseInt(match[5], 10) : 0;
    if (!Number.isSafeInteger(exp)) return null;

    const digits = `${intPart}${fracPart}`.replace(/^0+/, "") || "0";
    if (digits === "0") return { int: 0n, scale: 0 };

    let int = sign * BigInt(digits);
    let scale = fracPart.length - exp;
    if (scale < 0) {
        int *= 10n ** BigInt(-scale);
        scale = 0;
    }
    return { int, scale };
}

function roundPartsToBigInt(parts, targetDecimals = 2) {
    if (!parts || parts.int === 0n) return 0n;
    const diff = parts.scale - targetDecimals;
    if (diff <= 0) {
        return parts.int * (10n ** BigInt(-diff));
    }
    const divisor = 10n ** BigInt(diff);
    const quot = parts.int / divisor;
    const rem = parts.int % divisor;
    const absRem = rem < 0n ? -rem : rem;
    if (absRem * 2n >= divisor) {
        return parts.int >= 0n ? quot + 1n : quot - 1n;
    }
    return quot;
}

function centsToNumber(cents, decimals = 2) {
    if (cents === 0n) return 0;
    const neg = cents < 0n ? "-" : "";
    const absStr = (cents < 0n ? -cents : cents).toString().padStart(decimals + 1, "0");
    if (decimals === 0) return Number(`${neg}${absStr}`);
    const whole = absStr.slice(0, -decimals);
    const frac = absStr.slice(-decimals);
    return Number(`${neg}${whole}.${frac}`);
}

export function roundMoney(val, decimals = 2) {
    const parts = parseDecimalParts(val);
    if (!parts) return 0;
    return centsToNumber(roundPartsToBigInt(parts, decimals), decimals);
}

export function addMoney(...values) {
    let totalCents = 0n;
    for (const v of values) {
        const parts = parseDecimalParts(v);
        if (parts) totalCents += roundPartsToBigInt(parts, 2);
    }
    return centsToNumber(totalCents, 2);
}

export function subMoney(a, b) {
    const pa = parseDecimalParts(a);
    const pb = parseDecimalParts(b);
    const ca = pa ? roundPartsToBigInt(pa, 2) : 0n;
    const cb = pb ? roundPartsToBigInt(pb, 2) : 0n;
    return centsToNumber(ca - cb, 2);
}

export function mulMoney(amount, multiplier) {
    const pa = parseDecimalParts(amount);
    const pm = parseDecimalParts(multiplier);
    if (!pa || !pm) return 0;
    const prod = { int: pa.int * pm.int, scale: pa.scale + pm.scale };
    return centsToNumber(roundPartsToBigInt(prod, 2), 2);
}

export function findAmountValues(amount, discount, tax, options = {}) {
    const {
        strict = true,
        discountAmount: fixedDiscountAmount,
        taxAmount: fixedTaxAmount
    } = options || {};

    const rawAmt = amount === "" || amount === null || amount === undefined ? 0 : Number(amount);
    if (!Number.isFinite(rawAmt) || rawAmt < 0) {
        if (strict) throw new RangeError("Amount must be a non-negative finite number");
    }
    const amtParts = parseDecimalParts(Number.isFinite(rawAmt) && rawAmt > 0 ? amount : 0);
    const numAmount = Math.max(0, Number.isFinite(rawAmt) ? rawAmt : 0);

    const hasFixedDiscount = fixedDiscountAmount !== undefined && fixedDiscountAmount !== null && fixedDiscountAmount !== "";
    const hasFixedTax = fixedTaxAmount !== undefined && fixedTaxAmount !== null && fixedTaxAmount !== "";

    let numDiscount = 0;
    let discountAmount = 0;

    if (hasFixedDiscount) {
        const rawDiscAmt = Number(fixedDiscountAmount);
        if (!Number.isFinite(rawDiscAmt) || rawDiscAmt < 0) {
            if (strict) throw new RangeError("Discount amount cannot be negative");
            discountAmount = 0;
        } else {
            const clampedAmt = strict ? rawDiscAmt : Math.min(rawDiscAmt, numAmount);
            discountAmount = roundMoney(clampedAmt, 2);
            const roundedBase = roundMoney(numAmount, 2);
            if (strict && (rawDiscAmt > numAmount || discountAmount > roundedBase)) {
                throw new RangeError("Discount amount cannot exceed base amount");
            }
            numDiscount = numAmount > 0 ? Number(calcRateString(discountAmount, numAmount)) : 0;
        }
    } else {
        const rawDisc = discount === "" || discount === null || discount === undefined ? 0 : Number(discount);
        if (!Number.isFinite(rawDisc) || rawDisc < 0 || rawDisc > 100) {
            if (strict) throw new RangeError("Discount percentage must be between 0 and 100");
        }
        numDiscount = Math.min(100, Math.max(0, Number.isFinite(rawDisc) ? rawDisc : 0));
        const discParts = parseDecimalParts(numDiscount);
        if (amtParts && discParts && discParts.int > 0n) {
            const prod = { int: amtParts.int * discParts.int, scale: amtParts.scale + discParts.scale + 2 };
            discountAmount = centsToNumber(roundPartsToBigInt(prod, 2), 2);
        }
    }

    const baseRoundedCents = amtParts ? roundPartsToBigInt(amtParts, 2) : 0n;
    const discRoundedCents = roundPartsToBigInt(parseDecimalParts(discountAmount), 2);
    const actualCents = baseRoundedCents > discRoundedCents ? baseRoundedCents - discRoundedCents : 0n;
    const actualAmount = centsToNumber(actualCents, 2);

    let numTax = 0;
    let taxAmount = 0;

    if (hasFixedTax) {
        const rawTaxAmt = Number(fixedTaxAmount);
        if (!Number.isFinite(rawTaxAmt) || rawTaxAmt < 0) {
            if (strict) throw new RangeError("Tax amount cannot be negative");
            taxAmount = 0;
        } else {
            taxAmount = roundMoney(rawTaxAmt, 2);
            if (strict && taxAmount > 0 && actualAmount <= 0) {
                throw new RangeError("Tax amount cannot be positive when taxable amount is zero");
            }
            if (strict && actualAmount > 0 && (rawTaxAmt > actualAmount || taxAmount > actualAmount)) {
                throw new RangeError("Tax percentage must be between 0 and 100");
            }
            numTax = actualAmount > 0 ? Number(calcRateString(taxAmount, actualAmount)) : 0;
        }
    } else {
        const rawTax = tax === "" || tax === null || tax === undefined ? 0 : Number(tax);
        if (!Number.isFinite(rawTax) || rawTax < 0 || rawTax > 100) {
            if (strict) throw new RangeError("Tax percentage must be between 0 and 100");
        }
        numTax = Math.min(100, Math.max(0, Number.isFinite(rawTax) ? rawTax : 0));
        const taxParts = parseDecimalParts(numTax);
        if (actualCents > 0n && taxParts && taxParts.int > 0n) {
            const prod = { int: actualCents * taxParts.int, scale: 2 + taxParts.scale + 2 };
            taxAmount = centsToNumber(roundPartsToBigInt(prod, 2), 2);
        }
    }

    const totalAmount = addMoney(actualAmount, taxAmount);

    return {
        amount: numAmount,
        discount: numDiscount,
        tax: numTax,
        discountAmount,
        actualAmount,
        taxAmount,
        totalAmount
    };
}

/**
 * Format a Date instance to local YYYY-MM-DD (avoids UTC timezone off-by-one shifts).
 */
export function getLocalDateString(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

/**
 * Parse a date string from the API ("YYYY-MM-DD" or ISO timestamp) into local "YYYY-MM-DD"
 * for <input type="date"> without UTC off-by-one shifts.
 */
export function parseDateInputValue(val, fallback = "") {
    if (!val) return fallback;
    if (val instanceof Date) return getLocalDateString(val) || fallback;
    const str = String(val).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, d] = str.split("-").map(Number);
        const check = new Date(y, m - 1, d);
        if (check.getFullYear() === y && check.getMonth() === m - 1 && check.getDate() === d) {
            return str;
        }
        return fallback;
    }
    const parsed = new Date(str);
    if (Number.isNaN(parsed.getTime())) return fallback;
    return getLocalDateString(parsed) || fallback;
}

/**
 * Derive inclusive { startDate, endDate } (YYYY-MM-DD) for a Financial Year record.
 * Supports explicit startDate/endDate, "FY 2025-26", "FY25-26", "2025-2026" (Apr 1 - Mar 31),
 * or single-year fallback "2025" (Jan 1 - Dec 31).
 */
export function getFinancialYearDateRange(fy) {
    if (!fy) return null;

    if (typeof fy === "object") {
        const explicitStart = parseDateInputValue(fy.startDate, "");
        const explicitEnd = parseDateInputValue(fy.endDate, "");
        if (explicitStart && explicitEnd && explicitStart <= explicitEnd) {
            return { startDate: explicitStart, endDate: explicitEnd };
        }
    }

    const candidates = typeof fy === "string"
        ? [fy]
        : [fy.name, fy.code, fy.description].filter(Boolean);

    for (const raw of candidates) {
        const text = String(raw).trim();
        const fullRangeMatch = /\b((?:19|20)\d{2})\s*[-/–]\s*((?:19|20)?\d{2})\b/.exec(text);
        if (fullRangeMatch) {
            const startYear = Number(fullRangeMatch[1]);
            const rawEnd = fullRangeMatch[2];
            let endYear;
            if (rawEnd.length === 2) {
                const century = Math.floor(startYear / 100) * 100;
                endYear = century + Number(rawEnd);
                if (endYear < startYear) endYear += 100;
            } else {
                endYear = Number(rawEnd);
            }
            if (Number.isInteger(startYear) && Number.isInteger(endYear) && endYear >= startYear) {
                return {
                    startDate: `${startYear}-04-01`,
                    endDate: `${endYear}-03-31`
                };
            }
        }

        const shortFyMatch = /\bFY\s*(\d{2})\s*[-/–]\s*(\d{2})\b/i.exec(text);
        if (shortFyMatch) {
            const startYear = 2000 + Number(shortFyMatch[1]);
            let endYear = 2000 + Number(shortFyMatch[2]);
            if (endYear < startYear) endYear += 100;
            return {
                startDate: `${startYear}-04-01`,
                endDate: `${endYear}-03-31`
            };
        }

        const singleYearMatch = /\b((?:19|20)\d{2})\b/.exec(text);
        if (singleYearMatch) {
            const year = Number(singleYearMatch[1]);
            return {
                startDate: `${year}-01-01`,
                endDate: `${year}-12-31`
            };
        }
    }

    return null;
}

/**
 * Return true if dateStr (YYYY-MM-DD or parseable date) falls inside the Financial Year range.
 */
export function isDateInFinancialYear(dateStr, fy) {
    const normalized = parseDateInputValue(dateStr, "");
    if (!normalized) return false;
    const range = getFinancialYearDateRange(fy);
    if (!range) return true;
    return normalized >= range.startDate && normalized <= range.endDate;
}

/**
 * Adjust a date to stay inside the given Financial Year range (prefers dateStr, then today, else boundary).
 */
export function clampDateToFinancialYear(dateStr, fy, todayStr = getLocalDateString()) {
    const range = getFinancialYearDateRange(fy);
    const normalized = parseDateInputValue(dateStr, "");
    if (!range) return normalized || parseDateInputValue(todayStr, "") || getLocalDateString();
    if (normalized && normalized >= range.startDate && normalized <= range.endDate) {
        return normalized;
    }
    const normToday = parseDateInputValue(todayStr, "");
    if (normToday && normToday >= range.startDate && normToday <= range.endDate) {
        return normToday;
    }
    if (normalized && normalized < range.startDate) {
        return range.startDate;
    }
    return range.endDate;
}

/**
 * Parse a voucher date string safely into a local Date for display formatting.
 */
export function formatVoucherDisplayDate(val, locale = "en-IN", options = undefined) {
    if (!val) return "—";
    const str = String(val).trim();
    let d;
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, day] = str.split("-").map(Number);
        d = new Date(y, m - 1, day);
    } else {
        d = new Date(str);
    }
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString(locale, options);
}

/**
 * Compute percentage rate (with 6-decimal precision to avoid paise/cent rounding drift)
 * from a monetary part and base amount.
 */
function calcRateString(part, base) {
    const pp = parseDecimalParts(part);
    const pb = parseDecimalParts(base);
    if (!pp || !pb || pb.int <= 0n || pp.int <= 0n) return "0";

    const baseDigits = pb.int.toString().length;
    const precision = Math.min(24, Math.max(15, baseDigits + 8));

    const numShift = precision + 2 + pb.scale;
    const denShift = pp.scale;
    const num = pp.int * (10n ** BigInt(numShift));
    const den = pb.int * (10n ** BigInt(denShift));

    const q = (num * 2n + den) / (2n * den);
    if (q === 0n) return "0";

    const padded = q.toString().padStart(precision + 1, "0");
    const whole = padded.slice(0, -precision);
    const frac = padded.slice(-precision).replace(/0+$/, "");
    return frac ? `${whole}.${frac}` : whole;
}

export function previewVoucherAmounts(formData = {}) {
    return findAmountValues(formData.amount, formData.discount, formData.tax, {
        strict: false,
        discountAmount: formData.discountMode === "amount" ? formData.discountAmount : undefined,
        taxAmount: formData.taxMode === "amount" ? formData.taxAmount : undefined
    });
}

/**
 * Normalize text input for non-negative decimal numeric fields so standard text inputs
 * behave cleanly for amounts/rates without browser number spinner arrows or wheel scrolling.
 */
export function sanitizeDecimalInput(val) {
    if (val === null || val === undefined) return "";
    const cleaned = String(val).replace(/[^0-9.]/g, "");
    const dotIndex = cleaned.indexOf(".");
    if (dotIndex === -1) return cleaned;
    return cleaned.slice(0, dotIndex + 1) + cleaned.slice(dotIndex + 1).replace(/\./g, "");
}

/**
 * Shared state updater for VoucherAdd and VoucherEdit amount/discount/tax/paid/balance fields.
 * Tracks whether discount/tax were last edited by percentage or fixed amount, and keeps
 * paid/balance synchronized without side effects inside React state updaters.
 */
export function calculateVoucherAmounts(prev, field, value) {
    const next = { ...prev, [field]: value };
    const amtStr = field === "amount" ? value : next.amount;
    const numAmt = Math.max(0, Number(amtStr) || 0);

    let discStr = next.discount;
    let discountMode = next.discountMode || "percent";

    if (field === "discount") {
        discountMode = "percent";
        discStr = value;
    } else if (field === "discountAmount") {
        if (value === "") {
            discountMode = "percent";
            discStr = "0";
            next.discount = "0";
        } else {
            discountMode = "amount";
            const numDiscAmt = Math.max(0, Number(value) || 0);
            discStr = numAmt > 0 ? calcRateString(numDiscAmt, amtStr) : "0";
            next.discount = discStr;
        }
    } else if (discountMode === "amount") {
        const numDiscAmt = Math.max(0, Number(next.discountAmount) || 0);
        discStr = numAmt > 0 ? calcRateString(numDiscAmt, amtStr) : "0";
        next.discount = discStr;
    }
    next.discountMode = discountMode;

    const discStep = findAmountValues(amtStr, discStr, 0, {
        strict: false,
        discountAmount: discountMode === "amount" ? next.discountAmount : undefined
    });
    const actualAmt = discStep.actualAmount;

    let taxStr = next.tax;
    let taxMode = next.taxMode || "percent";

    if (field === "tax") {
        taxMode = "percent";
        taxStr = value;
    } else if (field === "taxAmount") {
        if (value === "") {
            taxMode = "percent";
            taxStr = "0";
            next.tax = "0";
        } else {
            taxMode = "amount";
            const numTaxAmt = Math.max(0, Number(value) || 0);
            taxStr = actualAmt > 0 ? calcRateString(numTaxAmt, actualAmt) : "0";
            next.tax = taxStr;
        }
    } else if (taxMode === "amount") {
        const numTaxAmt = Math.max(0, Number(next.taxAmount) || 0);
        taxStr = actualAmt > 0 ? calcRateString(numTaxAmt, actualAmt) : "0";
        next.tax = taxStr;
    }
    next.taxMode = taxMode;

    const calc = findAmountValues(amtStr, discStr, taxStr, {
        strict: false,
        discountAmount: discountMode === "amount" ? next.discountAmount : undefined,
        taxAmount: taxMode === "amount" ? next.taxAmount : undefined
    });
    next.total = calc.totalAmount;

    if (field !== "discountAmount" && discountMode !== "amount") {
        next.discountAmount =
            calc.discountAmount > 0
                ? calc.discountAmount.toString()
                : (discStr === "" ? "" : "0");
    }

    if (field !== "taxAmount" && taxMode !== "amount") {
        next.taxAmount =
            calc.taxAmount > 0
                ? calc.taxAmount.toString()
                : (taxStr === "" ? "" : "0");
    }

    if (field === "paid") {
        next.hasCustomPaid = true;
        const p = value === "" ? 0 : Math.max(0, Number(value) || 0);
        next.paid = value;
        next.balance = subMoney(calc.totalAmount, p);
    } else if (!next.hasCustomPaid) {
        next.paid =
            calc.totalAmount > 0
                ? calc.totalAmount.toString()
                : amtStr === ""
                ? ""
                : "0";
        next.balance = 0;
    } else {
        const p = next.paid === "" ? 0 : Math.max(0, Number(next.paid) || 0);
        next.balance = subMoney(calc.totalAmount, p);
    }

    return next;
}

export const VOUCHER_CURRENCY_OPTIONS = [
    { value: "INR", code: "INR", label: "INR — Indian Rupee (₹)", symbol: "₹" },
    { value: "USD", code: "USD", label: "USD — US Dollar ($)", symbol: "$" },
    { value: "EUR", code: "EUR", label: "EUR — Euro (€)", symbol: "€" },
    { value: "GBP", code: "GBP", label: "GBP — British Pound (£)", symbol: "£" },
    { value: "MYR", code: "MYR", label: "MYR — Malaysian Ringgit (RM)", symbol: "RM" },
    { value: "SGD", code: "SGD", label: "SGD — Singapore Dollar (S$)", symbol: "S$" },
    { value: "AED", code: "AED", label: "AED — UAE Dirham (د.إ)", symbol: "د.إ" },
    { value: "SAR", code: "SAR", label: "SAR — Saudi Riyal (﷼)", symbol: "﷼" },
    { value: "LKR", code: "LKR", label: "LKR — Sri Lankan Rupee (Rs)", symbol: "Rs" }
];

export function getVoucherCurrencySymbol(code = "INR", currencies = []) {
    const normalized = String(code || "INR").trim().toUpperCase();
    const list = Array.isArray(currencies) && currencies.length > 0 ? currencies : VOUCHER_CURRENCY_OPTIONS;
    const found =
        list.find((c) => String(c.code || c.value || "").toUpperCase() === normalized) ||
        VOUCHER_CURRENCY_OPTIONS.find((c) => c.code === normalized);
    if (found?.symbol) return found.symbol;
    return normalized === "INR" ? "₹" : normalized || "₹";
}

export function formatVoucherCurrency(val, currencyCode = "INR", symbol = "", currencies = []) {
    const num = Number(val) || 0;
    const code = String(currencyCode || "INR").trim().toUpperCase() || "INR";
    try {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: code,
            maximumFractionDigits: 2
        }).format(num);
    } catch {
        const resolvedSymbol = symbol || getVoucherCurrencySymbol(code, currencies);
        return `${resolvedSymbol} ${num.toFixed(2)}`;
    }
}

/**
 * Validate VoucherAdd / VoucherEdit form state and build an API payload with consistent totals.
 */
export function validateAndBuildVoucherPayload(
    formData = {},
    { requireName = false, financeYears = null, selectedFinanceYear = null, isAdmin = true } = {}
) {
    const trimmedName = String(formData.name || "").trim();
    if (requireName && !trimmedName) {
        return { error: "Please enter a voucher number / reference." };
    }
    if (trimmedName.length > 250) {
        return { error: "Voucher number / reference cannot exceed 250 characters." };
    }

    const trimmedDescription = String(formData.description || "").trim();
    if (trimmedDescription.length > 250) {
        return { error: "Description / narration cannot exceed 250 characters." };
    }

    const hasAmount =
        formData.amount !== "" && formData.amount !== null && formData.amount !== undefined;
    const parsedAmount = Number(formData.amount);
    if (!hasAmount || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        return { error: "Please enter a valid base amount greater than zero." };
    }

    const parsedDiscount =
        formData.discount === "" || formData.discount === null || formData.discount === undefined
            ? 0
            : Number(formData.discount);
    if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 100) {
        return {
            error: "Discount percentage must be between 0% and 100% (cannot exceed base amount)."
        };
    }

    const parsedDiscountAmount =
        formData.discountAmount === "" ||
        formData.discountAmount === null ||
        formData.discountAmount === undefined
            ? 0
            : Number(formData.discountAmount);
    if (
        formData.discountMode === "amount" &&
        (!Number.isFinite(parsedDiscountAmount) ||
            parsedDiscountAmount < 0 ||
            parsedDiscountAmount > parsedAmount)
    ) {
        return { error: "Discount amount must be between 0 and the base amount." };
    }

    const parsedTax =
        formData.tax === "" || formData.tax === null || formData.tax === undefined
            ? 0
            : Number(formData.tax);
    if (!Number.isFinite(parsedTax) || parsedTax < 0 || parsedTax > 100) {
        return { error: "Tax / GST percentage must be between 0% and 100%." };
    }

    const parsedTaxAmount =
        formData.taxAmount === "" ||
        formData.taxAmount === null ||
        formData.taxAmount === undefined
            ? 0
            : Number(formData.taxAmount);
    if (
        formData.taxMode === "amount" &&
        (!Number.isFinite(parsedTaxAmount) || parsedTaxAmount < 0)
    ) {
        return { error: "Tax / GST amount cannot be negative." };
    }

    let calc;
    try {
        calc = findAmountValues(formData.amount, parsedDiscount, parsedTax, {
            strict: true,
            discountAmount:
                formData.discountMode === "amount" ? formData.discountAmount : undefined,
            taxAmount: formData.taxMode === "amount" ? formData.taxAmount : undefined
        });
    } catch (calcErr) {
        return { error: calcErr.message || "Invalid financial calculation inputs." };
    }

    if (!formData.companyBankId) {
        return { error: "Please select a company bank account." };
    }
    if (!formData.finanaceYearId) {
        return { error: "Please select a financial year." };
    }
    if (!formData.date) {
        return { error: "Please select a voucher date." };
    }
    const resolvedFy =
        selectedFinanceYear ||
        (Array.isArray(financeYears)
            ? financeYears.find((fy) => String(fy.id) === String(formData.finanaceYearId))
            : null);
    if (resolvedFy && !isAdmin && Number(resolvedFy.currentYear) !== 1) {
        return { error: "Accountants can only select the active Financial Year." };
    }
    if (resolvedFy && !isDateInFinancialYear(formData.date, resolvedFy)) {
        const range = getFinancialYearDateRange(resolvedFy);
        return {
            error: `Voucher date (${formData.date}) must fall within ${
                resolvedFy.name || "the selected Financial Year"
            }${range ? ` (${range.startDate} to ${range.endDate})` : ""}.`
        };
    }
    if (!formData.inchargeUserId) {
        return { error: "Please select an accountant in charge." };
    }

    const rawPaid =
        formData.paid !== "" && formData.paid !== undefined && formData.paid !== null
            ? roundMoney(formData.paid, 2)
            : formData.hasCustomPaid
            ? 0
            : calc.totalAmount;
    if (!Number.isFinite(rawPaid) || rawPaid < 0) {
        return { error: "Amount paid cannot be negative." };
    }
    if (rawPaid > calc.totalAmount) {
        return {
            error: `Amount paid (${rawPaid.toFixed(2)}) cannot exceed the net total (${calc.totalAmount.toFixed(2)}).`
        };
    }

    const validBalance = subMoney(calc.totalAmount, rawPaid);
    const parsedCurrencyId = Number(formData.currencyId);
    const currencyId =
        Number.isInteger(parsedCurrencyId) && parsedCurrencyId > 0 ? parsedCurrencyId : undefined;

    return {
        error: "",
        calc,
        payload: {
            type: formData.type === "IN" ? "IN" : "OUT",
            name: trimmedName ? trimmedName : requireName ? "" : undefined,
            description: trimmedDescription,
            currency: formData.currency || "INR",
            currencyId,
            amount: roundMoney(parsedAmount, 2),
            discount: calc.discount,
            tax: calc.tax,
            ...(formData.discountMode === "amount"
                ? { discountAmount: calc.discountAmount }
                : {}),
            ...(formData.taxMode === "amount"
                ? { taxAmount: calc.taxAmount }
                : {}),
            total: calc.totalAmount,
            paid: rawPaid,
            balance: validBalance,
            companyBankId: Number(formData.companyBankId),
            voucherHeadId: formData.voucherHeadId
                ? Number(formData.voucherHeadId)
                : requireName
                ? null
                : undefined,
            finanaceYearId: Number(formData.finanaceYearId),
            date: formData.date,
            inchargeUserId: Number(formData.inchargeUserId),
            voucher_document: formData.voucher_document !== undefined
                ? (formData.voucher_document ? String(formData.voucher_document).trim() : null)
                : undefined,
            status: formData.status === "inactive" ? "inactive" : "active"
        }
    };
}

/**
 * Extract clean file name from File object or URL path.
 * e.g. "https://.../Company/2026-11-13/purnama.png" -> "purnama.png"
 */
export function getDisplayFileName(file, url, fallback = "Image File") {
    if (file?.name) return file.name;
    const targetUrl = typeof url === "string" ? url : file?.preview || "";
    if (typeof targetUrl === "string" && targetUrl.trim()) {
        try {
            const cleanUrl = targetUrl.split("?")[0].split("#")[0];
            const segments = cleanUrl.split("/").filter(Boolean);
            const last = segments[segments.length - 1];
            if (last && !last.startsWith("blob:") && !last.startsWith("data:")) {
                return decodeURIComponent(last);
            }
        } catch {
            // fallback
        }
    }
    return fallback;
}

/**
 * Format a private document path/URL into a secure viewing URL.
 * Automatically extracts the relative key (e.g. Docs/... or Voucher/...) from any
 * direct Cloudflare R2 URL or local path and routes strictly to /api/docs/view/...
 * 
 * Secure by default:
 *   - Does NOT expose permanent tokens or bypass flags in query strings.
 *   - Protects private documents from being copied to a new tab or outside the website.
 */
export function getPrivateDocViewUrl(rawPath) {
    if (!rawPath) return "";
    const clean = String(rawPath).trim();

    // 1. Check for standard storage folder prefix (Docs/ or Voucher/)
    const docIdx = clean.search(/\b(?:Docs|Vouchers?)\//i);

    if (clean.includes("/api/docs/")) {
        return clean.split(/[?#]/)[0];
    }
    if (docIdx !== -1) {
        const key = clean.slice(docIdx).split(/[?#]/)[0];
        return `/api/docs/view/${key}`;
    }
    if (!clean.startsWith("http") && !clean.startsWith("/api")) {
        return `/api/docs/view/${clean.replace(/^\/+/, "").split(/[?#]/)[0]}`;
    }
    return clean.split(/[?#]/)[0];
}

export default findAmountValues;

