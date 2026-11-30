const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const User = sequelize.define(
    "user",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(150), allowNull: false },
        email: { type: DataTypes.STRING(150), allowNull: false, unique: true },
        mobile: { type: DataTypes.STRING(30), allowNull: true },
        password: { type: DataTypes.STRING(255), allowNull: false },
        role: { type: DataTypes.STRING(50), allowNull: false, defaultValue: "Accountant" },
        createdDateTime: { type: DataTypes.DATE, allowNull: true },
        updatedDateTime: { type: DataTypes.DATE, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: false, defaultValue: "active" },
        allowed_pages: { type: DataTypes.TEXT, allowNull: true },
        description: { type: DataTypes.TEXT, allowNull: true },
        userName: { type: DataTypes.STRING(100), allowNull: true },
        branchId: { type: DataTypes.BIGINT, allowNull: true }
    },
    {
        tableName: "user",
        freezeTableName: true,
        timestamps: false
    }
);

const Login = User;

User.Login = Login;
module.exports = User;
