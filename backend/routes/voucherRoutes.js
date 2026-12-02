/**
 * ============================================================================
 * VOUCHER MANAGEMENT ROUTES (backend/routes/voucherRoutes.js)
 * ============================================================================
 * 
 * Endpoints:
 *   - GET    /api/vouchers          - List vouchers (admin & Accountant)
 *   - GET    /api/vouchers/metadata - Dropdown options (heads, paymodes, branches, users)
 *   - GET    /api/vouchers/:id      - Get single voucher
 *   - POST   /api/vouchers          - Create voucher (entryUserId = req.user.id)
 *   - PUT    /api/vouchers/:id      - Update voucher (admin, or owner accountant)
 *   - DELETE /api/vouchers/:id      - Delete voucher (admin, or owner accountant)
 * 
 * Guard:
 *   - Requires authMiddleware (accessible to admin and Accountant)
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const { adminOnly } = authMiddleware;
const { notifyAdmins } = require("../utils/notificationHelper");
const { validId, uploadNone } = require("../utils/routeHelper");
const {
    findAmountValues,
    roundMoney,
    addMoney,
    subMoney,
    mulMoney,
    formatLocalDate,
    normalizeDateInput,
    getFinancialYearDateRange,
    isDateInFinancialYear,
    clampDateToFinancialYear
} = require("../utils/helper");

const router = express.Router();

function isAdminUser(currentUser = {}) {
    const role = String(currentUser?.role || "").toLowerCase();
    return role === "admin";
}

async function getUserDisplayName(currentUser = {}) {
    if (!currentUser) return "System User";
    if (currentUser.name && currentUser.role) {
        return `${currentUser.name} (${currentUser.role})`;
    }
    if (currentUser.id) {
        try {
            const [rows] = await sequelize.query("SELECT name, email, role FROM user WHERE id = ? LIMIT 1", { replacements: [currentUser.id] });
            if (rows.length > 0) {
                const u = rows[0];
                const displayName = u.name || (u.email ? u.email.split("@")[0] : `User #${u.id}`);
                const displayRole = u.role || currentUser.role || "Accountant";
                return `${displayName} (${displayRole})`;
            }
        } catch (_) {}
    }
    if (currentUser.name) return currentUser.name;
    if (currentUser.email) return `${currentUser.email} (${currentUser.role || "Accountant"})`;
    return currentUser.role || "Accountant";
}

function createHttpError(message, statusCode = 400) {
    const err = new Error(message);
    err.statusCode = statusCode;
    return err;
}

function formatMoney(value, currencyCode = "INR", symbol = "") {
    const num = Number(value) || 0;
    try {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: currencyCode || "INR",
            maximumFractionDigits: 2
        }).format(num);
    } catch {
        const prefix = symbol || currencyCode || "₹";
        return `${prefix} ${num.toFixed(2)}`;
    }
}

function hasValue(val) {
    return val !== undefined && val !== "" && val !== null;
}

function normalizeEntryRecord(row) {
    if (!row) return row;
    const amount = Number(row.amount) || 0;
    const discount = Number(row.discount) || 0;
    const tax = Number(row.tax) || 0;
    const total = Number(row.total) || 0;
    const paid = Number(row.paid) || 0;
    const balance = Number(row.balance) || 0;
    const rawRateStr = row.currencyExchangeRate ?? row.exchangeRate;
    const numericRate = Number(rawRateStr);
    const currencyExchangeRate = Number.isFinite(numericRate) && numericRate > 0 ? numericRate : 1;
    const rateInput = Number.isFinite(numericRate) && numericRate > 0 ? rawRateStr : 1;
    const isBaseCurrency = Boolean(row.isBaseCurrency ?? ((row.currency || "INR") === "INR"));
    const calc = findAmountValues(amount, discount, tax, { strict: false });

    return {
        ...row,
        amount,
        discount,
        tax,
        total,
        paid,
        balance,
        discountAmount: calc.discountAmount,
        actualAmount: calc.actualAmount,
        taxAmount: calc.taxAmount,
        currencyExchangeRate,
        isBaseCurrency,
        baseCurrencyTotal: mulMoney(total, rateInput)
    };
}

function parseAndValidateAmounts(data = {}, existing = null) {
    const hasAmountInput = hasValue(data.amount);
    const rawAmount = hasAmountInput ? data.amount : (existing ? existing.amount : NaN);
    if (!Number.isFinite(Number(rawAmount)) || Number(rawAmount) <= 0) {
        throw createHttpError("A valid positive amount is required");
    }
    const amount = roundMoney(rawAmount, 2);
    if (amount <= 0) {
        throw createHttpError("A valid positive amount is required");
    }

    const hasDiscountAmountInput = hasValue(data.discountAmount);
    const hasDiscountInput = hasValue(data.discount);
    const hasTaxAmountInput = hasValue(data.taxAmount);
    const hasTaxInput = hasValue(data.tax);
    const hasPaidInput = hasValue(data.paid);
    const hasFinancialInput =
        !existing ||
        hasAmountInput ||
        hasDiscountAmountInput ||
        hasDiscountInput ||
        hasTaxAmountInput ||
        hasTaxInput ||
        hasPaidInput;

    const rawDiscount = hasDiscountInput ? data.discount : (existing ? existing.discount || 0 : 0);
    if (!hasDiscountAmountInput && (!Number.isFinite(Number(rawDiscount)) || Number(rawDiscount) < 0 || Number(rawDiscount) > 100)) {
        throw createHttpError("Discount percentage must be between 0 and 100");
    }

    const rawTax = hasTaxInput ? data.tax : (existing ? existing.tax || 0 : 0);
    if (!hasTaxAmountInput) {
        if (!Number.isFinite(Number(rawTax)) || Number(rawTax) < 0) {
            throw createHttpError("Tax percentage cannot be negative");
        }
        if (hasFinancialInput && Number(rawTax) > 100) {
            throw createHttpError("Tax percentage must be between 0 and 100");
        }
    }

    let calc;
    try {
        calc = findAmountValues(amount, rawDiscount, rawTax, {
            strict: hasFinancialInput,
            ...(hasDiscountAmountInput ? { discountAmount: data.discountAmount } : {}),
            ...(hasTaxAmountInput ? { taxAmount: data.taxAmount } : {})
        });
    } catch (err) {
        throw createHttpError(err.message || "Invalid discount or tax amount", 400);
    }

    const { discount, tax, discountAmount, actualAmount, taxAmount, totalAmount: total } = calc;

    let rawPaid;
    if (hasPaidInput) {
        rawPaid = data.paid;
    } else if (existing && existing.paid !== undefined && existing.paid !== null && Number.isFinite(Number(existing.paid))) {
        rawPaid = existing.paid;
    } else {
        rawPaid = total;
    }

    if (!Number.isFinite(Number(rawPaid)) || Number(rawPaid) < 0) {
        throw createHttpError("Paid amount cannot be negative");
    }
    const paid = roundMoney(rawPaid, 2);

    if (hasFinancialInput && paid > total) {
        throw createHttpError("Paid amount cannot exceed net total amount", 400);
    }

    const balance = paid > total ? 0 : subMoney(total, paid);
    return { amount, discount, tax, discountAmount, actualAmount, taxAmount, total, paid, balance };
}

async function resolveCurrency(currencyInput, currencyIdInput, fallbackCode = "INR", fallbackId = null) {
    const hasExplicitCode =
        currencyInput !== undefined && currencyInput !== null && String(currencyInput).trim() !== "";
    const hasExplicitId =
        currencyIdInput !== undefined && currencyIdInput !== null && String(currencyIdInput).trim() !== "";

    let currency = hasExplicitCode
        ? String(currencyInput).trim().toUpperCase()
        : (fallbackCode || "INR");
    if (currency.length > 10) {
        throw createHttpError("Currency code cannot exceed 10 characters");
    }

    let currencyId = !hasExplicitId && !hasExplicitCode ? fallbackId : null;

    if (hasExplicitId) {
        const parsedId = Number(currencyIdInput);
        if (!Number.isInteger(parsedId) || parsedId <= 0) {
            throw createHttpError("Invalid currency selection");
        }
        const [cRows] = await sequelize.query("SELECT id, code FROM currency WHERE id = ?", { replacements: [parsedId] });
        if (cRows.length === 0) {
            throw createHttpError("Selected currency does not exist in records");
        }
        currency = cRows[0].code;
        currencyId = cRows[0].id;
    } else if (currency) {
        const [cRows] = await sequelize.query("SELECT id, code FROM currency WHERE UPPER(code) = ? LIMIT 1", { replacements: [currency] });
        if (cRows.length > 0) {
            currencyId = cRows[0].id;
            currency = cRows[0].code;
        }
    }

    if (!currencyId && !hasExplicitCode && !hasExplicitId) {
        const [baseCur] = await sequelize.query("SELECT id, code FROM currency WHERE isBaseCurrency = 1 LIMIT 1");
        if (baseCur.length > 0) {
            currencyId = baseCur[0].id;
            currency = baseCur[0].code;
        }
    }

    return { currency: currency || "INR", currencyId };
}

async function generateUniqueVoucherName(startOffset = 0) {
    const yearNum = new Date().getFullYear();
    const prefix = `VCH-${yearNum}-`;
    const seqRegex = new RegExp(`^VCH-${yearNum}-(\\d+)$`);
    const [existingRows] = await sequelize.query("SELECT name FROM voucher WHERE name LIKE ?", { replacements: [`${prefix}%`] });
    let maxSeq = 0;
    for (const row of existingRows || []) {
        const match = seqRegex.exec(String(row.name || "").trim());
        if (match) {
            const num = Number(match[1]);
            if (Number.isInteger(num) && num > maxSeq) {
                maxSeq = num;
            }
        }
    }
    let nextSeq = maxSeq + 1 + startOffset;
    let candidate = `${prefix}${String(nextSeq).padStart(4, "0")}`;
    while (true) {
        const [existing] = await sequelize.query("SELECT id FROM voucher WHERE name = ?", { replacements: [candidate] });
        if (existing.length === 0) return candidate;
        nextSeq += 1;
        candidate = `${prefix}${String(nextSeq).padStart(4, "0")}`;
    }
}

async function validateVoucherRelations({
    companyBankId,
    finanaceYearId,
    voucherHeadId,
    inchargeUserId,
    voucherDate = null,
    currentUser = {},
    enforceDateRange = Boolean(voucherDate)
}) {
    if (!companyBankId || !Number.isInteger(companyBankId) || companyBankId <= 0) {
        throw createHttpError("Company Bank / Cash Mode is required");
    }
    const [validBank] = await sequelize.query("SELECT id FROM companybank WHERE id = ?", { replacements: [companyBankId] });
    if (validBank.length === 0) {
        throw createHttpError("Selected Company Bank / Cash Mode does not exist in records");
    }

    if (!finanaceYearId || !Number.isInteger(finanaceYearId) || finanaceYearId <= 0) {
        throw createHttpError("Financial Year is required");
    }
    const [validFy] = await sequelize.query(
        "SELECT id, name, code, description, currentYear, closed, status FROM financeyear WHERE id = ?",
        { replacements: [finanaceYearId] }
    );
    if (validFy.length === 0) {
        throw createHttpError("Selected Financial Year does not exist in records");
    }
    const selectedFy = validFy[0];
    if (selectedFy.status && String(selectedFy.status).toLowerCase() !== "active") {
        throw createHttpError("Selected Financial Year is inactive");
    }
    if (
        currentUser?.role &&
        !isAdminUser(currentUser) &&
        selectedFy.currentYear !== undefined &&
        Number(selectedFy.currentYear) !== 1
    ) {
        throw createHttpError("Staff can only add or edit vouchers under the active Financial Year", 403);
    }
    if (enforceDateRange && voucherDate && !isDateInFinancialYear(voucherDate, selectedFy)) {
        const range = getFinancialYearDateRange(selectedFy);
        throw createHttpError(
            `Voucher date (${voucherDate}) must be within ${selectedFy.name || "selected Financial Year"}${
                range ? ` (${range.startDate} to ${range.endDate})` : ""
            }`
        );
    }

    if (!inchargeUserId || !Number.isInteger(inchargeUserId) || inchargeUserId <= 0) {
        throw createHttpError("Staff In-Charge is required");
    }
    const [validUser] = await sequelize.query("SELECT id FROM user WHERE id = ?", { replacements: [inchargeUserId] });
    if (validUser.length === 0) {
        throw createHttpError("Selected Staff In-Charge does not exist in records");
    }

    if (voucherHeadId !== null && voucherHeadId !== undefined) {
        if (!Number.isInteger(voucherHeadId) || voucherHeadId <= 0) {
            throw createHttpError("Invalid Voucher Head selection");
        }
        const [validHead] = await sequelize.query("SELECT id FROM voucherhead WHERE id = ?", { replacements: [voucherHeadId] });
        if (validHead.length === 0) {
            throw createHttpError("Selected Voucher Head does not exist in records");
        }
    }

    return selectedFy;
}

async function fetchVoucherById(id) {
    const sql = `
        SELECT 
            v.*,
            DATE_FORMAT(v.date, '%Y-%m-%d') as date,
            COALESCE(cur.code, v.currency, 'INR') as currency,
            COALESCE(cur.id, v.currencyId) as currencyId,
            COALESCE(cur.name, CASE WHEN COALESCE(v.currency, 'INR') = 'INR' THEN 'Indian Rupee' ELSE v.currency END) as currencyName,
            COALESCE(cur.symbol, CASE WHEN COALESCE(v.currency, 'INR') = 'INR' THEN '₹' ELSE v.currency END) as currencySymbol,
            COALESCE(cur.exchangeRate, 1) as currencyExchangeRate,
            COALESCE(cur.isBaseCurrency, CASE WHEN COALESCE(cur.code, v.currency, 'INR') = 'INR' THEN 1 ELSE 0 END) as isBaseCurrency,
            u.name as inchargeName,
            u.role as inchargeRole,
            u.email as inchargeEmail,
            cu.name as createdByName,
            cb.name as bankName,
            vh.name as headName,
            vh.description as headDescription,
            fy.name as fyName,
            fy.code as fyCode
        FROM voucher v
        LEFT JOIN user u ON v.inchargeUserId = u.id
        LEFT JOIN user cu ON v.createdBy = cu.id
        LEFT JOIN companybank cb ON v.companyBankId = cb.id
        LEFT JOIN voucherhead vh ON v.voucherHeadId = vh.id
        LEFT JOIN financeyear fy ON v.finanaceYearId = fy.id
        LEFT JOIN currency cur ON (v.currencyId = cur.id OR (v.currencyId IS NULL AND v.currency = cur.code))
        WHERE v.id = ?
    `;
    const [rows] = await sequelize.query(sql, { replacements: [id] });
    if (!rows || rows.length === 0) {
        throw createHttpError("Voucher not found", 404);
    }
    return normalizeEntryRecord(rows[0]);
}

// Dropdown metadata
router.get("/metadata", authMiddleware, async (req, res) => {
    try {
        const currentUser = req.user || {};
        const includeAllFinanceYears = req.query?.scope === "filter" || req.query?.includeAllFinanceYears === "true" || req.query?.allFinanceYears === "true";
        const isAdmin = !currentUser?.role || isAdminUser(currentUser);
        const showAllFinanceYears = isAdmin || Boolean(includeAllFinanceYears);

        const [banks] = await sequelize.query(
            "SELECT id, name, description FROM companybank WHERE status = 'active' ORDER BY id ASC"
        );
        const fySql = showAllFinanceYears
            ? "SELECT id, name, code, description, currentYear, closed, status FROM financeyear WHERE status = 'active' ORDER BY id DESC"
            : "SELECT id, name, code, description, currentYear, closed, status FROM financeyear WHERE status = 'active' AND currentYear = 1 ORDER BY id DESC";
        const [rawFinanceYears] = await sequelize.query(fySql);
        const financeYears = (rawFinanceYears || []).map((fy) => {
            const range = getFinancialYearDateRange(fy);
            return {
                ...fy,
                startDate: range?.startDate || null,
                endDate: range?.endDate || null
            };
        });
        const [users] = await sequelize.query(
            "SELECT id, name, email, role, mobile FROM user WHERE status = 'active' ORDER BY name ASC"
        );
        const [voucherHeads] = await sequelize.query(
            "SELECT id, name, description FROM voucherhead WHERE status = 'active' ORDER BY name ASC"
        );
        const [companies] = await sequelize.query(
            "SELECT id, name FROM company WHERE status = 'active' ORDER BY name ASC"
        );
        const [currencies] = await sequelize.query(
            "SELECT id, name, code, symbol, exchangeRate, isBaseCurrency, decimalPlaces FROM currency WHERE status = 'active' ORDER BY isBaseCurrency DESC, name ASC"
        );

        return res.json({
            success: true,
            data: {
                banks,
                financeYears,
                inchargeUsers: users,
                voucherHeads,
                companies,
                types: [
                    { id: "OUT", label: "OUT (Payment / Cash Out)", badge: "rose" },
                    { id: "IN", label: "IN (Receipt / Cash In)", badge: "emerald" }
                ],
                currencies: currencies.map((c) => ({
                    id: c.id,
                    value: c.code,
                    code: c.code,
                    name: c.name,
                    symbol: c.symbol || c.code,
                    label: `${c.code} — ${c.name} (${c.symbol || c.code})`,
                    exchangeRate: Number(c.exchangeRate) || 1,
                    decimalPlaces: c.decimalPlaces || 2,
                    isBaseCurrency: Boolean(c.isBaseCurrency)
                }))
            }
        });
    } catch (error) {
        console.error("Get voucher metadata error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: "Failed to retrieve voucher dropdown options"
        });
    }
});

// Bank & Cash mode accounts (Only admin can add new accounts)
router.get("/banks", authMiddleware, async (req, res) => {
    try {
        const [banks] = await sequelize.query(
            "SELECT id, name, description, companyId, status FROM companybank WHERE status = 'active' ORDER BY id ASC"
        );
        return res.json({
            success: true,
            data: banks
        });
    } catch (error) {
        console.error("List banks error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve bank accounts"
        });
    }
});

router.post("/banks", authMiddleware, adminOnly, async (req, res) => {
    try {
        const data = req.body || {};
        const currentUser = req.user || {};
        const name = data.name ? data.name.trim() : "";
        if (!name) {
            return res.status(400).json({ success: false, message: "Account / Bank Name is required" });
        }

        const [existing] = await sequelize.query("SELECT id FROM companybank WHERE LOWER(name) = LOWER(?)", { replacements: [name] });
        if (existing.length > 0) {
            return res.status(400).json({ success: false, message: `An account named "${name}" already exists` });
        }

        const description = data.description ? data.description.trim() : null;
        let companyId = data.companyId ? Number(data.companyId) : 3;
        const [companies] = await sequelize.query("SELECT id FROM company WHERE id = ?", { replacements: [companyId] });
        if (companies.length === 0) {
            const [firstCo] = await sequelize.query("SELECT id FROM company LIMIT 1");
            companyId = firstCo.length > 0 ? firstCo[0].id : 3;
        }

        const createdBy = currentUser?.id ? Number(currentUser.id) : 1;
        const status = data.status && data.status.toLowerCase() === "inactive" ? "inactive" : "active";

        const [insertId] = await sequelize.query(
            "INSERT INTO companybank (name, description, companyId, createdBy, status) VALUES (?, ?, ?, ?, ?)",
            { replacements: [name, description, companyId, createdBy, status] }
        );

        const [newRow] = await sequelize.query(
            "SELECT id, name, description, companyId, status FROM companybank WHERE id = ?",
            { replacements: [insertId] }
        );

        return res.status(201).json({
            success: true,
            message: `Bank/Cash account "${name}" created successfully`,
            data: newRow[0]
        });
    } catch (error) {
        console.error("Create bank error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to create bank/cash account"
        });
    }
});

// Currencies from database currency table (Only admin can add new currencies)
router.get("/currencies", authMiddleware, async (req, res) => {
    try {
        const [currencies] = await sequelize.query(
            "SELECT id, name, code, symbol, exchangeRate, isBaseCurrency, decimalPlaces, status FROM currency WHERE status = 'active' ORDER BY isBaseCurrency DESC, name ASC"
        );
        const data = (currencies || []).map((c) => ({
            ...c,
            exchangeRate: Number(c.exchangeRate) || 1,
            decimalPlaces: Number(c.decimalPlaces) || 2,
            isBaseCurrency: Boolean(c.isBaseCurrency)
        }));
        return res.json({
            success: true,
            data
        });
    } catch (error) {
        console.error("List currencies error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve currencies"
        });
    }
});

router.post("/currencies", authMiddleware, adminOnly, async (req, res) => {
    try {
        const data = req.body || {};
        const name = data.name ? data.name.trim() : "";
        const code = data.code ? data.code.trim().toUpperCase() : "";
        const symbol = data.symbol ? data.symbol.trim() : code;

        if (!name || !code) {
            throw createHttpError("Currency Name and Currency Code are required");
        }
        if (code.length > 10) {
            throw createHttpError("Currency Code cannot exceed 10 characters");
        }
        if (name.length > 100) {
            throw createHttpError("Currency Name cannot exceed 100 characters");
        }
        if (symbol.length > 10) {
            throw createHttpError("Currency Symbol cannot exceed 10 characters");
        }

        const [existing] = await sequelize.query(
            "SELECT id FROM currency WHERE LOWER(code) = LOWER(?) OR LOWER(name) = LOWER(?)",
            { replacements: [code, name] }
        );
        if (existing.length > 0) {
            throw createHttpError(`Currency "${code}" or "${name}" already exists in the currency table`);
        }

        const hasExchangeRate = data.exchangeRate !== undefined && data.exchangeRate !== null && String(data.exchangeRate).trim() !== "";
        const exchangeRate = hasExchangeRate ? Number(data.exchangeRate) : 1.0;
        if (!Number.isFinite(exchangeRate) || exchangeRate <= 0) {
            throw createHttpError("Exchange rate must be a positive number");
        }

        const hasDecimalPlaces = data.decimalPlaces !== undefined && data.decimalPlaces !== null && String(data.decimalPlaces).trim() !== "";
        const decimalPlaces = hasDecimalPlaces ? Number(data.decimalPlaces) : 2;
        if (!Number.isInteger(decimalPlaces) || decimalPlaces < 0 || decimalPlaces > 6) {
            throw createHttpError("Decimal places must be an integer between 0 and 6");
        }

        const isBaseCurrency = data.isBaseCurrency ? 1 : 0;
        const status = data.status && String(data.status).toLowerCase() === "inactive" ? "inactive" : "active";

        const [insertId] = await sequelize.query(
            "INSERT INTO currency (name, code, symbol, exchangeRate, decimalPlaces, isBaseCurrency, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
            { replacements: [name, code, symbol, exchangeRate, decimalPlaces, isBaseCurrency, status] }
        );

        const [newRow] = await sequelize.query(
            "SELECT id, name, code, symbol, exchangeRate, decimalPlaces, isBaseCurrency, status FROM currency WHERE id = ?",
            { replacements: [insertId] }
        );

        return res.status(201).json({
            success: true,
            message: `Currency "${code} — ${name}" created successfully in database`,
            data: {
                ...newRow[0],
                value: newRow[0].code,
                label: `${newRow[0].code} — ${newRow[0].name} (${newRow[0].symbol})`
            }
        });
    } catch (error) {
        console.error("Create currency error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to create currency"
        });
    }
});

// CRUD
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query;
        const currentUser = req.user || {};
        const isAccountant = !isAdminUser(currentUser);
        let whereClause = "WHERE 1=1";
        const queryParams = [];

        const parseIds = (val) => {
            if (!val) return [];
            if (Array.isArray(val)) return val.map(Number).filter((n) => !isNaN(n) && n > 0);
            return String(val)
                .split(",")
                .map((s) => Number(s.trim()))
                .filter((n) => !isNaN(n) && n > 0);
        };

        const normalizedScope = String(params.scope || "").trim().toLowerCase();
        const currentUserId = Number(currentUser?.id);

        if (isAccountant || normalizedScope === "my") {
            if (Number.isInteger(currentUserId) && currentUserId > 0) {
                whereClause += " AND (v.inchargeUserId = ? OR v.createdBy = ?)";
                queryParams.push(currentUserId, currentUserId);
            } else {
                whereClause += " AND 1=0";
            }
        }

        if (params.inchargeUserId && params.inchargeUserId !== "all") {
            whereClause += " AND v.inchargeUserId = ?";
            queryParams.push(params.inchargeUserId);
        }

        const inchargeUserIds = parseIds(params.inchargeUserIds);
        if (inchargeUserIds.length > 0) {
            whereClause += ` AND v.inchargeUserId IN (${inchargeUserIds.map(() => "?").join(",")})`;
            queryParams.push(...inchargeUserIds);
        }

        if (params.type && params.type !== "all") {
            whereClause += " AND v.type = ?";
            queryParams.push(params.type.toUpperCase());
        }

        const bankFilterId = params.bankId || params.companyBankId;
        if (bankFilterId && bankFilterId !== "all") {
            whereClause += " AND v.companyBankId = ?";
            queryParams.push(bankFilterId);
        }
        const bankIds = parseIds(params.bankIds);
        if (bankIds.length > 0) {
            whereClause += ` AND v.companyBankId IN (${bankIds.map(() => "?").join(",")})`;
            queryParams.push(...bankIds);
        }

        const companyIds = parseIds(params.companyIds || params.companyId);
        if (companyIds.length > 0) {
            whereClause += ` AND cb.companyId IN (${companyIds.map(() => "?").join(",")})`;
            queryParams.push(...companyIds);
        }

        const fyIds = parseIds(params.financeYearIds || params.financeYearId || params.finanaceYearId);
        if (fyIds.length > 0) {
            whereClause += ` AND v.finanaceYearId IN (${fyIds.map(() => "?").join(",")})`;
            queryParams.push(...fyIds);
        }

        const headFilterId = params.headId || params.voucherHeadId;
        if (headFilterId && headFilterId !== "all") {
            whereClause += " AND v.voucherHeadId = ?";
            queryParams.push(headFilterId);
        }
        const headIds = parseIds(params.headIds);
        if (headIds.length > 0) {
            whereClause += ` AND v.voucherHeadId IN (${headIds.map(() => "?").join(",")})`;
            queryParams.push(...headIds);
        }

        if (params.status && params.status !== "all") {
            whereClause += " AND v.status = ?";
            queryParams.push(params.status.toLowerCase());
        }

        if (params.startDate) {
            whereClause += " AND COALESCE(v.date, DATE(v.createdAt)) >= ?";
            queryParams.push(params.startDate);
        }
        if (params.endDate) {
            whereClause += " AND COALESCE(v.date, DATE(v.createdAt)) <= ?";
            queryParams.push(params.endDate);
        }

        if (params.search && params.search.trim()) {
            const q = `%${params.search.trim()}%`;
            whereClause += ` AND (
                v.name LIKE ? OR
                v.description LIKE ? OR
                u.name LIKE ? OR
                cu.name LIKE ? OR
                cb.name LIKE ? OR
                c.name LIKE ? OR
                vh.name LIKE ? OR
                fy.name LIKE ? OR
                CAST(v.total AS CHAR) LIKE ? OR
                CAST(v.amount AS CHAR) LIKE ?
            )`;
            queryParams.push(q, q, q, q, q, q, q, q, q, q);
        }

        const hasExplicitStatus = Boolean(params.status && String(params.status).toLowerCase() !== "all");
        const aggWhereClause = hasExplicitStatus
            ? whereClause
            : `${whereClause} AND LOWER(COALESCE(v.status, 'active')) = 'active'`;

        const countSql = `
            SELECT COUNT(*) as totalCount
            FROM voucher v
            LEFT JOIN user u ON v.inchargeUserId = u.id
            LEFT JOIN user cu ON v.createdBy = cu.id
            LEFT JOIN companybank cb ON v.companyBankId = cb.id
            LEFT JOIN company c ON cb.companyId = c.id
            LEFT JOIN voucherhead vh ON v.voucherHeadId = vh.id
            LEFT JOIN financeyear fy ON v.finanaceYearId = fy.id
            ${whereClause}
        `;

        const aggSql = `
            SELECT 
                v.id,
                v.type,
                v.status,
                v.amount,
                v.discount,
                v.tax,
                v.total,
                v.paid,
                v.balance,
                COALESCE(cur.code, v.currency, 'INR') as currency,
                COALESCE(cur.symbol, CASE WHEN COALESCE(v.currency, 'INR') = 'INR' THEN '₹' ELSE v.currency END) as currencySymbol,
                COALESCE(cur.exchangeRate, 1) as exchangeRate
            FROM voucher v
            LEFT JOIN user u ON v.inchargeUserId = u.id
            LEFT JOIN user cu ON v.createdBy = cu.id
            LEFT JOIN companybank cb ON v.companyBankId = cb.id
            LEFT JOIN company c ON cb.companyId = c.id
            LEFT JOIN voucherhead vh ON v.voucherHeadId = vh.id
            LEFT JOIN financeyear fy ON v.finanaceYearId = fy.id
            LEFT JOIN currency cur ON (v.currencyId = cur.id OR (v.currencyId IS NULL AND v.currency = cur.code))
            ${aggWhereClause}
        `;

        const [[countResult], [aggRows]] = await Promise.all([
            sequelize.query(countSql, { replacements: queryParams }),
            sequelize.query(aggSql, { replacements: queryParams })
        ]);
        const total = Number(countResult?.[0]?.totalCount) || 0;

        const createEmptySummary = () => ({
            count: 0,
            totalAmount: 0,
            totalDiscount: 0,
            totalTax: 0,
            total: 0,
            totalPaid: 0,
            totalBalance: 0
        });
        const inSummary = createEmptySummary();
        const outSummary = createEmptySummary();
        const byCurrency = {};

        for (const row of aggRows || []) {
            const typeKey = String(row.type || "OUT").toUpperCase() === "IN" ? "IN" : "OUT";
            const code = row.currency || "INR";
            const symbol = row.currencySymbol || (code === "INR" ? "₹" : code);
            const rawRateStr = row.exchangeRate !== undefined && row.exchangeRate !== null ? row.exchangeRate : 1;
            const numericRate = Number(rawRateStr);
            const rate = Number.isFinite(numericRate) && numericRate > 0 ? rawRateStr : 1;
            const rateNum = Number.isFinite(numericRate) && numericRate > 0 ? numericRate : 1;

            const calc = findAmountValues(row.amount || 0, row.discount || 0, row.tax || 0, { strict: false });
            const nativeAmount = roundMoney(row.amount || 0, 2);
            const nativeDisc = calc.discountAmount;
            const nativeTax = calc.taxAmount;
            const nativeTotal = row.total !== undefined && row.total !== null ? roundMoney(row.total, 2) : calc.totalAmount;
            const nativePaid = roundMoney(row.paid || 0, 2);
            const nativeBal = row.balance !== undefined && row.balance !== null
                ? roundMoney(row.balance, 2)
                : Math.max(0, subMoney(nativeTotal, nativePaid));

            const baseAmount = mulMoney(nativeAmount, rate);
            const baseDisc = mulMoney(nativeDisc, rate);
            const baseTax = mulMoney(nativeTax, rate);
            const baseTotal = mulMoney(nativeTotal, rate);
            const basePaid = mulMoney(nativePaid, rate);
            const baseBal = mulMoney(nativeBal, rate);

            const bucket = typeKey === "IN" ? inSummary : outSummary;
            bucket.count += 1;
            bucket.totalAmount = addMoney(bucket.totalAmount, baseAmount);
            bucket.totalDiscount = addMoney(bucket.totalDiscount, baseDisc);
            bucket.totalTax = addMoney(bucket.totalTax, baseTax);
            bucket.total = addMoney(bucket.total, baseTotal);
            bucket.totalPaid = addMoney(bucket.totalPaid, basePaid);
            bucket.totalBalance = addMoney(bucket.totalBalance, baseBal);

            if (!byCurrency[code]) {
                byCurrency[code] = {
                    code,
                    symbol,
                    exchangeRate: rateNum,
                    in: createEmptySummary(),
                    out: createEmptySummary(),
                    netTotal: 0,
                    baseNetTotal: 0
                };
            }
            const curBucket = typeKey === "IN" ? byCurrency[code].in : byCurrency[code].out;
            curBucket.count += 1;
            curBucket.totalAmount = addMoney(curBucket.totalAmount, nativeAmount);
            curBucket.totalDiscount = addMoney(curBucket.totalDiscount, nativeDisc);
            curBucket.totalTax = addMoney(curBucket.totalTax, nativeTax);
            curBucket.total = addMoney(curBucket.total, nativeTotal);
            curBucket.totalPaid = addMoney(curBucket.totalPaid, nativePaid);
            curBucket.totalBalance = addMoney(curBucket.totalBalance, nativeBal);
            byCurrency[code].netTotal = subMoney(byCurrency[code].in.total, byCurrency[code].out.total);
            byCurrency[code].baseNetTotal = mulMoney(byCurrency[code].netTotal, rate);
        }

        const totalIn = inSummary.total;
        const totalOut = outSummary.total;
        const netAmount = subMoney(totalIn, totalOut);
        const totalVolume = addMoney(totalIn, totalOut);
        const totalDiscount = addMoney(inSummary.totalDiscount, outSummary.totalDiscount);
        const totalTax = addMoney(inSummary.totalTax, outSummary.totalTax);
        const totalAmount = subMoney(inSummary.totalAmount, outSummary.totalAmount);
        const totalPaid = subMoney(inSummary.totalPaid, outSummary.totalPaid);
        const totalBalance = subMoney(inSummary.totalBalance, outSummary.totalBalance);

        const dir = (params.orderDir || params.direction || "").toLowerCase() === "asc" ? "ASC" : "DESC";
        let orderClause = "ORDER BY v.id DESC";

        const orderField = (params.orderBy || params.sort || "").toLowerCase();
        if (orderField === "head" || orderField === "voucherhead" || orderField === "voucher_head") {
            orderClause = `ORDER BY COALESCE(vh.name, '') ${dir}, v.id DESC`;
        } else if (orderField === "amount" || orderField === "total") {
            orderClause = `ORDER BY v.total ${dir}, v.id DESC`;
        } else if (orderField === "date") {
            orderClause = `ORDER BY COALESCE(v.date, DATE(v.createdAt)) ${dir}, v.id DESC`;
        } else if (orderField === "name" || orderField === "voucherno") {
            orderClause = `ORDER BY v.name ${dir}, v.id DESC`;
        }

        const isAll = params.pageSize === "all" || params.all === "true" || params.all === true;
        const page = Math.max(1, parseInt(params.page, 10) || 1);
        const pageSize = isAll ? Math.max(1, total || 5000) : Math.max(1, parseInt(params.pageSize, 10) || 15);
        const offset = isAll ? 0 : (page - 1) * pageSize;
        const totalPages = Math.ceil(total / pageSize) || 1;

        const dataSql = `
            SELECT 
                v.id,
                v.type,
                v.name,
                v.description,
                COALESCE(cur.code, v.currency, 'INR') as currency,
                COALESCE(cur.id, v.currencyId) as currencyId,
                COALESCE(cur.name, CASE WHEN COALESCE(v.currency, 'INR') = 'INR' THEN 'Indian Rupee' ELSE v.currency END) as currencyName,
                COALESCE(cur.symbol, CASE WHEN COALESCE(v.currency, 'INR') = 'INR' THEN '₹' ELSE v.currency END) as currencySymbol,
                COALESCE(cur.exchangeRate, 1) as currencyExchangeRate,
                COALESCE(cur.isBaseCurrency, CASE WHEN COALESCE(cur.code, v.currency, 'INR') = 'INR' THEN 1 ELSE 0 END) as isBaseCurrency,
                v.amount,
                v.discount,
                v.tax,
                v.total,
                v.paid,
                v.balance,
                v.voucher_document,
                v.finanaceYearId,
                DATE_FORMAT(v.date, '%Y-%m-%d') as date,
                v.companyBankId,
                v.voucherHeadId,
                v.inchargeUserId,
                v.createdBy,
                v.updatedBy,
                v.createdAt,
                v.updatedAt,
                v.status,
                u.name as inchargeName,
                u.role as inchargeRole,
                u.email as inchargeEmail,
                cu.name as createdByName,
                cu.role as createdByRole,
                cb.name as bankName,
                cb.companyId as companyId,
                c.name as companyName,
                vh.name as headName,
                vh.description as headDescription,
                fy.name as fyName,
                fy.code as fyCode
            FROM voucher v
            LEFT JOIN user u ON v.inchargeUserId = u.id
            LEFT JOIN user cu ON v.createdBy = cu.id
            LEFT JOIN companybank cb ON v.companyBankId = cb.id
            LEFT JOIN company c ON cb.companyId = c.id
            LEFT JOIN voucherhead vh ON v.voucherHeadId = vh.id
            LEFT JOIN financeyear fy ON v.finanaceYearId = fy.id
            LEFT JOIN currency cur ON (v.currencyId = cur.id OR (v.currencyId IS NULL AND v.currency = cur.code))
            ${whereClause}
            ${orderClause}
            LIMIT ? OFFSET ?
        `;

        const [records] = await sequelize.query(dataSql, { replacements: [...queryParams, pageSize, offset] });
        const normalizedRecords = (records || []).map(normalizeEntryRecord);

        return res.json({
            success: true,
            total,
            activeCount: inSummary.count + outSummary.count,
            baseCurrency: "INR",
            baseCurrencySymbol: "₹",
            totalIn,
            totalOut,
            totalAmount,
            totalDiscount,
            totalTax,
            totalVolume,
            totalPaid,
            totalBalance,
            netAmount,
            inSummary,
            outSummary,
            byCurrency,
            page,
            pageSize,
            totalPages,
            data: normalizedRecords
        });
    } catch (error) {
        console.error("List vouchers error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve vouchers"
        });
    }
});

router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid voucher ID" });
        }
        const data = await fetchVoucherById(id);
        const currentUser = req.user || {};
        if (!isAdminUser(currentUser)) {
            const uid = Number(currentUser.id);
            if (Number(data.createdBy) !== uid && Number(data.inchargeUserId) !== uid) {
                return res.status(403).json({
                    success: false,
                    message: "You do not have permission to view this voucher"
                });
            }
        }
        return res.json({
            success: true,
            data
        });
    } catch (error) {
        console.error("Get voucher error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Voucher not found"
        });
    }
});

router.post("/add", authMiddleware, uploadNone, async (req, res) => {
    try {
        const data = req.body || {};
        const currentUser = req.user || {};
        const { amount, discount, tax, total, paid, balance } = parseAndValidateAmounts(data);

        let type = "OUT";
        if (data.type !== undefined && data.type !== null && String(data.type).trim() !== "") {
            const normType = String(data.type).trim().toUpperCase();
            if (normType !== "IN" && normType !== "OUT") {
                throw createHttpError("Voucher type must be IN or OUT");
            }
            type = normType;
        }

        const hasUserProvidedName = Boolean(data.name && String(data.name).trim());
        let voucherName = hasUserProvidedName ? String(data.name).trim() : await generateUniqueVoucherName();
        if (hasUserProvidedName) {
            if (voucherName.length > 250) {
                throw createHttpError("Voucher number / reference cannot exceed 250 characters");
            }
            const [existing] = await sequelize.query("SELECT id FROM voucher WHERE name = ?", { replacements: [voucherName] });
            if (existing.length > 0) {
                throw createHttpError(`Voucher number "${voucherName}" already exists`);
            }
        }

        const rawFyInput = data.finanaceYearId !== undefined ? data.finanaceYearId : data.financeYearId;
        const hasExplicitFy = rawFyInput !== undefined && rawFyInput !== null && String(rawFyInput).trim() !== "";
        let finanaceYearId = hasExplicitFy ? Number(rawFyInput) : null;
        if (!hasExplicitFy) {
            const [fy] = await sequelize.query("SELECT id FROM financeyear WHERE currentYear = 1 AND status = 'active' ORDER BY id DESC LIMIT 1");
            if (fy.length > 0) {
                finanaceYearId = fy[0].id;
            } else {
                const [anyFy] = await sequelize.query("SELECT id FROM financeyear ORDER BY id DESC LIMIT 1");
                finanaceYearId = anyFy.length > 0 ? anyFy[0].id : null;
            }
        }

        const hasExplicitBank = data.companyBankId !== undefined && data.companyBankId !== null && String(data.companyBankId).trim() !== "";
        let companyBankId = hasExplicitBank ? Number(data.companyBankId) : null;
        if (!hasExplicitBank) {
            const [banks] = await sequelize.query("SELECT id FROM companybank WHERE status = 'active' ORDER BY id ASC LIMIT 1");
            companyBankId = banks.length > 0 ? banks[0].id : null;
        }

        const hasExplicitIncharge = data.inchargeUserId !== undefined && data.inchargeUserId !== null && String(data.inchargeUserId).trim() !== "";
        const inchargeUserId = hasExplicitIncharge
            ? Number(data.inchargeUserId)
            : (currentUser.id ? Number(currentUser.id) : null);
        const voucherHeadId = data.voucherHeadId !== undefined && data.voucherHeadId !== null && data.voucherHeadId !== ""
            ? Number(data.voucherHeadId)
            : null;

        let voucherDate = null;
        if (data.date !== undefined && data.date !== null && String(data.date).trim() !== "") {
            voucherDate = normalizeDateInput(data.date);
            if (!voucherDate) {
                throw createHttpError("Invalid voucher date format");
            }
        }

        const selectedFy = await validateVoucherRelations({
            companyBankId,
            finanaceYearId,
            voucherHeadId,
            inchargeUserId,
            voucherDate,
            currentUser,
            enforceDateRange: Boolean(voucherDate)
        });

        if (!voucherDate) {
            voucherDate = clampDateToFinancialYear(formatLocalDate(new Date()), selectedFy);
        }

        const createdBy = currentUser.id ? Number(currentUser.id) : 1;
        const description = data.description !== undefined && data.description !== null ? String(data.description).trim() : "";
        if (description.length > 250) {
            throw createHttpError("Description cannot exceed 250 characters");
        }

        const { currency, currencyId } = await resolveCurrency(data.currency, data.currencyId);

        let status = "active";
        if (data.status !== undefined && data.status !== null && String(data.status).trim() !== "") {
            const normStatus = String(data.status).trim().toLowerCase();
            if (normStatus !== "active" && normStatus !== "inactive") {
                throw createHttpError("Voucher status must be active or inactive");
            }
            status = normStatus;
        }

        const rawVoucherDoc = data.voucher_document !== undefined ? data.voucher_document : data.voucherDocument;
        const voucherDocument = rawVoucherDoc !== undefined && rawVoucherDoc !== null && String(rawVoucherDoc).trim() !== ""
            ? String(rawVoucherDoc).trim()
            : null;

        const sql = `
            INSERT INTO voucher (
                type, name, description, currency, currencyId, amount, discount, tax, total, paid, balance,
                voucher_document, finanaceYearId, date, companyBankId, voucherHeadId, inchargeUserId, createdBy, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `;

        let newId;
        const maxInsertAttempts = hasUserProvidedName ? 1 : 5;
        for (let attempt = 0; attempt < maxInsertAttempts; attempt += 1) {
            try {
                [newId] = await sequelize.query(sql, {
                    replacements: [
                        type,
                        voucherName,
                        description,
                        currency,
                        currencyId,
                        amount,
                        discount,
                        tax,
                        total,
                        paid,
                        balance,
                        voucherDocument,
                        finanaceYearId,
                        voucherDate,
                        companyBankId,
                        voucherHeadId,
                        inchargeUserId,
                        createdBy,
                        status
                    ]
                });
                break;
            } catch (dbErr) {
                const errCode = dbErr?.original?.code || dbErr?.parent?.code || dbErr?.code;
                if (errCode === "ER_DUP_ENTRY" || dbErr?.name === "SequelizeUniqueConstraintError") {
                    if (!hasUserProvidedName && attempt < maxInsertAttempts - 1) {
                        voucherName = await generateUniqueVoucherName(attempt + 1);
                        continue;
                    }
                    throw createHttpError(`Voucher number "${voucherName}" already exists`);
                }
                throw dbErr;
            }
        }

        const created = await fetchVoucherById(newId);

        try {
            const author = await getUserDisplayName(currentUser);
            const formattedTotal = formatMoney(total, created.currency, created.currencySymbol);
            const actionText = type === "IN" ? "received credit" : "recorded payment";

            await notifyAdmins({
                title: `${type === "IN" ? "Receipt" : "Payment"} Voucher: ${voucherName}`,
                body: `${author} ${actionText} of ${formattedTotal}. Bank: ${created.bankName || "Cash Account"}.`,
                type: "voucher",
                severity: type === "IN" ? "success" : "info",
                link: `/vouchers/edit/${newId}`
            });

            if (balance > 0) {
                const formattedBal = formatMoney(balance, created.currency, created.currencySymbol);
                await notifyAdmins({
                    title: `Pending Balance: ${voucherName}`,
                    body: `Outstanding balance of ${formattedBal} due on ${voucherName}.`,
                    type: "finance",
                    severity: "warning",
                    link: `/vouchers/edit/${newId}`
                });
            }
        } catch (notifErr) {
            console.error("Voucher notification notice:", notifErr.message);
        }

        return res.status(201).json({
            success: true,
            message: `Voucher ${voucherName} recorded successfully`,
            data: created
        });
    } catch (error) {
        console.error("Create voucher error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to record voucher"
        });
    }
});

router.put("/update/:id", authMiddleware, uploadNone, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid voucher ID" });
        }
        const data = req.body || {};
        const currentUser = req.user || {};

        const existing = await fetchVoucherById(id);
        const isAdmin = (currentUser.role || "").toLowerCase() === "admin";

        if (
            !isAdmin &&
            Number(existing.createdBy) !== Number(currentUser.id) &&
            Number(existing.inchargeUserId) !== Number(currentUser.id)
        ) {
            throw createHttpError("You are only permitted to edit vouchers assigned to or created by your account", 403);
        }

        const { amount, discount, tax, total, paid, balance } = parseAndValidateAmounts(data, existing);

        let voucherName = existing.name;
        if (data.name !== undefined) {
            const trimmedName = data.name !== null ? String(data.name).trim() : "";
            if (!trimmedName) {
                throw createHttpError("Voucher number / reference is required");
            }
            if (trimmedName.length > 250) {
                throw createHttpError("Voucher number / reference cannot exceed 250 characters");
            }
            const [dup] = await sequelize.query("SELECT id FROM voucher WHERE name = ? AND id != ?", { replacements: [trimmedName, id] });
            if (dup.length > 0) {
                throw createHttpError(`Voucher number "${trimmedName}" already exists`);
            }
            voucherName = trimmedName;
        }

        let type = existing.type;
        if (data.type !== undefined && data.type !== null && String(data.type).trim() !== "") {
            const normType = String(data.type).trim().toUpperCase();
            if (normType !== "IN" && normType !== "OUT") {
                throw createHttpError("Voucher type must be IN or OUT");
            }
            type = normType;
        }

        const description = data.description !== undefined
            ? (data.description !== null ? String(data.description).trim() : "")
            : (existing.description || "");
        if (description.length > 250) {
            throw createHttpError("Description cannot exceed 250 characters");
        }

        const companyBankId = data.companyBankId !== undefined ? Number(data.companyBankId) : Number(existing.companyBankId);
        const inchargeUserId = data.inchargeUserId !== undefined ? Number(data.inchargeUserId) : Number(existing.inchargeUserId);
        const hasFyInput = data.finanaceYearId !== undefined || data.financeYearId !== undefined;
        const rawFyInput = data.finanaceYearId !== undefined ? data.finanaceYearId : data.financeYearId;
        const finanaceYearId = hasFyInput ? Number(rawFyInput) : Number(existing.finanaceYearId);
        const voucherHeadId = data.voucherHeadId !== undefined
            ? (data.voucherHeadId !== null && data.voucherHeadId !== "" ? Number(data.voucherHeadId) : null)
            : (existing.voucherHeadId ? Number(existing.voucherHeadId) : null);

        let voucherDate = normalizeDateInput(existing.date);
        if (data.date !== undefined) {
            if (data.date === null || String(data.date).trim() === "") {
                throw createHttpError("Voucher date is required");
            }
            voucherDate = normalizeDateInput(data.date);
            if (!voucherDate) {
                throw createHttpError("Invalid voucher date format");
            }
        }

        await validateVoucherRelations({
            companyBankId,
            finanaceYearId,
            voucherHeadId,
            inchargeUserId,
            voucherDate,
            currentUser,
            enforceDateRange: data.date !== undefined || hasFyInput
        });

        let status = existing.status;
        if (data.status !== undefined && data.status !== null && String(data.status).trim() !== "") {
            const normStatus = String(data.status).trim().toLowerCase();
            if (normStatus !== "active" && normStatus !== "inactive") {
                throw createHttpError("Voucher status must be active or inactive");
            }
            status = normStatus;
        }

        const { currency, currencyId } = await resolveCurrency(
            data.currency,
            data.currencyId,
            existing.currency || "INR",
            existing.currencyId || null
        );

        let voucherDocument = existing.voucher_document;
        if (data.voucher_document !== undefined || data.voucherDocument !== undefined) {
            const rawDoc = data.voucher_document !== undefined ? data.voucher_document : data.voucherDocument;
            voucherDocument = rawDoc !== null && String(rawDoc).trim() !== "" ? String(rawDoc).trim() : null;
        }

        const sql = `
            UPDATE voucher SET
                name = ?,
                type = ?,
                description = ?,
                currency = ?,
                currencyId = ?,
                amount = ?,
                discount = ?,
                tax = ?,
                total = ?,
                paid = ?,
                balance = ?,
                voucher_document = ?,
                companyBankId = ?,
                voucherHeadId = ?,
                inchargeUserId = ?,
                finanaceYearId = ?,
                date = ?,
                updatedBy = ?,
                status = ?
            WHERE id = ?
        `;

        try {
            await sequelize.query(sql, {
                replacements: [
                    voucherName,
                    type,
                    description,
                    currency,
                    currencyId,
                    amount,
                    discount,
                    tax,
                    total,
                    paid,
                    balance,
                    voucherDocument,
                    companyBankId,
                    voucherHeadId,
                    inchargeUserId,
                    finanaceYearId,
                    voucherDate,
                    currentUser.id || null,
                    status,
                    id
                ]
            });
        } catch (dbErr) {
            const errCode = dbErr?.original?.code || dbErr?.parent?.code || dbErr?.code;
            if (errCode === "ER_DUP_ENTRY" || dbErr?.name === "SequelizeUniqueConstraintError") {
                throw createHttpError(`Voucher number "${voucherName}" already exists`);
            }
            throw dbErr;
        }

        const updated = await fetchVoucherById(id);

        try {
            const author = await getUserDisplayName(currentUser);
            const formattedTotal = formatMoney(updated.total, updated.currency, updated.currencySymbol);
            const typeLabel = (updated.type || "OUT").toUpperCase() === "IN" ? "Receipt (Credit)" : "Payment (Debit)";
            const bankLabel = updated.bankName || "Cash Account";

            await notifyAdmins({
                title: `Voucher Edited: ${updated.name}`,
                body: `${author} edited ${typeLabel} voucher ${updated.name} (Amount: ${formattedTotal}, Bank: ${bankLabel}).`,
                type: "voucher",
                severity: "info",
                link: `/vouchers/edit/${id}`
            });
        } catch (notifErr) {
            console.error("Voucher update notification notice:", notifErr.message);
        }

        return res.json({
            success: true,
            message: `Voucher ${updated.name} updated successfully`,
            data: updated
        });
    } catch (error) {
        console.error("Update voucher error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to update voucher"
        });
    }
});

router.delete("/delete/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid voucher ID" });
        }
        const currentUser = req.user || {};

        const existing = await fetchVoucherById(id);
        const isAdmin = (currentUser.role || "").toLowerCase() === "admin";

        if (
            !isAdmin &&
            Number(existing.createdBy) !== Number(currentUser.id) &&
            Number(existing.inchargeUserId) !== Number(currentUser.id)
        ) {
            throw createHttpError("You are only permitted to delete vouchers assigned to or created by your account", 403);
        }

        await sequelize.query("DELETE FROM voucher WHERE id = ?", { replacements: [id] });

        try {
            const author = await getUserDisplayName(currentUser);
            const formattedTotal = formatMoney(existing.total, existing.currency, existing.currencySymbol);
            const typeLabel = (existing.type || "OUT").toUpperCase() === "IN" ? "Receipt (Credit)" : "Payment (Debit)";
            const bankLabel = existing.bankName || "Cash Account";

            await notifyAdmins({
                title: `Voucher Deleted: ${existing.name}`,
                body: `${author} deleted ${typeLabel} voucher ${existing.name} (Amount: ${formattedTotal}, Bank: ${bankLabel}).`,
                type: "voucher",
                severity: "warning",
                link: "/vouchers"
            });
        } catch (notifErr) {
            console.error("Voucher deletion notification notice:", notifErr.message);
        }

        return res.json({
            success: true,
            message: `Voucher ${existing.name} deleted successfully`
        });
    } catch (error) {
        console.error("Delete voucher error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to delete voucher"
        });
    }
});

module.exports = router;
