/**
 * ============================================================================
 * CLOUDFLARE R2 CORE ENGINE (r2-service/services/r2Engine.js)
 * ============================================================================
 * 
 * Standalone multi-bucket storage engine for Cloudflare R2:
 *   - Automatic multi-bucket routing (Logos, Products, Docs, Voucher, General)
 *   - Object upload, streaming, key extraction and deletion
 *   - Dynamic credentials resolution from DB or .env
 * ============================================================================
 */

import { randomUUID } from "crypto";
import { compressMedia } from "./compression.js";
import dbConfig from "../config/dbConfig.js";

let s3Module = null;
const clientCache = new Map();

function getAccountConfig() {
  const R2_ACCOUNT_ID = dbConfig.get("R2_ACCOUNT_ID");
  const R2_ACCESS_KEY_ID = dbConfig.get("R2_ACCESS_KEY_ID");
  const R2_SECRET_ACCESS_KEY = dbConfig.get("R2_SECRET_ACCESS_KEY");
  const R2_BUCKET_NAME = dbConfig.get("R2_BUCKET_NAME") || "";
  const R2_PUBLIC_URL = dbConfig.get("R2_PUBLIC_URL") || "";

  if (!R2_ACCOUNT_ID) {
    throw new Error("Cloudflare R2 is not configured. Missing: R2_ACCOUNT_ID");
  }

  return {
    R2_ACCOUNT_ID,
    R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY,
    R2_BUCKET_NAME,
    R2_PUBLIC_URL: R2_PUBLIC_URL.replace(/\/$/, "")
  };
}

