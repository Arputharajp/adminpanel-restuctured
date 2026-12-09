/**
 * ============================================================================
 * SECURE PRIVATE DOCUMENT ROUTES (backend/routes/docRoutes.js)
 * ============================================================================
 * 
 * Endpoints for private PDF document streaming and downloading:
 *   - POST /api/docs/ticket      - Generate single-use short-lived access ticket
 *   - GET  /api/docs/view/*      - View PDF inline (website only)
 *   - GET  /api/docs/view        - View PDF with query parameters (?key=... or ?url=...)
 *   - GET  /api/docs/download/*  - Download PDF attachment (website only)
 *   - GET  /api/docs/download    - Download PDF with query parameters
 * ============================================================================
 */

const express = require("express");
const jwt = require("jsonwebtoken");
const { randomUUID } = require("crypto");
const authMiddleware = require("../middleware/authMiddleware");
const { getDocumentStream, extractDocKey } = require("../utils/r2Helper");
const configService = require("../utils/configHelper");

const router = express.Router();

// Ephemeral single-use access ticket store (ticketId -> { docKey, expiresAt, firstUsedAt, ip })
const singleUseTickets = new Map();

// Periodic ticket purge (removes tickets older than 30 seconds)
setInterval(() => {
    const now = Date.now();
    for (const [id, data] of singleUseTickets.entries()) {
        if (data.expiresAt < now) {
            singleUseTickets.delete(id);
        }
    }
}, 30000);

const MIME_TYPES = {
    pdf: "application/pdf",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    webp: "image/webp",
    gif: "image/gif",
    svg: "image/svg+xml",
    txt: "text/plain",
    csv: "text/csv"
};

function resolveContentType(docContentType, filename) {
    if (docContentType && docContentType !== "application/octet-stream") {
        return docContentType;
    }
    const ext = (filename.split(".").pop() || "").toLowerCase();
    return MIME_TYPES[ext] || "application/pdf";
}

