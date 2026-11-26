/**
 * ============================================================================
 * R2 SERVICE CONFIGURATION LOADER (r2-service/config/dbConfig.js)
 * ============================================================================
 * 
 * Dynamically loads and caches Cloudflare R2 configurations from MySQL `config` table,
 * with graceful fallback to environment variables.
 * ============================================================================
 */

import mysql from "mysql2/promise";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config();

let pool = null;
const cache = new Map();
let lastLoadTime = 0;
const CACHE_TTL_MS = 60 * 1000; // 1 minute cache TTL

function getDbPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD || "",
      database: process.env.DB_NAME || "herbs_green",
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      connectTimeout: 3000
    });
  }
  return pool;
}

export async function loadConfigFromDb() {
  const now = Date.now();
  if (cache.size > 0 && now - lastLoadTime < CACHE_TTL_MS) {
    return cache;
  }

  try {
    const db = getDbPool();
    const [rows] = await db.query(
      "SELECT config_key, config_value FROM config WHERE config_key LIKE 'R2_%'"
    );

    if (Array.isArray(rows) && rows.length > 0) {
      for (const row of rows) {
        if (row.config_key && row.config_value !== null && row.config_value !== undefined) {
          cache.set(row.config_key.trim(), String(row.config_value).trim());
        }
      }
      console.log(`[R2 Service] Loaded ${rows.length} R2 configs from MySQL config table.`);
    }
    lastLoadTime = now;
  } catch (err) {
    // If DB is unreachable, rely on environment variables
    console.warn(`[R2 Service] Database connection skipped for configs (${err.message}). Using environment variables.`);
  }

  return cache;
}

export function getConfigValue(key, fallback = null) {
  if (cache.has(key)) {
    return cache.get(key);
  }
  return process.env[key] !== undefined ? process.env[key] : fallback;
}

export default {
  loadConfigFromDb,
  get: getConfigValue
};
