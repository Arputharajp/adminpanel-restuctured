/**
 * ============================================================================
 * CLOUD MEDIA COMPRESSION PIPELINE (r2-service/services/compression.js)
 * ============================================================================
 * 
 * Standalone media compression pipeline:
 *   1. Images (JPEG, PNG, WebP, AVIF, GIF) -> Sharp with MozJPEG / WebP / Quantization
 *   2. PDFs (Specifications, Documentation) -> PDF-Lib object stream packing
 *   3. Videos (MP4, WebM, MOV)              -> FFmpeg H.264 + AAC + FastStart
 * ============================================================================
 */

import os from "os";
import path from "path";
import fs from "fs/promises";
import { randomUUID } from "crypto";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

let sharpModule = null;
let pdfLibModule = null;
let ffmpegPath = null;

async function getSharp() {
  if (!sharpModule) {
    try {
      const mod = await import("sharp");
      sharpModule = mod.default || mod;
    } catch (err) {
      console.warn("[Media Compression] Sharp unavailable:", err.message);
    }
  }
  return sharpModule;
}

async function getPdfLib() {
  if (!pdfLibModule) {
    try {
      pdfLibModule = await import("pdf-lib");
    } catch (err) {
      console.warn("[Media Compression] pdf-lib unavailable:", err.message);
    }
  }
  return pdfLibModule;
}

