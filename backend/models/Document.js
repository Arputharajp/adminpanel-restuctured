const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const DOCUMENT_TYPE = Object.freeze({
    SALE: "sale",
    PURCHASE: "purchase",
    DELIVERY_CHALLAN: "delivery challan"
});

const DOCUMENT_STATUS = Object.freeze({
    ACTIVE: "active",
    INACTIVE: "inactive"
});

const Document = sequelize.define(
    "document",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        type: {
            type: DataTypes.ENUM("sale", "purchase", "delivery challan"),
            allowNull: false,
            defaultValue: "sale"
        },
        document_type: { type: DataTypes.STRING(100), allowNull: true },
        document_reference_number: { type: DataTypes.STRING(100), allowNull: true },
        document_date: { type: DataTypes.DATEONLY, allowNull: true },
        company_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "company", key: "id" }
        },
        finance_year_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "financeyear", key: "id" }
        },
        private_note: { type: DataTypes.TEXT, allowNull: true },
        public_note: { type: DataTypes.TEXT, allowNull: true },
        created_date_time: { type: DataTypes.DATE, allowNull: true },
        created_by: { type: DataTypes.BIGINT, allowNull: true },
        update_date_time: { type: DataTypes.DATE, allowNull: true },
        updated_by: { type: DataTypes.BIGINT, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" },
        total_item: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        total_sub: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
        total_discount: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
        total_tax: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 }
    },
    {
        tableName: "document",
        freezeTableName: true,
        timestamps: false
    }
);

Document.calculateLineTotal = (price = 0, discountPercentage = 0, taxPercentage = 0, quantity = 1, inclusiveTax = false) => {
    const qty = Math.max(1, Number(quantity) || 1);
    const unitPrice = Math.max(0, Number(price) || 0);
    const discPct = Math.max(0, Math.min(100, Number(discountPercentage) || 0));
    const taxPct = Math.max(0, Math.min(100, Number(taxPercentage) || 0));
    const isInclusive = Boolean(inclusiveTax);

    const gross = unitPrice * qty;
    let subtotal;
    let discountAmount;
    let taxableAmount;
    let taxAmount;
    let total;

    if (isInclusive) {
        const divisor = 1 + taxPct / 100;
        subtotal = taxPct > 0 ? gross / divisor : gross;
        discountAmount = subtotal * (discPct / 100);
        taxableAmount = Math.max(0, subtotal - discountAmount);
        total = Math.max(0, gross * (1 - discPct / 100));
        taxAmount = Math.max(0, total - taxableAmount);
    } else {
        subtotal = gross;
        discountAmount = subtotal * (discPct / 100);
        taxableAmount = Math.max(0, subtotal - discountAmount);
        taxAmount = taxableAmount * (taxPct / 100);
        total = taxableAmount + taxAmount;
    }

    return {
        quantity: qty,
        price: Number(unitPrice.toFixed(2)),
        discountPercentage: Number(discPct.toFixed(2)),
        taxPercentage: Number(taxPct.toFixed(2)),
        inclusive_tax: isInclusive,
        subtotal: Number(subtotal.toFixed(2)),
        discountAmount: Number(discountAmount.toFixed(2)),
        taxableAmount: Number(taxableAmount.toFixed(2)),
        taxAmount: Number(taxAmount.toFixed(2)),
        total: Number(total.toFixed(2))
    };
};

Document.calculateTotals = (items = []) => {
    let totalSub = 0;
    let totalDiscount = 0;
    let totalTax = 0;
    let grandTotal = 0;

    for (const item of items) {
        const line = Document.calculateLineTotal(
            item.price,
            item.discountPercentage,
            item.taxPercentage,
            item.quantity !== undefined ? item.quantity : 1,
            Boolean(item.inclusive_tax)
        );
        const itemTotal = item.total !== undefined && item.total !== null && !isNaN(Number(item.total))
            ? Number(item.total)
            : line.total;

        totalSub += line.subtotal;
        totalDiscount += line.discountAmount;
        totalTax += line.taxAmount;
        grandTotal += itemTotal;
    }

    return {
        total_item: items.length,
        total_sub: Number(totalSub.toFixed(2)),
        total_discount: Number(totalDiscount.toFixed(2)),
        total_tax: Number(totalTax.toFixed(2)),
        grand_total: Number(grandTotal.toFixed(2))
    };
};

Document.DOCUMENT_TYPE = DOCUMENT_TYPE;
Document.DOCUMENT_STATUS = DOCUMENT_STATUS;
module.exports = Document;
