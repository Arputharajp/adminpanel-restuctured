/**
 * ============================================================================
 * R2 HTTP SERVICE CLIENT (backend/utils/r2Helper.js)
 * ============================================================================
 */

const crypto = require("crypto");
const axios = require("axios");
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

  try {
    const response = await axios.post(`${serviceUrl}/r2/upload`, formData, {
      headers,
      timeout: 190000,
      maxBodyLength: Infinity,
      maxContentLength: Infinity,
    });
    return response.data;
  } catch (err) {
    const status = err.response?.status;
    const msg = err.response?.data?.message || err.message;
    throw new Error(status ? (err.response?.data?.message || `R2 microservice error: HTTP ${status}`) : msg);
  }
}

async function uploadDirectBufferToR2(buffer, location = "Product", customFileName = null, mimetype = "image/png", shouldCompress = true) {
  const serviceUrl = getR2ServiceUrl();
  const base64Data = Buffer.isBuffer(buffer) ? buffer.toString("base64") : String(buffer);

  const headers = { "Content-Type": "application/json" };
  if (process.env.R2_INTERNAL_SECRET) headers["x-r2-secret"] = process.env.R2_INTERNAL_SECRET;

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
        timeout: 190000,
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
      }
    );
    return response.data;
  } catch (err) {
    const status = err.response?.status;
    const msg = err.response?.data?.message || err.message;
    throw new Error(status ? (err.response?.data?.message || `R2 microservice error: HTTP ${status}`) : msg);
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
    const status = err.response?.status;
    if (status === 404) {
      const notFoundErr = new Error("Document not found in private bucket.");
      notFoundErr.name = "NoSuchKey";
      throw notFoundErr;
    }
    throw new Error(status ? `R2 microservice stream error: HTTP ${status}` : err.message);
  }
}

async function deleteFromR2(fileUrlOrKey, location = "Product") {
  const serviceUrl = getR2ServiceUrl();
  try {
    const response = await axios.delete(`${serviceUrl}/r2/delete`, {
      headers: { "Content-Type": "application/json" },
      data: { key: fileUrlOrKey, location },
      timeout: 10000,
    });
    return response.data;
  } catch (err) {
    const status = err.response?.status;
    const msg = err.response?.data?.message || err.message;
    throw new Error(status ? (err.response?.data?.message || `R2 microservice delete error: HTTP ${status}`) : msg);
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
  console.log("called");
  if (!file || !file.buffer) {
    throw new Error("Resume file buffer is required for upload.");
  }

  const { accountId, accessKeyId, secretAccessKey, bucket, publicUrl } = getR2ResumeCredentials();
  console.log("bucket : ", bucket);
  var bucketNew = "herbsgreen-storage-private";
  const rawName = String(customFileName || file.originalname || "resume.pdf").trim();
  const safeName = rawName.replace(/[^a-zA-Z0-9._-]+/g, "_");
  const objectKey = `resumes/${Date.now()}_${safeName}`;
  const encodedKey = objectKey.split("/").map(encodeURIComponent).join("/");

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const path = `/${bucketNew}/${encodedKey}`;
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

  try {
    await axios.put(`https://${host}${path}`, file.buffer, {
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
    throw new Error(status ? `R2 resume upload failedddd (HTTP ${status}): ${errText}` : err.message);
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

  try {
    const response = await axios.get(`https://${host}${path}`, {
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
