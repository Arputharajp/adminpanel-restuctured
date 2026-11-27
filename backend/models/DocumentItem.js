const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const DOCUMENT_ITEM_STATUS = Object.freeze({
    ACTIVE: "active",
    INACTIVE: "inactive"
});

const DocumentItem = sequelize.define(
    "document_item",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        document_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: { model: "document", key: "id" }
        },
        item_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: { model: "item", key: "id" }
        },
        scale_id: { type: DataTypes.BIGINT, allowNull: true },
        description: { type: DataTypes.TEXT, allowNull: true },
        price: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
        quantity: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 1 },
        discountPercentage: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
        taxPercentage: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
        inclusive_tax: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        total: { type: DataTypes.DECIMAL(15, 2), allowNull: false, defaultValue: 0 },
        created_date_time: { type: DataTypes.DATE, allowNull: true },
        created_by: { type: DataTypes.BIGINT, allowNull: true },
        update_date_time: { type: DataTypes.DATE, allowNull: true },
        updated_by: { type: DataTypes.BIGINT, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" }
    },
    {
        tableName: "document_item",
        freezeTableName: true,
        timestamps: false
    }
);

DocumentItem.DOCUMENT_ITEM_STATUS = DOCUMENT_ITEM_STATUS;
module.exports = DocumentItem;
