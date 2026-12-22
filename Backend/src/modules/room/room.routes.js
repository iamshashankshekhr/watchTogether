import { Router } from "express";
import { verifyToken } from "../auth/auth.middleware.js";
import * as roomController from "./room.controller.js";

const roomRouter = Router();

roomRouter.use(verifyToken);

roomRouter.post("/create", roomController.createRoom);
roomRouter.get("/my-rooms", roomController.getMyRooms);
roomRouter.post("/join", roomController.joinRoom);
roomRouter.post("/leave", roomController.leaveRoom);
roomRouter.post("/:roomCode/save", roomController.saveRoom);
roomRouter.delete("/:roomCode/save", roomController.unsaveRoom);
roomRouter.patch("/:roomCode", roomController.renameRoom);
roomRouter.delete("/:roomCode", roomController.deleteRoom);
roomRouter.get("/:roomCode", roomController.getRoomByCode);

export default roomRouter;
