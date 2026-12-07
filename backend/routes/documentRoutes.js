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
const { Op } = require("sequelize");
const sequelize = require("../config/database");
const authMiddleware = require("../middleware/authMiddleware");
const Document = require("../models/Document");
const DocumentItem = require("../models/DocumentItem");
const Company = require("../models/Company");
const FinanceYear = require("../models/FinanceYear");
const User = require("../models/User");
const Item = require("../models/Item");
const Scale = require("../models/Scale");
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

function formatDateOnly(val) {
    if (!val) return null;
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
        return `${val.getFullYear()}-${String(val.getMonth() + 1).padStart(2, "0")}-${String(val.getDate()).padStart(2, "0")}`;
    }
    const str = String(val).trim();
    return str ? str.slice(0, 10) : null;
}

async function getDocumentItems(documentId) {
    const rows = await DocumentItem.findAll({
        where: { document_id: documentId },
        order: [["id", "ASC"]],
        raw: true
    });
    if (!rows.length) return [];

    const itemIds = [...new Set(rows.map((r) => r.item_id).filter(Boolean))];
    const scaleIds = [...new Set(rows.map((r) => r.scale_id).filter(Boolean))];

    const [items, scales] = await Promise.all([
        itemIds.length ? Item.findAll({ where: { id: { [Op.in]: itemIds } }, attributes: ["id", "name", "image", "stockCount"], raw: true }) : [],
        scaleIds.length ? Scale.findAll({ where: { id: { [Op.in]: scaleIds } }, attributes: ["id", "name"], raw: true }) : []
    ]);

    const itemMap = new Map(items.map((i) => [Number(i.id), i]));
    const scaleMap = new Map(scales.map((s) => [Number(s.id), s.name]));

    return rows.map((di) => {
        const it = itemMap.get(Number(di.item_id));
        return {
            ...di,
            item_name: it ? it.name : null,
            item_image: it ? it.image : null,
            item_stock: it ? it.stockCount : null,
            scale_name: di.scale_id ? scaleMap.get(Number(di.scale_id)) || null : null
        };
    });
}

async function recalculateDocumentTotals(documentId, transaction = null) {
    const txOpt = transaction ? { transaction } : {};
    const items = await DocumentItem.findAll({
        attributes: ["price", "quantity", "discountPercentage", "taxPercentage", "inclusive_tax", "total"],
        where: { document_id: documentId, status: "active" },
        raw: true,
        ...txOpt
    });
    const totals = Document.calculateTotals(items || []);
    await Document.update(
        {
            total_item: totals.total_item,
            total_sub: totals.total_sub,
            total_discount: totals.total_discount,
            total_tax: totals.total_tax
        },
        { where: { id: documentId }, ...txOpt }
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

    const lastRow = await Document.findOne({
        attributes: ["document_reference_number"],
        where: { document_reference_number: { [Op.like]: pattern } },
        order: [["id", "DESC"]],
        raw: true,
        ...txOpt
    });

    let nextSeq = 1;
    if (lastRow && lastRow.document_reference_number) {
        const parts = lastRow.document_reference_number.split("-");
        const lastNum = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(lastNum)) {
            nextSeq = lastNum + 1;
        }
    }

    return `${prefix}-${currentYear}-${String(nextSeq).padStart(4, "0")}`;
}

