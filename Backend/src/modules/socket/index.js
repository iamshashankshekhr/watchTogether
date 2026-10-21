import { Server } from "socket.io";
import { socketMiddleware } from "./socket.middleware.js";
import { registerVideoHandler } from "./video.socket.js";
import { registerChatHandler } from "./chat.socket.js";
import { registerMusicHandler, getRoomMusicState, getCalculatedPlayback, cleanupRoomMusicState } from "./music.socket.js";
import roomModel from "../room/room.model.js";

let io = null;

/**
 * Initializes the Socket.io server and registers all event handlers
 * @param {import("http").Server} server - The HTTP server instance
 * @returns {Server} - The initialized Socket.io server instance
 */
export function initializeSocket(server) {
  const defaultOrigins = ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175'];
  const clientOrigins = process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map(url => url.trim()) : [];
  const allowedOrigins = [...defaultOrigins, ...clientOrigins];

  // 1. Create a new Socket.io instance attached to the HTTP server
  io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes('*') || !process.env.CLIENT_URL) {
          callback(null, true);
        } else {
          callback(new Error(`Socket CORS Error: Origin ${origin} not allowed`));
        }
      },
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

      // 1. Immediately send current room playback & queue state to the joining user
      const currentPlayback = getCalculatedPlayback(roomCode);
      if (currentPlayback) {
        socket.emit("music:initial_state", currentPlayback);
      }

      // 2. Broadcast to other room members that a new user joined
      socket.to(roomCode).emit("room:user_joined", {
        user: socket.user,
        socketId: socket.id
      });

      // 3. Request live accurate sync from existing active members (e.g. host)
      socket.to(roomCode).emit("room:request_state_sync", {
        targetSocketId: socket.id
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

    // Handle host updating playback permissions (everyone vs admins)
    socket.on("room:set_permission", ({ roomCode, permission }) => {
      if (!roomCode || !permission) return;
      const state = getRoomMusicState(roomCode);
      if (state) state.permission = permission;
      socket.to(roomCode).emit("room:permission_changed", { permission });
    });

    // Register video synchronization event handlers
    registerVideoHandler(io, socket);

    // Register chat event handlers
    registerChatHandler(io, socket);

    // Register music synchronization event handlers
    registerMusicHandler(io, socket);

    // Handle user disconnection (network loss, closed tab, etc.)
    socket.on("disconnect", async () => {
      console.log(`Socket disconnected: ${socket.id}`);

      if (socket.currentRoom) {
        const roomCode = socket.currentRoom;
        const userId = socket.user?.id;

        socket.to(roomCode).emit("room:user_left", {
          userId,
          socketId: socket.id
        });

        if (userId) {
          try {
            // Remove user from room member list
            const updatedRoom = await roomModel.findOneAndUpdate(
              { roomCode, isActive: true },
              { $pull: { member: userId } },
              { new: true }
            );

            // If no members are left in the room, delete from database!
            if (updatedRoom && (!updatedRoom.member || updatedRoom.member.length === 0)) {
              await roomModel.findByIdAndDelete(updatedRoom._id);
              cleanupRoomMusicState(roomCode);
              console.log(`Room ${roomCode} deleted from database (all members disconnected).`);
            } else if (updatedRoom && updatedRoom.host.toString() === userId.toString()) {
              // If host left, reassign host to the next remaining member
              updatedRoom.host = updatedRoom.member[0];
              await updatedRoom.save();
            }
          } catch (err) {
            console.error("Error cleaning up room on socket disconnect:", err);
          }
        }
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
