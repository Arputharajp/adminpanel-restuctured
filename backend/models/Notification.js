import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Notification = sequelize.define(
    "notification",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        userId: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "user", key: "id" }
        },
        title: { type: DataTypes.STRING(255), allowNull: false },
        body: { type: DataTypes.TEXT, allowNull: false },
        type: { type: DataTypes.STRING(50), allowNull: true, defaultValue: "system" },
        severity: { type: DataTypes.STRING(20), allowNull: true, defaultValue: "info" },
        link: { type: DataTypes.STRING(255), allowNull: true },
        isRead: { type: DataTypes.BOOLEAN, allowNull: true, defaultValue: false },
        createdAt: { type: DataTypes.DATE, allowNull: true },
        updatedAt: { type: DataTypes.DATE, allowNull: true }
    },
    {
        tableName: "notification",
        freezeTableName: true,
        timestamps: false
    }
);

export { Notification };
export default Notification;
