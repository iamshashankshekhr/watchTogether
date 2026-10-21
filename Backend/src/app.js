import express from "express";
import cookieParser from "cookie-parser";
import authRouter from "./modules/auth/auth.routes.js";
import roomRouter from "./modules/room/room.routes.js";
import musicRouter from "./modules/music/music.routes.js";
import cors from "cors"
const app = express();


const corsOptions = {
    // Allow requests from frontend localhost ports
    origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'], 
    
    // HTTP methods allowed when accessing the resource
    methods: ['GET', 'POST', 'PUT', 'DELETE'], 
    
    // Custom headers allowed in the request
    allowedHeaders: ['Content-Type', 'Authorization'], 
    
    // Set to true if your frontend needs to send cookies/sessions
    credentials: true, 
    
    // Provides a status code for successful OPTIONS preflight requests
    optionsSuccessStatus: 200 
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(cookieParser());
app.get('/' , (req , res)=>{
    res.send({message : "The Backend is alive 1.0.0"})
})
app.get('/api/ping', (req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
})
app.use("/api/auth", authRouter);
app.use("/api/rooms", roomRouter);
app.use("/api/music", musicRouter);

export default app;