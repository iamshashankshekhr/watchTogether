import { Router } from "express";
import * as authController from "./auth.controller.js";
import { verifyToken } from "./auth.middleware.js";

const authRouter = Router();

authRouter.post("/register", authController.register);
authRouter.post("/login", authController.login);
authRouter.post("/google", authController.googleLogin);
authRouter.post("/guest", authController.guestLogin);
authRouter.patch("/profile", verifyToken, authController.updateProfile);
authRouter.post("/logout", verifyToken, authController.logout);

export default authRouter;
