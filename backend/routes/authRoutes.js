/**
 * ============================================================================
 * AUTHENTICATION ROUTES (backend/routes/authRoutes.js)
 * ============================================================================
 * 
 * Command lines to test auth routes:
 *   - Route syntax check: node -e "import('./backend/routes/authRoutes.js').then(() => console.log('authRoutes OK'))"
 *   - Login test:         curl -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"admin@gmail.in\",\"password\":\"0001\"}"
 *   - Forgot password:    curl -X POST http://localhost:5000/api/auth/forgot-password -H "Content-Type: application/json" -d "{\"email\":\"admin@gmail.in\"}"
 *   - Reset password:     curl -X POST http://localhost:5000/api/auth/reset-password -H "Content-Type: application/json" -d "{\"email\":\"admin@gmail.in\",\"otp\":\"123456\",\"newPassword\":\"newpass\"}"
 *   - Profile get:        curl -H "Authorization: Bearer <TOKEN>" http://localhost:5000/api/auth/profile
 *   - Profile update:     curl -X PUT http://localhost:5000/api/auth/profile -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d "{\"name\":\"Admin\",\"email\":\"admin@gmail.in\"}"
 *   - Change password:    curl -X PUT http://localhost:5000/api/auth/change-password -H "Authorization: Bearer <TOKEN>" -H "Content-Type: application/json" -d "{\"oldPassword\":\"0001\",\"newPassword\":\"newpass\"}"
 * ============================================================================
 */

const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { Op } = require("sequelize");
const User = require("../models/User");
const { sendEmail } = require("../utils/emailHelper");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// In-memory store for OTPs: email -> { otp, expiresAt }
const resetOtpStore = new Map();

// ----------------------------------------------------------------------------
// PUBLIC ROUTES
// ----------------------------------------------------------------------------

// POST /login: User sign-in
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        // Step 1: Validate incoming required fields
        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        // Step 2: Normalize and sanitize email input
        const cleanEmail = email.trim().toLowerCase();

        // Step 3: Find user by email using Sequelize findOne()
        const user = await User.findOne({
            where: { email: cleanEmail },
            attributes: ["id", "name", "email", "password", "role", "status", "allowed_pages"],
            raw: true
        });

        // Step 4: Verify that user exists in database
        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Step 5: Enforce active status & role-based access control (admin and Accountant only)
        if (user.status && ["blocked", "deactive", "inactive"].includes(String(user.status).toLowerCase())) {
            return res.status(403).json({
                message: "Your account has been deactivated. Please contact the administrator."
            });
        }

        const allowedRoles = ["admin", "accountant"];
        const userRole = (user.role || "").toLowerCase();
        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({
                message: `Access denied for role: ${user.role || "User"}. Only admin and Accountant can access this panel.`
            });
        }

        // Step 6: Verify password (supports bcrypt hash with legacy plaintext fallback)
        let passwordMatch = false;
        if (user.password) {
            if (user.password.startsWith("$2a$") || user.password.startsWith("$2b$") || user.password.startsWith("$2y$")) {
                passwordMatch = await bcrypt.compare(password, user.password);
            } else {
                passwordMatch = password === user.password;
            }
        }

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Step 7: Ensure server JWT configuration secret is present
        if (!process.env.JWT_SECRET) {
            console.error("JWT_SECRET is missing");
            return res.status(500).json({
                message: "JWT configuration is missing"
            });
        }

        // Step 8: Sign and generate JSON Web Token
        const token = jwt.sign(
            {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "4h"
            }
        );

        let parsedAllowedPages = null;
        if (user.allowed_pages) {
            try {
                const p = JSON.parse(user.allowed_pages);
                if (Array.isArray(p)) parsedAllowedPages = p;
            } catch {}
        }

        // Step 9: Return success response with token and sanitized user details
        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                allowed_pages: parsedAllowedPages
            }
        });

    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({
            message: "Internal server error"
        });
    }
});

