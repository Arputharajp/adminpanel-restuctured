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

import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { r2UploadMiddleware } from "../middleware/uploadMiddleware.js";
import { uploadToR2 } from "../utils/r2Helper.js";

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

export default router;
