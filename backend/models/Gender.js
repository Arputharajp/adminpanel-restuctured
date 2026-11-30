const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Gender = sequelize.define(
    "gender",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(100), allowNull: false },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: true, defaultValue: "active" }
    },
    {
        tableName: "gender",
        freezeTableName: true,
        timestamps: false
    }
);

module.exports = Gender;
