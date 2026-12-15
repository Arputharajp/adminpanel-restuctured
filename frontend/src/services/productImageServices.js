import axios from "axios";
import { JWT_HOST_API } from "../config";
import { getAuthHeaders } from "./authService";

const API_BASE_URL = JWT_HOST_API;

function dataUrlToFile(dataUrl, filename) {
  const [header, data] = dataUrl.split(",");
  const mime = header.match(/data:(.*?);base64/)?.[1] || "image/jpeg";
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new File([bytes], filename, { type: mime });
}

async function asFile(image, fallbackName = "upload.png") {
  // Extract original uploaded file name if available
  const uploadedName =
    image?.file?.name ||
    (image instanceof File ? image.name : "") ||
    (typeof image?.name === "string" ? image.name : "") ||
    fallbackName;

  // If cropped or edited dataUrl is present, prefer dataUrl but KEEP original uploaded file name
  if (image?.dataUrl && typeof image.dataUrl === "string" && image.dataUrl.startsWith("data:")) {
    return dataUrlToFile(image.dataUrl, uploadedName);
  }
  if (image?.file instanceof File) return image.file;
  if (image instanceof File) return image;
  const value = image?.preview || image;
  if (typeof value !== "string") throw new Error("Selected file/image is invalid.");
  if (value.startsWith("data:")) return dataUrlToFile(value, uploadedName);
  if (value.startsWith("blob:")) {
    const response = await axios.get(value, { responseType: "blob" });
    const blob = response.data;
    return new File([blob], uploadedName, { type: blob.type || "image/png" });
  }
  if (/^https?:\/\//i.test(value)) return null;
  throw new Error("File format is not supported.");
}

function resolveUploadTarget(location = "Product") {
  const loc = String(location || "Product").toLowerCase().trim();
  if (loc.includes("voucher")) {
    return { url: `${API_BASE_URL}vouchers/upload-document`, fieldName: "file" };
  }
  if (loc.includes("company") || loc.includes("logo")) {
    return { url: `${API_BASE_URL}companies/upload-logo`, fieldName: "logo" };
  }
  if (loc.includes("website")) {
    return { url: `${API_BASE_URL}websites/upload-logo`, fieldName: "file" };
  }
  if (loc.includes("resume")) {
    return { url: `${API_BASE_URL}candidates/upload-resume`, fieldName: "resume" };
  }
  if (loc === "docs" || loc === "doc" || loc === "pdf" || loc.includes("spec")) {
    return { url: `${API_BASE_URL}items/upload-document`, fieldName: "file" };
  }
  if (loc.includes("product") || loc.includes("gallery") || loc.includes("video")) {
    return { url: `${API_BASE_URL}items/upload-image`, fieldName: "file" };
  }
  return { url: `${API_BASE_URL}upload`, fieldName: "file" };
}

/**
 * Single unified upload function to Cloudflare R2 for ANY location/folder.
 * Gets target location/folder as a parameter (e.g. "Product", "Company", "Vouchers", etc.)
 *
 * @param {File|Blob|string|Object} fileOrImage - File, Blob, DataURL, or existing URL
 * @param {string|Object} [locationOrOptions="Product"] - Target location/folder ("Product", "Company", etc.)
 * @param {string} [fallbackName] - File name fallback
 * @returns {Promise<string|null>} Cloudflare R2 public URL
 */
export async function uploadToR2IfNeeded(fileOrImage, locationOrOptions = "Product", fallbackName, compress = true) {
  if (!fileOrImage) return null;

  let location = "Product";
  let defaultName = "upload.png";
  let shouldCompress = compress;

  if (typeof locationOrOptions === "string") {
    location = locationOrOptions;
  } else if (locationOrOptions && typeof locationOrOptions === "object") {
    location = locationOrOptions.location || locationOrOptions.folder || "Product";
    defaultName = locationOrOptions.fallbackName || defaultName;
    if (locationOrOptions.compress !== undefined) {
      shouldCompress = locationOrOptions.compress;
    }
  }

  // If passed directly a bare HTTP or /api/ URL string without any File object, return it as-is
  if (typeof fileOrImage === "string" && (/^https?:\/\//i.test(fileOrImage) || fileOrImage.startsWith("/api/"))) {
    return fileOrImage;
  }

  // Only bypass upload if it is strictly NOT a new upload and is already an existing HTTP or /api/ link
  const isNew =
    Boolean(fileOrImage?.isNewUpload) ||
    fileOrImage instanceof File ||
    fileOrImage?.file instanceof File ||
    (typeof fileOrImage?.preview === "string" && fileOrImage.preview.startsWith("blob:")) ||
    (typeof fileOrImage?.dataUrl === "string" && fileOrImage.dataUrl.startsWith("data:"));

  if (!isNew && typeof fileOrImage?.preview === "string" && (/^https?:\/\//i.test(fileOrImage.preview) || fileOrImage.preview.startsWith("/api/"))) {
    return fileOrImage.preview;
  }

  // Prioritize the actual uploaded file name
  const uploadedName =
    fileOrImage?.file?.name ||
    (fileOrImage instanceof File ? fileOrImage.name : "") ||
    (typeof fileOrImage?.name === "string" ? fileOrImage.name : "") ||
    fallbackName ||
    defaultName ||
    `${location.toLowerCase()}-file.png`;

  const file = await asFile(fileOrImage, uploadedName);
  if (!file) return null;

  const finalFileName = file.name || uploadedName;

  const target = resolveUploadTarget(location);
  const body = new FormData();
  body.append(target.fieldName, file, finalFileName);
  body.append("location", location);
  body.append("fileName", finalFileName);
  body.append("compress", String(shouldCompress !== false));

  const response = await axios.post(
    `${target.url}?location=${encodeURIComponent(location)}&compress=${shouldCompress !== false}`,
    body,
    {
      headers: getAuthHeaders(),
      timeout: 60000,
    }
  );

  if (!response.data?.success || !response.data?.url) {
    throw new Error(response.data?.message || `Cloudflare R2 upload to ${location} failed.`);
  }

  return response.data.url;
}

// Clean aliases mapping to the same single unified function
export const uploadProductImageIfNeeded = (image, fallbackName = "product-image.jpg", compress = true) =>
  uploadToR2IfNeeded(image, "Product", fallbackName, compress);

export const uploadCompanyLogoIfNeeded = (image, fallbackName = "company-logo.png", compress = true) =>
  uploadToR2IfNeeded(image, "Company", fallbackName, compress);

export const uploadDocumentIfNeeded = (file, fallbackName = "document.pdf", compress = true) =>
  uploadToR2IfNeeded(file, "Docs", fallbackName, compress);

export const uploadVoucherDocumentIfNeeded = (file, fallbackName = "voucher-document.pdf", compress = true) =>
  uploadToR2IfNeeded(file, "Voucher", fallbackName, compress);

export default uploadToR2IfNeeded;
