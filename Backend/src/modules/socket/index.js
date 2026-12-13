import { Server } from "socket.io";
import { socketMiddleware } from "./socket.middleware.js";
import { registerVideoHandler } from "./video.socket.js";
import { registerChatHandler } from "./chat.socket.js";
import {
  registerMusicHandler,
  getCalculatedPlayback,
  getRoomMusicState,
  cleanupRoomMusicState,
  hydrateRoomMusicState,
  persistRoomMusicState
} from "./music.socket.js";
import roomModel from "../room/room.model.js";

let io;

// Pending room cleanup timers for disconnected rooms (60s Grace Period)
const roomCleanupTimers = new Map();
const hostOfflineTimers = new Map();

export function cancelRoomCleanup(roomCode) {
  if (!roomCode) return;
  const code = roomCode.toString().trim().toUpperCase();
  if (roomCleanupTimers.has(code)) {
    clearTimeout(roomCleanupTimers.get(code));
    roomCleanupTimers.delete(code);
    console.log(`Cancelled room cleanup for Room ${code} (user reconnected).`);
  }
  if (hostOfflineTimers.has(code)) {
    clearTimeout(hostOfflineTimers.get(code));
    hostOfflineTimers.delete(code);
  }
}

function cancelHostOfflineCleanup(roomCode) {
  if (!roomCode) return;
  const code = roomCode.toString().trim().toUpperCase();
  if (hostOfflineTimers.has(code)) {
    clearTimeout(hostOfflineTimers.get(code));
    hostOfflineTimers.delete(code);
  }
}

function isUserConnectedToRoom(code, userId) {
  if (!io || !userId) return false;
  const roomSockets = io.sockets.adapter.rooms.get(code);
  if (!roomSockets || roomSockets.size === 0) return false;
  for (const socketId of roomSockets) {
    const s = io.sockets.sockets.get(socketId);
    if (s?.user?.id?.toString() === userId.toString()) {
      return true;
    }
  }
  return false;
}

