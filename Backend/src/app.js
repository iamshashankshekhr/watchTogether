import express from "express";
import cookieParser from "cookie-parser";
import authRouter from "./modules/auth/auth.routes.js";
import roomRouter from "./modules/room/room.routes.js";
import musicRouter from "./modules/music/music.routes.js";
import cors from "cors"
const app = express();


const defaultOrigins = [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://localhost:5175',
    'https://mehfeel.live',
    'https://www.mehfeel.live',
];
const clientOrigins = process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map(url => url.trim()) : [];
const allowedOrigins = [...defaultOrigins, ...clientOrigins];

const corsOptions = {
    origin: (origin, callback) => {
        // Allow requests with no origin (curl, mobile, postman) or whitelisted origins
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*')) {
            callback(null, true);
        } else {
            callback(new Error(`CORS Error: Origin ${origin} not allowed`));
        }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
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