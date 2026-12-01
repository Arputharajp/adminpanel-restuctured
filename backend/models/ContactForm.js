const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const ContactForm = sequelize.define(
    "contact_form",
    {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(150), allowNull: false },
        email: { type: DataTypes.STRING(150), allowNull: false },
        description: { type: DataTypes.TEXT, allowNull: true },
        city_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "city", key: "id" }
        },
        country_code: { type: DataTypes.STRING(10), allowNull: true },
        mobile: { type: DataTypes.STRING(20), allowNull: true },
        whatsapp: { type: DataTypes.STRING(20), allowNull: true },
        created_by: { type: DataTypes.BIGINT, allowNull: true },
        created_at: { type: DataTypes.DATE, allowNull: true },
        updated_at: { type: DataTypes.DATE, allowNull: true },
        updated_by: { type: DataTypes.BIGINT, allowNull: true },
        status: { type: DataTypes.ENUM("active", "inactive"), allowNull: true, defaultValue: "active" },
        company_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "company", key: "id" }
        },
        website_id: {
            type: DataTypes.BIGINT,
            allowNull: true,
            references: { model: "website", key: "id" }
        }
    },
    {
        tableName: "contact_form",
        freezeTableName: true,
        timestamps: false
    }
);

module.exports = ContactForm;
