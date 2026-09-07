import { Router } from "express";
import { verifyToken } from "../auth/auth.middleware.js";
import * as roomController from "./room.controller.js";

const roomRouter = Router();



roomRouter.use(verifyToken);

roomRouter.post("/create", roomController.createRoom);
roomRouter.post("/join", roomController.joinRoom);
roomRouter.post("/leave", roomController.leaveRoom);
roomRouter.get("/:roomCode", roomController.getRoomByCode);

export default roomRouter;
