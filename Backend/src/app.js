import express from "express";
import cookieParser from "cookie-parser";
import authRouter from "./modules/auth/auth.routes.js";
import roomRouter from "./modules/room/room.routes.js";

const app = express();

app.use(express.json());
app.use(cookieParser());
app.get('/' , (req , res)=>{
    res.send({message : "The Backend is alive 1.0.0"})
})
app.use("/api/auth", authRouter);
app.use("/api/rooms", roomRouter);

export default app;