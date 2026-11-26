/**
 * ============================================================================
 * R2 SERVICE ROUTES (r2-service/routes/r2Routes.js)
 * ============================================================================
 */

import express from "express";
import multer from "multer";
import {
  handleUpload,
  handleUploadBuffer,
  handleStream,
  handleDelete,
  handleHealth
} from "../controllers/r2Controller.js";

const router = express.Router();

const requireInternalAccess = (req, res, next) => {
  const secret = process.env.R2_INTERNAL_SECRET;
  if (secret) {
    const provided = req.headers["x-r2-secret"];
    if (provided !== secret) {
      return res.status(403).json({ success: false, message: "Forbidden: invalid R2 internal secret" });
    }
    return next();
  }
  const remoteIp = req.ip || req.socket?.remoteAddress || "";
  if (remoteIp === "127.0.0.1" || remoteIp === "::1" || remoteIp === "::ffff:127.0.0.1") {
    return next();
  }
  return res.status(403).json({ success: false, message: "Forbidden: R2 service is restricted to localhost" });
};

const storage = multer.memoryStorage();
const uploadMiddleware = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024, files: 1 } // 100MB limit
}).any();

// Healthcheck
router.get("/health", handleHealth);

// Uploads
router.post("/upload", requireInternalAccess, uploadMiddleware, handleUpload);
router.post("/upload-buffer", requireInternalAccess, express.json({ limit: "50mb" }), handleUploadBuffer);

// Streaming / Viewing
router.get("/stream", requireInternalAccess, handleStream);
router.get("/stream/*key", requireInternalAccess, handleStream);

// Deletions
router.delete("/delete", requireInternalAccess, express.json(), handleDelete);

export default router;