function renderAccessDeniedHtml(reason = "") {
    let detailMsg = "Voucher and specification documents stored in this bucket are private and confidential. Direct address bar access and copied links without an active website session are strictly prohibited.";
    if (reason === "ticket_already_consumed_pasted_link_blocked" || reason === "ticket_invalid_or_already_consumed") {
        detailMsg = "This document link has already been used or expired. Copying and pasting links into new tabs or address bars is strictly prohibited. You can only view documents by clicking the link directly from the official Herbs Green website.";
    } else if (reason === "direct_address_bar_paste_blocked") {
        detailMsg = "Direct address bar pasting is strictly blocked. Private documents can only be viewed by clicking the document button inside the official website.";
    }

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Access Denied - Herbs Green Private Documents</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background-color: #f8fafc;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      color: #0f172a;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      padding: 40px 32px;
      max-width: 480px;
      width: 90%;
      text-align: center;
      box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.05), 0 8px 10px -6px rgba(0, 0, 0, 0.05);
    }
    .icon-box {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      background: #fee2e2;
      color: #ef4444;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 20px;
    }
    h1 {
      font-size: 20px;
      font-weight: 700;
      margin: 0 0 8px;
      color: #0f172a;
    }
    p {
      font-size: 14px;
      line-height: 1.6;
      color: #64748b;
      margin: 0 0 24px;
    }
    .notice {
      background: #f1f5f9;
      border-radius: 10px;
      padding: 12px;
      font-size: 12px;
      color: #475569;
      margin-bottom: 24px;
      text-align: left;
    }
    .btn {
      display: inline-block;
      background: #059669;
      color: #ffffff;
      text-decoration: none;
      padding: 12px 24px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 600;
      transition: background 0.2s;
    }
    .btn:hover {
      background: #047857;
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="icon-box">
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
        <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
      </svg>
    </div>
    <h1>Access Denied: Private Document</h1>
    <p>${detailMsg}</p>
    <div class="notice">
      🔒 <strong>Security Enforcement:</strong> Access is permitted exclusively by clicking the link from the official Herbs Green website. Direct address bar pasting is strictly prohibited.
    </div>
    <a href="/" class="btn">Return to Website</a>
  </div>
</body>
</html>`;
}

function validateWebsiteAccess(req, requestedKey = "") {
    const secret = (typeof configService?.get === "function" ? configService.get("JWT_SECRET") : null) || process.env.JWT_SECRET;
    const ticketId = String(req.query?.ticket || "").trim();

    // 1. One-Time Single-Use Ticket check (for opening in new tab via website button)
    if (ticketId) {
        if (!singleUseTickets.has(ticketId)) {
            return { allowed: false, reason: "ticket_invalid_or_already_consumed" };
        }

        const ticketData = singleUseTickets.get(ticketId);
        const now = Date.now();

        if (now > ticketData.expiresAt) {
            singleUseTickets.delete(ticketId);
            return { allowed: false, reason: "ticket_expired" };
        }

        if (ticketData.firstUsedAt !== null) {
            const timeSinceFirstUse = now - ticketData.firstUsedAt;
            if (timeSinceFirstUse > 2000) {
                singleUseTickets.delete(ticketId);
                return { allowed: false, reason: "ticket_already_consumed_pasted_link_blocked" };
            }
        }

        const targetDoc = String(ticketData.docKey || "").trim().toLowerCase();
        const currentDoc = String(requestedKey || "").trim().toLowerCase();
        if (!targetDoc || !currentDoc || targetDoc === currentDoc || currentDoc.endsWith(targetDoc) || targetDoc.endsWith(currentDoc)) {
            if (ticketData.firstUsedAt === null) {
                ticketData.firstUsedAt = now;
                setTimeout(() => singleUseTickets.delete(ticketId), 3500);
            }
            return { allowed: true, reason: "single_use_ticket" };
        }
        return { allowed: false, reason: "ticket_key_mismatch" };
    }

    // 2. Direct Address Bar Paste Blocking
    const secFetchSite = String(req.headers["sec-fetch-site"] || "").toLowerCase();
    const referer = String(req.headers.referer || req.headers.referrer || "").trim();
    const origin = String(req.headers.origin || "").trim();

    if (secFetchSite === "none" && !referer) {
        return { allowed: false, reason: "direct_address_bar_paste_blocked" };
    }

    const allowedPatterns = [
        "localhost",
        "127.0.0.1",
        "::1",
        "herbsgreen",
        "herbs-green"
    ];

    const envWebsite = (typeof configService?.get === "function" ? configService.get("WEBSITE_URL") : null) || process.env.WEBSITE_URL || "";
    if (envWebsite) {
        envWebsite.split(",").forEach((w) => {
            const clean = w.trim().replace(/^https?:\/\//i, "").split("/")[0].split(":")[0].trim();
            if (clean) allowedPatterns.push(clean);
        });
    }

    const envOrigins = (typeof configService?.get === "function" ? (configService.get("ALLOWED_ORIGINS") || configService.get("CLIENT_ORIGIN")) : null) || process.env.ALLOWED_ORIGINS || "";
    if (envOrigins) {
        envOrigins.split(",").forEach((o) => {
            const clean = o.trim().replace(/^https?:\/\//i, "").split("/")[0].split(":")[0];
            if (clean) allowedPatterns.push(clean);
        });
    }

    const checkMatch = (urlStr) => {
        if (!urlStr || typeof urlStr !== "string") return false;
        const s = urlStr.trim().toLowerCase();
        try {
            const parsed = new URL(/^https?:\/\//i.test(s) ? s : `http://${s}`);
            const h = parsed.hostname.toLowerCase();

            if (h === "localhost" || h === "127.0.0.1" || h === "::1" || h === "[::1]") return true;
            if (/^(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[0-1])\.)\d{1,3}\.\d{1,3}$/.test(h)) return true;

            const currentHost = (req.headers.host || "").split(":")[0].toLowerCase();
            if (currentHost && h === currentHost) return true;

            return allowedPatterns.some((pattern) => {
                if (!pattern) return false;
                const p = pattern.toLowerCase();
                return h === p || h.endsWith("." + p);
            });
        } catch {
            return false;
        }
    };

    const hasWebsiteReferer = referer && checkMatch(referer);
    const hasWebsiteOrigin = origin && checkMatch(origin);

    // 3. Authenticated API Call from website JavaScript
    const authHeader = req.headers.authorization;
    if (authHeader && /^Bearer\s+/i.test(authHeader)) {
        const token = authHeader.replace(/^Bearer\s+/i, "").trim();
        try {
            const decoded = jwt.verify(token, secret);
            if (decoded && (req.headers["x-website-access"] === "herbsgreen-official" || hasWebsiteOrigin || hasWebsiteReferer)) {
                return { allowed: true, reason: "authenticated_website_api" };
            }
        } catch (_) { }
    }

    // 4. In-browser navigation originating from official website
    if (hasWebsiteReferer || hasWebsiteOrigin) {
        const cookieToken = req.cookies?.token || (req.headers.cookie ? req.headers.cookie.match(/\btoken=([^;]+)/)?.[1] : null);
        if (cookieToken) {
            try {
                const decoded = jwt.verify(String(cookieToken).trim(), secret);
                if (decoded) return { allowed: true, reason: "authenticated_website_navigation" };
            } catch (_) { }
        }

        return { allowed: true, reason: "website_referer" };
    }

    return { allowed: false, reason: "unauthorized_external_access" };
}