async function getS3(accessKeyId, secretAccessKey) {
  if (!s3Module) {
    try {
      s3Module = await import("@aws-sdk/client-s3");
    } catch {
      throw new Error("@aws-sdk/client-s3 package is not installed in r2-service.");
    }
  }
  const config = getAccountConfig();
  const keyId = accessKeyId || config.R2_ACCESS_KEY_ID;
  const secretKey = secretAccessKey || config.R2_SECRET_ACCESS_KEY;
  if (!keyId || !secretKey) {
    throw new Error("Cloudflare R2 credentials are not configured.");
  }
  const cacheKey = `${config.R2_ACCOUNT_ID}:${keyId}:${secretKey}`;

  if (!clientCache.has(cacheKey)) {
    const client = new s3Module.S3Client({
      region: "auto",
      endpoint: `https://${config.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: keyId,
        secretAccessKey: secretKey
      }
    });
    clientCache.set(cacheKey, client);
  }

  return {
    client: clientCache.get(cacheKey),
    PutObjectCommand: s3Module.PutObjectCommand,
    GetObjectCommand: s3Module.GetObjectCommand,
    DeleteObjectCommand: s3Module.DeleteObjectCommand,
    config
  };
}

const MIME_MAP = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "application/pdf": "pdf",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/ogg": "ogv",
  "video/quicktime": "mov"
};

function sanitizeFileName(fileName, fallbackExt = "png") {
  if (!fileName || typeof fileName !== "string") return "";

  const clean = fileName.split("/").pop().split("\\").pop().trim();
  const lastDot = clean.lastIndexOf(".");

  let namePart = lastDot > 0 ? clean.slice(0, lastDot) : clean;
  let extPart = lastDot > 0 ? clean.slice(lastDot + 1).toLowerCase() : fallbackExt;

  namePart = namePart
    .replace(/\s+/g, "-")
    .replace(/[^a-zA-Z0-9_\-\.]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  extPart = extPart.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || fallbackExt;

  if (!namePart) return "";
  return `${namePart}.${extPart}`;
}

export function extractDocKey(rawInput) {
  if (!rawInput) return null;
  const str = Array.isArray(rawInput) ? rawInput.join("/") : String(rawInput);
  if (!str.trim()) return null;

  let decoded = str.trim();
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch {
    // ignore decoding errors
  }

  // 1. If wrapped in query parameter e.g. ?url=... or ?key=...
  const qMatch = decoded.match(/[?&](?:url|key|path|file)=([^&]+)/i);
  if (qMatch) {
    try {
      decoded = decodeURIComponent(qMatch[1]).trim();
    } catch {
      decoded = qMatch[1].trim();
    }
  }

  // 2. If input contains (/api)?/docs/(view|download)/<key> or /r2/stream/<key>
  const viewMatch = decoded.match(/(?:(?:(?:\/api)+)?\/docs\/(?:view|download)|\/r2\/stream)\/(.+)/i);
  if (viewMatch) {
    return viewMatch[1].split(/[?#\s]/)[0].replace(/^\/+/, "");
  }

  // 3. Look for the bucket storage prefix "Docs/" or "Voucher/"
  const docIdx = decoded.search(/\b(?:Docs|Vouchers?)\//i);
  if (docIdx !== -1) {
    return decoded.slice(docIdx).split(/[?#\s]/)[0];
  }

  // 4. Fallback: clean raw path, strip domain/protocol
  let clean = decoded.split(/[?#\s]/)[0].replace(/^\/+/, "");
  clean = clean.replace(/^https?:\/\/[^\/]+\//i, "");
  clean = clean.replace(/^(?:(?:api\/)+)?docs\/(?:view|download)\//i, "");
  return clean || null;
}

export function resolveBucketConfig(location = "Product", file = null) {
  const loc = String(location || "").trim().toLowerCase();
  const isPdf =
    file?.mimetype === "application/pdf" ||
    String(file?.originalname || "").toLowerCase().endsWith(".pdf");

  // 1. Company Logo -> herbsgreen-storage-logos (Public)
  if (loc === "company" || loc === "logo" || loc === "logos" || loc.includes("logo") || loc.includes("company")) {
    const bucket = dbConfig.get("R2_BUCKET_LOGOS") || "herbsgreen-storage-logos";
    const publicUrl = (dbConfig.get("R2_PUBLIC_URL_LOGOS") || dbConfig.get("R2_PUBLIC_URL") || "").replace(/\/$/, "");
    return {
      type: "logo",
      bucket,
      publicUrl,
      isPrivate: false,
      folder: "Logo",
      accessKeyId: dbConfig.get("R2_ACCESS_KEY_ID_LOGOS") || dbConfig.get("R2_ACCESS_KEY_ID"),
      secretAccessKey: dbConfig.get("R2_SECRET_ACCESS_KEY_LOGOS") || dbConfig.get("R2_SECRET_ACCESS_KEY")
    };
  }

  // 2. Voucher Documents -> herbsgreen-storage-voucher (PRIVATE - WEBSITE ONLY)
  if (loc === "voucher" || loc === "vouchers" || loc.includes("voucher")) {
    const bucket = dbConfig.get("R2_BUCKET_VOUCHER") || "herbsgreen-storage-voucher";
    const voucherPublicUrl = dbConfig.get("R2_PUBLIC_URL_VOUCHER");
    const publicUrl = (voucherPublicUrl && !voucherPublicUrl.includes("r2.dev"))
      ? voucherPublicUrl.replace(/\/$/, "")
      : "/api/docs/view";
    return {
      type: "voucher",
      bucket,
      publicUrl,
      isPrivate: true,
      folder: "Voucher",
      accessKeyId: dbConfig.get("R2_ACCESS_KEY_ID_VOUCHER") || dbConfig.get("R2_ACCESS_KEY_ID"),
      secretAccessKey: dbConfig.get("R2_SECRET_ACCESS_KEY_VOUCHER") || dbConfig.get("R2_SECRET_ACCESS_KEY")
    };
  }

  // 3. Documents / PDF / Specifications -> herbsgreen-storage-docs (PRIVATE - WEBSITE ONLY)
  if (isPdf || loc === "docs" || loc === "doc" || loc === "pdf" || loc.includes("doc") || loc.includes("pdf") || loc.includes("spec")) {
    const bucket = dbConfig.get("R2_BUCKET_DOCS") || "herbsgreen-storage-docs";
    const docPublicUrl = dbConfig.get("R2_PUBLIC_URL_DOCS");
    const publicUrl = (docPublicUrl && !docPublicUrl.includes("r2.dev"))
      ? docPublicUrl.replace(/\/$/, "")
      : "/api/docs/view";
    return {
      type: "docs",
      bucket,
      publicUrl,
      isPrivate: true,
      folder: "Docs",
      accessKeyId: dbConfig.get("R2_ACCESS_KEY_ID_DOCS") || dbConfig.get("R2_ACCESS_KEY_ID"),
      secretAccessKey: dbConfig.get("R2_SECRET_ACCESS_KEY_DOCS") || dbConfig.get("R2_SECRET_ACCESS_KEY")
    };
  }

  // 4. Products (Images, Gallery, Videos) -> herbsgreen-storage-products (Public)
  if (loc === "product" || loc === "products" || loc.includes("product") || loc.includes("gallery") || loc.includes("video")) {
    const bucket = dbConfig.get("R2_BUCKET_PRODUCTS") || "herbsgreen-storage-products";
    const publicUrl = (dbConfig.get("R2_PUBLIC_URL_PRODUCTS") || dbConfig.get("R2_PUBLIC_URL") || "").replace(/\/$/, "");
    return {
      type: "product",
      bucket,
      publicUrl,
      isPrivate: false,
      folder: "Product",
      accessKeyId: dbConfig.get("R2_ACCESS_KEY_ID_PRODUCTS") || dbConfig.get("R2_ACCESS_KEY_ID"),
      secretAccessKey: dbConfig.get("R2_SECRET_ACCESS_KEY_PRODUCTS") || dbConfig.get("R2_SECRET_ACCESS_KEY")
    };
  }

  // Default fallback bucket -> herbsgreen-storage
  const bucket = dbConfig.get("R2_BUCKET_NAME") || "herbsgreen-storage";
  const publicUrl = (dbConfig.get("R2_PUBLIC_URL") || "").replace(/\/$/, "");
  return {
    type: "general",
    bucket,
    publicUrl,
    isPrivate: false,
    folder: location || "General",
    accessKeyId: dbConfig.get("R2_ACCESS_KEY_ID"),
    secretAccessKey: dbConfig.get("R2_SECRET_ACCESS_KEY")
  };
}

export async function uploadToR2(file, location = "Product", customFileName = null, shouldCompress = true) {
  if (!file || !file.buffer) {
    throw new Error("File buffer is required for Cloudflare R2 upload.");
  }

  // Ensure DB configs are loaded
  await dbConfig.loadConfigFromDb().catch(() => {});

  const cleanLocation = String(location || "Product").replace(/\.\./g, "").replace(/^\/+|\/+$/g, "").trim() || "Product";
  const bucketConfig = resolveBucketConfig(cleanLocation, file);
  const { client, PutObjectCommand } = await getS3(bucketConfig.accessKeyId, bucketConfig.secretAccessKey);

  // Apply media compression if requested
  const processedFile = shouldCompress ? await compressMedia(file, cleanLocation) : file;

  const effectiveMime = (processedFile.mimetype || file.mimetype || "application/octet-stream").toLowerCase();
  const fallbackExt = MIME_MAP[effectiveMime] || "bin";

  let preferredName = customFileName || file.originalname || `upload-${randomUUID()}`;
  if (processedFile.compressed && effectiveMime === "video/mp4" && !/\.mp4$/i.test(preferredName)) {
    preferredName = preferredName.replace(/\.[^.]+$/, "") + ".mp4";
  }
  const sanitized = sanitizeFileName(preferredName, fallbackExt) || `file-${Date.now()}.${fallbackExt}`;

  // Organization structure:
  // - Logo: Logo/sanitized
  // - Docs: Docs/YYYY-MM-DD/sanitized
  // - Voucher: Voucher/YYYY-MM-DD/sanitized
  // - Product: Product/YYYY-MM-DD/sanitized
  let key;
  const isLogo = bucketConfig.type === "logo";
  if (isLogo) {
    key = `${bucketConfig.folder}/${sanitized}`;
  } else {
    const today = new Date().toISOString().slice(0, 10);
    key = `${bucketConfig.folder}/${today}/${sanitized}`;
  }

  const resolvedUrl = bucketConfig.isPrivate
    ? (bucketConfig.publicUrl.startsWith("http") ? `${bucketConfig.publicUrl}/${key}` : `/api/docs/view/${key}`)
    : `${bucketConfig.publicUrl}/${key}`;

  try {
    await client.send(
      new PutObjectCommand({
        Bucket: bucketConfig.bucket,
        Key: key,
        Body: processedFile.buffer,
        ContentType: effectiveMime || "application/octet-stream",
        CacheControl: bucketConfig.isPrivate
          ? "private, no-cache, no-store, must-revalidate"
          : "public, max-age=31536000, immutable"
      })
    );

    return {
      success: true,
      bucket: bucketConfig.bucket,
      key,
      url: resolvedUrl,
      location: cleanLocation,
      type: bucketConfig.type,
      isPrivate: Boolean(bucketConfig.isPrivate),
      compressed: Boolean(processedFile.compressed),
      originalSize: processedFile.originalSize || file.buffer.length,
      size: processedFile.size || processedFile.buffer.length,
      savedBytes: processedFile.savedBytes || 0,
      savingsPercent: processedFile.savingsPercent || 0
    };
  } catch (error) {
    const isAccessDenied =
      error.name === "AccessDenied" ||
      error.$metadata?.httpStatusCode === 403 ||
      String(error.message).includes("Access Denied");

    if (isAccessDenied) {
      throw new Error(
        `Cloudflare R2 Access Denied on bucket '${bucketConfig.bucket}'. ` +
        `Please ensure the R2 API token has 'Object Read & Write' permissions for '${bucketConfig.bucket}'.`
      );
    }
    throw error;
  }
}

export async function uploadDirectBufferToR2(buffer, location = "Product", customFileName = null, mimetype = "image/png", shouldCompress = true) {
  const file = {
    buffer,
    mimetype,
    originalname: customFileName || `direct-${Date.now()}.${MIME_MAP[mimetype] || 'png'}`
  };
  return uploadToR2(file, location, customFileName, shouldCompress);
}

export async function getDocumentStream(key) {
  const cleanKey = extractDocKey(key);
  if (!cleanKey) {
    throw new Error("Invalid document key provided.");
  }

  await dbConfig.loadConfigFromDb().catch(() => {});

  const isVoucher = /^vouchers?\//i.test(cleanKey);
  const bucket = isVoucher
    ? (dbConfig.get("R2_BUCKET_VOUCHER") || "herbsgreen-storage-voucher")
    : (dbConfig.get("R2_BUCKET_DOCS") || "herbsgreen-storage-docs");

  const accessKeyId = isVoucher
    ? (dbConfig.get("R2_ACCESS_KEY_ID_VOUCHER") || dbConfig.get("R2_ACCESS_KEY_ID"))
    : (dbConfig.get("R2_ACCESS_KEY_ID_DOCS") || dbConfig.get("R2_ACCESS_KEY_ID"));

  const secretAccessKey = isVoucher
    ? (dbConfig.get("R2_SECRET_ACCESS_KEY_VOUCHER") || dbConfig.get("R2_SECRET_ACCESS_KEY"))
    : (dbConfig.get("R2_SECRET_ACCESS_KEY_DOCS") || dbConfig.get("R2_SECRET_ACCESS_KEY"));

  const { client, GetObjectCommand } = await getS3(accessKeyId, secretAccessKey);

  try {
    const response = await client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: cleanKey
      })
    );
    return {
      stream: response.Body,
      contentType: response.ContentType || "application/pdf",
      contentLength: response.ContentLength,
      lastModified: response.LastModified
    };
  } catch (error) {
    const defaultBucket = dbConfig.get("R2_BUCKET_NAME") || "herbsgreen-storage";
    if (bucket !== defaultBucket) {
      try {
        const fallback = await getS3(
          dbConfig.get("R2_ACCESS_KEY_ID"),
          dbConfig.get("R2_SECRET_ACCESS_KEY")
        );
        const fallbackRes = await fallback.client.send(
          new fallback.GetObjectCommand({
            Bucket: defaultBucket,
            Key: cleanKey
          })
        );
        return {
          stream: fallbackRes.Body,
          contentType: fallbackRes.ContentType || "application/pdf",
          contentLength: fallbackRes.ContentLength,
          lastModified: fallbackRes.LastModified
        };
      } catch {
        // fallback failed, rethrow original error
      }
    }
    throw error;
  }
}

export async function deleteFromR2(fileUrlOrKey, location = "Product") {
  if (!fileUrlOrKey) return { success: false, message: "No key provided" };

  await dbConfig.loadConfigFromDb().catch(() => {});

  const cleanKey = extractDocKey(fileUrlOrKey) || String(fileUrlOrKey).replace(/^https?:\/\/[^\/]+\//i, "").replace(/^\/+/, "");
  const bucketConfig = resolveBucketConfig(location, { originalname: cleanKey });
  const { client, DeleteObjectCommand } = await getS3(bucketConfig.accessKeyId, bucketConfig.secretAccessKey);

  try {
    await client.send(
      new DeleteObjectCommand({
        Bucket: bucketConfig.bucket,
        Key: cleanKey
      })
    );
    return { success: true, key: cleanKey, bucket: bucketConfig.bucket };
  } catch (err) {
    console.error(`[R2 Service] Failed to delete object ${cleanKey}:`, err.message);
    throw err;
  }
}

export default {
  uploadToR2,
  uploadDirectBufferToR2,
  getDocumentStream,
  deleteFromR2,
  extractDocKey,
  resolveBucketConfig
};
