/**
 * ============================================================================
 * HTTP REQUEST LOGGER MIDDLEWARE (backend/middleware/services/logger/middleware.js)
 * ============================================================================
 * Logs every incoming HTTP request to access.log & combined.log,
 * routes 401/403 responses to security.log, and 5xx responses to error.log.
 * ============================================================================
 */

const logger = require("./logger");

function requestLogger(req, res, next) {
    const start = Date.now();

    res.on("finish", () => {
        if (req.originalUrl === "/api/health" || req.originalUrl === "/health") return;

        const durationMs = Date.now() - start;
        const ip =
            req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
            req.socket?.remoteAddress ||
            "unknown";
        const userId = req.user?.id || null;
        const meta = {
            ip,
            ...(userId ? { userId } : {}),
            ...(req.user?.role ? { role: req.user.role } : {}),
        };

        const msg = `${req.method} ${req.originalUrl} ${res.statusCode} (${durationMs}ms)`;
        const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";

        logger.access(msg, meta, level);

        if (res.statusCode === 401 || res.statusCode === 403) {
            logger.security(`Unauthorized/Forbidden access: ${msg}`, meta, "warn");
        }
    });

    next();
}

module.exports = requestLogger;
