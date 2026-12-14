/**
 * ============================================================================
 * R2 HTTP SERVICE CLIENT + DIRECT R2 S3 FALLBACK (backend/utils/r2Helper.js)
 * ============================================================================
 */

const crypto = require("crypto");
const axios = require("axios");
const configService = require("./configHelper");

function getR2ServiceUrl() {
  const url = (typeof configService?.get === "function" ? configService.get("R2_SERVICE_URL") : null) ||
    process.env.R2_SERVICE_URL ||
    "https://herbsgreen.org/r2api";
  return url.replace(/\/$/, "");
}

function getR2AuthHeaders(extra = {}) {
  const secret = (typeof configService?.get === "function" ? configService.get("R2_INTERNAL_SECRET") : null) ||
    process.env.R2_INTERNAL_SECRET;
  return {
    ...extra,
    ...(secret ? { "x-r2-secret": secret } : {}),
  };
}

function getConfigVal(key, fallback = "") {
  const val = (typeof configService?.get === "function" ? configService.get(key) : null) || process.env[key];
  return val !== undefined && val !== null && String(val).trim() !== "" ? String(val).trim() : fallback;
}

function resolveBucketConfig(location = "Product", file = null) {
  const loc = String(location || "Product").toLowerCase().trim();
  const isPdf =
    file?.mimetype === "application/pdf" ||
    String(file?.originalname || "").toLowerCase().endsWith(".pdf");

  if (loc === "company" || loc === "logo" || loc === "logos" || loc.includes("logo") || loc.includes("company")) {
    return {
      type: "logo",
      bucket: getConfigVal("R2_BUCKET_LOGOS", getConfigVal("R2_BUCKET_NAME", "herbsgreen-storage")),
      publicUrl: getConfigVal("R2_PUBLIC_URL_LOGOS", getConfigVal("R2_PUBLIC_URL")).replace(/\/$/, ""),
      isPrivate: false,
      folder: "Logo",
      accessKeyId: getConfigVal("R2_ACCESS_KEY_ID_LOGOS", getConfigVal("R2_ACCESS_KEY_ID")),
      secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY_LOGOS", getConfigVal("R2_SECRET_ACCESS_KEY")),
    };
  }

  if (loc === "voucher" || loc === "vouchers" || loc.includes("voucher")) {
    const voucherPub = getConfigVal("R2_PUBLIC_URL_VOUCHER");
    return {
      type: "voucher",
      bucket: getConfigVal("R2_BUCKET_VOUCHER", getConfigVal("R2_BUCKET_DOCS", "herbsgreen-storage-private")),
      publicUrl: (voucherPub && !voucherPub.includes("r2.dev")) ? voucherPub.replace(/\/$/, "") : "/api/docs/view",
      isPrivate: true,
      folder: "Voucher",
      accessKeyId: getConfigVal("R2_ACCESS_KEY_ID_VOUCHER", getConfigVal("R2_ACCESS_KEY_ID")),
      secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY_VOUCHER", getConfigVal("R2_SECRET_ACCESS_KEY")),
    };
  }

  if (isPdf || loc === "docs" || loc === "doc" || loc === "pdf" || loc.includes("doc") || loc.includes("pdf") || loc.includes("spec")) {
    const docPub = getConfigVal("R2_PUBLIC_URL_DOCS");
    return {
      type: "docs",
      bucket: getConfigVal("R2_BUCKET_DOCS", "herbsgreen-storage-private"),
      publicUrl: (docPub && !docPub.includes("r2.dev")) ? docPub.replace(/\/$/, "") : "/api/docs/view",
      isPrivate: true,
      folder: "Docs",
      accessKeyId: getConfigVal("R2_ACCESS_KEY_ID_DOCS", getConfigVal("R2_ACCESS_KEY_ID")),
      secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY_DOCS", getConfigVal("R2_SECRET_ACCESS_KEY")),
    };
  }

  if (loc === "product" || loc === "products" || loc.includes("product") || loc.includes("gallery") || loc.includes("video")) {
    return {
      type: "product",
      bucket: getConfigVal("R2_BUCKET_PRODUCTS", getConfigVal("R2_BUCKET_NAME", "herbsgreen-storage-products")),
      publicUrl: getConfigVal("R2_PUBLIC_URL_PRODUCTS", getConfigVal("R2_PUBLIC_URL")).replace(/\/$/, ""),
      isPrivate: false,
      folder: "Product",
      accessKeyId: getConfigVal("R2_ACCESS_KEY_ID_PRODUCTS", getConfigVal("R2_ACCESS_KEY_ID")),
      secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY_PRODUCTS", getConfigVal("R2_SECRET_ACCESS_KEY")),
    };
  }

  return {
    type: "general",
    bucket: getConfigVal("R2_BUCKET_NAME", "herbsgreen-storage"),
    publicUrl: getConfigVal("R2_PUBLIC_URL").replace(/\/$/, ""),
    isPrivate: false,
    folder: String(location || "General").replace(/\.\./g, "").replace(/^\/+|\/+$/g, "").trim() || "General",
    accessKeyId: getConfigVal("R2_ACCESS_KEY_ID"),
    secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY"),
  };
}

