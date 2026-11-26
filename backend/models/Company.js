import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Company = sequelize.define(
    "company",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(200), allowNull: false },
        logo: { type: DataTypes.STRING(500), allowNull: true },
        website: { type: DataTypes.STRING(255), allowNull: true },
        email: { type: DataTypes.STRING(150), allowNull: true },
        mobile: { type: DataTypes.STRING(30), allowNull: true },
        whatsapp: { type: DataTypes.STRING(30), allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" },
        adminUserId: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "user", key: "id" }
        }
    },
    {
        tableName: "company",
        freezeTableName: true,
        timestamps: false
    }
);

export { Company };
export default Company;
