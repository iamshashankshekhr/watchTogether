import "dotenv/config";
import http from "http"
import app from "./src/app.js";
import connectDB from "./src/config/connectDB.js";
import { initializeSocket } from "./src/modules/socket/index.js"

const PORT = process.env.PORT || 3000;


connectDB();

const server = http.createServer(app);
initializeSocket(server);

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});