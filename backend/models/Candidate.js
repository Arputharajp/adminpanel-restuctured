const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const Candidate = sequelize.define(
    "candidate",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        full_name: { type: DataTypes.STRING(255), allowNull: false },
        email: { type: DataTypes.STRING(255), allowNull: true },
        mobile: { type: DataTypes.STRING(20), allowNull: true },
        whatsapp_number: { type: DataTypes.STRING(20), allowNull: true },
        date_of_birth: { type: DataTypes.DATEONLY, allowNull: true },
        gender_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "gender", key: "id" }
        },
        education: { type: DataTypes.STRING(255), allowNull: true },
        experience: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 0 },
        country_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "country", key: "id" }
        },
        city_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "city", key: "id" }
        },
        job_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "job", key: "id" }
        },
        address: { type: DataTypes.TEXT, allowNull: true },
        resume: { type: DataTypes.TEXT("long"), allowNull: true },
        remarks: { type: DataTypes.TEXT, allowNull: true },
        first_call: { type: DataTypes.BOOLEAN, allowNull: true, defaultValue: false },
        first_call_date: { type: DataTypes.DATE, allowNull: true },
        first_call_remark: { type: DataTypes.TEXT, allowNull: true },
        created_by: { type: DataTypes.BIGINT, allowNull: true },
        created_time: { type: DataTypes.DATE, allowNull: true },
        updated_by: { type: DataTypes.BIGINT, allowNull: true },
        updated_time: { type: DataTypes.DATE, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: true, defaultValue: "active" }
    },
    {
        tableName: "candidate",
        freezeTableName: true,
        timestamps: false
    }
);

module.exports = Candidate;
