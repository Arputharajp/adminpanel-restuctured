import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Voucher = sequelize.define(
  "Voucher",
  {
    id: {
      type: DataTypes.BIGINT,
      primaryKey: true,
      autoIncrement: true,
    },
    type: {
      type: DataTypes.ENUM("IN", "OUT"),
      allowNull: true,
    },
    name: {
      type: DataTypes.STRING(250),
      allowNull: true,
    },
    description: {
      type: DataTypes.STRING(250),
      allowNull: true,
    },
    currencyId: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    currency: {
      type: DataTypes.STRING(10),
      allowNull: true,
    },
    amount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    discount: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    tax: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    total: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    paid: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    balance: {
      type: DataTypes.DOUBLE,
      allowNull: true,
    },
    voucher_document: {
      type: DataTypes.STRING(1000),
      allowNull: true,
    },
    finanaceYearId: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: true,
    },
    companyBankId: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    voucherHeadId: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    inchargeUserId: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    createdBy: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    updatedBy: {
      type: DataTypes.BIGINT,
      allowNull: true,
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    status: {
      type: DataTypes.ENUM("active", "inactive"),
      allowNull: true,
      defaultValue: "active",
    },
  },
  {
    tableName: "voucher",
    timestamps: false,
  }
);

export { Voucher };
export default Voucher;
