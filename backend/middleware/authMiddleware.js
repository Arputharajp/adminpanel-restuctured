/**
 * ============================================================================
 * JWT AUTHENTICATION GUARD MIDDLEWARE
 * ============================================================================
 * 
 * Verifies Authorization header bearer token:
 *   - Extracts token from `Authorization: Bearer <token>`
 *   - Verifies signature using process.env.JWT_SECRET
 *   - Attaches decoded user payload ({ id, email, role }) to req.user
 *   - Blocks unauthenticated access with HTTP 401 Unauthorized
 * ============================================================================
 */

const jwt = require("jsonwebtoken");
const User = require("../models/User");

const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        // Step 1: Ensure Authorization header is present
        if (!authHeader) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Please login."
            });
        }

        // Step 2: Ensure correct Bearer schema format
        if (!authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Invalid authorization format"
            });
        }

        // Step 3: Extract token string
        const token = authHeader.split(" ")[1];

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Token missing."
            });
        }

        // Step 4: Verify signature and expiration against JWT_SECRET
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Step 5: Verify user still exists and is active in DB
        const dbUser = await User.findByPk(decoded.id, {
            attributes: ["id", "name", "email", "role", "status", "allowed_pages"],
            raw: true
        });
        if (!dbUser || (dbUser.status || "").toLowerCase() !== "active") {
            return res.status(403).json({
                success: false,
                message: "Your account has been deactivated. Please contact the administrator."
            });
        }

        // Step 6: Attach user payload to request object
        req.user = {
            id: dbUser.id,
            name: dbUser.name,
            email: dbUser.email,
            role: dbUser.role
        };

        // Step 7: Proceed to route handler
        next();

    } catch (error) {
        console.error("JWT ERROR:", error.message);

        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
};

/**
 * Enforces admin-only access control.
 * Must be mounted AFTER authMiddleware.
 */
const adminOnly = (req, res, next) => {
    const role = (req.user?.role || "").toLowerCase();
    if (role !== "admin") {
        return res.status(403).json({
            success: false,
            message: "Access forbidden. Administrator privileges required."
        });
    }
    next();
};

authMiddleware.authMiddleware = authMiddleware;
authMiddleware.adminOnly = adminOnly;
module.exports = authMiddleware;
