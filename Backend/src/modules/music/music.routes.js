import express from "express";
import { searchMusic } from "./music.controller.js";

const musicRouter = express.Router();

// Route: GET /api/music/search?q=kesariya
musicRouter.get("/search", searchMusic);

export default musicRouter;
