const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const SCALE_STATUS = Object.freeze({
    ACTIVE: "active",
    INACTIVE: "inactive"
});

const Scale = sequelize.define(
    "scale",
    {
        id: {
            type: DataTypes.BIGINT,
            autoIncrement: true,
            primaryKey: true
        },
        name: {
            type: DataTypes.STRING(255),
            allowNull: false
        },
        status: {
            type: DataTypes.ENUM("active", "inactive"),
            allowNull: true,
            defaultValue: "active"
        }
    },
    {
        tableName: "scale",
        freezeTableName: true,
        timestamps: false
    }
);

Scale.SCALE_STATUS = SCALE_STATUS;

module.exports = Scale;
