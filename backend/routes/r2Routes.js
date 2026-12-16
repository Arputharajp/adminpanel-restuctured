/**
 * ============================================================================
 * CLOUDFLARE R2 BUCKET MANAGEMENT ROUTES (backend/routes/r2Routes.js)
 * ============================================================================
 *
 * Endpoints:
 *   - GET    /api/r2/buckets - List all configured R2 buckets
 *   - GET    /api/r2/files   - List uploaded files in a bucket (?bucket=...)
 *   - POST   /api/r2/upload  - Upload up to 10 images to a selected R2 bucket
 *   - DELETE /api/r2/file    - Delete a file from a selected R2 bucket
 * ============================================================================
 */

const express = require("express");
const multer = require("multer");
const authMiddleware = require("../middleware/authMiddleware");
const { notifyAdmins } = require("../utils/notificationHelper");
const {
    listAccountPublicBuckets,
    listAllAccountBuckets,
    listObjectsInR2Bucket,
    uploadFileToBucket,
    deleteFileFromBucket,
    streamObjectFromBucket,
} = require("../utils/r2Helper");

const router = express.Router();

const ALLOWED_R2_MIMES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "video/mp4",
    "application/pdf",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
]);

const ALLOWED_R2_EXT_REGEX = /\.(jpg|jpeg|png|mp4|pdf|xls|xlsx|doc|docx|ppt|pptx)$/i;

const multiFileMulter = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 10 },
    fileFilter: (_req, file, cb) => {
        const mime = String(file.mimetype || "").toLowerCase();
        if (ALLOWED_R2_MIMES.has(mime) || ALLOWED_R2_EXT_REGEX.test(file.originalname || "")) {
            cb(null, true);
        } else {
            cb(new Error("Only JPEG, PNG, MP4, PDF, Excel, Word, and PowerPoint files are allowed."));
        }
    },
});

const uploadUpTo10Files = (req, res, next) => {
    multiFileMulter.array("files", 10)(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({ success: false, message: "Each file must be 10 MB or smaller." });
            }
            if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
                return res.status(400).json({ success: false, message: "You can upload up to 10 files at a time." });
            }
            return res.status(400).json({ success: false, message: err.message });
        } else if (err) {
            return res.status(400).json({ success: false, message: err.message || "Invalid file." });
        }
        next();
    });
};

// Summary for R2 Management Page (All buckets on R2 account: No of buckets, bucket type, storage size, item count)
router.get("/summary", authMiddleware, async (_req, res) => {
    try {
        const buckets = await listAllAccountBuckets();
        const data = await Promise.all(
            buckets.map(async (b) => {
                try {
                    const files = await listObjectsInR2Bucket(b.bucket, "", 1000);
                    const totalSizeBytes = files.reduce((sum, f) => sum + (Number(f.size) || 0), 0);
                    return {
                        id: b.id || b.bucket,
                        bucket: b.bucket,
                        label: b.label || b.bucket,
                        bucketType: b.isPrivate ? "Private" : "Public",
                        isPrivate: Boolean(b.isPrivate),
                        itemCount: files.length,
                        totalSizeBytes,
                    };
                } catch (err) {
                    console.error(`R2 summary error for bucket ${b.bucket}:`, err.message);
                    return {
                        id: b.id || b.bucket,
                        bucket: b.bucket,
                        label: b.label || b.bucket,
                        bucketType: b.isPrivate ? "Private" : "Public",
                        isPrivate: Boolean(b.isPrivate),
                        itemCount: 0,
                        totalSizeBytes: 0,
                    };
                }
            })
        );

        const totalItems = data.reduce((sum, b) => sum + b.itemCount, 0);
        const totalStorageBytes = data.reduce((sum, b) => sum + b.totalSizeBytes, 0);
        const publicCount = data.filter((b) => !b.isPrivate).length;
        const privateCount = data.filter((b) => b.isPrivate).length;
        const bucketTypeSummary = privateCount > 0 && publicCount > 0
            ? `${publicCount} Public / ${privateCount} Private`
            : privateCount > 0
                ? "Private"
                : "Public";

        return res.json({
            success: true,
            summary: {
                noOfBuckets: data.length,
                bucketType: bucketTypeSummary,
                totalItems,
                totalStorageBytes,
            },
            data,
        });
    } catch (error) {
        console.error("R2 summary error:", error.message);
        return res.status(500).json({ success: false, message: error.message || "Failed to load R2 management summary." });
    }
});

// List all public R2 buckets on the account
router.get("/buckets", authMiddleware, async (_req, res) => {
    try {
        const allBuckets = await listAccountPublicBuckets();
        const buckets = allBuckets.map(({ id, label, bucket, publicUrl, isPrivate, folder }) => ({
            id,
            label,
            bucket,
            publicUrl,
            isPrivate,
            folder,
        }));
        return res.json({ success: true, data: buckets });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message || "Failed to load R2 buckets." });
    }
});

