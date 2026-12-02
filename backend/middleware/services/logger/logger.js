/**
 * ============================================================================
 * CENTRALIZED APPLICATION LOGGER (backend/middleware/services/logger/logger.js)
 * ============================================================================
 * Writes IST-formatted logs to:
 *   - backend/logs/combined.log
 *   - backend/logs/error.log
 *   - backend/logs/access.log
 *   - backend/logs/database.log
 *   - backend/logs/security.log
 * ============================================================================
 */

const fs = require("fs");
const path = require("path");

const LOG_DIR = path.resolve(__dirname, "../../../logs");
const LOG_FILES = {
    combined: path.join(LOG_DIR, "combined.log"),
    error: path.join(LOG_DIR, "error.log"),
    access: path.join(LOG_DIR, "access.log"),
    database: path.join(LOG_DIR, "database.log"),
    security: path.join(LOG_DIR, "security.log"),
};

if (!fs.existsSync(LOG_DIR)) {
    try {
        fs.mkdirSync(LOG_DIR, { recursive: true });
    } catch (_) {}
}

for (const filePath of Object.values(LOG_FILES)) {
    if (!fs.existsSync(filePath)) {
        try {
            fs.writeFileSync(filePath, "", "utf8");
        } catch (_) {}
    }
}

function getIstTimestamp(date = new Date()) {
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
    for (const p of parts) map[p.type] = p.value;
    return `${map.year}-${map.month}-${map.day} ${map.hour}:${map.minute}:${map.second} IST`;
}

function appendFileSafe(filePath, line) {
    try {
        fs.appendFileSync(filePath, line, "utf8");
    } catch (_) {}
}

function formatLine(level, message, meta = null) {
    const timeStr = getIstTimestamp();
    const metaStr = meta && Object.keys(meta).length > 0 ? ` | ${JSON.stringify(meta)}` : "";
    return `[${timeStr}] [${level.toUpperCase()}] ${message}${metaStr}\n`;
}

const logger = {
    info(message, meta = null) {
        const line = formatLine("info", message, meta);
        console.log(line.trimEnd());
        appendFileSafe(LOG_FILES.combined, line);
    },

    warn(message, meta = null) {
        const line = formatLine("warn", message, meta);
        console.warn(line.trimEnd());
        appendFileSafe(LOG_FILES.combined, line);
    },

    error(message, meta = null) {
        const line = formatLine("error", message, meta);
        console.error(line.trimEnd());
        appendFileSafe(LOG_FILES.combined, line);
        appendFileSafe(LOG_FILES.error, line);
    },

    access(message, meta = null, level = "info") {
        const line = formatLine(level, message, meta);
        if (level === "error") console.error(line.trimEnd());
        else if (level === "warn") console.warn(line.trimEnd());
        else console.log(line.trimEnd());
        appendFileSafe(LOG_FILES.access, line);
        appendFileSafe(LOG_FILES.combined, line);
        if (level === "error") appendFileSafe(LOG_FILES.error, line);
    },

    database(message, meta = null, level = "info") {
        const line = formatLine(`db:${level}`, message, meta);
        if (level === "error") console.error(line.trimEnd());
        appendFileSafe(LOG_FILES.database, line);
        appendFileSafe(LOG_FILES.combined, line);
        if (level === "error") appendFileSafe(LOG_FILES.error, line);
    },

    security(message, meta = null, level = "warn") {
        const line = formatLine(`security:${level}`, message, meta);
        console.warn(line.trimEnd());
        appendFileSafe(LOG_FILES.security, line);
        appendFileSafe(LOG_FILES.combined, line);
        if (level === "error") appendFileSafe(LOG_FILES.error, line);
    },

    getRecentLogs({ type = "combined", lines = 200 } = {}) {
        const target = LOG_FILES[type] || LOG_FILES.combined;
        if (!fs.existsSync(target)) return [];
        const content = fs.readFileSync(target, "utf8");
        const allLines = content.split(/\r?\n/).filter(Boolean);
        return allLines.slice(-Math.max(1, Math.min(1000, Number(lines) || 200)));
    },
};

module.exports = logger;
