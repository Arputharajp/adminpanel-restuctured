/**
 * ============================================================================
 * DOCUMENT ROUTES (backend/routes/documentRoutes.js)
 * ============================================================================
 * 
 * Endpoints:
 *   - GET    /api/documents                  - List documents (ASC order)
 *   - GET    /api/documents/meta             - Dropdown metadata (types, companies, finance years, items)
 *   - GET    /api/documents/:id              - Get document by ID with linked items
 *   - POST   /api/documents                  - Create document and link document_items[]
 *   - PUT    /api/documents/:id              - Update document and linked items
 *   - PATCH  /api/documents/:id              - Update document and linked items
 *   - DELETE /api/documents/:id              - Delete document and linked items
 *   - GET/POST /api/documents/items/calculate - Calculate pricing breakdown preview
 * ============================================================================
 */

const express = require("express");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const Document = require("../models/Document");
const { DOCUMENT_TYPE, DOCUMENT_STATUS } = Document;
const { notifyAdmins } = require("../utils/notificationHelper");
const { validId, uploadNone } = require("../utils/routeHelper");
const {
    getFinancialYearDateRange,
    isDateInFinancialYear
} = require("../utils/helper");

const router = express.Router();

function isAdminUser(currentUser = {}) {
    const role = String(currentUser?.role || "").toLowerCase();
    return role === "admin";
}

async function getDocumentItems(documentId) {
    const sql = `
        SELECT
            di.*,
            i.name AS item_name,
            i.image AS item_image,
            i.stockCount AS item_stock,
            s.name AS scale_name
        FROM \`document_item\` di
        LEFT JOIN \`item\` i ON i.id = di.item_id
        LEFT JOIN \`scale\` s ON s.id = di.scale_id
        WHERE di.document_id = ?
        ORDER BY di.id ASC
    `;
    const [rows] = await sequelize.query(sql, { replacements: [documentId] });
    return rows;
}

async function recalculateDocumentTotals(documentId, transaction = null) {
    const txOpt = transaction ? { transaction } : {};
    const [items] = await sequelize.query(
        "SELECT price, quantity, discountPercentage, taxPercentage, inclusive_tax, total FROM `document_item` WHERE document_id = ? AND status = 'active'",
        { replacements: [documentId], ...txOpt }
    );
    const totals = Document.calculateTotals(items || []);
    await sequelize.query(
        `UPDATE \`document\`
         SET total_item = ?, total_sub = ?, total_discount = ?, total_tax = ?
         WHERE id = ?`,
        { replacements: [totals.total_item, totals.total_sub, totals.total_discount, totals.total_tax, documentId], ...txOpt }
    );
    return totals;
}

async function generateReferenceNumber(type = "sale", transaction = null) {
    const txOpt = transaction ? { transaction } : {};
    let prefix = "DOC";
    const normalizedType = String(type).trim().toLowerCase();
    if (normalizedType === "sale") prefix = "SAL";
    else if (normalizedType === "purchase") prefix = "PUR";
    else if (normalizedType === "delivery challan") prefix = "DC";

    const currentYear = new Date().getFullYear();
    const pattern = `${prefix}-${currentYear}-%`;

    const [rows] = await sequelize.query(
        "SELECT document_reference_number FROM `document` WHERE document_reference_number LIKE ? ORDER BY id DESC LIMIT 1",
        { replacements: [pattern], ...txOpt }
    );

    let nextSeq = 1;
    if (rows && rows.length > 0 && rows[0].document_reference_number) {
        const lastRef = rows[0].document_reference_number;
        const parts = lastRef.split("-");
        const lastNum = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(lastNum)) {
            nextSeq = lastNum + 1;
        }
    }

    return `${prefix}-${currentYear}-${String(nextSeq).padStart(4, "0")}`;
}