// POST /forgot-password: Send OTP to email
router.post("/forgot-password", async (req, res) => {
    try {
        const { email } = req.body;

        // Step 1: Validate email parameter
        if (!email || !email.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter your registered email address"
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        // Step 2: Check if user exists using Sequelize findOne()
        const user = await User.findOne({
            where: { email: cleanEmail },
            attributes: ["id", "name", "email"],
            raw: true
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "No account found with this email address"
            });
        }

        // Step 3: Generate a cryptographically secure 6-digit numeric OTP
        const otp = crypto.randomInt(100000, 1000000).toString();

        // Step 4: Store OTP in memory with 10-minute expiry and attempt counter
        resetOtpStore.set(cleanEmail, {
            otp,
            expiresAt: Date.now() + 10 * 60 * 1000, // 10 minutes from now
            attempts: 0
        });

        // Step 5: Dispatch email with verification code
        let emailSent = false;
        try {
            await sendEmail({
                to: cleanEmail,
                subject: "Herbs Green - Password Reset Verification Code",
                text: `Hello ${user.name},\n\nYour 6-digit verification code to reset your password is: ${otp}\n\nThis code will expire in 10 minutes.\n\nIf you did not request this, please ignore this email.`,
                html: `
                    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 14px; background: #ffffff;">
                        <h2 style="color: #047857; margin-top: 0; font-size: 22px;">Herbs Green Organic</h2>
                        <p style="color: #334155; font-size: 15px;">Hello <strong>${user.name}</strong>,</p>
                        <p style="color: #475569; font-size: 14px; line-height: 1.6;">We received a request to reset your admin portal password. Use the verification code below to reset your password:</p>
                        <div style="margin: 26px 0; text-align: center;">
                            <span style="display: inline-block; font-size: 30px; font-weight: 800; letter-spacing: 8px; color: #065f46; background: #ecfdf5; border: 2px dashed #059669; padding: 14px 28px; border-radius: 10px;">${otp}</span>
                        </div>
                        <p style="color: #64748b; font-size: 13px;">This code is valid for <strong>10 minutes</strong>. If you did not request this password reset, please ignore this message.</p>
                        <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
                        <p style="color: #94a3b8; font-size: 11px; margin-bottom: 0;">Herbs Green Admin Panel · Account Security</p>
                    </div>
                `
            });
            emailSent = true;
        } catch (mailError) {
            console.warn("Mail dispatch notice:", mailError.message);
        }

        return res.json({
            success: true,
            message: emailSent
                ? "A verification code has been sent to your email address."
                : "Unable to send verification email. Please check SMTP configuration or try again later.",
            email: cleanEmail,
            devOtp: process.env.NODE_ENV === "development" ? otp : undefined
        });

    } catch (error) {
        console.error("Forgot password error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to process forgot password request"
        });
    }
});

// POST /reset-password: Verify OTP and save new password
router.post("/reset-password", async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;

        // Step 1: Validate input parameters
        if (!email || !otp || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Email, verification code (OTP), and new password are required"
            });
        }

        const cleanEmail = email.trim().toLowerCase();
        const stored = resetOtpStore.get(cleanEmail);

        // Step 2: Verify active reset request exists
        if (!stored) {
            return res.status(400).json({
                success: false,
                message: "No active password reset request found. Please request a new code."
            });
        }

        // Step 3: Check OTP expiration
        if (Date.now() > stored.expiresAt) {
            resetOtpStore.delete(cleanEmail);
            return res.status(400).json({
                success: false,
                message: "Verification code has expired. Please request a new code."
            });
        }

        // Step 4: Verify OTP code match with attempt limit
        if (String(stored.otp).trim() !== String(otp).trim()) {
            stored.attempts = (stored.attempts || 0) + 1;
            if (stored.attempts >= 5) {
                resetOtpStore.delete(cleanEmail);
                return res.status(429).json({
                    success: false,
                    message: "Too many invalid attempts. Please request a new verification code."
                });
            }
            return res.status(400).json({
                success: false,
                message: "Invalid verification code. Please check and try again."
            });
        }

        // Step 5: Check minimum password length
        if (newPassword.length < 4) {
            return res.status(400).json({
                success: false,
                message: "New password must be at least 4 characters long"
            });
        }

        // Step 6: Query user using Sequelize findOne()
        const user = await User.findOne({ where: { email: cleanEmail }, raw: true });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User account not found"
            });
        }

        // Step 7: Hash new password securely with bcrypt
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Step 8: Update user password using Sequelize update()
        await User.update({ password: hashedPassword }, { where: { id: user.id } });

        // Step 9: Invalidate used OTP
        resetOtpStore.delete(cleanEmail);

        return res.json({
            success: true,
            message: "Password reset successfully! You can now login with your new password."
        });

    } catch (error) {
        console.error("Reset password error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to reset password"
        });
    }
});

