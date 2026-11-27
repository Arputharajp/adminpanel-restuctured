/**
 * ============================================================================
 * FINANCIAL & TRANSACTION HELPER (backend/utils/helper.js)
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

/**
 * Parse a finite number or decimal/scientific-notation string into exact { int: BigInt, scale: number }.
 * Returns null for empty, NaN, Infinity, or non-numeric values.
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

/**
 * Round { int, scale } using exact half-away-from-zero to targetDecimals.
 */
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

function roundMoney(val, decimals = 2) {
    const parts = parseDecimalParts(val);
    if (!parts) return 0;
    return centsToNumber(roundPartsToBigInt(parts, decimals), decimals);
}

function addMoney(...values) {
    let totalCents = 0n;
    for (const v of values) {
        const parts = parseDecimalParts(v);
        if (parts) totalCents += roundPartsToBigInt(parts, 2);
    }
    return centsToNumber(totalCents, 2);
}

function subMoney(a, b) {
    const pa = parseDecimalParts(a);
    const pb = parseDecimalParts(b);
    const ca = pa ? roundPartsToBigInt(pa, 2) : 0n;
    const cb = pb ? roundPartsToBigInt(pb, 2) : 0n;
    return centsToNumber(ca - cb, 2);
}

function mulMoney(amount, multiplier) {
    const pa = parseDecimalParts(amount);
    const pm = parseDecimalParts(multiplier);
    if (!pa || !pm) return 0;
    const prod = { int: pa.int * pm.int, scale: pa.scale + pm.scale };
    return centsToNumber(roundPartsToBigInt(prod, 2), 2);
}

/**
 * Exact percentage (part * 100 / base) rounded half-up to high decimal precision without
 * scientific notation, preserving accuracy even on multi-billion base amounts.
 */
function divideToRateString(part, base) {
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

function findAmountValues(amount, discount, tax, options = {}) {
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
            numDiscount = numAmount > 0 ? Number(divideToRateString(discountAmount, numAmount)) : 0;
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
            numTax = actualAmount > 0 ? Number(divideToRateString(taxAmount, actualAmount)) : 0;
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
 * Format a Date object as YYYY-MM-DD in local time (avoids UTC day shift).
 */
function formatLocalDate(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return "";
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
}

/**
 * Normalize an incoming date value (YYYY-MM-DD, ISO timestamp, or Date) to YYYY-MM-DD.
 */
function normalizeDateInput(val) {
    if (val === undefined || val === null || val === "") return null;
    if (val instanceof Date) return formatLocalDate(val);
    const str = String(val).trim();
    if (!str) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, d] = str.split("-").map(Number);
        const check = new Date(y, m - 1, d);
        if (check.getFullYear() === y && check.getMonth() === m - 1 && check.getDate() === d) {
            return str;
        }
        return null;
    }
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? null : formatLocalDate(parsed);
}

/**
 * Derive inclusive { startDate, endDate } (YYYY-MM-DD) for a Financial Year record.
 * Supports explicit startDate/endDate, "FY 2025-26", "FY25-26", "2025-2026" (Apr 1 - Mar 31),
 * or single-year fallback "2025" (Jan 1 - Dec 31).
 */
function getFinancialYearDateRange(fy) {
    if (!fy) return null;

    if (typeof fy === "object") {
        const explicitStart = normalizeDateInput(fy.startDate);
        const explicitEnd = normalizeDateInput(fy.endDate);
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
function isDateInFinancialYear(dateStr, fy) {
    const normalized = normalizeDateInput(dateStr);
    if (!normalized) return false;
    const range = getFinancialYearDateRange(fy);
    if (!range) return true;
    return normalized >= range.startDate && normalized <= range.endDate;
}

/**
 * Adjust a date to stay inside the given Financial Year range (prefers dateStr, then today, else boundary).
 */
function clampDateToFinancialYear(dateStr, fy, todayStr = formatLocalDate(new Date())) {
    const range = getFinancialYearDateRange(fy);
    const normalized = normalizeDateInput(dateStr);
    if (!range) return normalized || normalizeDateInput(todayStr) || formatLocalDate(new Date());
    if (normalized && normalized >= range.startDate && normalized <= range.endDate) {
        return normalized;
    }
    const normToday = normalizeDateInput(todayStr);
    if (normToday && normToday >= range.startDate && normToday <= range.endDate) {
        return normToday;
    }
    if (normalized && normalized < range.startDate) {
        return range.startDate;
    }
    return range.endDate;
}

findAmountValues.roundMoney = roundMoney;
findAmountValues.addMoney = addMoney;
findAmountValues.subMoney = subMoney;
findAmountValues.mulMoney = mulMoney;
findAmountValues.divideToRateString = divideToRateString;
findAmountValues.findAmountValues = findAmountValues;
findAmountValues.formatLocalDate = formatLocalDate;
findAmountValues.normalizeDateInput = normalizeDateInput;
findAmountValues.getFinancialYearDateRange = getFinancialYearDateRange;
findAmountValues.isDateInFinancialYear = isDateInFinancialYear;
findAmountValues.clampDateToFinancialYear = clampDateToFinancialYear;

module.exports = findAmountValues;

