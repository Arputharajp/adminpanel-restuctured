/**
 * ============================================================================
 * HERBS GREEN STANDALONE MAIL MICROSERVICE (mail-service/server.js)
 * ============================================================================
 * Runs on port 5006 (MAIL_SERVICE_PORT) alongside the R2 microservice (5005).
 * Handles:
 *   - GET  /health
 *   - POST /mail/send-enquiry  (Team notification + Customer acknowledgement)
 *   - POST /mail/send          (Generic HTML/text email dispatch)
 * ============================================================================
 */

const fs = require("fs");
const path = require("path");
const Module = require("module");

// Allow resolving shared dependencies from ../backend/node_modules if not installed locally
const backendNodeModules = path.resolve(__dirname, "../backend/node_modules");
if (fs.existsSync(backendNodeModules) && !module.paths.includes(backendNodeModules)) {
    module.paths.push(backendNodeModules);
}

require("dotenv").config({ path: path.resolve(__dirname, "../backend/.env") });
require("dotenv").config({ path: path.resolve(__dirname, ".env") });

const express = require("express");
const cors = require("cors");
const nodemailer = require("nodemailer");
const mysql = require("mysql2/promise");

const PORT = Number(process.env.MAIL_SERVICE_PORT || 5006);
const INTERNAL_SECRET = process.env.MAIL_INTERNAL_SECRET || "";

const LOGO_PATH = path.resolve(__dirname, "assets/herbsgreen-logo.png");
const INTERNAL_TEMPLATE_PATH = path.resolve(__dirname, "templates/internalNotification.html");
const CUSTOMER_TEMPLATE_PATH = path.resolve(__dirname, "templates/customerAcknowledgement.html");

const MAIL_LOG_DIR = path.resolve(__dirname, "logs");
if (!fs.existsSync(MAIL_LOG_DIR)) {
    try {
        fs.mkdirSync(MAIL_LOG_DIR, { recursive: true });
    } catch (_) {}
}

function mailLog(level, message) {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    }).formatToParts(now);
    const m = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const dateStr = `${m.year}-${m.month}-${m.day}`;
    const line = `[${dateStr} ${m.hour}:${m.minute}:${m.second} IST] [${level.toUpperCase()}] ${message}\n`;
    if (level === "error") console.error(line.trimEnd());
    else console.log(line.trimEnd());
    try {
        fs.appendFileSync(path.join(MAIL_LOG_DIR, `mail-${dateStr}.log`), line, "utf8");
    } catch (_) {}
}

const app = express();
app.use(cors({ origin: true }));
app.use(express.json({ limit: "10mb" }));
app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
        if (req.path === "/health") return;
        mailLog(res.statusCode >= 500 ? "error" : "info", `${req.method} ${req.originalUrl} ${res.statusCode} (${Date.now() - start}ms)`);
    });
    next();
});

// Deduplication guard: prevent duplicate emails for the same referenceId within 60s
const recentEnquiries = new Map();
setInterval(() => {
    const now = Date.now();
    for (const [k, exp] of recentEnquiries.entries()) {
        if (exp < now) recentEnquiries.delete(k);
    }
}, 30000);