// ----------------------------------------------------------------------------
// PROTECTED ROUTES (Requires valid Authorization: Bearer <token>)
// ----------------------------------------------------------------------------

// GET /profile: Fetch user profile
router.get("/profile", authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;

        // Step 1: Query user record by primary key using Sequelize findByPk()
        const user = await User.findByPk(userId, {
            attributes: ["id", "name", "email", "role", "status", "allowed_pages", "mobile", "createdDateTime", "updatedDateTime"],
            raw: true
        });

        // Step 2: Handle user not found condition
        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        if (user.allowed_pages && typeof user.allowed_pages === "string") {
            try {
                const p = JSON.parse(user.allowed_pages);
                user.allowed_pages = Array.isArray(p) ? p : null;
            } catch {
                user.allowed_pages = null;
            }
        }

        // Step 3: Return active profile payload
        return res.json({
            success: true,
            user
        });
    } catch (error) {
        console.error("Get profile error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
});

// PUT /profile: Update user profile
router.put("/profile", authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;
        const { name, email, mobile } = req.body;

        // Step 1: Validate required name field
        if (!name || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Name is required"
            });
        }

        // Step 2: Validate required email field
        if (!email || !email.trim()) {
            return res.status(400).json({
                success: false,
                message: "Email is required"
            });
        }

        const cleanEmail = email.trim().toLowerCase();

        // Step 3: Check if target email belongs to another registered user using Sequelize findOne()
        const existing = await User.findOne({
            where: {
                email: cleanEmail,
                id: { [Op.ne]: userId }
            },
            attributes: ["id"],
            raw: true
        });

        if (existing) {
            return res.status(400).json({
                success: false,
                message: "This email is already in use by another account"
            });
        }

        // Step 4: Retrieve current user state using Sequelize findByPk()
        const currentUser = await User.findByPk(userId, { raw: true });

        if (!currentUser) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const updateData = {
            name: name.trim(),
            email: cleanEmail
        };

        if (mobile !== undefined) {
            updateData.mobile = String(mobile || "").trim();
        }

        // Step 5: Commit update to database using Sequelize update()
        await User.update(updateData, { where: { id: userId } });

        // Step 6: Fetch updated record for clean response
        const refreshed = await User.findByPk(userId, {
            attributes: ["id", "name", "email", "role", "status", "mobile", "createdDateTime", "updatedDateTime"],
            raw: true
        });

        return res.json({
            success: true,
            message: "Profile updated successfully",
            user: refreshed
        });

    } catch (error) {
        console.error("Update profile error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
});

// PUT /change-password: Change password with old password verification
router.put("/change-password", authMiddleware, async (req, res) => {
    try {
        const { oldPassword, newPassword } = req.body;
        const userId = req.user.id;

        // Step 1: Validate input parameters
        if (!oldPassword || !newPassword) {
            return res.status(400).json({
                success: false,
                message: "Old password and new password are required"
            });
        }

        if (newPassword.length < 4) {
            return res.status(400).json({
                success: false,
                message: "New password must be at least 4 characters long"
            });
        }

        // Step 2: Retrieve user password using Sequelize findByPk()
        const user = await User.findByPk(userId, {
            attributes: ["id", "password"],
            raw: true
        });

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        // Step 3: Validate old password
        let passwordMatch = false;
        if (user.password) {
            if (
                user.password.startsWith("$2a$") ||
                user.password.startsWith("$2b$") ||
                user.password.startsWith("$2y$")
            ) {
                passwordMatch = await bcrypt.compare(oldPassword, user.password);
            } else {
                passwordMatch = oldPassword === user.password;
            }
        }

        if (!passwordMatch) {
            return res.status(400).json({
                success: false,
                message: "Current password does not match"
            });
        }

        // Step 4: Hash new password securely and persist using Sequelize update()
        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await User.update({ password: hashedPassword }, { where: { id: userId } });

        return res.json({
            success: true,
            message: "Password changed successfully"
        });

    } catch (error) {
        console.error("Change password error:", error);
        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
});

module.exports = router;