async function enrichDocuments(docs) {
    if (!docs.length) return [];
    const [companies, financeYears, users] = await Promise.all([
        Company.findAll({ attributes: ["id", "name", "logo"], raw: true }),
        FinanceYear.findAll({ attributes: ["id", "name", "code"], raw: true }),
        User.findAll({ attributes: ["id", "name", "userName"], raw: true })
    ]);

    const companyMap = new Map(companies.map((c) => [Number(c.id), c]));
    const fyMap = new Map(financeYears.map((fy) => [Number(fy.id), fy]));
    const userMap = new Map(users.map((u) => [Number(u.id), u]));

    return docs.map((d) => {
        const comp = d.company_id ? companyMap.get(Number(d.company_id)) : null;
        const fy = d.finance_year_id ? fyMap.get(Number(d.finance_year_id)) : null;
        const usr = d.created_by ? userMap.get(Number(d.created_by)) : null;
        const docDate = formatDateOnly(d.document_date);
        const sub = Number(d.total_sub) || 0;
        const disc = Number(d.total_discount) || 0;
        const tax = Number(d.total_tax) || 0;
        const grand = Number((sub - disc + tax).toFixed(2));

        return {
            ...d,
            document_date: docDate,
            date: docDate,
            company_name: comp ? comp.name : null,
            company_logo: comp ? comp.logo : null,
            finance_year_name: fy ? fy.name : null,
            finance_year_code: fy ? fy.code : null,
            creator_name: usr ? usr.name : null,
            creator_username: usr ? usr.userName : null,
            total_sub: sub,
            total_discount: disc,
            total_tax: tax,
            grand_total: grand
        };
    });
}

async function fetchDocumentById(id) {
    const doc = await Document.findByPk(id, { raw: true });
    if (!doc) {
        const err = new Error(`Document with ID ${id} not found`);
        err.statusCode = 404;
        throw err;
    }

    const [enriched] = await enrichDocuments([doc]);
    enriched.items = await getDocumentItems(id);
    enriched.document_items = enriched.items;
    return enriched;
}

