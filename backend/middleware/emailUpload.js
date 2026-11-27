/**
 * ============================================================================
 * MULTER ATTACHMENT UPLOAD MIDDLEWARE
 * ============================================================================
 * 
 * Configures in-memory file buffering for email attachments:
 *   - Memory storage retains file buffers without writing temp files to disk
 *   - Limits uploads to a maximum of 5 files, 10MB per file
 * ============================================================================
 */

const multer = require("multer");

// Configure in-memory storage buffer
const storage = multer.memoryStorage();

// Configure upload limits
const upload = multer({
    storage,
    limits: {
        files: 5,                   // Maximum 5 attachments allowed per email
        fileSize: 10 * 1024 * 1024, // 10 MB per attachment limit
    },
});

module.exports = upload;
