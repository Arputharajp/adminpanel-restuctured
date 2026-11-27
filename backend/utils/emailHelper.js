/**
 * ============================================================================
 * EMAIL DISPATCH & SMTP CONFIGURATION HELPER (backend/utils/emailHelper.js)
 * ============================================================================
 */

const nodemailer = require("nodemailer");
const dotenv = require("dotenv");
const path = require("path");
const configService = require("./configHelper");

dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config();

const getTransporter = () => {
    const rawUser = configService.get("MAIL_USER") || process.env.MAIL_USER || "";
    const user = rawUser.trim();
    const rawPass = configService.get("MAIL_PASS") || process.env.MAIL_PASS || "";
    const pass = rawPass.replace(/\s+/g, "");

    const mailService = configService.get("MAIL_SERVICE") || process.env.MAIL_SERVICE || "";
    const isGmail =
        mailService.toLowerCase() === "gmail" ||
        (user && user.toLowerCase().endsWith("@gmail.com"));

    if (isGmail) {
        return nodemailer.createTransport({
            service: "gmail",
            auth: {
                user,
                pass,
            },
        });
    }

    const host = configService.get("MAIL_HOST") || process.env.MAIL_HOST || "smtp.gmail.com";
    const port = configService.getNumber("MAIL_PORT", Number(process.env.MAIL_PORT) || 587);
    const secure = configService.getBoolean("MAIL_SECURE", process.env.MAIL_SECURE === "true" || port === 465);

    return nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
            user,
            pass,
        },
    });
};

const verifySmtp = async () => {
    const user = configService.get("MAIL_USER") || process.env.MAIL_USER;
    const pass = configService.get("MAIL_PASS") || process.env.MAIL_PASS;
    if (!user || !pass) {
        throw new Error("MAIL_USER or MAIL_PASS is not configured in database config table");
    }

    const transporter = getTransporter();
    return new Promise((resolve, reject) => {
        transporter.verify((error, success) => {
            if (error) {
                reject(error);
            } else {
                resolve(success);
            }
        });
    });
};

const sendEmail = async ({
    to,
    cc,
    subject,
    html,
    text,
    attachments = [],
}) => {
    const user = configService.get("MAIL_USER") || process.env.MAIL_USER;
    const pass = configService.get("MAIL_PASS") || process.env.MAIL_PASS;
    if (!user || !pass) {
        throw new Error("Email credentials (MAIL_USER / MAIL_PASS) are missing in database config or .env");
    }

    const fromName = configService.get("MAIL_FROM_NAME") || process.env.MAIL_FROM_NAME || "Herbs Green Organic";
    const transporter = getTransporter();

    const info = await transporter.sendMail({
        from: `"${fromName}" <${user.trim()}>`,
        to,
        ...(cc ? { cc } : {}),
        subject,
        html,
        text,
        attachments,
    });

    return {
        success: true,
        messageId: info.messageId,
    };
};

module.exports = {
    getTransporter,
    verifySmtp,
    sendEmail,
};