// List files in selected R2 bucket (or all public buckets)
router.get("/files", authMiddleware, async (req, res) => {
    try {
        const bucket = String(req.query?.bucket || "").trim();
        const prefix = String(req.query?.prefix || "").trim();
        const buckets = await listAccountPublicBuckets();

        if (!bucket || bucket === "all") {
            const results = await Promise.all(
                buckets.map(async (b) => {
                    try {
                        return await listObjectsInR2Bucket(b.bucket, prefix);
                    } catch (err) {
                        console.error(`R2 list error for bucket ${b.bucket}:`, err.message);
                        return [];
                    }
                })
            );
            const allFiles = results.flat().sort((a, b) => new Date(b.lastModified || 0) - new Date(a.lastModified || 0));
            return res.json({ success: true, data: allFiles });
        }

        const isPublicBucket = buckets.some((b) => b.bucket === bucket);
        if (!isPublicBucket) {
            return res.status(403).json({ success: false, message: "Only public R2 buckets are accessible here." });
        }

        const files = await listObjectsInR2Bucket(bucket, prefix);
        return res.json({ success: true, bucket, data: files });
    } catch (error) {
        console.error("R2 list files error:", error.message);
        return res.status(500).json({ success: false, message: error.message || "Failed to list R2 bucket files." });
    }
});

// Upload up to 10 files to selected R2 bucket
router.post("/upload", authMiddleware, uploadUpTo10Files, async (req, res) => {
    try {
        const files = req.files || [];
        if (!files.length) {
            return res.status(400).json({ success: false, message: "Please select at least one image." });
        }
        if (files.length > 10) {
            return res.status(400).json({ success: false, message: "Maximum 10 images allowed per upload." });
        }

        const bucket = String(req.body?.bucket || req.query?.bucket || "").trim();
        if (!bucket) {
            return res.status(400).json({ success: false, message: "R2 bucket is required." });
        }
        const publicBuckets = await listAccountPublicBuckets();
        const isPublicBucket = publicBuckets.some((b) => b.bucket === bucket);
        if (!isPublicBucket) {
            return res.status(403).json({ success: false, message: "Only public R2 buckets are accessible here." });
        }

        const uploaded = [];
        for (const file of files) {
            const result = await uploadFileToBucket(file, bucket);
            uploaded.push(result);
        }

        const actorName = req.user?.name || req.user?.email || "User";
        await notifyAdmins({
            title: "R2 Images Uploaded",
            body: `${actorName} uploaded ${uploaded.length} image(s) to R2 bucket "${bucket}".`,
            type: "system",
            severity: "info",
            link: `/r2-buckets?bucket=${encodeURIComponent(bucket)}`,
        });

        return res.status(201).json({
            success: true,
            count: uploaded.length,
            data: uploaded,
            message: `${uploaded.length} image(s) uploaded to ${bucket}.`,
        });
    } catch (error) {
        console.error("R2 multi-image upload error:", error.message);
        return res.status(500).json({ success: false, message: error.message || "Failed to upload images to R2." });
    }
});

// Delete a file from selected R2 bucket
router.delete("/file", authMiddleware, async (req, res) => {
    try {
        const bucket = String(req.body?.bucket || req.query?.bucket || "").trim();
        const key = String(req.body?.key || req.query?.key || "").trim();
        if (!bucket || !key) {
            return res.status(400).json({ success: false, message: "Bucket and file key are required." });
        }
        const publicBuckets = await listAccountPublicBuckets();
        const isPublicBucket = publicBuckets.some((b) => b.bucket === bucket);
        if (!isPublicBucket) {
            return res.status(403).json({ success: false, message: "Only public R2 buckets are accessible here." });
        }

        const result = await deleteFileFromBucket(bucket, key);

        const actorName = req.user?.name || req.user?.email || "User";
        await notifyAdmins({
            title: "R2 File Deleted",
            body: `${actorName} deleted "${key}" from R2 bucket "${bucket}".`,
            type: "system",
            severity: "warning",
            link: `/r2-buckets?bucket=${encodeURIComponent(bucket)}`,
        });

        return res.json({ success: true, ...result, message: "File deleted from R2." });
    } catch (error) {
        console.error("R2 delete file error:", error.message);
        return res.status(500).json({ success: false, message: error.message || "Failed to delete file from R2." });
    }
});

// Stream a file from a public R2 bucket (used when bucket has no custom public domain configured)
router.get("/view", async (req, res) => {
    try {
        const bucket = String(req.query?.bucket || "").trim();
        const key = String(req.query?.key || "").trim();
        if (!bucket || !key) {
            return res.status(400).json({ success: false, message: "Bucket and key are required." });
        }

        const publicBuckets = await listAccountPublicBuckets();
        const isPublicBucket = publicBuckets.some((b) => b.bucket === bucket);
        if (!isPublicBucket) {
            return res.status(403).json({ success: false, message: "Only public R2 buckets are accessible here." });
        }

        const { stream, contentType, contentLength, fileName } = await streamObjectFromBucket(bucket, key);
        res.setHeader("Content-Type", contentType);
        res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(fileName)}"`);
        if (contentLength) res.setHeader("Content-Length", String(contentLength));
        res.setHeader("Cache-Control", "public, max-age=3600");
        return stream.pipe(res);
    } catch (error) {
        const status = error.response?.status === 404 ? 404 : 500;
        return res.status(status).json({
            success: false,
            message: status === 404 ? "File not found in R2 bucket." : (error.message || "Failed to stream R2 file."),
        });
    }
});

module.exports = router;
