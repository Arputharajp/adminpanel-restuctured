const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const CompanyJob = sequelize.define(
    "company_job",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        company_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: { model: "company", key: "id" }
        },
        job_id: {
            type: DataTypes.BIGINT,
            allowNull: false,
            references: { model: "job", key: "id" }
        },
        created_by: { type: DataTypes.BIGINT, allowNull: true },
        created_time: { type: DataTypes.DATE, allowNull: true },
        updated_by: { type: DataTypes.BIGINT, allowNull: true },
        updated_time: { type: DataTypes.DATE, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: true, defaultValue: "active" }
    },
    {
        tableName: "company_job",
        freezeTableName: true,
        timestamps: false
    }
);

module.exports = CompanyJob;
