/**
 * ============================================================================
 * R2 SERVICE CONTROLLER (r2-service/controllers/r2Controller.js)
 * ============================================================================
 * 
 * HTTP Controller for standalone R2 microservice endpoints:
 *   - handleUpload: Uploads file to Cloudflare R2
 *   - handleUploadBuffer: Uploads raw buffer to Cloudflare R2
 *   - handleStream: Streams document/object directly from Cloudflare R2
 *   - handleDelete: Deletes object from Cloudflare R2
 *   - handleHealth: Health check endpoint
 * ============================================================================
 */

import {
  uploadToR2,
  uploadDirectBufferToR2,
  getDocumentStream,
  deleteFromR2,
  extractDocKey
} from "../services/r2Engine.js";
import dbConfig from "../config/dbConfig.js";
import { resume } from "react-dom/server";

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

export const handleUpload = async (req, res) => {
  try {
    const file = req.files?.[0] || req.file;
    if (!file) {
      return res.status(400).json({ success: false, message: "File is required." });
    }

    const location = req.body.location || req.body.folder || req.query.location || req.query.folder || "Product";
    const customFileName = req.body.fileName || req.body.filename || req.query.fileName || req.query.filename || file.originalname;
    const rawCompress = req.body.compress !== undefined ? req.body.compress : req.query.compress;
    const shouldCompress = rawCompress === undefined ? true : (rawCompress === "true" || rawCompress === true || rawCompress === "1");

    const result = await uploadToR2(file, location, customFileName, shouldCompress);
    return res.status(201).json({ success: true, ...result });
  } catch (error) {
    console.error("[R2 Microservice] Upload failed:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message || "File upload to Cloudflare R2 failed."
    });
  }
};

export const handleUploadBuffer = async (req, res) => {
  try {
    const { buffer: base64Data, location = "Product", fileName, mimetype = "image/png", compress = true } = req.body || {};
    if (!base64Data) {
      return res.status(400).json({ success: false, message: "Buffer or base64 data is required." });
    }

    const shouldCompress = compress === false || compress === "false" || compress === "0" || compress === 0 ? false : Boolean(compress);
    const buffer = Buffer.isBuffer(base64Data) ? base64Data : Buffer.from(base64Data, "base64");
    const result = await uploadDirectBufferToR2(buffer, location, fileName, mimetype, shouldCompress);
    return res.status(201).json({ success: true, ...result });
  } catch (error) {
    console.error("[R2 Microservice] Buffer upload failed:", error.message);
    return res.status(500).json({
      success: false,
      message: error.message || "Buffer upload to Cloudflare R2 failed."
    });
  }
};

export const handleStream = async (req, res) => {
  try {
    let rawInput = req.params?.key ?? req.params?.[0] ?? req.query?.key ?? req.query?.url ?? req.query?.path ?? req.query?.file;
    if (Array.isArray(rawInput)) {
      rawInput = rawInput.join("/");
    }
    const key = extractDocKey(rawInput);
    if (!key) {
      return res.status(400).json({ success: false, message: "Document key or URL is required." });
    }

    const doc = await getDocumentStream(key);
    const rawFilename = key.split("/").pop() || "document.pdf";
    const filename = rawFilename.replace(/["\r\n\\/]/g, "_");
    const contentType = resolveContentType(doc.contentType, filename);
    const isDownload = req.query?.download === "true" || req.query?.download === "1";
    const dispositionType = isDownload || contentType === "image/svg+xml" || filename.toLowerCase().endsWith(".svg")
      ? "attachment"
      : "inline";

    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Disposition", `${dispositionType}; filename="${filename}"`);
    res.setHeader("Cache-Control", "private, no-cache, no-store, must-revalidate");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (doc.lastModified) {
      res.setHeader("Last-Modified", new Date(doc.lastModified).toUTCString());
    }
    if (doc.contentLength) {
      res.setHeader("Content-Length", doc.contentLength);
    }

    if (typeof doc.stream.pipe === "function") {
      doc.stream.on("error", (streamErr) => {
        console.error("[R2 Microservice] Stream pipe error:", streamErr.message);
        if (!res.headersSent) {
          res.status(500).json({ success: false, message: "Error streaming document" });
        } else {
          res.destroy(streamErr);
        }
      });
      res.on("close", () => {
        if (typeof doc.stream.destroy === "function") doc.stream.destroy();
      });
      return doc.stream.pipe(res);
    } else if (typeof doc.stream.transformToByteArray === "function") {
      const bytes = await doc.stream.transformToByteArray();
      return res.send(Buffer.from(bytes));
    } else {
      const { Readable } = await import("stream");
      const nodeStream = Readable.fromWeb(doc.stream);
      nodeStream.on("error", (streamErr) => {
        console.error("[R2 Microservice] Web stream pipe error:", streamErr.message);
        if (!res.headersSent) {
          res.status(500).json({ success: false, message: "Error streaming document" });
        } else {
          res.destroy(streamErr);
        }
      });
      res.on("close", () => nodeStream.destroy());
      return nodeStream.pipe(res);
    }
  } catch (error) {
    console.error("[R2 Microservice] Stream error:", error.message);
    const status = error.name === "NoSuchKey" || error.$metadata?.httpStatusCode === 404 ? 404 : 500;
    return res.status(status).json({
      success: false,
      message: status === 404 ? "Document not found in Cloudflare R2 bucket." : error.message
    });
  }
};

export const handleDelete = async (req, res) => {
  try {
    const key = req.body?.key || req.query?.key || req.body?.url || req.query?.url;
    const location = req.body?.location || req.query?.location || "Product";
    if (!key) {
      return res.status(400).json({ success: false, message: "Object key or URL is required." });
    }

    const result = await deleteFromR2(key, location);
    return res.json({ success: true, ...result });
  } catch (error) {
    console.error("[R2 Microservice] Delete failed:", error.message);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const handleHealth = async (_req, res) => {
  try {
    await dbConfig.loadConfigFromDb().catch(() => {});
    return res.json({
      success: true,
      service: "Herbs Green Standalone R2 Storage Microservice",
      status: "operational",
      port: process.env.PORT || 5005,
      buckets: {
        general: dbConfig.get("R2_BUCKET_NAME") || "herbsgreen-storage",
        logos: dbConfig.get("R2_BUCKET_LOGOS") || "herbsgreen-storage-logos",
        products: dbConfig.get("R2_BUCKET_PRODUCTS") || "herbsgreen-storage-products",
        docs: dbConfig.get("R2_BUCKET_DOCS") || "herbsgreen-storage-docs",
        voucher: dbConfig.get("R2_BUCKET_VOUCHER") || "herbsgreen-storage-voucher",
        resume: dbConfig.get("R2_BUCKET_RESUME") || "herbsgreen-storage-resume"
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export default {
  handleUpload,
  handleUploadBuffer,
  handleStream,
  handleDelete,
  handleHealth
};
