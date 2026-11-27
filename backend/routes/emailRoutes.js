/**
 * ============================================================================
 * EMAIL ROUTE HANDLERS (backend/routes/emailRoutes.js)
 * ============================================================================
 * 
 * Endpoints:
 *   - GET  /api/email/verify-smtp - Checks live SMTP server connectivity
 *   - POST /api/email/send        - Multipart payload with recipient, subject, message, attachments
 * 
 * Guard:
 *   - /send requires authMiddleware
 * ============================================================================
 */

const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { emailAttachmentUpload } = require("../middleware/uploadMiddleware");
const { sendEmail, verifySmtp } = require("../utils/emailHelper");

const router = express.Router();

// SMTP connection verify endpoint
router.get("/verify-smtp", authMiddleware, async (req, res) => {
    try {
        await verifySmtp();
        return res.json({
            success: true,
            message: "SMTP server connection and authentication verified successfully.",
            user: process.env.MAIL_USER ? process.env.MAIL_USER.trim() : null,
        });
    } catch (error) {
        console.error("SMTP verification error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to authenticate with SMTP server",
        });
    }
});

// Authenticated email dispatch endpoint
router.post("/send", authMiddleware, emailAttachmentUpload, async (req, res) => {
    try {
        const { to, cc, subject, message } = req.body;

        // Step 1: Validate mandatory fields & email format
        if (!to || !subject || !message) {
            return res.status(400).json({
                success: false,
                message: "To, subject, and message fields are required.",
            });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        const toList = String(to).split(",").map((e) => e.trim()).filter(Boolean);
        if (toList.length === 0 || toList.some((e) => !emailRegex.test(e))) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid recipient email address(es).",
            });
        }

        // Step 2: Map incoming uploaded files from memory buffers
        const attachments = (req.files || []).map((file) => ({
            filename: file.originalname,
            content: file.buffer,
            contentType: file.mimetype,
        }));

        const safeHtml = String(message)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/\n/g, "<br>");

        // Step 3: Trigger SMTP dispatch
        const result = await sendEmail({
            to: toList.join(", "),
            cc,
            subject,
            text: message,
            html: safeHtml,
            attachments,
        });

        // Step 4: Return success response
        return res.json({
            success: true,
            message: "Email sent successfully",
            messageId: result.messageId,
            attachmentCount: attachments.length,
        });
    } catch (error) {
        console.error("Email send error:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Failed to send email",
        });
    }
});

module.exports = router;