async function fetchDocumentById(id) {
    const query = `
        SELECT 
            d.id,
            d.type,
            d.document_type,
            d.document_reference_number,
            DATE_FORMAT(d.document_date, '%Y-%m-%d') AS document_date,
            DATE_FORMAT(d.document_date, '%Y-%m-%d') AS date,
            d.company_id,
            c.name AS company_name,
            c.logo AS company_logo,
            d.finance_year_id,
            fy.name AS finance_year_name,
            fy.code AS finance_year_code,
            d.private_note,
            d.public_note,
            d.created_date_time,
            d.created_by,
            u.name AS creator_name,
            u.userName AS creator_username,
            d.update_date_time,
            d.updated_by,
            d.status,
            d.total_item,
            COALESCE(d.total_sub, 0) AS total_sub,
            COALESCE(d.total_discount, 0) AS total_discount,
            COALESCE(d.total_tax, 0) AS total_tax,
            ROUND(COALESCE(d.total_sub, 0) - COALESCE(d.total_discount, 0) + COALESCE(d.total_tax, 0), 2) AS grand_total
        FROM \`document\` d
        LEFT JOIN \`company\` c ON c.id = d.company_id
        LEFT JOIN \`financeyear\` fy ON fy.id = d.finance_year_id
        LEFT JOIN \`user\` u ON u.id = d.created_by
        WHERE d.id = ?
    `;

    const [rows] = await sequelize.query(query, { replacements: [id] });
    if (!rows || rows.length === 0) {
        const err = new Error(`Document with ID ${id} not found`);
        err.statusCode = 404;
        throw err;
    }

    const document = rows[0];
    document.items = await getDocumentItems(id);
    document.document_items = document.items;
    return document;
}

// 1. Metadata and Calculator routes first
router.get("/meta", authMiddleware, async (req, res) => {
    try {
        const currentUser = req.user || {};
        const options = req.query || {};
        const isAdmin = !currentUser?.role || isAdminUser(currentUser);
        const showAllFinanceYears = isAdmin || Boolean(options?.includeAllFinanceYears);

        const [companies] = await sequelize.query("SELECT id, name, logo FROM `company` WHERE status = 'active' ORDER BY name ASC");
        const fySql = showAllFinanceYears
            ? "SELECT id, name, code, description, currentYear, closed, status FROM `financeyear` WHERE status = 'active' ORDER BY id DESC"
            : "SELECT id, name, code, description, currentYear, closed, status FROM `financeyear` WHERE status = 'active' AND currentYear = 1 ORDER BY id DESC";
        const [rawFinanceYears] = await sequelize.query(fySql);
        const financeYears = (rawFinanceYears || []).map((fy) => {
            const range = getFinancialYearDateRange(fy);
            return {
                ...fy,
                startDate: range?.startDate || null,
                endDate: range?.endDate || null
            };
        });

        const [items] = await sequelize.query("SELECT id, name, description, image, price, discountPercentage, taxPercentage, stockCount FROM `item` WHERE status = 'active' ORDER BY name ASC");
        const [scales] = await sequelize.query("SELECT id, name FROM `scale` WHERE status = 'active' ORDER BY name ASC");

        return res.json({
            success: true,
            data: {
                types: [
                    { value: DOCUMENT_TYPE.SALE, label: "Sale" },
                    { value: DOCUMENT_TYPE.PURCHASE, label: "Purchase" },
                    { value: DOCUMENT_TYPE.DELIVERY_CHALLAN, label: "Delivery Challan" }
                ],
                statuses: [
                    { value: DOCUMENT_STATUS.ACTIVE, label: "Active" },
                    { value: DOCUMENT_STATUS.INACTIVE, label: "Inactive" }
                ],
                companies: companies || [],
                financeYears: financeYears || [],
                items: items || [],
                scales: scales || []
            }
        });
    } catch (error) {
        console.error("Get document metadata error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve metadata"
        });
    }
});

