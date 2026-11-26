import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Gender = sequelize.define(
    "gender",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(100), allowNull: false },
        slug: { type: DataTypes.STRING(254), allowNull: false },
        active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
    },
    {
        tableName: "gender",
        freezeTableName: true,
        timestamps: false
    }
);

export { Gender };
export default Gender;
