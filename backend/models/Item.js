const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ITEM_STATUS = Object.freeze({
    ACTIVE: "active",
    INACTIVE: "inactive"
});

const Item = sequelize.define(
    "item",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(200), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        image: { type: DataTypes.STRING(500), allowNull: true },
        category_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "category", key: "id" }
        },
        price: { type: DataTypes.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
        discountPercentage: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
        taxPercentage: { type: DataTypes.DECIMAL(5, 2), allowNull: false, defaultValue: 0 },
        stockCount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        created_date_time: { type: DataTypes.DATE, allowNull: true },
        created_by: { type: DataTypes.BIGINT, allowNull: true },
        update_date_time: { type: DataTypes.DATE, allowNull: true },
        updated_by: { type: DataTypes.BIGINT, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" }
    },
    {
        tableName: "item",
        freezeTableName: true,
        timestamps: false
    }
);

Item.ITEM_STATUS = ITEM_STATUS;
module.exports = Item;
