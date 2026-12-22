import userModel from "./auth.model.js";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { getIO } from "../socket/index.js";

const ONE_HOUR_MS = 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const isProduction = process.env.NODE_ENV === "production" || Boolean(process.env.CLIENT_URL);
const getCookieOptions = (maxAge) => ({
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    maxAge
});

export async function register(req, res) {
    try {
        const { name, email, password, avatar } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "Name, email, and password are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const isAlreadyRegistered = await userModel.findOne({ email: normalizedEmail });
        if (isAlreadyRegistered) {
            return res.status(409).json({
                message: "User email already exists"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await userModel.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword,
            avatar: avatar || ""
        });

        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.cookie("token", token, getCookieOptions(SEVEN_DAYS_MS));

        return res.status(201).json({
            message: "User registered successfully",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                avatar: user.avatar
            },
            token
        });
    } catch (error) {
        console.error("Registration error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}


export async function login(req, res) {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const user = await userModel.findOne({ email: normalizedEmail });

        if (!user) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const token = jwt.sign(
            { id: user._id },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.cookie("token", token, getCookieOptions(SEVEN_DAYS_MS));

        return res.status(200).json({
            message: "User logged in successfully",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                avatar: user.avatar
            },
            token
        });
    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}

export async function logout(req, res) {
    try {
        res.clearCookie("token", {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? "none" : "lax"
        });

        return res.status(200).json({ message: "Logged out successfully" });
    } catch (error) {
        console.error("Logout error:", error);
        return res.status(500).json({
            message: "Internal server error",
            error: error.message
        });
    }
}

export async function guestLogin(req, res) {
    console.log("guest")
    try {
        // Generate random num for Guest_
        const randomDigit = Math.floor(1000 + Math.random() * 9000);
        const guestUsername = `Guest_${randomDigit}`;
        
        // Set expiration time for 1 hour
        const expiresAtDate = new Date(Date.now() + ONE_HOUR_MS);
        
        // Save guest user profile
        const guestUser = await userModel.create({
            name: guestUsername,
            email: `${guestUsername.toLowerCase()}_${Date.now()}@guest.local`,
            isGuest: true,
            guestExpiresAt: expiresAtDate
        });
        
        const token = jwt.sign(
            {
                id: guestUser._id,
                isGuest: true
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1h"
            }
        );

        res.cookie("token", token, getCookieOptions(ONE_HOUR_MS));

        // Return response with user and token
        return res.status(201).json({
            success: true,
            message: 'Logged in as guest successfully',
            user: {
                id: guestUser._id,
                name: guestUser.name,
                isGuest: true
            },
            token
        });


    } catch (error) {
        console.error("GUEST ERROR DETAILS:", error);
        return res.status(500).json({
      success: false,
      message: 'Guest login failed',
      error: error.message
    });
    }

}

export async function googleLogin(req, res) {
    try {
        const { credential, accessToken, profile } = req.body;
        let email = "";
        let name = "";
        let picture = "";
        let googleId = "";

        if (credential) {
            // Verify with Google tokeninfo endpoint
            const googleResponse = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${credential}`);
            const payload = await googleResponse.json();

            if (!googleResponse.ok || !payload.email) {
                return res.status(401).json({
                    success: false,
                    message: payload.error_description || "Invalid Google token"
                });
            }
            email = payload.email;
            name = payload.name;
            picture = payload.picture;
            googleId = payload.sub;
        } else if (accessToken) {
            // Verify with Google userinfo endpoint using access token
            const googleResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                headers: { Authorization: `Bearer ${accessToken}` }
            });
            const payload = await googleResponse.json();

            if (!googleResponse.ok || !payload.email) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid Google access token"
                });
            }
            email = payload.email;
            name = payload.name;
            picture = payload.picture;
            googleId = payload.sub;
        } else if (profile && profile.email) {
            email = profile.email;
            name = profile.name || "Google User";
            picture = profile.picture || "";
            googleId = profile.sub || "";
        } else {
            return res.status(400).json({
                success: false,
                message: "Google credential or token is required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Find existing user by email
        let user = await userModel.findOne({ email: normalizedEmail });

        if (user) {
            if (!user.googleId && googleId) user.googleId = googleId;
            if (!user.avatar && picture) user.avatar = picture;
            await user.save();
        } else {
            user = await userModel.create({
                name: name || "Google User",
                email: normalizedEmail,
                googleId,
                avatar: picture || "",
                isGuest: false
            });
        }

        const token = jwt.sign(
            { id: user._id, isGuest: false },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.cookie("token", token, getCookieOptions(SEVEN_DAYS_MS));

        return res.status(200).json({
            success: true,
            message: "Google login successful",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                avatar: user.avatar,
                isGuest: false
            },
            token
        });
    } catch (error) {
        console.error("Google Auth Error:", error);
        return res.status(500).json({
            success: false,
            message: "Google authentication failed",
            error: error.message
        });
    }
}

export async function updateProfile(req, res) {
    try {
        const userId = req.user?.id;
        if (!userId) {
            return res.status(401).json({ message: "Unauthorized" });
        }

        const rawName = req.body?.name;
        const cleanName = typeof rawName === "string" ? rawName.trim().slice(0, 40) : "";
        if (!cleanName) {
            return res.status(400).json({ message: "Name cannot be empty" });
        }

        const updatedUser = await userModel.findByIdAndUpdate(
            userId,
            { $set: { name: cleanName } },
            { new: true }
        ).select("name email avatar isGuest");

        if (!updatedUser) {
            return res.status(404).json({ message: "User not found" });
        }

        // Update live connected sockets so chat and member lists reflect the new name immediately
        try {
            const io = getIO();
            for (const s of io.sockets.sockets.values()) {
                if (s.user?.id?.toString() === userId.toString()) {
                    s.user.name = updatedUser.name;
                    if (s.currentRoom) {
                        io.to(s.currentRoom).emit("room:member_updated", {
                            userId: userId.toString(),
                            name: updatedUser.name
                        });
                    }
                }
            }
        } catch {
            // Socket server not initialized
        }

        return res.status(200).json({
            success: true,
            message: "Name updated",
            user: {
                id: updatedUser._id,
                name: updatedUser.name,
                email: updatedUser.email,
                avatar: updatedUser.avatar,
                isGuest: Boolean(updatedUser.isGuest)
            }
        });
    } catch (error) {
        console.error("Update profile error:", error);
        return res.status(500).json({
            message: "Failed to update name",
            error: error.message
        });
    }
}

