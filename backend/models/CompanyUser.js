const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CompanyUser = sequelize.define(
    "companyuser",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        companyId: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: { model: "company", key: "id" }
        },
        userId: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: { model: "user", key: "id" }
        },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" }
    },
    {
        tableName: "companyuser",
        freezeTableName: true,
        timestamps: false
    }
);

module.exports = CompanyUser;