function sanitizeFileName(name, fallbackExt = "bin") {
  const raw = String(name || "").trim();
  const safe = raw.replace(/[^a-zA-Z0-9._-]+/g, "_").replace(/^_+|_+$/g, "");
  if (!safe) return `file_${Date.now()}.${fallbackExt}`;
  return safe.includes(".") ? safe : `${safe}.${fallbackExt}`;
}

async function directPutToR2(file, location = "Product", customFileName = null) {
  const accountId = getConfigVal("R2_ACCOUNT_ID");
  const cfg = resolveBucketConfig(location, file);
  if (!accountId || !cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error("Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) are not configured.");
  }

  const contentType = (file.mimetype || "application/octet-stream").toLowerCase();
  const extFromMime = contentType.split("/")[1]?.split(";")[0] || "bin";
  const sanitized = sanitizeFileName(customFileName || file.originalname, extFromMime);
  const key = cfg.type === "logo"
    ? `${cfg.folder}/${sanitized}`
    : `${cfg.folder}/${new Date().toISOString().slice(0, 10)}/${sanitized}`;

  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const reqPath = `/${cfg.bucket}/${encodedKey}`;
  const payloadHash = crypto.createHash("sha256").update(file.buffer).digest("hex");

  const authHeaders = signR2Request({
    method: "PUT",
    host,
    path: reqPath,
    payloadHash,
    contentType,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
  });

  await axios.put(`https://${host}${reqPath}`, file.buffer, {
    headers: {
      ...authHeaders,
      "Content-Type": contentType,
      "Content-Length": String(file.buffer.length),
    },
    timeout: 60000,
    maxBodyLength: Infinity,
    maxContentLength: Infinity,
  });

  const resolvedUrl = cfg.isPrivate
    ? (cfg.publicUrl.startsWith("http") ? `${cfg.publicUrl}/${key}` : `/api/docs/view/${key}`)
    : `${cfg.publicUrl}/${key}`;

  return {
    success: true,
    bucket: cfg.bucket,
    key,
    url: resolvedUrl,
    location,
    type: cfg.type,
    isPrivate: Boolean(cfg.isPrivate),
    compressed: false,
    originalSize: file.buffer.length,
    size: file.buffer.length,
  };
}

async function directGetDocumentStream(cleanKey) {
  const accountId = getConfigVal("R2_ACCOUNT_ID");
  if (!accountId) {
    throw new Error("Cloudflare R2 is not configured. Missing: R2_ACCOUNT_ID");
  }

  const isVoucher = /^vouchers?\//i.test(cleanKey);
  const primaryBucket = isVoucher
    ? getConfigVal("R2_BUCKET_VOUCHER", getConfigVal("R2_BUCKET_DOCS", "herbsgreen-storage-private"))
    : getConfigVal("R2_BUCKET_DOCS", "herbsgreen-storage-private");

  const primaryKeyId = isVoucher
    ? getConfigVal("R2_ACCESS_KEY_ID_VOUCHER", getConfigVal("R2_ACCESS_KEY_ID"))
    : getConfigVal("R2_ACCESS_KEY_ID_DOCS", getConfigVal("R2_ACCESS_KEY_ID"));

  const primarySecret = isVoucher
    ? getConfigVal("R2_SECRET_ACCESS_KEY_VOUCHER", getConfigVal("R2_SECRET_ACCESS_KEY"))
    : getConfigVal("R2_SECRET_ACCESS_KEY_DOCS", getConfigVal("R2_SECRET_ACCESS_KEY"));

  const defaultBucket = getConfigVal("R2_BUCKET_NAME", "herbsgreen-storage");
  const candidates = [{ bucket: primaryBucket, accessKeyId: primaryKeyId, secretAccessKey: primarySecret }];
  if (defaultBucket && defaultBucket !== primaryBucket) {
    candidates.push({
      bucket: defaultBucket,
      accessKeyId: getConfigVal("R2_ACCESS_KEY_ID"),
      secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY"),
    });
  }

  const encodedKey = cleanKey.split("/").map(encodeURIComponent).join("/");
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const payloadHash = crypto.createHash("sha256").update("").digest("hex");

  let lastErr = null;
  for (const cand of candidates) {
    if (!cand.bucket || !cand.accessKeyId || !cand.secretAccessKey) continue;
    const reqPath = `/${cand.bucket}/${encodedKey}`;
    const authHeaders = signR2Request({
      method: "GET",
      host,
      path: reqPath,
      payloadHash,
      contentType: null,
      accessKeyId: cand.accessKeyId,
      secretAccessKey: cand.secretAccessKey,
    });

    try {
      const response = await axios.get(`https://${host}${reqPath}`, {
        headers: authHeaders,
        responseType: "stream",
        timeout: 30000,
      });
      return {
        stream: response.data,
        contentType: response.headers["content-type"] || "application/pdf",
        contentLength: response.headers["content-length"] ? Number(response.headers["content-length"]) : null,
        lastModified: response.headers["last-modified"] ? new Date(response.headers["last-modified"]) : null,
      };
    } catch (err) {
      lastErr = err;
    }
  }

  const status = lastErr?.response?.status;
  if (status === 404) {
    const notFoundErr = new Error("Document not found in private bucket.");
    notFoundErr.name = "NoSuchKey";
    throw notFoundErr;
  }
  throw new Error(status ? `R2 direct stream error: HTTP ${status}` : (lastErr?.message || "Failed to stream document."));
}

