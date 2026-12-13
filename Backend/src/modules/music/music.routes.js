import express from "express";
import { searchMusic, searchYouTube, resolveYouTubeUrl } from "./music.controller.js";

const musicRouter = express.Router();

// Route: GET /api/music/search?q=kesariya
musicRouter.get("/search", searchMusic);

// Route: GET /api/music/youtube/search?q=blinding+lights
musicRouter.get("/youtube/search", searchYouTube);

// Route: GET /api/music/youtube/resolve?url=https://youtu.be/...
musicRouter.get("/youtube/resolve", resolveYouTubeUrl);

export default musicRouter;