// 1. Metadata and Calculator routes first
router.get("/meta", authMiddleware, async (req, res) => {
    try {
        const currentUser = req.user || {};
        const options = req.query || {};
        const isAdmin = !currentUser?.role || isAdminUser(currentUser);
        const showAllFinanceYears = isAdmin || Boolean(options?.includeAllFinanceYears);

        const fyWhere = showAllFinanceYears ? { status: "active" } : { status: "active", currentYear: 1 };

        const [companies, rawFinanceYears, items, scales] = await Promise.all([
            Company.findAll({ attributes: ["id", "name", "logo"], where: { status: "active" }, order: [["name", "ASC"]], raw: true }),
            FinanceYear.findAll({ attributes: ["id", "name", "code", "description", "currentYear", "closed", "status"], where: fyWhere, order: [["id", "DESC"]], raw: true }),
            Item.findAll({ attributes: ["id", "name", "description", "image", "price", "discountPercentage", "taxPercentage", "stockCount"], where: { status: "active" }, order: [["name", "ASC"]], raw: true }),
            Scale.findAll({ attributes: ["id", "name"], where: { status: "active" }, order: [["name", "ASC"]], raw: true })
        ]);

        const financeYears = (rawFinanceYears || []).map((fy) => {
            const range = getFinancialYearDateRange(fy);
            return {
                ...fy,
                startDate: range?.startDate || null,
                endDate: range?.endDate || null
            };
        });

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
        const docs = await Document.findAll({
            order: [["id", "ASC"]],
            raw: true
        });
        let allRows = await enrichDocuments(docs);

        if (params.search && params.search.trim()) {
            const term = params.search.trim().toLowerCase();
            allRows = allRows.filter((r) =>
                String(r.document_reference_number || "").toLowerCase().includes(term) ||
                String(r.document_type || "").toLowerCase().includes(term) ||
                String(r.type || "").toLowerCase().includes(term) ||
                String(r.private_note || "").toLowerCase().includes(term) ||
                String(r.public_note || "").toLowerCase().includes(term) ||
                String(r.company_name || "").toLowerCase().includes(term) ||
                String(r.finance_year_name || "").toLowerCase().includes(term) ||
                String(r.finance_year_code || "").toLowerCase().includes(term)
            );
        }

        if (params.type && params.type !== "all") {
            const t = params.type.trim().toLowerCase();
            allRows = allRows.filter((r) => String(r.type || "").toLowerCase() === t);
        }

        if (params.document_type && params.document_type !== "all") {
            const dt = params.document_type.trim();
            allRows = allRows.filter((r) => r.document_type === dt);
        }

        if (params.company_ids) {
            const ids = (Array.isArray(params.company_ids) ? params.company_ids : String(params.company_ids).split(","))
                .map((id) => Number(String(id).trim()))
                .filter((id) => Number.isFinite(id) && id > 0);
            if (ids.length > 0) {
                allRows = allRows.filter((r) => ids.includes(Number(r.company_id)));
            }
        } else if (params.company_id && params.company_id !== "all") {
            const ids = String(params.company_id)
                .split(",")
                .map((id) => Number(id.trim()))
                .filter((id) => Number.isFinite(id) && id > 0);
            if (ids.length > 0) {
                allRows = allRows.filter((r) => ids.includes(Number(r.company_id)));
            }
        }

        if (params.finance_year_id && params.finance_year_id !== "all") {
            allRows = allRows.filter((r) => Number(r.finance_year_id) === Number(params.finance_year_id));
        }

        if (params.status && params.status !== "all") {
            const st = params.status.trim().toLowerCase();
            allRows = allRows.filter((r) => String(r.status || "").toLowerCase() === st);
        }

        if (params.from_date) {
            const from = String(params.from_date).trim().slice(0, 10);
            allRows = allRows.filter((r) => {
                const d = r.document_date || formatDateOnly(r.created_date_time);
                return d && d >= from;
            });
        }
        if (params.to_date) {
            const to = String(params.to_date).trim().slice(0, 10);
            allRows = allRows.filter((r) => {
                const d = r.document_date || formatDateOnly(r.created_date_time);
                return d && d <= to;
            });
        }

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
                    const itemRows = await DocumentItem.findAll({
                        where: { document_id: { [Op.in]: docIds }, status: "active" },
                        order: [["document_id", "ASC"], ["id", "ASC"]],
                        raw: true
                    });
                    const itemIds = [...new Set(itemRows.map((it) => it.item_id).filter(Boolean))];
                    const itemsList = itemIds.length
                        ? await Item.findAll({ where: { id: { [Op.in]: itemIds } }, attributes: ["id", "name"], raw: true })
                        : [];
                    const itemMap = new Map(itemsList.map((i) => [Number(i.id), i.name]));

                    const itemsByDoc = new Map();
                    for (const it of itemRows || []) {
                        const enrichedItem = { ...it, item_name: itemMap.get(Number(it.item_id)) || null };
                        if (!itemsByDoc.has(it.document_id)) itemsByDoc.set(it.document_id, []);
                        itemsByDoc.get(it.document_id).push(enrichedItem);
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
                const existing = await Document.findOne({
                    attributes: ["id"],
                    where: { document_reference_number: refNo },
                    raw: true,
                    transaction: t
                });
                if (existing) {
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
                const activeFys = await FinanceYear.findAll({
                    attributes: ["id", "name", "code", "description", "currentYear", "closed", "status"],
                    where: { status: "active" },
                    order: [["currentYear", "DESC"], ["id", "DESC"]],
                    raw: true,
                    transaction: t
                });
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

            const selectedFy = await FinanceYear.findByPk(selectedFyId, {
                attributes: ["id", "name", "code", "description", "currentYear", "closed", "status"],
                raw: true,
                transaction: t
            });
            if (!selectedFy) {
                const err = new Error("Selected Financial Year does not exist in records");
                err.statusCode = 400;
                throw err;
            }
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

            const now = new Date();
            const createdDoc = await Document.create(
                {
                    type: type.trim().toLowerCase(),
                    document_type,
                    document_reference_number: refNo,
                    document_date: formattedDocDate,
                    company_id: company_id || null,
                    finance_year_id: selectedFyId,
                    private_note: private_note || null,
                    public_note: public_note || null,
                    created_date_time: now,
                    created_by: userId || null,
                    update_date_time: now,
                    updated_by: userId || null,
                    status: status === "inactive" ? "inactive" : "active",
                    total_item: calculatedTotals.total_item,
                    total_sub: calculatedTotals.total_sub,
                    total_discount: calculatedTotals.total_discount,
                    total_tax: calculatedTotals.total_tax
                },
                { transaction: t }
            );
            const newDocId = createdDoc.id;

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

                    await DocumentItem.create(
                        {
                            document_id: newDocId,
                            item_id: item.item_id,
                            scale_id: item.scale_id ? Number(item.scale_id) : null,
                            description: item.description || null,
                            price: p,
                            quantity: qty,
                            discountPercentage: line.discountPercentage,
                            taxPercentage: line.taxPercentage,
                            inclusive_tax: inclusiveTax,
                            total: lineTotal,
                            created_date_time: now,
                            created_by: userId || null,
                            update_date_time: now,
                            updated_by: userId || null,
                            status: item.status === "inactive" ? "inactive" : "active"
                        },
                        { transaction: t }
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
            const existingDoc = await Document.findByPk(doc_id, {
                lock: t.LOCK.UPDATE,
                raw: true,
                transaction: t
            });

            if (!existingDoc) {
                const err = new Error(`Document with ID ${doc_id} not found`);
                err.statusCode = 404;
                throw err;
            }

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
                const selectedFy = await FinanceYear.findByPk(finance_year_id, {
                    attributes: ["id", "name", "code", "description", "currentYear", "closed", "status"],
                    raw: true,
                    transaction: t
                });
                if (selectedFy) {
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

            const now = new Date();
            await Document.update(
                {
                    type,
                    document_type,
                    document_reference_number,
                    document_date: formattedDocDate,
                    company_id,
                    finance_year_id,
                    private_note,
                    public_note,
                    update_date_time: now,
                    updated_by: userId,
                    status
                },
                { where: { id: doc_id }, transaction: t }
            );

            if (Array.isArray(data.document_items)) {
                await DocumentItem.destroy({ where: { document_id: doc_id }, transaction: t });

                for (const item of data.document_items) {
                    if (!item.item_id) continue;
                    const p = Math.max(0, Number(item.price) || 0);
                    const qty = Math.max(1, Number(item.quantity) || 1);
                    const discPct = Math.max(0, Math.min(100, Number(item.discountPercentage) || 0));
                    const taxPct = Math.max(0, Math.min(100, Number(item.taxPercentage) || 0));
                    const inclusiveTax = Boolean(item.inclusive_tax);
                    const line = Document.calculateLineTotal(p, discPct, taxPct, qty, inclusiveTax);
                    const lineTotal = line.total;

                    await DocumentItem.create(
                        {
                            document_id: doc_id,
                            item_id: item.item_id,
                            scale_id: item.scale_id ? Number(item.scale_id) : null,
                            description: item.description ? String(item.description).trim() : null,
                            price: p,
                            quantity: qty,
                            discountPercentage: line.discountPercentage,
                            taxPercentage: line.taxPercentage,
                            inclusive_tax: inclusiveTax,
                            total: lineTotal,
                            created_date_time: now,
                            created_by: userId,
                            update_date_time: now,
                            updated_by: userId,
                            status: item.status === "inactive" ? "inactive" : "active"
                        },
                        { transaction: t }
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
            const doc = await Document.findByPk(doc_id, {
                attributes: ["id", "document_reference_number", "type", "document_type"],
                raw: true,
                transaction: t
            });

            if (!doc) {
                const err = new Error(`Document with ID ${doc_id} not found`);
                err.statusCode = 404;
                throw err;
            }

            await DocumentItem.destroy({ where: { document_id: doc_id }, transaction: t });
            await Document.destroy({ where: { id: doc_id }, transaction: t });
            return doc;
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
