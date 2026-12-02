const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CONFIG_STATUS = Object.freeze({
    ACTIVE: "active",
    INACTIVE: "inactive"
});

const Config = sequelize.define(
    "config",
    {
        id: {
            type: DataTypes.BIGINT,
            autoIncrement: true,
            primaryKey: true
        },
        website_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: {
                model: "website",
                key: "id"
            }
        },
        section: {
            type: DataTypes.STRING(100),
            allowNull: true,
            defaultValue: "general"
        },
        config_key: {
            type: DataTypes.STRING(255),
            allowNull: false
        },
        config_value: {
            type: DataTypes.TEXT("long"),
            allowNull: true
        },
        value_type: {
            type: DataTypes.STRING(50),
            allowNull: true,
            defaultValue: "text"
        },
        description: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        status: {
            type: DataTypes.ENUM("active", "inactive"),
            allowNull: true,
            defaultValue: "active"
        },
        created_date_time: {
            type: DataTypes.DATE,
            allowNull: true,
            defaultValue: DataTypes.NOW
        },
        created_by: {
            type: DataTypes.BIGINT,
            allowNull: true
        },
        updated_date_time: {
            type: DataTypes.DATE,
            allowNull: true,
            defaultValue: DataTypes.NOW
        },
        updated_by: {
            type: DataTypes.BIGINT,
            allowNull: true
        }
    },
    {
        tableName: "config",
        freezeTableName: true,
        timestamps: false
    }
);

Config.CONFIG_STATUS = CONFIG_STATUS;

module.exports = Config;
