const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Country = sequelize.define(
    "country",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(100), allowNull: false },
        code: { type: DataTypes.BIGINT, allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" }
    },
    {
        tableName: "country",
        freezeTableName: true,
        timestamps: false
    }
);

module.exports = Country;