const handleCalculateLineTotal = async (req, res) => {
    try {
        const source = req.method === "POST" ? req.body : req.query;
        const { price = 0, discountPercentage = 0, taxPercentage = 0, quantity = 1 } = source;
        const result = Document.calculateLineTotal(price, discountPercentage, taxPercentage, quantity);
        return res.json({
            success: true,
            data: result
        });
    } catch (error) {
        console.error("Calculate line total error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to calculate line total"
        });
    }
};

router.get("/items/calculate", authMiddleware, handleCalculateLineTotal);
router.post("/items/calculate", authMiddleware, handleCalculateLineTotal);

// 2. Standard Document CRUD (list ASC, get, create, update, delete)
router.get("/list", authMiddleware, async (req, res) => {
    try {
        const params = req.query;
        let query = `
            SELECT 
                d.id,
                d.type,
                d.document_type,
                d.document_reference_number,
                DATE_FORMAT(d.document_date, '%Y-%m-%d') AS document_date,
                DATE_FORMAT(d.document_date, '%Y-%m-%d') AS date,
                d.company_id,
                c.name AS company_name,
                c.logo AS company_logo,
                d.finance_year_id,
                fy.name AS finance_year_name,
                fy.code AS finance_year_code,
                d.private_note,
                d.public_note,
                d.created_date_time,
                d.created_by,
                u.name AS creator_name,
                u.userName AS creator_username,
                d.update_date_time,
                d.updated_by,
                d.status,
                d.total_item,
                COALESCE(d.total_sub, 0) AS total_sub,
                COALESCE(d.total_discount, 0) AS total_discount,
                COALESCE(d.total_tax, 0) AS total_tax,
                ROUND(COALESCE(d.total_sub, 0) - COALESCE(d.total_discount, 0) + COALESCE(d.total_tax, 0), 2) AS grand_total
            FROM \`document\` d
            LEFT JOIN \`company\` c ON c.id = d.company_id
            LEFT JOIN \`financeyear\` fy ON fy.id = d.finance_year_id
            LEFT JOIN \`user\` u ON u.id = d.created_by
            WHERE 1=1
        `;
        const queryParams = [];

        if (params.search && params.search.trim()) {
            const s = `%${params.search.trim()}%`;
            query += " AND (d.document_reference_number LIKE ? OR d.document_type LIKE ? OR d.type LIKE ? OR d.private_note LIKE ? OR d.public_note LIKE ? OR c.name LIKE ? OR fy.name LIKE ? OR fy.code LIKE ?)";
            queryParams.push(s, s, s, s, s, s, s, s);
        }

        if (params.type && params.type !== "all") {
            query += " AND d.type = ?";
            queryParams.push(params.type.trim().toLowerCase());
        }

        if (params.document_type && params.document_type !== "all") {
            query += " AND d.document_type = ?";
            queryParams.push(params.document_type.trim());
        }

        if (params.company_id && params.company_id !== "all") {
            query += " AND d.company_id = ?";
            queryParams.push(params.company_id);
        }

        if (params.finance_year_id && params.finance_year_id !== "all") {
            query += " AND d.finance_year_id = ?";
            queryParams.push(params.finance_year_id);
        }

        if (params.status && params.status !== "all") {
            query += " AND d.status = ?";
            queryParams.push(params.status.trim().toLowerCase());
        }

        if (params.from_date) {
            query += " AND DATE(COALESCE(d.document_date, d.created_date_time)) >= ?";
            queryParams.push(String(params.from_date).trim().slice(0, 10));
        }
        if (params.to_date) {
            query += " AND DATE(COALESCE(d.document_date, d.created_date_time)) <= ?";
            queryParams.push(String(params.to_date).trim().slice(0, 10));
        }

        query += " ORDER BY d.id ASC";

        const [allRows] = await sequelize.query(query, { replacements: queryParams });
        const total = allRows.length;

        let totalSub = 0;
        let totalDiscount = 0;
        let totalTax = 0;
        let totalGrand = 0;

        for (const r of allRows) {
            const sub = Number(r.total_sub) || 0;
            const disc = Number(r.total_discount) || 0;
            const tax = Number(r.total_tax) || 0;
            const grand = Number(r.grand_total) || Number((sub - disc + tax).toFixed(2));
            totalSub += sub;
            totalDiscount += disc;
            totalTax += tax;
            totalGrand += grand;
        }

        const summary = {
            total_sub: Number(totalSub.toFixed(2)),
            total_discount: Number(totalDiscount.toFixed(2)),
            total_tax: Number(totalTax.toFixed(2)),
            grand_total: Number(totalGrand.toFixed(2)),
            total_amount: Number(totalGrand.toFixed(2))
        };

        if (params.all === true || params.all === "true" || params.pagination === "false" || params.pagination === false) {
            if (params.includeItems === true || params.includeItems === "true") {
                const docIds = allRows.map((r) => r.id).filter(Boolean);
                if (docIds.length > 0) {
                    const [itemRows] = await sequelize.query(
                        `SELECT di.*, i.name AS item_name
                         FROM \`document_item\` di
                         LEFT JOIN \`item\` i ON i.id = di.item_id
                         WHERE di.document_id IN (?) AND di.status = 'active'
                         ORDER BY di.document_id ASC, di.id ASC`,
                        { replacements: [docIds] }
                    );
                    const itemsByDoc = new Map();
                    for (const it of itemRows || []) {
                        if (!itemsByDoc.has(it.document_id)) itemsByDoc.set(it.document_id, []);
                        itemsByDoc.get(it.document_id).push(it);
                    }
                    for (const r of allRows) {
                        r.items = itemsByDoc.get(r.id) || [];
                    }
                }
            }
            return res.json({
                success: true,
                total,
                summary,
                total_sub: summary.total_sub,
                total_discount: summary.total_discount,
                total_tax: summary.total_tax,
                total_amount: summary.total_amount,
                grand_total: summary.grand_total,
                data: allRows
            });
        }

        const page = Math.max(1, parseInt(params.page, 10) || 1);
        const limit = Math.max(1, parseInt(params.limit, 10) || 10);
        const startIndex = (page - 1) * limit;
        const paginatedRows = allRows.slice(startIndex, startIndex + limit);

        return res.json({
            success: true,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit) || 1,
            summary,
            total_sub: summary.total_sub,
            total_discount: summary.total_discount,
            total_tax: summary.total_tax,
            total_amount: summary.total_amount,
            grand_total: summary.grand_total,
            data: paginatedRows
        });
    } catch (error) {
        console.error("List documents error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to retrieve documents"
        });
    }
});

