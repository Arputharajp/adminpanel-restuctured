const sequelize = require("../config/database");
const User = require("./User");
const { Login } = User;
const FinanceYear = require("./FinanceYear");
const Company = require("./Company");
const CompanyBank = require("./CompanyBank");
const CompanyUser = require("./CompanyUser");
const Category = require("./Category");
const { CATEGORY_STATUS } = Category;
const Item = require("./Item");
const { ITEM_STATUS } = Item;
const Document = require("./Document");
const { DOCUMENT_TYPE, DOCUMENT_STATUS } = Document;
const DocumentItem = require("./DocumentItem");
const { DOCUMENT_ITEM_STATUS } = DocumentItem;
const Website = require("./Website");
const { WEBSITE_STATUS } = Website;
const Country = require("./Country");
const State = require("./State");
const City = require("./City");
const Currency = require("./Currency");
const Gender = require("./Gender");
const Notification = require("./Notification");
const Voucher = require("./Voucher");
const VoucherHead = require("./VoucherHead");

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

module.exports = {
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
