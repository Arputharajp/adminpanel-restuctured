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
const {
    listAccountPublicBuckets,
    listObjectsInR2Bucket,
    uploadFileToBucket,
    deleteFileFromBucket,
} = require("../utils/r2Helper");

const router = express.Router();

const multiImageMulter = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 20 * 1024 * 1024, files: 10 },
    fileFilter: (_req, file, cb) => {
        if (
            file.mimetype?.startsWith("image/") ||
            /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(file.originalname)
        ) {
            cb(null, true);
        } else {
            cb(new Error("Only image files are allowed."));
        }
    },
});

const uploadUpTo10Images = (req, res, next) => {
    multiImageMulter.array("files", 10)(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({ success: false, message: "Each image must be 20 MB or smaller." });
            }
            if (err.code === "LIMIT_FILE_COUNT" || err.code === "LIMIT_UNEXPECTED_FILE") {
                return res.status(400).json({ success: false, message: "You can upload up to 10 images at a time." });
            }
            return res.status(400).json({ success: false, message: err.message });
        } else if (err) {
            return res.status(400).json({ success: false, message: err.message || "Invalid image file." });
        }
        next();
    });
};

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

// Upload up to 10 images to selected R2 bucket
router.post("/upload", authMiddleware, uploadUpTo10Images, async (req, res) => {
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
        return res.json({ success: true, ...result, message: "File deleted from R2." });
    } catch (error) {
        console.error("R2 delete file error:", error.message);
        return res.status(500).json({ success: false, message: error.message || "Failed to delete file from R2." });
    }
});

module.exports = router;
