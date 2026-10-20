import { Router } from "express";
import { register, login, logout } from "../controller/auth.controller.js";
import { verifyToken } from "../middleware/auth.middleware.js";

const authRouter = Router();

authRouter.post("/register", register);
authRouter.post("/login", login);
authRouter.post("/guest", login);
authRouter.post("/logout", verifyToken, logout);

export default authRouter;