async function directDeleteFromR2(fileUrlOrKey, location = "Product") {
  const cleanKey = extractDocKey(fileUrlOrKey);
  if (!cleanKey) return { success: false, message: "No key provided" };
  const accountId = getConfigVal("R2_ACCOUNT_ID");
  const cfg = resolveBucketConfig(location);
  if (!accountId || !cfg.accessKeyId || !cfg.secretAccessKey) {
    throw new Error("Cloudflare R2 credentials are not configured.");
  }

  const encodedKey = cleanKey.split("/").map(encodeURIComponent).join("/");
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const reqPath = `/${cfg.bucket}/${encodedKey}`;
  const payloadHash = crypto.createHash("sha256").update("").digest("hex");
  const authHeaders = signR2Request({
    method: "DELETE",
    host,
    path: reqPath,
    payloadHash,
    contentType: null,
    accessKeyId: cfg.accessKeyId,
    secretAccessKey: cfg.secretAccessKey,
  });

  await axios.delete(`https://${host}${reqPath}`, {
    headers: authHeaders,
    timeout: 15000,
  });
  return { success: true, key: cleanKey, bucket: cfg.bucket };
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

  const headers = getR2AuthHeaders();

  try {
    const response = await axios.post(`${serviceUrl}/r2/upload`, formData, {
      headers,
      timeout: 8000,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    });
    return response.data;
  } catch (err) {
    console.warn(`[r2Helper] Microservice upload failed (${err.response?.status || err.message}), falling back to direct R2 S3.`);
    return directPutToR2(file, location, customFileName);
  }
}

async function uploadDirectBufferToR2(buffer, location = "Product", customFileName = null, mimetype = "image/png", shouldCompress = true) {
  const serviceUrl = getR2ServiceUrl();
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(String(buffer), "base64");
  const base64Data = buf.toString("base64");

  const headers = getR2AuthHeaders({ "Content-Type": "application/json" });

  try {
    const response = await axios.post(
      `${serviceUrl}/r2/upload-buffer`,
      {
        buffer: base64Data,
        location,
        fileName: customFileName,
        mimetype,
        compress: shouldCompress,
      },
      {
        headers,
        timeout: 8000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      }
    );
    return response.data;
  } catch (err) {
    console.warn(`[r2Helper] Microservice upload-buffer failed (${err.response?.status || err.message}), falling back to direct R2 S3.`);
    return directPutToR2({ buffer: buf, mimetype, originalname: customFileName || "file.png" }, location, customFileName);
  }
}

