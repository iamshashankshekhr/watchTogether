import { Server } from "socket.io";
import { socketMiddleware } from "./socket.middleware.js";
import { registerVideoHandler } from "./video.socket.js";
import { registerChatHandler } from "./chat.socket.js";

let io = null;

/**
 * Initializes the Socket.io server and registers all event handlers
 * @param {import("http").Server} server - The HTTP server instance
 * @returns {Server} - The initialized Socket.io server instance
 */
export function initializeSocket(server) {
  // 1. Create a new Socket.io instance attached to the HTTP server
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || "*",
      methods: ["GET", "POST"],
      credentials: true
    }
  });

  // 2. Attach authentication middleware to verify JWT before establishing connection
  io.use(socketMiddleware);

  // 3. Handle incoming client socket connections
  io.on("connection", (socket) => {
    console.log(`⚡ Socket connected: ${socket.id} (User: ${socket.user?.id || "Guest"})`);

    // Handle user joining a specific watch room
    socket.on("room:join", ({ roomCode }) => {
      if (!roomCode) return;

      // Add this socket to the Socket.io room channel
      socket.join(roomCode);
      socket.currentRoom = roomCode;

      // Broadcast to other room members that a new user joined
      socket.to(roomCode).emit("room:user_joined", {
        user: socket.user,
        socketId: socket.id
      });
    });

    // Handle user explicitly leaving a room
    socket.on("room:leave", ({ roomCode }) => {
      if (!roomCode) return;

      socket.leave(roomCode);
      socket.to(roomCode).emit("room:user_left", {
        userId: socket.user?.id,
        socketId: socket.id
      });
      socket.currentRoom = null;
    });

    // Register video synchronization event handlers
    registerVideoHandler(io, socket);

    // Register chat event handlers
    registerChatHandler(io, socket);

    // Handle user disconnection (network loss, closed tab, etc.)
    socket.on("disconnect", () => {
      console.log(` Socket disconnected: ${socket.id}`);

      if (socket.currentRoom) {
        socket.to(socket.currentRoom).emit("room:user_left", {
          userId: socket.user?.id,
          socketId: socket.id
        });
      }
    });
  });

  return io;
}

/**
 * Returns the active Socket.io instance
 * @returns {Server}
 */
export function getIO() {
  if (!io) {
    throw new Error("Socket.io has not been initialized yet!");
  }
  return io;
}
