/**
 * ============================================================================
 * MAIL HTTP SERVICE CLIENT (backend/utils/mailServiceHelper.js)
 * ============================================================================
 * Mirrors backend/utils/r2Helper.js: delegates enquiry & template emails to
 * the standalone mail-service microservice (default: http://127.0.0.1:5006).
 * ============================================================================
 */

const configService = require("./configHelper");

function getMailServiceUrl() {
    const url =
        (typeof configService?.get === "function" ? configService.get("MAIL_SERVICE_URL") : null) ||
        process.env.MAIL_SERVICE_URL ||
        "http://127.0.0.1:5006";
    return url.replace(/\/$/, "");
}

async function sendEnquiryEmail(payload) {
    const serviceUrl = getMailServiceUrl();
    const headers = { "Content-Type": "application/json" };
    if (process.env.MAIL_INTERNAL_SECRET) {
        headers["x-mail-secret"] = process.env.MAIL_INTERNAL_SECRET;
    }

    const response = await fetch(`${serviceUrl}/mail/send-enquiry`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(30000),
    });

    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.message || `Mail microservice error: HTTP ${response.status}`);
    }

    return response.json();
}

function triggerEnquiryEmailAsync(payload) {
    sendEnquiryEmail(payload).catch((err) => {
        console.error("[MailServiceHelper] Async enquiry email failed:", err.message);
    });
}

module.exports = {
    getMailServiceUrl,
    sendEnquiryEmail,
    triggerEnquiryEmailAsync,
};
