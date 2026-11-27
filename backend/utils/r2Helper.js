/**
 * ============================================================================
 * R2 HTTP SERVICE CLIENT (backend/utils/r2Helper.js)
 * ============================================================================
 */

const configService = require("./configHelper");

function getR2ServiceUrl() {
  const url = (typeof configService?.get === "function" ? configService.get("R2_SERVICE_URL") : null) ||
    process.env.R2_SERVICE_URL ||
    "http://127.0.0.1:5005";
  return url.replace(/\/$/, "");
}

async function uploadToR2(file, location = "Product", customFileName = null, shouldCompress = true) {
  if (!file || !file.buffer) {
    throw new Error("File buffer is required for upload.");
  }

  const serviceUrl = getR2ServiceUrl();
  const formData = new FormData();
  const blob = new Blob([file.buffer], { type: file.mimetype || "application/octet-stream" });
  formData.append("file", blob, file.originalname || "file.bin");
  formData.append("location", location || "Product");
  if (customFileName) formData.append("fileName", customFileName);
  if (shouldCompress !== undefined) formData.append("compress", String(shouldCompress));

  const headers = {};
  if (process.env.R2_INTERNAL_SECRET) headers["x-r2-secret"] = process.env.R2_INTERNAL_SECRET;

  const response = await fetch(`${serviceUrl}/r2/upload`, {
    method: "POST",
    headers,
    body: formData,
    signal: AbortSignal.timeout(190000)
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || `R2 microservice error: HTTP ${response.status}`);
  }

  return response.json();
}

async function uploadDirectBufferToR2(buffer, location = "Product", customFileName = null, mimetype = "image/png", shouldCompress = true) {
  const serviceUrl = getR2ServiceUrl();
  const base64Data = Buffer.isBuffer(buffer) ? buffer.toString("base64") : String(buffer);

  const headers = { "Content-Type": "application/json" };
  if (process.env.R2_INTERNAL_SECRET) headers["x-r2-secret"] = process.env.R2_INTERNAL_SECRET;

  const response = await fetch(`${serviceUrl}/r2/upload-buffer`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      buffer: base64Data,
      location,
      fileName: customFileName,
      mimetype,
      compress: shouldCompress
    }),
    signal: AbortSignal.timeout(190000)
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || `R2 microservice error: HTTP ${response.status}`);
  }

  return response.json();
}

async function getDocumentStream(key) {
  const serviceUrl = getR2ServiceUrl();
  const cleanKey = extractDocKey(key);
  if (!cleanKey) {
    throw new Error("Invalid document key provided.");
  }

  const response = await fetch(`${serviceUrl}/r2/stream?key=${encodeURIComponent(cleanKey)}`, {
    method: "GET",
    signal: AbortSignal.timeout(30000)
  });

  if (response.status === 404) {
    const err = new Error("Document not found in private bucket.");
    err.name = "NoSuchKey";
    throw err;
  }

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || `R2 microservice stream error: HTTP ${response.status}`);
  }

  return {
    stream: response.body,
    contentType: response.headers.get("content-type") || "application/pdf",
    contentLength: response.headers.get("content-length") ? Number(response.headers.get("content-length")) : null,
    lastModified: response.headers.get("last-modified") ? new Date(response.headers.get("last-modified")) : null
  };
}

async function deleteFromR2(fileUrlOrKey, location = "Product") {
  const serviceUrl = getR2ServiceUrl();
  const response = await fetch(`${serviceUrl}/r2/delete`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key: fileUrlOrKey, location }),
    signal: AbortSignal.timeout(10000)
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    throw new Error(errData.message || `R2 microservice delete error: HTTP ${response.status}`);
  }

  return response.json();
}

function extractDocKey(rawInput) {
  if (!rawInput) return null;
  const str = Array.isArray(rawInput) ? rawInput.join("/") : String(rawInput);
  if (!str.trim()) return null;

  let decoded = str.trim();
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch {}

  const qMatch = decoded.match(/[?&](?:url|key|path|file)=([^&]+)/i);
  if (qMatch) {
    try {
      decoded = decodeURIComponent(qMatch[1]).trim();
    } catch {
      decoded = qMatch[1].trim();
    }
  }

  const viewMatch = decoded.match(/(?:(?:(?:\/api)+)?\/docs\/(?:view|download)|\/r2\/stream)\/(.+)/i);
  if (viewMatch) {
    return viewMatch[1].split(/[?#\s]/)[0].replace(/^\/+/, "");
  }

  const docIdx = decoded.search(/\b(?:Docs|Vouchers?)\//i);
  if (docIdx !== -1) {
    return decoded.slice(docIdx).split(/[?#\s]/)[0];
  }

  let clean = decoded.split(/[?#\s]/)[0].replace(/^\/+/, "");
  clean = clean.replace(/^https?:\/\/[^\/]+\//i, "");
  clean = clean.replace(/^(?:(?:api\/)+)?docs\/(?:view|download)\//i, "");
  return clean || null;
}

const uploadProductImage = (file, customFileName, shouldCompress = true) => uploadToR2(file, "Product", customFileName, shouldCompress);
const uploadCompanyLogo = (file, customFileName, shouldCompress = true) => uploadToR2(file, "Company", customFileName, shouldCompress);
const uploadDocument = (file, customFileName, shouldCompress = true) => uploadToR2(file, "Docs", customFileName, shouldCompress);
const uploadVoucherDocument = (file, customFileName, shouldCompress = true) => uploadToR2(file, "Voucher", customFileName, shouldCompress);

uploadToR2.uploadToR2 = uploadToR2;
uploadToR2.uploadDirectBufferToR2 = uploadDirectBufferToR2;
uploadToR2.getDocumentStream = getDocumentStream;
uploadToR2.deleteFromR2 = deleteFromR2;
uploadToR2.extractDocKey = extractDocKey;
uploadToR2.uploadProductImage = uploadProductImage;
uploadToR2.uploadCompanyLogo = uploadCompanyLogo;
uploadToR2.uploadDocument = uploadDocument;
uploadToR2.uploadVoucherDocument = uploadVoucherDocument;

module.exports = uploadToR2;
