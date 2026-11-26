import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const CompanyBank = sequelize.define(
    "companybank",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(250), allowNull: false, unique: true },
        description: { type: DataTypes.STRING(250), allowNull: true },
        companyId: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: { model: "company", key: "id" }
        },
        createdBy: { type: DataTypes.BIGINT, allowNull: true },
        updatedBy: { type: DataTypes.BIGINT, allowNull: true },
        createdAt: { type: DataTypes.DATE, allowNull: true },
        updatedAt: { type: DataTypes.DATE, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" }
    },
    {
        tableName: "companybank",
        freezeTableName: true,
        timestamps: false
    }
);

export { CompanyBank };
export default CompanyBank;