async function getDocumentStream(key) {
  const serviceUrl = getR2ServiceUrl();
  const cleanKey = extractDocKey(key);
  if (!cleanKey) {
    throw new Error("Invalid document key provided.");
  }

  try {
    const response = await axios.get(`${serviceUrl}/r2/stream`, {
      params: { key: cleanKey },
      headers: getR2AuthHeaders(),
      responseType: "stream",
      timeout: 4000,
    });

    return {
      stream: response.data,
      contentType: response.headers["content-type"] || "application/pdf",
      contentLength: response.headers["content-length"] ? Number(response.headers["content-length"]) : null,
      lastModified: response.headers["last-modified"] ? new Date(response.headers["last-modified"]) : null,
    };
  } catch (err) {
    const status = err.response?.status;
    if (status === 404) {
      const notFoundErr = new Error("Document not found in private bucket.");
      notFoundErr.name = "NoSuchKey";
      throw notFoundErr;
    }
    console.warn(`[r2Helper] Microservice stream failed (${status || err.message}), falling back to direct R2 S3.`);
    return directGetDocumentStream(cleanKey);
  }
}

async function deleteFromR2(fileUrlOrKey, location = "Product") {
  const serviceUrl = getR2ServiceUrl();
  try {
    const response = await axios.delete(`${serviceUrl}/r2/delete`, {
      headers: getR2AuthHeaders({ "Content-Type": "application/json" }),
      data: { key: fileUrlOrKey, location },
      timeout: 10000,
    });
    return response.data;
  } catch (err) {
    console.warn(`[r2Helper] Microservice delete failed (${err.response?.status || err.message}), falling back to direct R2 S3.`);
    return directDeleteFromR2(fileUrlOrKey, location);
  }
}