async function getFfmpegPath() {
  if (!ffmpegPath) {
    try {
      const mod = await import("ffmpeg-static");
      ffmpegPath = mod.default || mod;
    } catch (err) {
      console.warn("[Media Compression] ffmpeg-static unavailable:", err.message);
    }
  }
  return ffmpegPath;
}

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${units[i]}`;
}

export async function compressImage(buffer, mimetype = "image/jpeg", location = "Product") {
  const sharp = await getSharp();
  if (!sharp || !buffer) return { buffer, mimetype, compressed: false };

  const originalSize = buffer.length;
  const isLogo = String(location || "").toLowerCase().includes("logo") || String(location || "").toLowerCase().includes("company");
  const maxDim = isLogo ? 1000 : 2560;

  try {
    const isAnimated = mimetype === "image/gif" || mimetype === "image/webp";
    let pipeline = sharp(buffer, { animated: isAnimated });
    const metadata = await pipeline.metadata();

    if (metadata.width && metadata.height && (metadata.width > maxDim || metadata.height > maxDim)) {
      pipeline = pipeline.resize({
        width: metadata.width > metadata.height ? maxDim : null,
        height: metadata.height >= metadata.width ? maxDim : null,
        fit: "inside",
        withoutEnlargement: true
      });
    }

    const type = (metadata.format || mimetype.replace("image/", "")).toLowerCase();
    let compressedMimetype = mimetype;

    if (type === "jpeg" || type === "jpg") {
      pipeline = pipeline.jpeg({ quality: 82, mozjpeg: true, progressive: true });
      compressedMimetype = "image/jpeg";
    } else if (type === "png") {
      const usePalette = originalSize > 400 * 1024;
      pipeline = pipeline.png({
        compressionLevel: 8,
        effort: 7,
        palette: usePalette,
        quality: 85
      });
      compressedMimetype = "image/png";
    } else if (type === "webp") {
      pipeline = pipeline.webp({ quality: 82, effort: 4 });
      compressedMimetype = "image/webp";
    } else if (type === "avif") {
      pipeline = pipeline.avif({ quality: 75, effort: 4 });
      compressedMimetype = "image/avif";
    } else if (type === "gif") {
      pipeline = pipeline.gif({ effort: 7 });
      compressedMimetype = "image/gif";
    } else {
      return { buffer, mimetype, compressed: false };
    }

    const compressedBuffer = await pipeline.toBuffer();

    if (compressedBuffer.length < originalSize) {
      const savedBytes = originalSize - compressedBuffer.length;
      const savingsPercent = Number(((savedBytes / originalSize) * 100).toFixed(1));
      return {
        buffer: compressedBuffer,
        mimetype: compressedMimetype,
        compressed: true,
        originalSize,
        compressedSize: compressedBuffer.length,
        savedBytes,
        savingsPercent
      };
    }

    return { buffer, mimetype, compressed: false, originalSize, compressedSize: originalSize };
  } catch (err) {
    console.warn(`[Media Compression] Sharp image compression skipped: ${err.message}`);
    return { buffer, mimetype, compressed: false };
  }
}

export async function compressPdf(buffer) {
  const pdfLib = await getPdfLib();
  if (!pdfLib || !buffer) return { buffer, mimetype: "application/pdf", compressed: false };

  const originalSize = buffer.length;

  try {
    const { PDFDocument } = pdfLib;
    const pdfDoc = await PDFDocument.load(buffer, {
      ignoreEncryption: true,
      updateMetadata: false
    });

    const compressedBytes = await pdfDoc.save({
      useObjectStreams: true,
      addDefaultPage: false
    });

    const compressedBuffer = Buffer.from(compressedBytes);

    if (compressedBuffer.length < originalSize) {
      const savedBytes = originalSize - compressedBuffer.length;
      const savingsPercent = Number(((savedBytes / originalSize) * 100).toFixed(1));
      return {
        buffer: compressedBuffer,
        mimetype: "application/pdf",
        compressed: true,
        originalSize,
        compressedSize: compressedBuffer.length,
        savedBytes,
        savingsPercent
      };
    }

    return { buffer, mimetype: "application/pdf", compressed: false, originalSize, compressedSize: originalSize };
  } catch (err) {
    console.warn(`[Media Compression] PDF compression skipped: ${err.message}`);
    return { buffer, mimetype: "application/pdf", compressed: false };
  }
}

export async function compressVideo(buffer, mimetype = "video/mp4") {
  const ffmpeg = await getFfmpegPath();
  if (!ffmpeg || !buffer) return { buffer, mimetype, compressed: false };

  const originalSize = buffer.length;
  const tmpDir = os.tmpdir();
  const id = randomUUID();
  const ext = mimetype.includes("webm") ? "webm" : mimetype.includes("quicktime") ? "mov" : "mp4";
  const tempIn = path.join(tmpDir, `hg_vid_in_${id}.${ext}`);
  const tempOut = path.join(tmpDir, `hg_vid_out_${id}.mp4`);

  try {
    await fs.writeFile(tempIn, buffer);
    const args = [
      "-i", tempIn,
      "-c:v", "libx264",
      "-crf", "26",
      "-preset", "faster",
      "-vf", "scale='min(1920,iw)':-2",
      "-c:a", "aac",
      "-b:a", "128k",
      "-movflags", "+faststart",
      "-y", tempOut
    ];

    await execFileAsync(ffmpeg, args, { timeout: 180000, maxBuffer: 10 * 1024 * 1024 });
    const compressedBuffer = await fs.readFile(tempOut);

    if (compressedBuffer.length < originalSize) {
      const savedBytes = originalSize - compressedBuffer.length;
      const savingsPercent = Number(((savedBytes / originalSize) * 100).toFixed(1));
      return {
        buffer: compressedBuffer,
        mimetype: "video/mp4",
        compressed: true,
        originalSize,
        compressedSize: compressedBuffer.length,
        savedBytes,
        savingsPercent
      };
    }

    return { buffer, mimetype, compressed: false, originalSize, compressedSize: originalSize };
  } catch (err) {
    console.warn(`[Media Compression] Video compression skipped: ${err.message}`);
    return { buffer, mimetype, compressed: false };
  } finally {
    try { await fs.unlink(tempIn); } catch {}
    try { await fs.unlink(tempOut); } catch {}
  }
}

export async function compressMedia(file, location = "Product") {
  if (!file || !file.buffer) return file;

  const originalSize = file.buffer.length;
  const mimetype = (file.mimetype || "").toLowerCase();
  const filename = (file.originalname || file.name || "").toLowerCase();
  const startTime = Date.now();

  let result = { buffer: file.buffer, mimetype: file.mimetype, compressed: false };

  if (mimetype === "application/pdf" || filename.endsWith(".pdf")) {
    result = await compressPdf(file.buffer);
  } else if (mimetype.startsWith("video/") || /\.(mp4|webm|mov|ogg|mkv|avi)$/i.test(filename)) {
    result = await compressVideo(file.buffer, file.mimetype);
  } else if (mimetype.startsWith("image/") || /\.(jpg|jpeg|png|webp|avif|gif)$/i.test(filename)) {
    result = await compressImage(file.buffer, file.mimetype, location);
  }

  const durationMs = Date.now() - startTime;
  const isCompressed = Boolean(result.compressed);

  if (isCompressed) {
    console.log(
      `[Media Compression] ✓ Compressed "${file.originalname || 'file'}": ` +
      `${formatBytes(result.originalSize)} -> ${formatBytes(result.compressedSize)} ` +
      `(${result.savingsPercent}% saved in ${durationMs}ms)`
    );
  }

  return {
    ...file,
    buffer: result.buffer,
    mimetype: result.mimetype || file.mimetype,
    size: result.buffer.length,
    compressed: isCompressed,
    originalSize: result.originalSize || originalSize,
    compressedSize: result.buffer.length,
    savedBytes: result.savedBytes || 0,
    savingsPercent: result.savingsPercent || 0,
    durationMs
  };
}

export default compressMedia;
