import sequelize from "../config/database.js";
import { User, Login } from "./User.js";
import { FinanceYear } from "./FinanceYear.js";
import { Company } from "./Company.js";
import { CompanyBank } from "./CompanyBank.js";
import { CompanyUser } from "./CompanyUser.js";
import { Category, CATEGORY_STATUS } from "./Category.js";
import { Item, ITEM_STATUS } from "./Item.js";
import { Document, DOCUMENT_TYPE, DOCUMENT_STATUS } from "./Document.js";
import { DocumentItem, DOCUMENT_ITEM_STATUS } from "./DocumentItem.js";
import { Website, WEBSITE_STATUS } from "./Website.js";
import { Country } from "./Country.js";
import { State } from "./State.js";
import { City } from "./City.js";
import { Currency } from "./Currency.js";
import { Gender } from "./Gender.js";
import { Notification } from "./Notification.js";
import { Voucher } from "./Voucher.js";
import { VoucherHead } from "./VoucherHead.js";

// Sequelize Associations
Country.hasMany(State, { foreignKey: "country_id" });
State.belongsTo(Country, { foreignKey: "country_id" });

State.hasMany(City, { foreignKey: "state_id" });
City.belongsTo(State, { foreignKey: "state_id" });

Country.hasMany(Currency, { foreignKey: "countryId" });
Currency.belongsTo(Country, { foreignKey: "countryId" });

Category.hasMany(Item, { foreignKey: "category_id" });
Item.belongsTo(Category, { foreignKey: "category_id" });

Document.hasMany(DocumentItem, { foreignKey: "document_id" });
DocumentItem.belongsTo(Document, { foreignKey: "document_id" });

Item.hasMany(DocumentItem, { foreignKey: "item_id" });
DocumentItem.belongsTo(Item, { foreignKey: "item_id" });

User.hasMany(Company, { foreignKey: "adminUserId" });
Company.belongsTo(User, { foreignKey: "adminUserId" });

Company.hasMany(CompanyBank, { foreignKey: "companyId" });
CompanyBank.belongsTo(Company, { foreignKey: "companyId" });

Company.hasMany(CompanyUser, { foreignKey: "companyId" });
CompanyUser.belongsTo(Company, { foreignKey: "companyId" });

User.hasMany(CompanyUser, { foreignKey: "userId" });
CompanyUser.belongsTo(User, { foreignKey: "userId" });

User.hasMany(Notification, { foreignKey: "userId" });
Notification.belongsTo(User, { foreignKey: "userId" });

export {
    sequelize,
    User,
    Login,
    FinanceYear,
    Company,
    CompanyBank,
    CompanyUser,
    Category,
    Item,
    Document,
    DocumentItem,
    Website,
    Country,
    State,
    City,
    Currency,
    Gender,
    Notification,
    Voucher,
    VoucherHead,
    CATEGORY_STATUS,
    ITEM_STATUS,
    DOCUMENT_TYPE,
    DOCUMENT_STATUS,
    DOCUMENT_ITEM_STATUS,
    WEBSITE_STATUS
};

export default {
    sequelize,
    User,
    Login,
    FinanceYear,
    Company,
    CompanyBank,
    CompanyUser,
    Category,
    Item,
    Document,
    DocumentItem,
    Website,
    Country,
    State,
    City,
    Currency,
    Gender,
    Notification,
    Voucher,
    VoucherHead,
    CATEGORY_STATUS,
    ITEM_STATUS,
    DOCUMENT_TYPE,
    DOCUMENT_STATUS,
    DOCUMENT_ITEM_STATUS,
    WEBSITE_STATUS
};
