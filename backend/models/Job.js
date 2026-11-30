const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Job = sequelize.define(
    "job",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        title: { type: DataTypes.STRING(255), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        opening_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
        education: { type: DataTypes.STRING(255), allowNull: true },
        min_experience: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
        country_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: { model: "country", key: "id" }
        },
        closing_date: { type: DataTypes.DATEONLY, allowNull: true },
        created_by: { type: DataTypes.BIGINT, allowNull: true },
        created_time: { type: DataTypes.DATE, allowNull: true },
        updated_by: { type: DataTypes.BIGINT, allowNull: true },
        updated_time: { type: DataTypes.DATE, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: true, defaultValue: "active" }
    },
    {
        tableName: "job",
        freezeTableName: true,
        timestamps: false
    }
);

module.exports = Job;
