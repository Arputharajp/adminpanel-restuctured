require("dotenv").config();

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const axios = require("axios");

const sequelize = require("./config/database");
const configService = require("./utils/configHelper");
const authMiddleware = require("./middleware/authMiddleware");
const logger = require("./middleware/services/logger/logger");
const requestLogger = require("./middleware/services/logger/middleware");

// ======================================
// INIT EXPRESS
// ======================================

const app = express();

app.use(cors({
    origin: true,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Website-Access",
        "X-Website-Key",
        "X-Api-Key",
        "X-Requested-With",
        "Accept",
        "Origin"
    ]
}));

const uploadsDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
    try {
        fs.mkdirSync(uploadsDir, { recursive: true });
    } catch (_) {}
}
app.use("/uploads", express.static(uploadsDir));

app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Normalize duplicate /api prefixes (e.g. /api/api/... -> /api/...)
app.use((req, res, next) => {
    if (req.url.startsWith("/api/api/")) {
        req.url = req.url.replace(/^\/api\/api\//, "/api/");
    }
    next();
});

// Centralized HTTP request/response logger
app.use(requestLogger);

// Trust reverse proxy in production
if (process.env.NODE_ENV === "production") {
    app.set("trust proxy", 1);
}

// ======================================
// IMPORT ROUTES
// ======================================

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const financeYearRoutes = require("./routes/financeYearRoutes");
const voucherHeadRoutes = require("./routes/voucherHeadRoutes");
const voucherRoutes = require("./routes/voucherRoutes");
const companyRoutes = require("./routes/companyRoutes");
const companyBankRoutes = require("./routes/companyBankRoutes");
const companyUserRoutes = require("./routes/companyUserRoutes");
const currencyRoutes = require("./routes/currencyRoutes");
const genderRoutes = require("./routes/genderRoutes");
const scaleRoutes = require("./routes/scaleRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const itemRoutes = require("./routes/itemRoutes");
const documentRoutes = require("./routes/documentRoutes");
const uploadRoutes = require("./routes/uploadRoutes");
const productImageRoutes = require("./routes/productImageRoutes");
const docRoutes = require("./routes/docRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const emailRoutes = require("./routes/emailRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const configRoutes = require("./routes/configRoutes");
const websiteRoutes = require("./routes/websiteRoutes");
const geoRoutes = require("./routes/geoRoutes");
const jobRoutes = require("./routes/jobRoutes");
const companyJobRoutes = require("./routes/companyJobRoutes");
const candidateRoutes = require("./routes/candidateRoutes");
const contactFormRoutes = require("./routes/contactFormRoutes");
const investorRoutes = require("./routes/investorRoutes");

// ======================================
// API ROUTES
// ======================================

// Authentication & Users
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);

// Financial Year & Vouchers
app.use("/api/finance-years", financeYearRoutes);
app.use("/api/voucher-heads", voucherHeadRoutes);
app.use("/api/vouchers", voucherRoutes);

// Companies
app.use("/api/companies", companyRoutes);
app.use("/api/company", companyRoutes);
app.use("/api/company-banks", companyBankRoutes);
app.use("/api/company-users", companyUserRoutes);
app.use("/api/currencies", currencyRoutes);
app.use("/api/genders", genderRoutes);
app.use("/api/scales", scaleRoutes);

// Categories & Items / Products
app.use("/api/categories", categoryRoutes);
app.use("/api/items", itemRoutes);
app.use("/api/products", itemRoutes);

// Documents & Uploads
app.use("/api/documents", documentRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/product-images", productImageRoutes);

// Secure Private Documents Streaming
app.use("/api/docs", docRoutes);
app.use("/docs", docRoutes);

// Payments, Email & Notifications
app.use("/api/payments", paymentRoutes);
app.use("/api/email", emailRoutes);
app.use("/api/notifications", notificationRoutes);

// System Configuration, Websites & Geography
app.use("/api/config", configRoutes);
app.use("/api/websites", websiteRoutes);
app.use("/api/geo", geoRoutes);
app.use("/api/geography", geoRoutes);
app.use("/api/jobs", jobRoutes);
app.use("/api/company-jobs", companyJobRoutes);
app.use("/api/candidates", candidateRoutes);
app.use("/api/contacts", contactFormRoutes);
app.use("/api/investors", investorRoutes);

// ======================================
// SYSTEM & HEALTH CHECK
// ======================================

app.get("/api/storage/status", authMiddleware, async (req, res) => {
    const serviceUrl = (configService.get("R2_SERVICE_URL") || process.env.R2_SERVICE_URL || "http://127.0.0.1:5005").replace(/\/$/, "");
    try {
        const response = await axios.get(`${serviceUrl}/health`, { timeout: 3000 });
        return res.json({ success: true, mode: "http_microservice", data: response.data });
    } catch (err) {
        if (err.response) {
            return res.status(502).json({ success: false, mode: "http_microservice", status: err.response.status });
        }
        return res.json({
            success: true,
            mode: "direct_engine_fallback",
            message: "R2 microservice HTTP daemon not reachable; gateway falling back to outside r2Engine seamlessly."
        });
    }
});

app.get("/api/mail/status", authMiddleware, async (req, res) => {
    const serviceUrl = (configService.get("MAIL_SERVICE_URL") || process.env.MAIL_SERVICE_URL || "http://127.0.0.1:5006").replace(/\/$/, "");
    try {
        const response = await axios.get(`${serviceUrl}/health`, { timeout: 3000 });
        return res.json({ success: true, mode: "http_microservice", data: response.data });
    } catch (err) {
        if (err.response) {
            return res.status(502).json({ success: false, mode: "http_microservice", status: err.response.status });
        }
        return res.status(503).json({
            success: false,
            mode: "http_microservice",
            message: "Mail microservice is not reachable. Start it with: npm run mail-service"
        });
    }
});

app.get("/api/current-ip", (req, res) => {
    const rawIp =
        req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
        req.socket?.remoteAddress ||
        req.ip ||
        "127.0.0.1";
    const ip = rawIp === "::1" || rawIp === "::ffff:127.0.0.1" ? "127.0.0.1" : rawIp;
    res.json({ success: true, ip });
});

app.post("/api/logs/client", (req, res) => {
    const { level = "error", message = "Client log", meta = {} } = req.body || {};
    const fn = logger[level] || logger.error;
    fn(`[Frontend] ${String(message).slice(0, 500)}`, meta);
    res.json({ success: true });
});

app.get("/api/logs", authMiddleware, authMiddleware.adminOnly, (req, res) => {
    const allowedTypes = ["combined", "error", "access", "database", "security"];
    const type = allowedTypes.includes(req.query?.type) ? req.query.type : "combined";
    const lines = Number(req.query?.lines || 200);
    const data = logger.getRecentLogs({ type, lines });
    res.json({ success: true, type, count: data.length, data });
});

const healthHandler = async (req, res) => {
    let dbStatus = "connected";
    try {
        await sequelize.authenticate();
    } catch (err) {
        dbStatus = `disconnected (${err.message})`;
    }

    res.status(200).json({
        success: true,
        service: "Herbs Green Admin Panel Backend",
        status: dbStatus === "connected" ? "healthy" : "degraded",
        uptime: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
        database: dbStatus,
        port: Number(process.env.PORT) || 5000
    });
};

app.get("/", healthHandler);
app.get("/health", healthHandler);
app.get("/api/health", healthHandler);

// ======================================
// 404 & GLOBAL ERROR HANDLING
// ======================================

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `API endpoint not found: ${req.method} ${req.originalUrl}`
    });
});

