import { parseCookie } from "cookie";
import jwt from "jsonwebtoken";
import userModel from "../auth/auth.model.js";

export async function socketMiddleware(socket, next) {
    try {
        const rawCookie = socket.handshake.headers.cookie;
        let token = null;

        // 1. Extract token from browser cookies (if available)
        if (rawCookie) {
            const parsedCookies = parseCookie(rawCookie);
            token = parsedCookies?.token;
        }

        // 2. Fallback: also check handshake auth
        if (!token && socket.handshake.auth?.token) {
            token = socket.handshake.auth.token;
        }

        // Reject if no token was found
        if (!token) {
            return next(new Error("Authentication error: No token provided"));
        }

        // 3. Verify JWT token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (!decoded?.id) {
            return next(new Error("Authentication error: Invalid token payload"));
        }

        // 4. Fetch user details so socket events know the user's name & avatar
        const user = await userModel.findById(decoded.id).select("name email avatar isGuest");
        if (!user) {
            return next(new Error("Authentication error: User not found"));
        }

        socket.user = {
            id: user._id.toString(),
            name: user.name,
            email: user.email,
            avatar: user.avatar,
            isGuest: user.isGuest
        };

        next();
    } catch (error) {
        return next(new Error("Authentication error: Invalid or expired token"));
    }
}