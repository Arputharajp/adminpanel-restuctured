/**
 * ============================================================================
 * R2 HTTP SERVICE CLIENT (backend/utils/r2Helper.js)
 * ============================================================================
 */

const crypto = require("crypto");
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

function getR2ResumeCredentials() {
  const accountId = configService.get("R2_ACCOUNT_ID") || process.env.R2_ACCOUNT_ID;
  const accessKeyId = configService.get("R2_ACCESS_KEY_ID") || process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = configService.get("R2_SECRET_ACCESS_KEY") || process.env.R2_SECRET_ACCESS_KEY;
  const bucket = configService.get("R2_BUCKET_RESUME") || process.env.R2_BUCKET_RESUME || "herbsgreen-storage-resume";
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
  const path = `/${bucket}/${encodedKey}`;
  const contentType = file.mimetype || "application/octet-stream";
  const payloadHash = crypto.createHash("sha256").update(file.buffer).digest("hex");

  const authHeaders = signR2Request({
    method: "PUT",
    host,
    path,
    payloadHash,
    contentType,
    accessKeyId,
    secretAccessKey,
  });

  const response = await fetch(`https://${host}${path}`, {
    method: "PUT",
    headers: {
      ...authHeaders,
      "Content-Type": contentType,
      "Content-Length": String(file.buffer.length),
    },
    body: file.buffer,
    signal: AbortSignal.timeout(60000),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`R2 resume upload failed (HTTP ${response.status}): ${errText || response.statusText}`);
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
  const path = `/${bucket}/${encodedKey}`;
  const payloadHash = crypto.createHash("sha256").update("").digest("hex");

  const authHeaders = signR2Request({
    method: "GET",
    host,
    path,
    payloadHash,
    contentType: null,
    accessKeyId,
    secretAccessKey,
  });

  const response = await fetch(`https://${host}${path}`, {
    method: "GET",
    headers: authHeaders,
    signal: AbortSignal.timeout(30000),
  });

  if (response.status === 404) {
    const err = new Error("Resume not found in R2 bucket.");
    err.statusCode = 404;
    throw err;
  }

  if (!response.ok) {
    throw new Error(`R2 resume stream failed: HTTP ${response.status}`);
  }

  return {
    stream: response.body,
    contentType: response.headers.get("content-type") || "application/pdf",
    contentLength: response.headers.get("content-length") ? Number(response.headers.get("content-length")) : null,
    fileName: cleanKey.split("/").pop() || "resume.pdf",
  };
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
