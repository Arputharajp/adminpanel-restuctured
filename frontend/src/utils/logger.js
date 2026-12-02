import axios from "axios";
import config from "../config";

function sendToBackend(level, message, meta = {}) {
  try {
    const url = `${config.apiUrl}logs/client`;
    axios
      .post(
        url,
        {
          level,
          message: String(message || ""),
          meta: {
            ...meta,
            path: typeof window !== "undefined" ? window.location.pathname : "",
          },
        },
        {
          headers: { "Content-Type": "application/json" },
        }
      )
      .catch(() => {});
  } catch {
    // ignore logging network failures
  }
}

export const logger = {
  info: (msg, meta) => console.info(`[HG INFO] ${msg}`, meta || ""),
  warn: (msg, meta) => console.warn(`[HG WARN] ${msg}`, meta || ""),
  error: (msg, meta) => {
    console.error(`[HG ERROR] ${msg}`, meta || "");
    sendToBackend("error", msg, meta);
  },
};

export function installGlobalErrorLogger() {
  if (typeof window === "undefined") return;
  window.addEventListener("error", (event) => {
    logger.error(event?.message || "Uncaught frontend error", {
      source: event?.filename,
      line: event?.lineno,
      col: event?.colno,
    });
  });
  window.addEventListener("unhandledrejection", (event) => {
    const reason = event?.reason;
    logger.error(reason?.message || String(reason || "Unhandled Promise Rejection"));
  });
}

export default logger;