router.get("/:id", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        if (!validId(id)) {
            return res.status(400).json({ success: false, message: "Invalid document ID" });
        }
        const data = await fetchDocumentById(id);
        return res.json({
            success: true,
            data
        });
    } catch (error) {
        console.error("Get document error:", error.message);
        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Document not found"
        });
    }
});

router.post("/add", authMiddleware, uploadNone, async (req, res) => {
    try {
        const data = req.body || {};
        const currentUser = req.user || {};
        const userId = currentUser.id || null;

        const {
            type,
            document_type = null,
            document_reference_number,
            company_id = null,
            private_note = null,
            public_note = null,
            status = "active"
        } = data;

        const document_items = Array.isArray(data.document_items)
            ? data.document_items
            : (Array.isArray(data.items) ? data.items : []);

        const validTypes = [DOCUMENT_TYPE.SALE, DOCUMENT_TYPE.PURCHASE, DOCUMENT_TYPE.DELIVERY_CHALLAN];
        if (!type || !validTypes.includes(type.trim().toLowerCase())) {
            return res.status(400).json({
                success: false,
                message: `Invalid document type. Allowed types: ${validTypes.join(", ")}`
            });
        }

        const doc_id = await sequelize.transaction(async (t) => {
            let refNo = document_reference_number?.trim();
            if (!refNo || refNo.toLowerCase() === "auto") {
                refNo = await generateReferenceNumber(type, t);
            } else {
                const [existing] = await sequelize.query(
                    "SELECT id FROM `document` WHERE document_reference_number = ? LIMIT 1",
                    { replacements: [refNo], transaction: t }
                );
                if (existing.length > 0) {
                    const err = new Error(`Document with reference number '${refNo}' already exists`);
                    err.statusCode = 400;
                    throw err;
                }
            }

            const calculatedTotals = document_items.length > 0
                ? Document.calculateTotals(document_items)
                : {
                    total_item: 0,
                    total_sub: 0,
                    total_discount: 0,
                    total_tax: 0
                };

            const rawDate = data.document_date || data.date || null;
            let formattedDocDate = null;
            if (rawDate) {
                if (typeof rawDate === "string") {
                    formattedDocDate = rawDate.trim().slice(0, 10);
                } else if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
                    formattedDocDate = `${rawDate.getFullYear()}-${String(rawDate.getMonth() + 1).padStart(2, "0")}-${String(rawDate.getDate()).padStart(2, "0")}`;
                }
            }
            if (!formattedDocDate) {
                const now = new Date();
                formattedDocDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
            }

            const rawFyInput = data.finance_year_id !== undefined ? data.finance_year_id : (data.finanaceYearId !== undefined ? data.finanaceYearId : data.financeYearId);
            const hasExplicitFy = rawFyInput !== undefined && rawFyInput !== null && String(rawFyInput).trim() !== "";
            let selectedFyId = hasExplicitFy ? Number(rawFyInput) : null;

            if (!hasExplicitFy) {
                const [activeFys] = await sequelize.query(
                    "SELECT id, name, code, description, currentYear, closed, status FROM `financeyear` WHERE status = 'active' ORDER BY currentYear DESC, id DESC",
                    { transaction: t }
                );
                const matchingFy = activeFys.find((fy) => isDateInFinancialYear(formattedDocDate, fy));
                if (matchingFy) {
                    selectedFyId = matchingFy.id;
                } else {
                    const defaultActive = activeFys.find((fy) => Number(fy.currentYear) === 1) || activeFys[0];
                    selectedFyId = defaultActive ? defaultActive.id : null;
                }
            }

            if (!selectedFyId || !Number.isInteger(selectedFyId) || selectedFyId <= 0) {
                const err = new Error("Financial Year is required");
                err.statusCode = 400;
                throw err;
            }

            const [validFyRows] = await sequelize.query(
                "SELECT id, name, code, description, currentYear, closed, status FROM `financeyear` WHERE id = ?",
                { replacements: [selectedFyId], transaction: t }
            );
            if (validFyRows.length === 0) {
                const err = new Error("Selected Financial Year does not exist in records");
                err.statusCode = 400;
                throw err;
            }
            const selectedFy = validFyRows[0];
            if (selectedFy.status && String(selectedFy.status).toLowerCase() !== "active") {
                const err = new Error("Selected Financial Year is inactive");
                err.statusCode = 400;
                throw err;
            }

            const isStaff = currentUser?.role && !isAdminUser(currentUser);
            if (isStaff && selectedFy.currentYear !== undefined && Number(selectedFy.currentYear) !== 1) {
                const err = new Error("Staff can only add or edit documents under the active Financial Year");
                err.statusCode = 403;
                throw err;
            }

            if (formattedDocDate && !isDateInFinancialYear(formattedDocDate, selectedFy)) {
                const range = getFinancialYearDateRange(selectedFy);
                const err = new Error(
                    `Document date (${formattedDocDate}) must be within ${selectedFy.name || "selected Financial Year"}${
                        range ? ` (${range.startDate} to ${range.endDate})` : ""
                    }`
                );
                err.statusCode = 400;
                throw err;
            }

            const [newDocId] = await sequelize.query(
                `INSERT INTO \`document\` (
                    type, document_type, document_reference_number, document_date,
                    company_id, finance_year_id, private_note, public_note,
                    created_date_time, created_by, update_date_time, updated_by,
                    status, total_item, total_sub, total_discount, total_tax
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?, ?, ?, ?, ?, ?)`,
                {
                    replacements: [
                        type.trim().toLowerCase(),
                        document_type,
                        refNo,
                        formattedDocDate,
                        company_id || null,
                        selectedFyId,
                        private_note || null,
                        public_note || null,
                        userId || null,
                        userId || null,
                        status === "inactive" ? "inactive" : "active",
                        calculatedTotals.total_item,
                        calculatedTotals.total_sub,
                        calculatedTotals.total_discount,
                        calculatedTotals.total_tax
                    ],
                    transaction: t
                }
            );

            if (document_items.length > 0) {
                for (const item of document_items) {
                    if (!item.item_id) continue;
                    const p = Math.max(0, Number(item.price) || 0);
                    const qty = Math.max(1, Number(item.quantity) || 1);
                    const discPct = Math.max(0, Math.min(100, Number(item.discountPercentage) || 0));
                    const taxPct = Math.max(0, Math.min(100, Number(item.taxPercentage) || 0));
                    const inclusiveTax = Boolean(item.inclusive_tax);
                    const line = Document.calculateLineTotal(p, discPct, taxPct, qty, inclusiveTax);
                    const lineTotal = line.total;

                    await sequelize.query(
                        `INSERT INTO \`document_item\` (
                            document_id, item_id, scale_id, description, price, quantity,
                            discountPercentage, taxPercentage, inclusive_tax, total,
                            created_date_time, created_by, update_date_time, updated_by, status
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?, ?)`,
                        {
                            replacements: [
                                newDocId,
                                item.item_id,
                                item.scale_id ? Number(item.scale_id) : null,
                                item.description || null,
                                p,
                                qty,
                                line.discountPercentage,
                                line.taxPercentage,
                                inclusiveTax ? 1 : 0,
                                lineTotal,
                                userId || null,
                                userId || null,
                                item.status === "inactive" ? "inactive" : "active"
                            ],
                            transaction: t
                        }
                    );
                }

                await recalculateDocumentTotals(newDocId, t);
            }

            return newDocId;
        });

        const created = await fetchDocumentById(doc_id);

        try {
            const author = currentUser?.name || (currentUser?.email ? currentUser.email.split("@")[0] : "Staff");
            const docTypeLabel = String(created.type || "Document").toUpperCase();
            const companyName = created.company_name || "Company";
            const totalFormatted = `₹${Number(created.grand_total || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

            await notifyAdmins({
                title: `New ${docTypeLabel} Document: ${created.document_reference_number}`,
                body: `${author} created ${created.type} document ${created.document_reference_number} for ${companyName}. Total: ${totalFormatted} (${created.total_item || 0} items).`,
                type: "document",
                severity: "success",
                link: "/documents"
            });
        } catch (notifErr) {
            console.error("Document create notification notice:", notifErr.message);
        }

        return res.status(201).json({
            success: true,
            message: "Document created and items linked successfully",
            doc_id,
            data: created
        });
    } catch (error) {
        console.error("Create document error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to create document"
        });
    }
});

const handleUpdateDocument = async (req, res) => {
    const doc_id = req.params.doc_id || req.params.id || req.body?.doc_id;
    if (!doc_id) {
        return res.status(400).json({
            success: false,
            message: "Document ID (doc_id) is required"
        });
    }

    try {
        const data = req.body || {};
        const currentUser = req.user || {};
        const userId = currentUser.id || null;

        await sequelize.transaction(async (t) => {
            const [rows] = await sequelize.query(
                "SELECT * FROM `document` WHERE id = ? FOR UPDATE",
                { replacements: [doc_id], transaction: t }
            );

            if (!rows || rows.length === 0) {
                const err = new Error(`Document with ID ${doc_id} not found`);
                err.statusCode = 404;
                throw err;
            }

            const existingDoc = rows[0];

            const type = data.type ? String(data.type).trim().toLowerCase() : existingDoc.type;
            const document_type = data.document_type ? String(data.document_type).trim() : existingDoc.document_type;
            const document_reference_number = data.document_reference_number !== undefined
                ? (String(data.document_reference_number).trim() || null)
                : existingDoc.document_reference_number;
            const company_id = data.company_id !== undefined ? (Number(data.company_id) || null) : existingDoc.company_id;
            const finance_year_id = data.finance_year_id !== undefined ? (Number(data.finance_year_id) || null) : existingDoc.finance_year_id;
            const status = data.status !== undefined ? (data.status === "inactive" ? "inactive" : "active") : existingDoc.status;
            const private_note = data.private_note !== undefined ? (data.private_note ? String(data.private_note).trim() : null) : existingDoc.private_note;
            const public_note = data.public_note !== undefined ? (data.public_note ? String(data.public_note).trim() : null) : existingDoc.public_note;

            let formattedDocDate = null;
            const rawDocDate = data.document_date || data.date || existingDoc.document_date;
            if (rawDocDate) {
                if (rawDocDate instanceof Date && !Number.isNaN(rawDocDate.getTime())) {
                    formattedDocDate = `${rawDocDate.getFullYear()}-${String(rawDocDate.getMonth() + 1).padStart(2, "0")}-${String(rawDocDate.getDate()).padStart(2, "0")}`;
                } else {
                    formattedDocDate = String(rawDocDate).trim().split("T")[0];
                }
            }

            if (finance_year_id) {
                const [fyRows] = await sequelize.query(
                    "SELECT id, name, code, description, currentYear, closed, status FROM `financeyear` WHERE id = ?",
                    { replacements: [finance_year_id], transaction: t }
                );
                if (fyRows && fyRows.length > 0) {
                    const selectedFy = fyRows[0];
                    if (formattedDocDate && !isDateInFinancialYear(formattedDocDate, selectedFy)) {
                        const range = getFinancialYearDateRange(selectedFy);
                        const err = new Error(
                            `Document date (${formattedDocDate}) must be within ${selectedFy.name || "selected Financial Year"}${
                                range ? ` (${range.startDate} to ${range.endDate})` : ""
                            }`
                        );
                        err.statusCode = 400;
                        throw err;
                    }
                }
            }

            await sequelize.query(
                `UPDATE \`document\` SET
                    type = ?,
                    document_type = ?,
                    document_reference_number = ?,
                    document_date = ?,
                    company_id = ?,
                    finance_year_id = ?,
                    private_note = ?,
                    public_note = ?,
                    update_date_time = NOW(),
                    updated_by = ?,
                    status = ?
                WHERE id = ?`,
                {
                    replacements: [
                        type,
                        document_type,
                        document_reference_number,
                        formattedDocDate,
                        company_id,
                        finance_year_id,
                        private_note,
                        public_note,
                        userId,
                        status,
                        doc_id
                    ],
                    transaction: t
                }
            );

            if (Array.isArray(data.document_items)) {
                await sequelize.query(
                    "DELETE FROM `document_item` WHERE document_id = ?",
                    { replacements: [doc_id], transaction: t }
                );

                for (const item of data.document_items) {
                    if (!item.item_id) continue;
                    const p = Math.max(0, Number(item.price) || 0);
                    const qty = Math.max(1, Number(item.quantity) || 1);
                    const discPct = Math.max(0, Math.min(100, Number(item.discountPercentage) || 0));
                    const taxPct = Math.max(0, Math.min(100, Number(item.taxPercentage) || 0));
                    const inclusiveTax = Boolean(item.inclusive_tax);
                    const line = Document.calculateLineTotal(p, discPct, taxPct, qty, inclusiveTax);
                    const lineTotal = line.total;

                    await sequelize.query(
                        `INSERT INTO \`document_item\` (
                            document_id, item_id, scale_id, description, price, quantity,
                            discountPercentage, taxPercentage, inclusive_tax, total,
                            created_date_time, created_by, update_date_time, updated_by, status
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), ?, NOW(), ?, ?)`,
                        {
                            replacements: [
                                doc_id,
                                item.item_id,
                                item.scale_id ? Number(item.scale_id) : null,
                                item.description ? String(item.description).trim() : null,
                                p,
                                qty,
                                line.discountPercentage,
                                line.taxPercentage,
                                inclusiveTax ? 1 : 0,
                                lineTotal,
                                userId,
                                userId,
                                item.status === "inactive" ? "inactive" : "active"
                            ],
                            transaction: t
                        }
                    );
                }

                await recalculateDocumentTotals(doc_id, t);
            }
        });

        const updated = await fetchDocumentById(doc_id);

        try {
            const author = currentUser?.name || (currentUser?.email ? currentUser.email.split("@")[0] : "Staff");
            const companyName = updated.company_name || "Company";
            const totalFormatted = `₹${Number(updated.grand_total || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

            await notifyAdmins({
                title: `Document Updated: ${updated.document_reference_number}`,
                body: `${author} updated ${updated.type} document ${updated.document_reference_number} for ${companyName}. Total: ${totalFormatted}.`,
                type: "document",
                severity: "info",
                link: "/documents"
            });
        } catch (notifErr) {
            console.error("Document update notification notice:", notifErr.message);
        }

        return res.json({
            success: true,
            message: "Document updated successfully",
            doc_id,
            data: updated
        });
    } catch (error) {
        console.error("Update document error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to update document"
        });
    }
};

router.put("/update/:id", authMiddleware, uploadNone, handleUpdateDocument);
router.patch("/update/:id", authMiddleware, uploadNone, handleUpdateDocument);

router.delete("/delete/:id", authMiddleware, async (req, res) => {
    const doc_id = req.params.doc_id || req.params.id || req.body?.doc_id || req.query?.doc_id;
    if (!validId(doc_id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid document ID"
        });
    }

    try {
        const targetDoc = await sequelize.transaction(async (t) => {
            const [rows] = await sequelize.query(
                "SELECT id, document_reference_number, type, document_type FROM `document` WHERE id = ? LIMIT 1",
                { replacements: [doc_id], transaction: t }
            );

            if (!rows || rows.length === 0) {
                const err = new Error(`Document with ID ${doc_id} not found`);
                err.statusCode = 404;
                throw err;
            }

            await sequelize.query("DELETE FROM `document_item` WHERE document_id = ?", { replacements: [doc_id], transaction: t });
            await sequelize.query("DELETE FROM `document` WHERE id = ?", { replacements: [doc_id], transaction: t });
            return rows[0];
        });

        try {
            const currentUser = req.user || {};
            const author = currentUser?.name || (currentUser?.email ? currentUser.email.split("@")[0] : "Staff");
            const deletedRef = targetDoc.document_reference_number || `DOC #${doc_id}`;
            const docType = targetDoc.type || "document";
            await notifyAdmins({
                title: `Document Deleted: ${deletedRef}`,
                body: `${author} deleted ${docType} document ${deletedRef}.`,
                type: "document",
                severity: "warning",
                link: "/documents"
            });
        } catch (notifErr) {
            console.error("Document delete notification notice:", notifErr.message);
        }

        return res.json({
            success: true,
            message: "Document and associated items deleted successfully",
            doc_id
        });
    } catch (error) {
        console.error("Delete document error:", error.message);
        return res.status(error.statusCode || 400).json({
            success: false,
            message: error.message || "Failed to delete document"
        });
    }
});

module.exports = router;