async function streamPrivateDocument(req, res, disposition) {
    try {
        let rawInput = req.params?.key ?? req.params?.[0] ?? req.query?.key ?? req.query?.url ?? req.query?.path ?? req.query?.file;
        if (Array.isArray(rawInput)) {
            rawInput = rawInput.join("/");
        }
        const key = extractDocKey(rawInput);
        if (!key) {
            return res.status(400).json({
                success: false,
                message: "Document key or URL is required."
            });
        }

        const access = validateWebsiteAccess(req, key);
        if (!access.allowed) {
            const isBrowserNav = (req.headers.accept && req.headers.accept.includes("text/html")) ||
                req.headers["sec-fetch-mode"] === "navigate" ||
                req.headers["sec-fetch-dest"] === "document" ||
                (!req.headers["x-website-access"] && !req.headers.authorization);

            if (isBrowserNav) {
                res.status(403);
                res.setHeader("Content-Type", "text/html; charset=utf-8");
                return res.send(renderAccessDeniedHtml(access.reason));
            }

            return res.status(403).json({
                success: false,
                reason: access.reason,
                message: "Access Denied: Voucher documents in this bucket are private. Access is only permitted from the official website."
            });
        }

        const doc = await getDocumentStream(key);
        const filename = key.split("/").pop() || "document.pdf";
        const contentType = resolveContentType(doc.contentType, filename);

        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Disposition", `${disposition}; filename="${filename}"`);
        res.setHeader("Cache-Control", "private, no-cache, no-store, must-revalidate");
        if (disposition === "inline") {
            res.setHeader("X-Content-Type-Options", "nosniff");
        }
        if (doc.contentLength) {
            res.setHeader("Content-Length", doc.contentLength);
        }

        if (typeof doc.stream.pipe === "function") {
            return doc.stream.pipe(res);
        } else if (typeof doc.stream.transformToByteArray === "function") {
            const bytes = await doc.stream.transformToByteArray();
            return res.send(Buffer.from(bytes));
        } else {
            const { Readable } = require("stream");
            return Readable.fromWeb(doc.stream).pipe(res);
        }
    } catch (error) {
        const actionLabel = disposition === "inline" ? "View" : "Download";
        console.error(`${actionLabel} private document error:`, error.message);
        const status = error.name === "NoSuchKey" || error.$metadata?.httpStatusCode === 404 ? 404 : 500;
        return res.status(status).json({
            success: false,
            message: status === 404
                ? "Document not found in private bucket."
                : (error.message || `Failed to ${actionLabel.toLowerCase()} private document.`)
        });
    }
}

// Generate a one-time short-lived (15s) document access ticket for opening in new tab
router.post("/ticket", authMiddleware, async (req, res) => {
    try {
        const rawKey = req.body?.key || req.body?.url || req.query?.key || req.query?.url;
        const key = extractDocKey(rawKey);
        if (!key) {
            return res.status(400).json({ success: false, message: "Document key or URL is required." });
        }

        const ticketId = randomUUID();
        const expiresAt = Date.now() + 15000;

        singleUseTickets.set(ticketId, {
            docKey: key.toLowerCase(),
            userId: req.user?.id || "user",
            ip: req.ip,
            expiresAt,
            firstUsedAt: null
        });

        return res.json({
            success: true,
            ticket: ticketId,
            key,
            expiresIn: 15,
            viewUrl: `/api/docs/view/${key}?ticket=${ticketId}#toolbar=0&navpanes=0`
        });
    } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
    }
});

// Service status & guide
router.get("/", (req, res) => {
    res.json({
        success: true,
        message: "Herbs Green Secure Private Document Service",
        endpoints: {
            view: "/api/docs/view/*key or /api/docs/view?url=...",
            download: "/api/docs/download/*key or /api/docs/download?url=..."
        }
    });
});

// Specific query parameter endpoints first
router.get("/view", (req, res) => streamPrivateDocument(req, res, "inline"));

router.get("/download", (req, res) => streamPrivateDocument(req, res, "attachment"));

// Wildcard path endpoints for clean URLs (e.g. /api/docs/view/Docs/2026-11-16/spec.pdf)
router.get("/view/*key", (req, res) => streamPrivateDocument(req, res, "inline"));
router.get("/download/*key", (req, res) => streamPrivateDocument(req, res, "attachment"));

router.validateWebsiteAccess = validateWebsiteAccess;
module.exports = router;
