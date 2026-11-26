/**
 * ============================================================================
 * HERBS GREEN CLOUDFLARE R2 STANDALONE STORAGE MICROSERVICE (r2-service/server.js)
 * ============================================================================
 * 
 * Standalone storage microservice running outside backend:
 *   - Receives routed storage requests from backend (/api/upload, /api/docs/view, etc.)
 *   - Handles compression, Cloudflare R2 multi-bucket S3 uploads, deletions, and streaming
 *   - Responds back to backend with structured responses
 * ============================================================================
 */

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import r2Routes from "./routes/r2Routes.js";
import dbConfig from "./config/dbConfig.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, ".env") });
dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5005);
const HOST = process.env.HOST || "127.0.0.1";
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://127.0.0.1:5000,http://localhost:5000,http://localhost:5173")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Mount R2 microservice routes at /r2 and root
app.use("/r2", r2Routes);
app.use("/", r2Routes);

app.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || (err.name === "MulterError" ? 400 : 500);
  return res.status(status).json({
    success: false,
    message: err.message || "R2 microservice request error"
  });
});

async function startServer() {
  try {
    await dbConfig.loadConfigFromDb().catch(() => {});
  } catch (_) {
    // proceed with .env fallback
  }

  const server = app.listen(PORT, HOST, () => {
    console.log(`=======================================================`);
    console.log(`[R2 Storage Microservice] Started successfully!`);
    console.log(`- Running outside backend on port: ${PORT}`);
    console.log(`- Base URL: http://127.0.0.1:${PORT}`);
    console.log(`- Health Check: http://127.0.0.1:${PORT}/r2/health`);
    console.log(`- Upload Endpoint: POST http://127.0.0.1:${PORT}/r2/upload`);
    console.log(`- Stream Endpoint: GET http://127.0.0.1:${PORT}/r2/stream/*key`);
    console.log(`=======================================================`);
  });

  return server;
}

// Allow importing or direct execution
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  startServer();
}

export { app, startServer };
export default app;
