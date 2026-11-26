import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const FinanceYear = sequelize.define(
    "financeyear",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(100), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        currentYear: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        closed: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
        code: { type: DataTypes.STRING(50), allowNull: false },
        createdBy: { type: DataTypes.BIGINT, allowNull: true },
        updatedBy: { type: DataTypes.BIGINT, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: true },
        updatedAt: { type: DataTypes.DATE, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" }
    },
    {
        tableName: "financeyear",
        freezeTableName: true,
        timestamps: false
    }
);

export { FinanceYear };
export default FinanceYear;
