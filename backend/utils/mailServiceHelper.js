/**
 * ============================================================================
 * IN-PROCESS MAIL SERVICE HELPER (backend/utils/mailServiceHelper.js)
 * ============================================================================
 * Handles enquiry & template emails directly inside the backend using
 * Sequelize Config, Nodemailer, and HTML templates in backend/templates/mail.
 * ============================================================================
 */

const fs = require("fs");
const path = require("path");
const nodemailer = require("nodemailer");
const { Op } = require("sequelize");
const Config = require("../models/Config");
const configService = require("./configHelper");
const { notifyAdmins } = require("./notificationHelper");
const logger = require("../middleware/services/logger/logger");

const LOGO_PATH = path.resolve(__dirname, "../assets/herbsgreen-logo.png");
const INTERNAL_TEMPLATE_PATH = path.resolve(__dirname, "../templates/mail/internalNotification.html");
const CUSTOMER_TEMPLATE_PATH = path.resolve(__dirname, "../templates/mail/customerAcknowledgement.html");

// Deduplication guard: prevent duplicate emails for the same referenceId within 60s
const recentEnquiries = new Map();
const dedupCleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [k, exp] of recentEnquiries.entries()) {
        if (exp < now) recentEnquiries.delete(k);
    }
}, 30000);
if (typeof dedupCleanupTimer.unref === "function") {
    dedupCleanupTimer.unref();
}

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
    try {
        const keys = [
            "MAIL_USER",
            "MAIL_PASS",
            "MAIL_SERVICE",
            "MAIL_HOST",
            "MAIL_PORT",
            "MAIL_SECURE",
            "MAIL_FROM_NAME",
            "MAIL_TO",
            "WEBSITE_URL",
            "copy_mail",
            "COPY_MAIL"
        ];

        let targetWid = websiteId !== null && websiteId !== undefined && Number(websiteId) > 0
            ? Number(websiteId)
            : null;

        if (!targetWid) {
            const defaultMailRow = await Config.findOne({
                attributes: ["website_id"],
                where: { status: "active", config_key: "MAIL_USER" },
                order: [["website_id", "ASC"]],
                raw: true
            });
            targetWid = defaultMailRow ? Number(defaultMailRow.website_id) : null;
        }

        if (!targetWid) {
            return {};
        }

        const rows = await Config.findAll({
            attributes: ["config_key", "config_value"],
            where: {
                status: "active",
                website_id: targetWid,
                config_key: { [Op.in]: keys }
            },
            raw: true
        });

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
            copy_mail: cfg.copy_mail || cfg.COPY_MAIL || ""
        };
    } catch (err) {
        logger.error(`[MailService] DB config load error: ${err.message}`);
        return {};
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
            pass: String(cfg.MAIL_PASS || "").replace(/\s+/g, "")
        },
        tls: { rejectUnauthorized: false }
    });
}

function getLogoAttachment() {
    if (!fs.existsSync(LOGO_PATH)) return [];
    return [
        {
            filename: "herbsgreen-logo.png",
            path: LOGO_PATH,
            cid: "herbsgreen-logo"
        }
    ];
}