function extractDocKey(rawInput) {
  if (!rawInput) return null;
  const str = Array.isArray(rawInput) ? rawInput.join("/") : String(rawInput);
  if (!str.trim()) return null;

  let decoded = str.trim();
  try {
    decoded = decodeURIComponent(decoded).trim();
  } catch { }

  const qMatch = decoded.match(/[?&](?:url|key|path|file)=([^&]+)/i);
  if (qMatch) {
    try {
      decoded = decodeURIComponent(qMatch[1]).trim();
    } catch {
      decoded = qMatch[1].trim();
    }
  }

  const viewMatch = decoded.match(/(?:(?:(?:\/api)+)?\/docs\/(?:view|download)|\/r2\/stream)\/([^?#]+)/i);
  if (viewMatch) {
    decoded = viewMatch[1];
  } else if (/^https?:\/\//i.test(decoded)) {
    try {
      const parsed = new URL(decoded);
      decoded = parsed.pathname.replace(/^\/+/, "");
    } catch { }
  }

  decoded = decoded.split(/[?#]/)[0].replace(/^\/+/, "").trim();
  if (!decoded) return null;
  return decoded;
}

const uploadProductImage = (file, customFileName, shouldCompress = true) => uploadToR2(file, "Product", customFileName, shouldCompress);
const uploadCompanyLogo = (file, customFileName, shouldCompress = true) => uploadToR2(file, "Company", customFileName, shouldCompress);
const uploadDocument = (file, customFileName, shouldCompress = true) => uploadToR2(file, "Docs", customFileName, shouldCompress);
const uploadVoucherDocument = (file, customFileName, shouldCompress = true) => uploadToR2(file, "Voucher", customFileName, shouldCompress);

function getR2ResumeCredentials() {
  const accountId = configService.get("R2_ACCOUNT_ID") || process.env.R2_ACCOUNT_ID;
  const accessKeyId = configService.get("R2_ACCESS_KEY_ID") || process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = configService.get("R2_SECRET_ACCESS_KEY") || process.env.R2_SECRET_ACCESS_KEY;
  const bucket = configService.get("R2_BUCKET_RESUME") || process.env.R2_BUCKET_RESUME || "herbsgreen-storage-private";
  const publicUrl = configService.get("R2_PUBLIC_URL_RESUME") || process.env.R2_PUBLIC_URL_RESUME || "";

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) are not configured.");
  }
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

function signR2Request({ method, host, path, payloadHash, contentType, accessKeyId, secretAccessKey }) {
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const region = "auto";
  const service = "s3";

  const canonicalHeadersList = [
    ...(contentType ? [`content-type:${contentType}`] : []),
    `host:${host}`,
    `x-amz-content-sha256:${payloadHash}`,
    `x-amz-date:${amzDate}`,
  ];
  const signedHeadersList = [
    ...(contentType ? ["content-type"] : []),
    "host",
    "x-amz-content-sha256",
    "x-amz-date",
  ];

  const canonicalHeaders = canonicalHeadersList.join("\n") + "\n";
  const signedHeaders = signedHeadersList.join(";");
  const canonicalRequest = [
    method,
    path,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const algorithm = "AWS4-HMAC-SHA256";
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    algorithm,
    amzDate,
    credentialScope,
    crypto.createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\n");

  const hmac = (key, data) => crypto.createHmac("sha256", key).update(data).digest();
  const kDate = hmac(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  const kSigning = hmac(kService, "aws4_request");
  const signature = crypto.createHmac("sha256", kSigning).update(stringToSign).digest("hex");

  return {
    Authorization: `${algorithm} Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
    "x-amz-date": amzDate,
    "x-amz-content-sha256": payloadHash,
  };
}

async function uploadResumeToR2(file, customFileName = null) {
  if (!file || !file.buffer) {
    throw new Error("Resume file buffer is required for upload.");
  }

  const { accountId, accessKeyId, secretAccessKey, bucket, publicUrl } = getR2ResumeCredentials();
  const rawName = String(customFileName || file.originalname || "resume.pdf").trim();
  const safeName = rawName.replace(/[^a-zA-Z0-9._-]+/g, "_");
  const objectKey = `resumes/${Date.now()}_${safeName}`;
  const encodedKey = objectKey.split("/").map(encodeURIComponent).join("/");

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const reqPath = `/${bucket}/${encodedKey}`;
  const contentType = file.mimetype || "application/octet-stream";
  const payloadHash = crypto.createHash("sha256").update(file.buffer).digest("hex");

  const authHeaders = signR2Request({
    method: "PUT",
    host,
    path: reqPath,
    payloadHash,
    contentType,
    accessKeyId,
    secretAccessKey,
  });

  try {
    await axios.put(`https://${host}${reqPath}`, file.buffer, {
      headers: {
        ...authHeaders,
        "Content-Type": contentType,
        "Content-Length": String(file.buffer.length),
      },
      timeout: 60000,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    });
  } catch (err) {
    const status = err.response?.status;
    const errText = typeof err.response?.data === "string" ? err.response.data : err.message;
    throw new Error(status ? `R2 resume upload failed (HTTP ${status}): ${errText}` : err.message);
  }

  const cleanPublic = publicUrl ? publicUrl.replace(/\/$/, "") : "";
  const url = cleanPublic
    ? `${cleanPublic}/${encodedKey}`
    : `/api/candidates/resume/view?key=${encodeURIComponent(objectKey)}`;

  return {
    url,
    key: objectKey,
    bucket,
    fileName: rawName,
    contentType,
    size: file.buffer.length,
  };
}

async function getResumeStreamFromR2(rawKey) {
  if (!rawKey || !String(rawKey).trim()) {
    throw new Error("Resume key is required.");
  }
  const cleanKey = String(rawKey).trim().replace(/^\/+/, "");
  const encodedKey = cleanKey.split("/").map(encodeURIComponent).join("/");
  const { accountId, accessKeyId, secretAccessKey, bucket } = getR2ResumeCredentials();

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const reqPath = `/${bucket}/${encodedKey}`;
  const payloadHash = crypto.createHash("sha256").update("").digest("hex");

  const authHeaders = signR2Request({
    method: "GET",
    host,
    path: reqPath,
    payloadHash,
    contentType: null,
    accessKeyId,
    secretAccessKey,
  });

  try {
    const response = await axios.get(`https://${host}${reqPath}`, {
      headers: authHeaders,
      responseType: "stream",
      timeout: 30000,
    });

    return {
      stream: response.data,
      contentType: response.headers["content-type"] || "application/pdf",
      contentLength: response.headers["content-length"] ? Number(response.headers["content-length"]) : null,
      fileName: cleanKey.split("/").pop() || "resume.pdf",
    };
  } catch (err) {
    const status = err.response?.status;
    if (status === 404) {
      const notFoundErr = new Error("Resume not found in R2 bucket.");
      notFoundErr.statusCode = 404;
      throw notFoundErr;
    }
    throw new Error(status ? `R2 resume stream failed: HTTP ${status}` : err.message);
  }
}

uploadToR2.uploadToR2 = uploadToR2;
uploadToR2.uploadDirectBufferToR2 = uploadDirectBufferToR2;
uploadToR2.getDocumentStream = getDocumentStream;
uploadToR2.deleteFromR2 = deleteFromR2;
uploadToR2.extractDocKey = extractDocKey;
uploadToR2.uploadProductImage = uploadProductImage;
uploadToR2.uploadCompanyLogo = uploadCompanyLogo;
uploadToR2.uploadDocument = uploadDocument;
uploadToR2.uploadVoucherDocument = uploadVoucherDocument;
uploadToR2.uploadResumeToR2 = uploadResumeToR2;
uploadToR2.getResumeStreamFromR2 = getResumeStreamFromR2;

module.exports = uploadToR2;