app.use((err, req, res, next) => {
    logger.error(`[Express Server Error] ${req.method} ${req.originalUrl}: ${err.message}`, {
        stack: err.stack?.split("\n").slice(0, 4).join(" | "),
    });
    const status = err.status || err.statusCode || 500;
    const isProd = process.env.NODE_ENV === "production";
    res.status(status).json({
        success: false,
        message: isProd && status >= 500 ? "Internal Server Error" : (err.message || "Internal Server Error")
    });
});

process.on("unhandledRejection", (reason) => {
    logger.error(`[UnhandledRejection] ${reason?.message || String(reason)}`);
});

process.on("uncaughtException", (err) => {
    logger.error(`[UncaughtException] ${err?.message || String(err)}`);
});

// ======================================
// CONNECT MYSQL AND START SERVER
// ======================================

async function startServer() {
    try {
        await configService.init();
    } catch (configError) {
        console.error("Config service initialization error:", configError.message);
    }

    const PORT = configService.getNumber("PORT", Number(process.env.PORT) || 5000);

    try {
        await sequelize.authenticate();
        console.log("MySQL Connected");

        if (process.env.NODE_ENV !== "production") {
            await sequelize.sync();
            console.log("Database tables synced successfully");
        }

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`Server running on port ${PORT}`);
            console.log(`- Local:   http://localhost:${PORT}`);
            console.log(`- Health:  http://localhost:${PORT}/api/health`);
        });
    } catch (err) {
        console.error("Database connection or sync error:", err);
        process.exit(1);
    }
}

startServer();