async function sendEnquiryEmail(payload = {}) {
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
        smtpConfig = null
    } = payload;

    if (!contactEmail || !String(contactEmail).trim()) {
        throw new Error("contactEmail is required.");
    }

    if (referenceId) {
        const dedupKey = `${formType}:${referenceId}`;
        const nowMs = Date.now();
        if (recentEnquiries.has(dedupKey) && recentEnquiries.get(dedupKey) > nowMs) {
            logger.info(`[MailService] Duplicate enquiry skipped: ${dedupKey}`);
            return { success: true, deduplicated: true };
        }
        recentEnquiries.set(dedupKey, nowMs + 60000);
    }

    const dbCfg = await loadSmtpConfigFromDb(websiteId);
    const cfg = { ...dbCfg, ...(smtpConfig || {}) };

    if (!cfg.MAIL_USER || !cfg.MAIL_PASS) {
        throw new Error("SMTP credentials (MAIL_USER / MAIL_PASS) not configured in database config.");
    }

    const typeMeta = {
        contact: {
            form_title: "New Contact Enquiry",
            form_label: "CONTACT FORM",
            enquiry_type: "Contact Enquiry",
            badge_bg: "#173D2B"
        },
        investor: {
            form_title: "New Investor Enquiry",
            form_label: "INVESTOR FORM",
            enquiry_type: "Investor Enquiry",
            badge_bg: "#8A6D3B"
        },
        candidate: {
            form_title: "New Candidate Application",
            form_label: "CAREER APPLICATION",
            enquiry_type: "Career Application",
            badge_bg: "#1E40AF"
        }
    }[String(formType).toLowerCase()] || {
        form_title: "New Website Enquiry",
        form_label: "WEBSITE ENQUIRY",
        enquiry_type: "Website Enquiry",
        badge_bg: "#173D2B"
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
            contact_email: teamEmail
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
            contact_email: teamEmail
        },
        { hasCompany: Boolean(companyName && String(companyName).trim()) }
    );

    const transporter = createTransporter(cfg);
    const fromAddress = `"${cfg.MAIL_FROM_NAME || "HERBS GREEN"}" <${cfg.MAIL_USER}>`;
    const logoAttachments = getLogoAttachment();

    const copyMail = String(cfg.copy_mail || cfg.COPY_MAIL || teamEmail || cfg.MAIL_USER || "").trim();
    const extraCc =
        teamEmail && String(teamEmail).trim().toLowerCase() !== copyMail.toLowerCase()
            ? String(teamEmail).trim()
            : undefined;

    const [teamResult, customerResult] = await Promise.all([
        transporter.sendMail({
            from: fromAddress,
            to: copyMail,
            ...(extraCc ? { cc: extraCc } : {}),
            replyTo: contactEmail,
            subject: `${typeMeta.form_title} — ${contactName}${companySuffix} [${referenceId}]`,
            html: internalHtml,
            attachments: logoAttachments
        }),
        transporter.sendMail({
            from: fromAddress,
            to: contactEmail,
            replyTo: copyMail,
            subject: `Thank you for contacting HERBS GREEN International [${referenceId}]`,
            html: customerHtml,
            attachments: logoAttachments
        })
    ]);

    logger.info(
        `[MailService] Sent (ref=${referenceId}): team=${teamResult.messageId} -> ${copyMail}${extraCc ? ` (cc: ${extraCc})` : ""}, customer=${customerResult.messageId} -> ${contactEmail}`
    );

    return {
        success: true,
        copyMail,
        teamMessageId: teamResult.messageId,
        customerMessageId: customerResult.messageId
    };
}

function triggerEnquiryEmailAsync(payload, notificationMeta = {}) {
    setImmediate(() => {
        logger.info(`[MailExecution] Starting enquiry email dispatch (${payload.referenceId || payload.formType})`, {
            to: payload.contactEmail,
            websiteId: payload.websiteId || null
        });

        sendEnquiryEmail(payload)
            .then((res) => {
                if (res?.deduplicated) return;
                logger.info(`[MailExecution] Enquiry email sent (${payload.referenceId || payload.formType})`, {
                    teamMessageId: res?.teamMessageId,
                    customerMessageId: res?.customerMessageId
                });
                const copyMail = res?.copyMail || configService.get("copy_mail") || configService.get("COPY_MAIL") || "team";
                return notifyAdmins({
                    title: `Enquiry Email Sent (${payload.referenceId || payload.formType || "Enquiry"})`,
                    body: `Thank-you mail sent to ${payload.contactEmail} and copy sent to ${copyMail}.`,
                    type: "mail",
                    severity: "success",
                    link: notificationMeta?.link || null
                });
            })
            .catch((err) => {
                logger.error(`[MailExecution] Enquiry email failed (${payload.referenceId || payload.formType}): ${err.message}`);
                return notifyAdmins({
                    title: `Enquiry Email Failed (${payload.referenceId || payload.formType || "Enquiry"})`,
                    body: `Failed to send email for ${payload.contactName || "Visitor"} (${payload.contactEmail}): ${err.message}`,
                    type: "mail",
                    severity: "error",
                    link: notificationMeta?.link || null
                });
            });
    });
}

module.exports = {
    loadSmtpConfigFromDb,
    sendEnquiryEmail,
    triggerEnquiryEmailAsync
};
