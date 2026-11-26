import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const State = sequelize.define(
    "state",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(100), allowNull: false },
        code: { type: DataTypes.BIGINT, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" },
        country_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: { model: "country", key: "id" }
        }
    },
    {
        tableName: "state",
        freezeTableName: true,
        timestamps: false
    }
);

export { State };
export default State;
