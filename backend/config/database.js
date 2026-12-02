const { Sequelize } = require("sequelize");
require("dotenv").config();
const logger = require("../middleware/services/logger/logger");

const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT || 3306),
        dialect: "mysql",
        timezone: "+05:30",
        logging:
            process.env.DB_LOGGING === "false"
                ? false
                : (sql) => logger.database(sql),
        pool: {
            max: 10,
            min: 0,
            acquire: 30000,
            idle: 10000
        }
    }
);

module.exports = sequelize;