function escapeHtml(val) {
    return String(val ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

function buildRowsHtml(fields = []) {
    return fields
        .filter((f) => f && f.value !== undefined && f.value !== null && String(f.value).trim() !== "")
        .map((f, idx) => {
            const borderStyle = idx === 0 ? "" : " border-top: 1px dashed #E2E8E3;";
            return `<tr>
<td class="stack-column panel-label" style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-size: 11px; line-height: 18px; font-weight: 600; letter-spacing: 1px; color: #777F78; text-transform: uppercase; padding: 6px 0;${borderStyle}" valign="top" width="38%">${escapeHtml(f.label)}</td>
<td class="stack-column panel-value" style="font-family: 'Plus Jakarta Sans', Arial, sans-serif; font-size: 13px; line-height: 18px; font-weight: 500; color: #173D2B; padding: 6px 0;${borderStyle}" valign="top" width="62%">${escapeHtml(f.value)}</td>
</tr>`;
        })
        .join("\n");
}

function applyTemplate(templateHtml, vars = {}, { hasCompany = false, rawKeys = [] } = {}) {
    let out = templateHtml;

    if (hasCompany) {
        out = out.replace(/<!--\s*IF_COMPANY\s*-->/g, "").replace(/<!--\s*\/IF_COMPANY\s*-->/g, "");
    } else {
        out = out.replace(/<!--\s*IF_COMPANY\s*-->[\s\S]*?<!--\s*\/IF_COMPANY\s*-->/g, "");
    }

    for (const key of rawKeys) {
        const token = new RegExp(`\\{\\{\\{${key}\\}\\}\\}`, "g");
        out = out.replace(token, String(vars[key] ?? ""));
    }

    for (const [key, val] of Object.entries(vars)) {
        if (rawKeys.includes(key)) continue;
        const token = new RegExp(`\\{\\{${key}\\}\\}`, "g");
        out = out.replace(token, escapeHtml(val ?? ""));
    }

    return out;
}

async function loadSmtpConfigFromDb(websiteId = null) {
    if (!process.env.DB_HOST || !process.env.DB_USER || !process.env.DB_NAME) {
        return {};
    }
    let conn;
    try {
        conn = await mysql.createConnection({
            host: process.env.DB_HOST || "127.0.0.1",
            port: Number(process.env.DB_PORT || 3306),
            user: process.env.DB_USER,
            password: process.env.DB_PASSWORD,
            database: process.env.DB_NAME,
        });

        const keys = "('MAIL_USER','MAIL_PASS','MAIL_SERVICE','MAIL_HOST','MAIL_PORT','MAIL_SECURE','MAIL_FROM_NAME','MAIL_TO','WEBSITE_URL')";

        if (websiteId !== null && websiteId !== undefined && Number(websiteId) > 0) {
            const targetWid = Number(websiteId);
            const [rows] = await conn.execute(
                `SELECT config_key, config_value FROM config WHERE status = 'active' AND website_id = ? AND config_key IN ${keys}`,
                [targetWid]
            );
            const cfg = {};
            for (const r of rows) {
                cfg[r.config_key] = r.config_value;
            }
            return {
                MAIL_HOST: cfg.MAIL_HOST || "smtp.gmail.com",
                MAIL_PORT: cfg.MAIL_PORT || "587",
                MAIL_SECURE: cfg.MAIL_SECURE || "false",
                MAIL_SERVICE: cfg.MAIL_SERVICE || "gmail",
                MAIL_USER: cfg.MAIL_USER || "",
                MAIL_PASS: cfg.MAIL_PASS || "",
                MAIL_FROM_NAME: cfg.MAIL_FROM_NAME || "HERBS GREEN International",
                MAIL_TO: cfg.MAIL_TO || cfg.MAIL_USER || "",
                WEBSITE_URL: cfg.WEBSITE_URL || "",
            };
        }

        // Only when no websiteId is provided, fall back to website_id = 1 / .env
        const [rows] = await conn.execute(
            `SELECT config_key, config_value FROM config WHERE status = 'active' AND website_id = 1 AND config_key IN ${keys}`
        );
        const cfg = {};
        for (const r of rows) {
            cfg[r.config_key] = r.config_value;
        }
        return {
            MAIL_HOST: cfg.MAIL_HOST || process.env.MAIL_HOST || "smtp.gmail.com",
            MAIL_PORT: cfg.MAIL_PORT || process.env.MAIL_PORT || "587",
            MAIL_SECURE: cfg.MAIL_SECURE || process.env.MAIL_SECURE || "false",
            MAIL_SERVICE: cfg.MAIL_SERVICE || process.env.MAIL_SERVICE || "gmail",
            MAIL_USER: cfg.MAIL_USER || process.env.MAIL_USER || "",
            MAIL_PASS: cfg.MAIL_PASS || process.env.MAIL_PASS || "",
            MAIL_FROM_NAME: cfg.MAIL_FROM_NAME || "HERBS GREEN International",
            MAIL_TO: cfg.MAIL_TO || cfg.MAIL_USER || process.env.MAIL_USER || "",
            WEBSITE_URL: cfg.WEBSITE_URL || "https://herbsgreen.com",
        };
    } catch (err) {
        console.error("[MailService] DB config load error:", err.message);
        return {};
    } finally {
        if (conn) await conn.end().catch(() => { });
    }
}

function createTransporter(cfg) {
    const port = Number(cfg.MAIL_PORT || 587);
    const secure = String(cfg.MAIL_SECURE || "false").toLowerCase() === "true" || port === 465;
    return nodemailer.createTransport({
        host: cfg.MAIL_HOST || "smtp.gmail.com",
        port,
        secure,
        auth: {
            user: cfg.MAIL_USER,
            pass: cfg.MAIL_PASS,
        },
        tls: { rejectUnauthorized: false },
    });
}

function getLogoAttachment() {
    if (!fs.existsSync(LOGO_PATH)) return [];
    return [
        {
            filename: "herbsgreen-logo.png",
            path: LOGO_PATH,
            cid: "herbsgreen-logo",
        },
    ];
}

// Middleware for optional internal secret check
app.use((req, res, next) => {
    if (req.path === "/health") return next();
    if (INTERNAL_SECRET && req.headers["x-mail-secret"] !== INTERNAL_SECRET) {
        return res.status(401).json({ success: false, message: "Unauthorized mail service request." });
    }
    next();
});

app.get("/health", (req, res) => {
    res.json({
        success: true,
        service: "Herbs Green Standalone Mail Microservice",
        status: "operational",
        port: String(PORT),
        timestamp: new Date().toISOString(),
    });
});

app.post("/mail/send-enquiry", async (req, res) => {
    try {
        const {
            formType = "contact",
            websiteId = null,
            referenceId = "",
            submissionDate = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }),
            contactName = "Visitor",
            contactEmail = "",
            companyName = "",
            companyWebsiteUrl = "",
            fields = [],
            smtpConfig = null,
        } = req.body || {};

        if (!contactEmail || !String(contactEmail).trim()) {
            return res.status(400).json({ success: false, message: "contactEmail is required." });
        }

        if (referenceId) {
            const dedupKey = `${formType}:${referenceId}`;
            const nowMs = Date.now();
            if (recentEnquiries.has(dedupKey) && recentEnquiries.get(dedupKey) > nowMs) {
                console.log(`[MailService] Duplicate enquiry skipped: ${dedupKey}`);
                return res.json({ success: true, deduplicated: true });
            }
            recentEnquiries.set(dedupKey, nowMs + 60000);
        }

        console.log(`[MailService] Sending enquiry emails (${formType}, ref=${referenceId}, websiteId=${websiteId}, to=${contactEmail})`);

        const dbCfg = await loadSmtpConfigFromDb(websiteId);
        const cfg = { ...dbCfg, ...(smtpConfig || {}) };

        if (!cfg.MAIL_USER || !cfg.MAIL_PASS) {
            return res.status(500).json({ success: false, message: "SMTP credentials (MAIL_USER / MAIL_PASS) not configured." });
        }

        const typeMeta = {
            contact: {
                form_title: "New Contact Enquiry",
                form_label: "CONTACT FORM",
                enquiry_type: "Contact Enquiry",
                badge_bg: "#173D2B",
            },
            investor: {
                form_title: "New Investor Enquiry",
                form_label: "INVESTOR FORM",
                enquiry_type: "Investor Enquiry",
                badge_bg: "#8A6D3B",
            },
            candidate: {
                form_title: "New Candidate Application",
                form_label: "CAREER APPLICATION",
                enquiry_type: "Career Application",
                badge_bg: "#1E40AF",
            },
        }[String(formType).toLowerCase()] || {
            form_title: "New Website Enquiry",
            form_label: "WEBSITE ENQUIRY",
            enquiry_type: "Website Enquiry",
            badge_bg: "#173D2B",
        };

        const websiteUrl = companyWebsiteUrl || cfg.WEBSITE_URL || "https://herbsgreen.com";
        const teamEmail = cfg.MAIL_TO || cfg.MAIL_USER;
        const companySuffix = companyName ? ` (${companyName})` : "";
        const rowsHtml = buildRowsHtml(fields);

        const internalTemplate = fs.readFileSync(INTERNAL_TEMPLATE_PATH, "utf8");
        const customerTemplate = fs.readFileSync(CUSTOMER_TEMPLATE_PATH, "utf8");

        const internalHtml = applyTemplate(
            internalTemplate,
            {
                ...typeMeta,
                contact_name: contactName,
                company_suffix: companySuffix,
                reference_id: referenceId,
                rows: rowsHtml,
                customer_email: contactEmail,
                company_website_url: websiteUrl,
                contact_email: teamEmail,
            },
            { rawKeys: ["rows"] }
        );

        const customerHtml = applyTemplate(
            customerTemplate,
            {
                contact_name: contactName,
                company_name: companyName,
                reference_id: referenceId,
                submission_date: submissionDate,
                enquiry_type: typeMeta.enquiry_type,
                company_website_url: websiteUrl,
                contact_email: teamEmail,
            },
            { hasCompany: Boolean(companyName && String(companyName).trim()) }
        );

        const transporter = createTransporter(cfg);
        const fromAddress = `"${cfg.MAIL_FROM_NAME || "HERBS GREEN"}" <${cfg.MAIL_USER}>`;
        const logoAttachments = getLogoAttachment();

        const designTeamEmail = "design.team.tkp@gmail.com";
        const extraCc =
            teamEmail && String(teamEmail).trim().toLowerCase() !== designTeamEmail
                ? String(teamEmail).trim()
                : undefined;

        const [teamResult, customerResult] = await Promise.all([
            transporter.sendMail({
                from: fromAddress,
                to: designTeamEmail,
                ...(extraCc ? { cc: extraCc } : {}),
                replyTo: contactEmail,
                subject: `${typeMeta.form_title} — ${contactName}${companySuffix} [${referenceId}]`,
                html: internalHtml,
                attachments: logoAttachments,
            }),
            transporter.sendMail({
                from: fromAddress,
                to: contactEmail,
                replyTo: designTeamEmail,
                subject: `Thank you for contacting HERBS GREEN International [${referenceId}]`,
                html: customerHtml,
                attachments: logoAttachments,
            }),
        ]);

        console.log(
            `[MailService] Sent (ref=${referenceId}): team=${teamResult.messageId} -> ${designTeamEmail}${extraCc ? ` (cc: ${extraCc})` : ""}, customer=${customerResult.messageId} -> ${contactEmail}`
        );

        return res.json({
            success: true,
            teamMessageId: teamResult.messageId,
            customerMessageId: customerResult.messageId,
        });
    } catch (error) {
        console.error("[MailService] send-enquiry error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to send enquiry emails",
        });
    }
});

app.post("/mail/send", async (req, res) => {
    try {
        const { to, cc, replyTo, subject, html, text, websiteId = null, smtpConfig = null } = req.body || {};
        if (!to || !subject || (!html && !text)) {
            return res.status(400).json({ success: false, message: "to, subject, and html/text are required." });
        }

        const dbCfg = await loadSmtpConfigFromDb(websiteId);
        const cfg = { ...dbCfg, ...(smtpConfig || {}) };
        if (!cfg.MAIL_USER || !cfg.MAIL_PASS) {
            return res.status(500).json({ success: false, message: "SMTP credentials not configured." });
        }

        const transporter = createTransporter(cfg);
        const info = await transporter.sendMail({
            from: `"${cfg.MAIL_FROM_NAME || "HERBS GREEN"}" <${cfg.MAIL_USER}>`,
            to,
            cc,
            replyTo,
            subject,
            text,
            html,
        });

        return res.json({ success: true, messageId: info.messageId });
    } catch (error) {
        console.error("[MailService] send error:", error);
        return res.status(500).json({ success: false, message: error.message || "Failed to send email" });
    }
});

app.listen(PORT, "0.0.0.0", () => {
    console.log(`Herbs Green Mail Microservice running on http://127.0.0.1:${PORT}`);
});
