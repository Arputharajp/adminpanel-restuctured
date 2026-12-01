/**
 * ============================================================================
 * CENTRALIZED APPLICATION LOGGER (backend/utils/logger.js)
 * ============================================================================
 * Logs formatted IST entries to console + daily rotating log files:
 *   - backend/logs/app-YYYY-MM-DD.log
 *   - backend/logs/error-YYYY-MM-DD.log
 * Includes Express HTTP request/response middleware and recent log reader.
 * ============================================================================
 */

const fs = require("fs");
const path = require("path");

const LOG_DIR = path.resolve(__dirname, "../logs");
if (!fs.existsSync(LOG_DIR)) {
    try {
        fs.mkdirSync(LOG_DIR, { recursive: true });
    } catch (_) {}
}

function getIstParts(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
    }).formatToParts(date);

    const map = {};
    for (const p of parts) {
        map[p.type] = p.value;
    }
    const dateStr = `${map.year}-${map.month}-${map.day}`;
    const timeStr = `${dateStr} ${map.hour}:${map.minute}:${map.second} IST`;
    return { dateStr, timeStr };
}

function writeLog(level, message, meta = null) {
    const { dateStr, timeStr } = getIstParts();
    const metaStr = meta && Object.keys(meta).length > 0 ? ` | ${JSON.stringify(meta)}` : "";
    const line = `[${timeStr}] [${level.toUpperCase()}] ${message}${metaStr}\n`;

    if (level === "error") {
        console.error(line.trimEnd());
    } else if (level === "warn") {
        console.warn(line.trimEnd());
    } else {
        console.log(line.trimEnd());
    }

    try {
        fs.appendFileSync(path.join(LOG_DIR, `app-${dateStr}.log`), line, "utf8");
        if (level === "error") {
            fs.appendFileSync(path.join(LOG_DIR, `error-${dateStr}.log`), line, "utf8");
        }
    } catch (_) {}
}

const logger = {
    info: (message, meta) => writeLog("info", message, meta),
    warn: (message, meta) => writeLog("warn", message, meta),
    error: (message, meta) => writeLog("error", message, meta),

    requestMiddleware() {
        return (req, res, next) => {
            const start = Date.now();
            res.on("finish", () => {
                if (req.originalUrl === "/api/health") return;
                const durationMs = Date.now() - start;
                const ip =
                    req.headers["x-forwarded-for"]?.split(",")[0]?.trim() ||
                    req.socket?.remoteAddress ||
                    "unknown";
                const userId = req.user?.id || null;
                const level = res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
                writeLog(level, `${req.method} ${req.originalUrl} ${res.statusCode} (${durationMs}ms)`, {
                    ip,
                    ...(userId ? { userId } : {}),
                });
            });
            next();
        };
    },

    getRecentLogs({ type = "app", lines = 200 } = {}) {
        const { dateStr } = getIstParts();
        const fileName = type === "error" ? `error-${dateStr}.log` : `app-${dateStr}.log`;
        const filePath = path.join(LOG_DIR, fileName);
        if (!fs.existsSync(filePath)) return [];
        const content = fs.readFileSync(filePath, "utf8");
        const allLines = content.split(/\r?\n/).filter(Boolean);
        return allLines.slice(-Math.max(1, Math.min(1000, Number(lines) || 200)));
    },
};

module.exports = logger;
