import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Currency = sequelize.define(
    "currency",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
        code: { type: DataTypes.STRING(10), allowNull: false, unique: true },
        symbol: { type: DataTypes.STRING(10), allowNull: true },
        countryId: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "country", key: "id" }
        },
        decimalPlaces: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 2 },
        exchangeRate: { type: DataTypes.DECIMAL(15, 6), allowNull: true, defaultValue: 1.0 },
        isBaseCurrency: { type: DataTypes.BOOLEAN, allowNull: true, defaultValue: false },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" },
        created: { type: DataTypes.DATE, allowNull: true },
        modified: { type: DataTypes.DATE, allowNull: true }
    },
    {
        tableName: "currency",
        freezeTableName: true,
        timestamps: false
    }
);

export { Currency };
export default Currency;
