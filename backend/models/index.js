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
const Job = require("./Job");
const CompanyJob = require("./CompanyJob");
const Candidate = require("./Candidate");
const ContactForm = require("./ContactForm");
const Investor = require("./Investor");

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

Country.hasMany(Job, { foreignKey: "country_id" });
Job.belongsTo(Country, { foreignKey: "country_id" });

Company.hasMany(CompanyJob, { foreignKey: "company_id" });
CompanyJob.belongsTo(Company, { foreignKey: "company_id" });

Job.hasMany(CompanyJob, { foreignKey: "job_id" });
CompanyJob.belongsTo(Job, { foreignKey: "job_id" });

Country.hasMany(Candidate, { foreignKey: "country_id" });
Candidate.belongsTo(Country, { foreignKey: "country_id" });

City.hasMany(Candidate, { foreignKey: "city_id" });
Candidate.belongsTo(City, { foreignKey: "city_id" });

Gender.hasMany(Candidate, { foreignKey: "gender_id" });
Candidate.belongsTo(Gender, { foreignKey: "gender_id" });

Job.hasMany(Candidate, { foreignKey: "job_id" });
Candidate.belongsTo(Job, { foreignKey: "job_id" });

City.hasMany(ContactForm, { foreignKey: "city_id" });
ContactForm.belongsTo(City, { foreignKey: "city_id" });

Company.hasMany(ContactForm, { foreignKey: "company_id" });
ContactForm.belongsTo(Company, { foreignKey: "company_id" });

Website.hasMany(ContactForm, { foreignKey: "website_id" });
ContactForm.belongsTo(Website, { foreignKey: "website_id" });

City.hasMany(Investor, { foreignKey: "city_id" });
Investor.belongsTo(City, { foreignKey: "city_id" });

Company.hasMany(Investor, { foreignKey: "company_id" });
Investor.belongsTo(Company, { foreignKey: "company_id" });

Website.hasMany(Investor, { foreignKey: "website_id" });
Investor.belongsTo(Website, { foreignKey: "website_id" });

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
    Job,
    CompanyJob,
    Candidate,
    ContactForm,
    Investor,
    CATEGORY_STATUS,
    ITEM_STATUS,
    DOCUMENT_TYPE,
    DOCUMENT_STATUS,
    DOCUMENT_ITEM_STATUS,
    WEBSITE_STATUS
};
