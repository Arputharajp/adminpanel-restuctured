const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CATEGORY_STATUS = Object.freeze({
    ACTIVE: "active",
    INACTIVE: "inactive"
});

const Category = sequelize.define(
    "category",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(150), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        created_date_time: { type: DataTypes.DATE, allowNull: true },
        created_by: { type: DataTypes.BIGINT, allowNull: true },
        update_date_time: { type: DataTypes.DATE, allowNull: true },
        updated_by: { type: DataTypes.BIGINT, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" }
    },
    {
        tableName: "category",
        freezeTableName: true,
        timestamps: false
    }
);

Category.CATEGORY_STATUS = CATEGORY_STATUS;
module.exports = Category;
