/**
 * ============================================================================
 * IN-PROCESS CLOUDFLARE R2 STORAGE HELPER (backend/utils/r2Helper.js)
 * ============================================================================
 * Runs directly inside the backend using AWS4-HMAC-SHA256 signed S3 requests
 * against Cloudflare R2 with credentials and buckets from configService / .env.
 * ============================================================================
 */

const crypto = require("crypto");
const axios = require("axios");
const configService = require("./configHelper");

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

  if (loc === "resume" || loc === "resumes" || loc.includes("resume")) {
    const resumePub = getConfigVal("R2_PUBLIC_URL_RESUME");
    return {
      type: "resume",
      bucket: getConfigVal("R2_BUCKET_RESUME", getConfigVal("R2_BUCKET_DOCS", "herbsgreen-storage-private")),
      publicUrl: (resumePub && !resumePub.includes("r2.dev")) ? resumePub.replace(/\/$/, "") : "/api/candidates/resume/view",
      isPrivate: true,
      folder: "resumes",
      accessKeyId: getConfigVal("R2_ACCESS_KEY_ID_RESUME", getConfigVal("R2_ACCESS_KEY_ID")),
      secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY_RESUME", getConfigVal("R2_SECRET_ACCESS_KEY")),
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
    : cfg.type === "resume"
      ? `${cfg.folder}/${Date.now()}_${sanitized}`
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
    throw new Error(status ? `R2 upload failed (HTTP ${status}): ${errText}` : err.message);
  }

  const resolvedUrl = cfg.isPrivate
    ? (cfg.type === "resume"
      ? (cfg.publicUrl.startsWith("http") ? `${cfg.publicUrl}/${encodedKey}` : `/api/candidates/resume/view?key=${encodeURIComponent(key)}`)
      : (cfg.publicUrl.startsWith("http") ? `${cfg.publicUrl}/${key}` : `/api/docs/view/${key}`))
    : (cfg.publicUrl ? `${cfg.publicUrl}/${key}` : `/api/docs/view/${key}`);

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
  const isResume = /^resumes?\//i.test(cleanKey);
  const isProduct = /^products?\//i.test(cleanKey);
  const isLogo = /^logos?\//i.test(cleanKey);
  const primaryBucket = isVoucher
    ? getConfigVal("R2_BUCKET_VOUCHER", getConfigVal("R2_BUCKET_DOCS", "herbsgreen-storage-private"))
    : isResume
      ? getConfigVal("R2_BUCKET_RESUME", getConfigVal("R2_BUCKET_DOCS", "herbsgreen-storage-private"))
      : isProduct
        ? getConfigVal("R2_BUCKET_PRODUCTS", getConfigVal("R2_BUCKET_NAME", "herbsgreen-storage-products"))
        : isLogo
          ? getConfigVal("R2_BUCKET_LOGOS", getConfigVal("R2_BUCKET_NAME", "herbsgreen-storage"))
          : getConfigVal("R2_BUCKET_DOCS", "herbsgreen-storage-private");

  const primaryKeyId = isVoucher
    ? getConfigVal("R2_ACCESS_KEY_ID_VOUCHER", getConfigVal("R2_ACCESS_KEY_ID"))
    : isResume
      ? getConfigVal("R2_ACCESS_KEY_ID_RESUME", getConfigVal("R2_ACCESS_KEY_ID"))
      : isProduct
        ? getConfigVal("R2_ACCESS_KEY_ID_PRODUCTS", getConfigVal("R2_ACCESS_KEY_ID"))
        : isLogo
          ? getConfigVal("R2_ACCESS_KEY_ID_LOGOS", getConfigVal("R2_ACCESS_KEY_ID"))
          : getConfigVal("R2_ACCESS_KEY_ID_DOCS", getConfigVal("R2_ACCESS_KEY_ID"));

  const primarySecret = isVoucher
    ? getConfigVal("R2_SECRET_ACCESS_KEY_VOUCHER", getConfigVal("R2_SECRET_ACCESS_KEY"))
    : isResume
      ? getConfigVal("R2_SECRET_ACCESS_KEY_RESUME", getConfigVal("R2_SECRET_ACCESS_KEY"))
      : isProduct
        ? getConfigVal("R2_SECRET_ACCESS_KEY_PRODUCTS", getConfigVal("R2_SECRET_ACCESS_KEY"))
        : isLogo
          ? getConfigVal("R2_SECRET_ACCESS_KEY_LOGOS", getConfigVal("R2_SECRET_ACCESS_KEY"))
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

async function uploadToR2(file, location = "Product", customFileName = null) {
  if (!file || !file.buffer) {
    throw new Error("File buffer is required for upload.");
  }
  return directPutToR2(file, location, customFileName);
}

async function uploadDirectBufferToR2(buffer, location = "Product", customFileName = null, mimetype = "image/png") {
  const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(String(buffer), "base64");
  return directPutToR2({ buffer: buf, mimetype, originalname: customFileName || "file.png" }, location, customFileName);
}

async function getDocumentStream(key) {
  const cleanKey = extractDocKey(key);
  if (!cleanKey) {
    throw new Error("Invalid document key provided.");
  }
  return directGetDocumentStream(cleanKey);
}

async function deleteFromR2(fileUrlOrKey, location = "Product") {
  return directDeleteFromR2(fileUrlOrKey, location);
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
const uploadResume = (file, customFileName, shouldCompress = true) => uploadToR2(file, "Resume", customFileName, shouldCompress);

function getR2ResumeCredentials() {
  const accountId = getConfigVal("R2_ACCOUNT_ID");
  const accessKeyId = getConfigVal("R2_ACCESS_KEY_ID_RESUME", getConfigVal("R2_ACCESS_KEY_ID"));
  const secretAccessKey = getConfigVal("R2_SECRET_ACCESS_KEY_RESUME", getConfigVal("R2_SECRET_ACCESS_KEY"));
  const bucket = getConfigVal("R2_BUCKET_RESUME", getConfigVal("R2_BUCKET_DOCS", "herbsgreen-storage-private"));
  const publicUrl = getConfigVal("R2_PUBLIC_URL_RESUME");

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("Cloudflare R2 credentials (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY) are not configured.");
  }
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

function signR2Request({ method, host, path, queryString = "", payloadHash, contentType, accessKeyId, secretAccessKey }) {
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
    queryString,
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

  const cleanPublic = publicUrl && !publicUrl.includes("r2.dev") ? publicUrl.replace(/\/$/, "") : "";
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

function getConfiguredBuckets() {
  const specs = [
    {
      id: "product",
      label: "Product Storage",
      bucket: getConfigVal("R2_BUCKET_PRODUCTS", getConfigVal("R2_BUCKET_NAME", "herbsgreen-storage-products")),
      publicUrl: getConfigVal("R2_PUBLIC_URL_PRODUCTS", getConfigVal("R2_PUBLIC_URL")).replace(/\/$/, ""),
      isPrivate: false,
      folder: "Product",
      accessKeyId: getConfigVal("R2_ACCESS_KEY_ID_PRODUCTS", getConfigVal("R2_ACCESS_KEY_ID")),
      secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY_PRODUCTS", getConfigVal("R2_SECRET_ACCESS_KEY")),
    },
    {
      id: "logo",
      label: "Company Logos",
      bucket: getConfigVal("R2_BUCKET_LOGOS", getConfigVal("R2_BUCKET_NAME", "herbsgreen-storage")),
      publicUrl: getConfigVal("R2_PUBLIC_URL_LOGOS", getConfigVal("R2_PUBLIC_URL")).replace(/\/$/, ""),
      isPrivate: false,
      folder: "Logo",
      accessKeyId: getConfigVal("R2_ACCESS_KEY_ID_LOGOS", getConfigVal("R2_ACCESS_KEY_ID")),
      secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY_LOGOS", getConfigVal("R2_SECRET_ACCESS_KEY")),
    },
    {
      id: "general",
      label: "General Storage",
      bucket: getConfigVal("R2_BUCKET_NAME", "herbsgreen-storage"),
      publicUrl: getConfigVal("R2_PUBLIC_URL").replace(/\/$/, ""),
      isPrivate: false,
      folder: "General",
      accessKeyId: getConfigVal("R2_ACCESS_KEY_ID"),
      secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY"),
    },
  ];

  const byBucket = new Map();
  for (const s of specs) {
    if (!s.bucket || s.isPrivate || String(s.bucket).toLowerCase().includes("private")) continue;
    if (!byBucket.has(s.bucket)) {
      byBucket.set(s.bucket, s);
    }
  }
  return Array.from(byBucket.values());
}

function getPrivateBucketSet() {
  return new Set(
    [
      getConfigVal("R2_BUCKET_VOUCHER"),
      getConfigVal("R2_BUCKET_DOCS"),
      getConfigVal("R2_BUCKET_RESUME"),
      "herbsgreen-storage-private",
    ]
      .filter(Boolean)
      .map((b) => String(b).trim().toLowerCase())
  );
}

async function listAllAccountBuckets() {
  const configured = getConfiguredBuckets();
  const configuredMap = new Map(configured.map((b) => [b.bucket, b]));
  const privateSet = getPrivateBucketSet();

  const accountId = getConfigVal("R2_ACCOUNT_ID");
  const accessKeyId = getConfigVal("R2_ACCESS_KEY_ID");
  const secretAccessKey = getConfigVal("R2_SECRET_ACCESS_KEY");

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return configured;
  }

  try {
    const host = `${accountId}.r2.cloudflarestorage.com`;
    const payloadHash = crypto.createHash("sha256").update("").digest("hex");
    const authHeaders = signR2Request({
      method: "GET",
      host,
      path: "/",
      queryString: "",
      payloadHash,
      contentType: null,
      accessKeyId,
      secretAccessKey,
    });

    const response = await axios.get(`https://${host}/`, {
      headers: authHeaders,
      responseType: "text",
      timeout: 15000,
    });

    const xml = String(response.data || "");
    const names = [];
    const bucketRegex = /<Bucket>[\s\S]*?<Name>([\s\S]*?)<\/Name>[\s\S]*?<\/Bucket>/g;
    let m;
    while ((m = bucketRegex.exec(xml)) !== null) {
      const name = decodeXmlEntities(m[1]).trim();
      if (name) names.push(name);
    }

    if (!names.length) return configured;

    const merged = new Map();
    for (const name of names) {
      const lower = name.toLowerCase();
      const isPrivate = lower.includes("private") || privateSet.has(lower);
      if (configuredMap.has(name) && !isPrivate) {
        merged.set(name, configuredMap.get(name));
      } else {
        const envSuffix = name.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
        const bucketPublicUrl = isPrivate
          ? ""
          : getConfigVal(`R2_PUBLIC_URL_${envSuffix}`, "").replace(/\/$/, "");
        merged.set(name, {
          id: name,
          label: name,
          bucket: name,
          publicUrl: bucketPublicUrl,
          isPrivate,
          folder: isPrivate ? "Docs" : "uploads",
          accessKeyId,
          secretAccessKey,
        });
      }
    }
    return Array.from(merged.values());
  } catch (err) {
    console.warn("R2 ListAllBuckets fallback:", err.message);
    return configured;
  }
}

async function listAccountPublicBuckets() {
  const configured = getConfiguredBuckets();
  const configuredMap = new Map(configured.map((b) => [b.bucket, b]));
  const privateSet = getPrivateBucketSet();

  const accountId = getConfigVal("R2_ACCOUNT_ID");
  const accessKeyId = getConfigVal("R2_ACCESS_KEY_ID");
  const secretAccessKey = getConfigVal("R2_SECRET_ACCESS_KEY");

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return configured;
  }

  try {
    const host = `${accountId}.r2.cloudflarestorage.com`;
    const payloadHash = crypto.createHash("sha256").update("").digest("hex");
    const authHeaders = signR2Request({
      method: "GET",
      host,
      path: "/",
      queryString: "",
      payloadHash,
      contentType: null,
      accessKeyId,
      secretAccessKey,
    });

    const response = await axios.get(`https://${host}/`, {
      headers: authHeaders,
      responseType: "text",
      timeout: 15000,
    });

    const xml = String(response.data || "");
    const names = [];
    const bucketRegex = /<Bucket>[\s\S]*?<Name>([\s\S]*?)<\/Name>[\s\S]*?<\/Bucket>/g;
    let m;
    while ((m = bucketRegex.exec(xml)) !== null) {
      const name = decodeXmlEntities(m[1]).trim();
      if (!name) continue;
      const lower = name.toLowerCase();
      if (
        lower.includes("private") ||
        lower === "herbsgreen-storage" ||
        lower.startsWith("herbsgreen-storage-") ||
        privateSet.has(lower)
      ) {
        continue;
      }
      names.push(name);
    }

    if (!names.length) return [];

    const merged = new Map();
    for (const name of names) {
      if (configuredMap.has(name)) {
        merged.set(name, configuredMap.get(name));
      } else {
        const envSuffix = name.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
        const bucketPublicUrl = getConfigVal(`R2_PUBLIC_URL_${envSuffix}`, "").replace(/\/$/, "");
        merged.set(name, {
          id: name,
          label: name,
          bucket: name,
          publicUrl: bucketPublicUrl,
          isPrivate: false,
          folder: "uploads",
          accessKeyId,
          secretAccessKey,
        });
      }
    }
    return Array.from(merged.values());
  } catch (err) {
    console.warn("R2 ListBuckets fallback to configured buckets:", err.message);
    return configured;
  }
}

function resolveBucketMeta(bucketName) {
  const all = getConfiguredBuckets();
  const match = all.find((b) => b.bucket === bucketName);
  if (match) return match;
  const envSuffix = String(bucketName || "").toUpperCase().replace(/[^A-Z0-9]+/g, "_");
  const bucketPublicUrl = envSuffix ? getConfigVal(`R2_PUBLIC_URL_${envSuffix}`, "").replace(/\/$/, "") : "";
  return {
    id: "custom",
    label: bucketName,
    bucket: bucketName,
    publicUrl: bucketPublicUrl,
    isPrivate: String(bucketName || "").toLowerCase().includes("private"),
    folder: "uploads",
    accessKeyId: getConfigVal("R2_ACCESS_KEY_ID"),
    secretAccessKey: getConfigVal("R2_SECRET_ACCESS_KEY"),
  };
}

function buildObjectUrl(meta, key) {
  const encodedKey = String(key).split("/").map(encodeURIComponent).join("/");
  if (meta.isPrivate) {
    if (/^resumes?\//i.test(key)) {
      return `/api/candidates/resume/view?key=${encodeURIComponent(key)}`;
    }
    return `/api/docs/view/${encodedKey}`;
  }
  if (meta.publicUrl) {
    return `${meta.publicUrl}/${encodedKey}`;
  }
  return `/api/r2/view?bucket=${encodeURIComponent(meta.bucket)}&key=${encodeURIComponent(key)}`;
}

async function streamObjectFromBucket(bucketName, rawKey) {
  const cleanKey = extractDocKey(rawKey);
  if (!cleanKey) throw new Error("File key is required.");
  const accountId = getConfigVal("R2_ACCOUNT_ID");
  const meta = resolveBucketMeta(bucketName);
  if (!accountId || !meta.accessKeyId || !meta.secretAccessKey) {
    throw new Error("Cloudflare R2 credentials are not configured.");
  }

  const encodedKey = cleanKey.split("/").map(encodeURIComponent).join("/");
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const reqPath = `/${meta.bucket}/${encodedKey}`;
  const payloadHash = crypto.createHash("sha256").update("").digest("hex");
  const authHeaders = signR2Request({
    method: "GET",
    host,
    path: reqPath,
    payloadHash,
    contentType: null,
    accessKeyId: meta.accessKeyId,
    secretAccessKey: meta.secretAccessKey,
  });

  const response = await axios.get(`https://${host}${reqPath}`, {
    headers: authHeaders,
    responseType: "stream",
    timeout: 30000,
  });

  return {
    stream: response.data,
    contentType: response.headers["content-type"] || "application/octet-stream",
    contentLength: response.headers["content-length"] ? Number(response.headers["content-length"]) : null,
    fileName: cleanKey.split("/").pop() || "file",
  };
}

function decodeXmlEntities(str = "") {
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}



async function listObjectsInR2Bucket(bucketName, prefix = "", maxKeys = 1000) {
  const accountId = getConfigVal("R2_ACCOUNT_ID");
  const meta = resolveBucketMeta(bucketName);

  if (!accountId || !meta.accessKeyId || !meta.secretAccessKey) {
    throw new Error("Cloudflare R2 credentials are not configured.");
  }

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const reqPath = `/${meta.bucket}`;

  // R2 allows a maximum of 1000 objects per request.
  const pageSize = Math.min(
    1000,
    Math.max(1, Number(maxKeys) || 1000)
  );

  const allItems = [];
  let continuationToken = null;
  const seenTokens = new Set();

  // Encode query values according to AWS Signature V4 requirements.
  const encodeRFC3986 = (value) =>
    encodeURIComponent(value).replace(/[!'()*]/g, (char) =>
      `%${char.charCodeAt(0).toString(16).toUpperCase()}`
    );

  do {
    const queryParams = [
      ["list-type", "2"],
      ["max-keys", String(pageSize)],
    ];

    if (prefix) {
      queryParams.push(["prefix", prefix]);
    }

    if (continuationToken) {
      queryParams.push(["continuation-token", continuationToken]);
    }

    // Sort encoded query parameters for request signing.
    const queryString = queryParams
      .map(([key, value]) => [
        encodeRFC3986(key),
        encodeRFC3986(value),
      ])
      .sort((a, b) =>
        a[0] === b[0]
          ? a[1].localeCompare(b[1])
          : a[0].localeCompare(b[0])
      )
      .map(([key, value]) => `${key}=${value}`)
      .join("&");

    const payloadHash = crypto
      .createHash("sha256")
      .update("")
      .digest("hex");

    const authHeaders = signR2Request({
      method: "GET",
      host,
      path: reqPath,
      queryString,
      payloadHash,
      contentType: null,
      accessKeyId: meta.accessKeyId,
      secretAccessKey: meta.secretAccessKey,
    });

    const response = await axios.get(
      `https://${host}${reqPath}?${queryString}`,
      {
        headers: authHeaders,
        responseType: "text",
        timeout: 60000,
      }
    );

    const xml = String(response.data || "");





// Continue with your existing file extraction code.

    // Extract all file objects from this page.
    const blockRegex = /<Contents>([\s\S]*?)<\/Contents>/g;
    let match;

    while ((match = blockRegex.exec(xml)) !== null) {
      const block = match[1];

      const keyMatch = block.match(/<Key>([\s\S]*?)<\/Key>/);
      const sizeMatch = block.match(/<Size>(\d+)<\/Size>/);
      const dateMatch = block.match(
        /<LastModified>([\s\S]*?)<\/LastModified>/
      );

      const key = keyMatch
        ? decodeXmlEntities(keyMatch[1])
        : "";

      if (!key || key.endsWith("/")) continue;

      allItems.push({
        bucket: meta.bucket,
        isPrivate: meta.isPrivate,
        key,
        fileName: key.split("/").pop() || key,
        size: sizeMatch ? Number(sizeMatch[1]) : 0,
        lastModified: dateMatch
          ? decodeXmlEntities(dateMatch[1])
          : null,
        url: buildObjectUrl(meta, key),
      });
    }

    // Check whether R2 has another page.
    const truncatedMatch = xml.match(
      /<IsTruncated>\s*(true|false)\s*<\/IsTruncated>/i
    );

    const isTruncated =
      truncatedMatch?.[1]?.toLowerCase() === "true";

    if (!isTruncated) {
      continuationToken = null;
      break;
    }

    // Get the continuation token for the next request.
    const tokenMatch = xml.match(
      /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/
    );

    const nextToken = tokenMatch
      ? decodeXmlEntities(tokenMatch[1])
      : "";

    if (!nextToken) {
      throw new Error(
        "R2 returned more files but no continuation token."
      );
    }

    if (seenTokens.has(nextToken)) {
      throw new Error(
        "Repeated R2 continuation token. Stopping pagination."
      );
    }

    seenTokens.add(nextToken);
    continuationToken = nextToken;

  } while (continuationToken);

  // Sort all retrieved files by upload date.
  allItems.sort(
    (a, b) =>
      new Date(b.lastModified || 0) -
      new Date(a.lastModified || 0)
  );


  return allItems;

  
}





async function uploadFileToBucket(file, bucketName) {
  if (!file || !file.buffer) {
    throw new Error("File buffer is required.");
  }
  const accountId = getConfigVal("R2_ACCOUNT_ID");
  const meta = resolveBucketMeta(bucketName);
  if (!accountId || !meta.accessKeyId || !meta.secretAccessKey) {
    throw new Error("Cloudflare R2 credentials are not configured.");
  }

  const contentType = (file.mimetype || "application/octet-stream").toLowerCase();
  const extFromMime = contentType.split("/")[1]?.split(";")[0] || "bin";
  const sanitized = sanitizeFileName(file.originalname, extFromMime);
  const folder = meta.folder || "uploads";
  const key = `${folder}/${new Date().toISOString().slice(0, 10)}/${sanitized}`;

  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const reqPath = `/${meta.bucket}/${encodedKey}`;
  const payloadHash = crypto.createHash("sha256").update(file.buffer).digest("hex");

  const authHeaders = signR2Request({
    method: "PUT",
    host,
    path: reqPath,
    payloadHash,
    contentType,
    accessKeyId: meta.accessKeyId,
    secretAccessKey: meta.secretAccessKey,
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

  return {
    success: true,
    bucket: meta.bucket,
    isPrivate: meta.isPrivate,
    key,
    fileName: sanitized,
    size: file.buffer.length,
    url: buildObjectUrl(meta, key),
    lastModified: new Date().toISOString(),
  };
}

async function deleteFileFromBucket(bucketName, rawKey) {
  const cleanKey = extractDocKey(rawKey);
  if (!cleanKey) throw new Error("File key is required.");
  const accountId = getConfigVal("R2_ACCOUNT_ID");
  const meta = resolveBucketMeta(bucketName);
  if (!accountId || !meta.accessKeyId || !meta.secretAccessKey) {
    throw new Error("Cloudflare R2 credentials are not configured.");
  }

  const encodedKey = cleanKey.split("/").map(encodeURIComponent).join("/");
  const host = `${accountId}.r2.cloudflarestorage.com`;
  const reqPath = `/${meta.bucket}/${encodedKey}`;
  const payloadHash = crypto.createHash("sha256").update("").digest("hex");
  const authHeaders = signR2Request({
    method: "DELETE",
    host,
    path: reqPath,
    payloadHash,
    contentType: null,
    accessKeyId: meta.accessKeyId,
    secretAccessKey: meta.secretAccessKey,
  });

  await axios.delete(`https://${host}${reqPath}`, {
    headers: authHeaders,
    timeout: 15000,
  });

  return { success: true, bucket: meta.bucket, key: cleanKey };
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
uploadToR2.uploadResume = uploadResume;
uploadToR2.uploadResumeToR2 = uploadResumeToR2;
uploadToR2.getResumeStreamFromR2 = getResumeStreamFromR2;
uploadToR2.getConfiguredBuckets = getConfiguredBuckets;
uploadToR2.listAccountPublicBuckets = listAccountPublicBuckets;
uploadToR2.listAllAccountBuckets = listAllAccountBuckets;
uploadToR2.listObjectsInR2Bucket = listObjectsInR2Bucket;
uploadToR2.uploadFileToBucket = uploadFileToBucket;
uploadToR2.deleteFileFromBucket = deleteFileFromBucket;
uploadToR2.streamObjectFromBucket = streamObjectFromBucket;

module.exports = uploadToR2;
