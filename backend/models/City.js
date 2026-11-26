import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const City = sequelize.define(
    "city",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(100), allowNull: false },
        code: { type: DataTypes.BIGINT, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" },
        state_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: { model: "state", key: "id" }
        }
    },
    {
        tableName: "city",
        freezeTableName: true,
        timestamps: false
    }
);

export { City };
export default City;
