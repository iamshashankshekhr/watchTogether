import jwt from "jsonwebtoken";

export async function verifyToken(req, res, next) {
    try {
        let token = req.cookies?.token;

        // Fallback to Bearer token in Authorization header (essential for cross-domain Vercel/Render requests)
        if (!token && req.headers.authorization?.startsWith("Bearer ")) {
            token = req.headers.authorization.split(" ")[1];
        }

        if (!token) {
            return res.status(401).json({
                message: "Unauthorized"
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(403).json({
            message: "Invalid token",
            error: error.message
        });
    }
}

export default verifyToken;
