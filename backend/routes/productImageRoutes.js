/**
 * ============================================================================
 * PRODUCT IMAGE / MEDIA UPLOAD ROUTES (backend/routes/productImageRoutes.js)
 * ============================================================================
 * 
 * Endpoints:
 *   - POST /api/product-images - Upload product image/video to Cloudflare R2
 * 
 * Guard:
 *   - Requires authMiddleware
 * ============================================================================
 */

const express = require("express");
const authMiddleware = require("../middleware/authMiddleware");
const { r2UploadMiddleware } = require("../middleware/uploadMiddleware");
const { uploadToR2 } = require("../utils/r2Helper");

const router = express.Router();

// Upload product media endpoint
router.post("/", authMiddleware, r2UploadMiddleware, async (req, res) => {
    try {
        const file = req.files?.[0] || req.file;
        if (!file) {
            return res.status(400).json({ success: false, message: "Image or video file is required." });
        }

        const location = req.body.location || req.body.folder || req.query.location || req.query.folder || "Product";
        const customFileName = req.body.fileName || req.body.filename || req.query.fileName || req.query.filename || file.originalname;
        const rawCompress = req.body.compress !== undefined ? req.body.compress : req.query.compress;
        const shouldCompress = rawCompress === undefined ? true : (rawCompress === "true" || rawCompress === true || rawCompress === "1");

        const result = await uploadToR2(file, location, customFileName, shouldCompress);
        return res.status(201).json({ success: true, ...result });
    } catch (error) {
        console.error("R2 product image upload failed:", error);
        return res.status(500).json({
            success: false,
            message: error.message || "Image upload to Cloudflare R2 failed."
        });
    }
});

module.exports = router;
