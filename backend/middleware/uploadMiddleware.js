/**
 * ============================================================================
 * UPLOAD MIDDLEWARE (backend/middleware/uploadMiddleware.js)
 * ============================================================================
 * 
 * Centralized Multer file upload middlewares with built-in error handling:
 *   - r2UploadMiddleware: Unified Cloudflare R2 uploads (images, videos, PDFs up to 50MB)
 *   - companyLogoUpload: Company logo single image upload up to 5MB
 * ============================================================================
 */

const multer = require("multer");

const storage = multer.memoryStorage();

// ----------------------------------------------------------------------------
// 1. CLOUDFLARE R2 MEDIA UPLOAD MIDDLEWARE (JPEG, PNG, MP4, PDF, Office up to 10MB)
// ----------------------------------------------------------------------------
const R2_ALLOWED_MIMES = new Set([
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

const r2Multer = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
        const mime = String(file.mimetype || "").toLowerCase();
        if (
            R2_ALLOWED_MIMES.has(mime) ||
            /\.(jpg|jpeg|png|mp4|pdf|xls|xlsx|doc|docx|ppt|pptx)$/i.test(file.originalname || "")
        ) {
            cb(null, true);
        } else {
            cb(new Error("Only JPEG, PNG, MP4, PDF, Excel, Word, and PowerPoint files are allowed."));
        }
    }
});

const r2UploadMiddleware = (req, res, next) => {
    r2Multer.any()(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({ success: false, message: "File exceeds the 10 MB size limit." });
            }
            return res.status(400).json({ success: false, message: err.message });
        } else if (err) {
            return res.status(400).json({ success: false, message: err.message || "Invalid file." });
        }
        next();
    });
};

// ----------------------------------------------------------------------------
// 2. COMPANY LOGO UPLOAD MIDDLEWARE (Single image up to 5MB on 'logo' field)
// ----------------------------------------------------------------------------
const companyLogoMulter = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
        if (file.mimetype?.startsWith("image/") || /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(file.originalname)) {
            cb(null, true);
        } else {
            cb(new Error("Only image files are allowed."));
        }
    }
});

const companyLogoUpload = (req, res, next) => {
    companyLogoMulter.single("logo")(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({ success: false, message: "Logo exceeds the 5 MB size limit." });
            }
            return res.status(400).json({ success: false, message: err.message });
        } else if (err) {
            return res.status(400).json({ success: false, message: err.message || "Invalid file." });
        }
        next();
    });
};

// ----------------------------------------------------------------------------
// 3. CANDIDATE RESUME UPLOAD MIDDLEWARE (PDF, DOC, DOCX, Images up to 15MB)
// ----------------------------------------------------------------------------
const resumeMulter = multer({
    storage,
    limits: { fileSize: 15 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
        if (
            file.mimetype === "application/pdf" ||
            file.mimetype === "application/msword" ||
            file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
            file.mimetype?.startsWith("image/") ||
            /\.(pdf|doc|docx|jpg|jpeg|png|webp)$/i.test(file.originalname)
        ) {
            cb(null, true);
        } else {
            cb(new Error("Only PDF, DOC, DOCX, or image files are allowed for resumes."));
        }
    }
});

const resumeUpload = (req, res, next) => {
    resumeMulter.any()(req, res, (err) => {
        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return res.status(400).json({ success: false, message: "Resume exceeds the 15 MB size limit." });
            }
            return res.status(400).json({ success: false, message: err.message });
        } else if (err) {
            return res.status(400).json({ success: false, message: err.message || "Invalid resume file." });
        }
        next();
    });
};

module.exports = {
    r2UploadMiddleware,
    companyLogoUpload,
    resumeUpload
};