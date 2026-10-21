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

// Pending room cleanup timers for disconnected rooms (Grace Period)
const roomCleanupTimers = new Map();

function scheduleRoomCleanup(roomCode) {
  if (!roomCode) return;
  const code = roomCode.toString().toUpperCase();

  if (roomCleanupTimers.has(code)) {
    clearTimeout(roomCleanupTimers.get(code));
  }

  const timer = setTimeout(async () => {
    try {
      if (!io) return;
      const roomSockets = io.sockets.adapter.rooms.get(code);
      if (!roomSockets || roomSockets.size === 0) {
        console.log(`Grace period expired for Room ${code}. No active members for 60s. Deleting room.`);
        await roomModel.findOneAndDelete({ roomCode: code });
        cleanupRoomMusicState(code);
      }
    } catch (err) {
      console.error("Error during room cleanup after grace period:", err);
    } finally {
      roomCleanupTimers.delete(code);
    }
  }, 60000); // 60s grace period for page refresh, reconnects & network drops

  roomCleanupTimers.set(code, timer);
}

function cancelRoomCleanup(roomCode) {
  if (!roomCode) return;
  const code = roomCode.toString().toUpperCase();
  if (roomCleanupTimers.has(code)) {
    clearTimeout(roomCleanupTimers.get(code));
    roomCleanupTimers.delete(code);
    console.log(`Cancelled room cleanup for Room ${code} (user reconnected).`);
  }
}

  // 3. Handle incoming client socket connections
  io.on("connection", (socket) => {
    console.log(`⚡ Socket connected: ${socket.id} (User: ${socket.user?.id || "Guest"})`);

    // Handle user joining a specific watch room
    socket.on("room:join", ({ roomCode }) => {
      if (!roomCode) return;

      // Cancel any pending room deletion timer since a member joined/reconnected
      cancelRoomCleanup(roomCode);

      // Add this socket to the Socket.io room channel
      socket.join(roomCode);
      socket.currentRoom = roomCode;

      // Re-add user to room members in DB in case of reconnect
      if (socket.user?.id) {
        roomModel.findOneAndUpdate(
          { roomCode, isActive: true },
          { $addToSet: { member: socket.user.id } }
        ).catch((err) => console.error("Error updating member on join:", err));
      }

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

    // Handle user disconnection (network loss, page refresh, closed tab, etc.)
    socket.on("disconnect", async () => {
      console.log(`Socket disconnected: ${socket.id}`);

      if (socket.currentRoom) {
        const roomCode = socket.currentRoom;
        const userId = socket.user?.id;

        socket.to(roomCode).emit("room:user_left", {
          userId,
          socketId: socket.id
        });

        // Check if all sockets in the room are disconnected
        const remainingSockets = io.sockets.adapter.rooms.get(roomCode);
        if (!remainingSockets || remainingSockets.size === 0) {
          // Start 60-second grace period instead of immediately deleting the room
          console.log(`All sockets disconnected from Room ${roomCode}. Starting 60s grace period.`);
          scheduleRoomCleanup(roomCode);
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