function scheduleRoomCleanup(roomCode) {
  if (!roomCode) return;
  const code = roomCode.toString().trim().toUpperCase();

  if (roomCleanupTimers.has(code)) {
    clearTimeout(roomCleanupTimers.get(code));
  }

  const timer = setTimeout(async () => {
    try {
      if (!io) return;
      const roomSockets = io.sockets.adapter.rooms.get(code);
      if (!roomSockets || roomSockets.size === 0) {
        const room = await roomModel.findOne({ roomCode: code });
        if (room?.isSaved) {
          console.log(`Grace period expired for Saved Room ${code}. Marking offline (keeping saved in host account).`);
          await roomModel.findByIdAndUpdate(room._id, {
            $set: { isActive: false, member: [] }
          });
        } else {
          console.log(`Grace period expired for Room ${code}. No active members for 60s. Deleting room.`);
          await roomModel.findOneAndDelete({ roomCode: code });
        }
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

function scheduleHostOfflineCleanup(roomCode, hostId) {
  if (!roomCode || !hostId) return;
  const code = roomCode.toString().trim().toUpperCase();

  cancelHostOfflineCleanup(code);

  const timer = setTimeout(async () => {
    try {
      if (!io) return;
      if (isUserConnectedToRoom(code, hostId)) return;

      const room = await roomModel.findOne({ roomCode: code });
      if (!room || !room.isSaved) return;

      console.log(`Host disconnected from Saved Room ${code} for 60s. Marking room offline.`);
      await roomModel.findByIdAndUpdate(room._id, {
        $set: { isActive: false, member: [] }
      });

      io.to(code).emit("room:closed", {
        message: "Host went offline. Rejoin when the host opens the room again."
      });
      cleanupRoomMusicState(code);
    } catch (err) {
      console.error("Error during saved room host-offline cleanup:", err);
    } finally {
      hostOfflineTimers.delete(code);
    }
  }, 60000);

  hostOfflineTimers.set(code, timer);
}

/**
 * Initializes the Socket.io server with CORS and authentication middleware
 * @param {import('http').Server} server - The HTTP server instance
 */
export function initializeSocket(server) {
  const defaultOrigins = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    "https://mehfeel.live",
    "https://www.mehfeel.live"
  ];
  const clientOrigins = process.env.CLIENT_URL ? process.env.CLIENT_URL.split(",").map((url) => url.trim()) : [];
  const allowedOrigins = [...defaultOrigins, ...clientOrigins];

  // 1. Create a new Socket.io instance attached to the HTTP server
  io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*") || !process.env.CLIENT_URL) {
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
    socket.on("room:join", async ({ roomCode }) => {
      if (!roomCode) return;
      const code = roomCode.toString().trim().toUpperCase();

      try {
        const room = await roomModel.findOne({ roomCode: code });
        if (!room) {
          socket.emit("room:closed", { message: "Room does not exist." });
          return;
        }

        const isHost = room.host?.toString() === socket.user?.id?.toString();
        if (!room.isActive && !(room.isSaved && isHost)) {
          socket.emit("room:closed", {
            message: "This room is currently offline. Ask the host to open it first."
          });
          return;
        }

        // Cancel pending deletion/offline timers since a member/host joined or reconnected
        cancelRoomCleanup(code);
        if (isHost) {
          cancelHostOfflineCleanup(code);
        }

        socket.join(code);
        socket.currentRoom = code;

        // Re-add user to room members (and activate saved room when host joins)
        if (socket.user?.id) {
          const update = isHost
            ? { $set: { isActive: true }, $addToSet: { member: socket.user.id } }
            : { $addToSet: { member: socket.user.id } };
          await roomModel.findByIdAndUpdate(room._id, update);
        }

        // Hydrate saved tracks from MongoDB if server RAM cache isn't initialized yet
        hydrateRoomMusicState(code, room);

        // 1. Immediately send current room playback & queue state to the joining user
        const currentPlayback = getCalculatedPlayback(code);
        if (currentPlayback) {
          socket.emit("music:initial_state", currentPlayback);
        }

        // 2. Broadcast to other room members that a new user joined
        socket.to(code).emit("room:user_joined", {
          user: socket.user,
          socketId: socket.id
        });

        // 3. Request live accurate sync from existing active members (e.g. host)
        socket.to(code).emit("room:request_state_sync", {
          targetSocketId: socket.id
        });
      } catch (err) {
        console.error("Error handling room:join:", err);
      }
    });

    // Handle user explicitly leaving a room
    socket.on("room:leave", ({ roomCode }) => {
      if (!roomCode) return;
      const code = roomCode.toString().trim().toUpperCase();

      socket.leave(code);
      socket.to(code).emit("room:user_left", {
        userId: socket.user?.id,
        socketId: socket.id
      });
      socket.currentRoom = null;
    });

    // Handle host updating playback permissions (everyone vs admins)
    socket.on("room:set_permission", ({ roomCode, permission }) => {
      if (!roomCode || !permission) return;
      const code = roomCode.toString().trim().toUpperCase();
      const state = getRoomMusicState(code);
      if (state) {
        state.permission = permission;
        persistRoomMusicState(code, state);
      }
      socket.to(code).emit("room:permission_changed", { permission });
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

        const remainingSockets = io.sockets.adapter.rooms.get(roomCode);
        if (!remainingSockets || remainingSockets.size === 0) {
          console.log(`All sockets disconnected from Room ${roomCode}. Starting 60s grace period.`);
          scheduleRoomCleanup(roomCode);
          return;
        }

        // If the host of a saved room disconnects while friends remain, start 60s host grace timer
        try {
          const room = await roomModel.findOne({ roomCode }).select("host isSaved");
          if (room?.isSaved && userId && room.host?.toString() === userId.toString()) {
            if (!isUserConnectedToRoom(roomCode, userId)) {
              scheduleHostOfflineCleanup(roomCode, userId);
            }
          }
        } catch (err) {
          console.error("Error checking host disconnect:", err);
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
