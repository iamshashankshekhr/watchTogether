import { Server } from "socket.io";
import { socketMiddleware } from "./socket.middleware.js";
import { registerVideoHandler } from "./video.socket.js";
import { registerChatHandler } from "./chat.socket.js";
import {
  registerMusicHandler,
  getCalculatedPlayback,
  ensureRoomMusicState,
  cleanupRoomMusicState,
  hydrateRoomMusicState,
  persistRoomMusicState
} from "./music.socket.js";
import roomModel from "../room/room.model.js";

let io;

// Pending room cleanup & member disconnect grace timers
const roomCleanupTimers = new Map();
const memberDisconnectTimers = new Map();

const memberKey = (roomCode, userId) => `${roomCode}:${userId}`;

export function cancelRoomCleanup(roomCode) {
  if (!roomCode) return;
  const code = roomCode.toString().trim().toUpperCase();
  if (roomCleanupTimers.has(code)) {
    clearTimeout(roomCleanupTimers.get(code));
    roomCleanupTimers.delete(code);
    console.log(`Cancelled room cleanup for Room ${code} (user reconnected).`);
  }
}

function cancelMemberDisconnect(roomCode, userId) {
  if (!roomCode || !userId) return;
  const key = memberKey(roomCode.toString().trim().toUpperCase(), userId.toString());
  if (memberDisconnectTimers.has(key)) {
    clearTimeout(memberDisconnectTimers.get(key));
    memberDisconnectTimers.delete(key);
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
          console.log(`Grace period expired for Saved Room ${code}. Marking offline (keeping saved).`);
          await roomModel.findByIdAndUpdate(room._id, {
            $set: { isActive: false, member: [] }
          });
        } else {
          console.log(`Grace period expired for Room ${code}. No active members for 3m. Deleting room.`);
          await roomModel.findOneAndDelete({ roomCode: code });
        }
        cleanupRoomMusicState(code);
      }
    } catch (err) {
      console.error("Error during room cleanup after grace period:", err);
    } finally {
      roomCleanupTimers.delete(code);
    }
  }, 600000); // 10m grace period so long mobile background playback never evicts room state

  roomCleanupTimers.set(code, timer);
}

function scheduleMemberDisconnect(roomCode, userId, socketId) {
  if (!roomCode || !userId) return;
  const code = roomCode.toString().trim().toUpperCase();
  const key = memberKey(code, userId.toString());

  cancelMemberDisconnect(code, userId);

  // Give mobile browsers/backgrounded apps 25s to reconnect before removing member from the room
  const timer = setTimeout(async () => {
    try {
      if (!io) return;
      if (isUserConnectedToRoom(code, userId)) return;

      await roomModel.findOneAndUpdate(
        { roomCode: code },
        { $pull: { member: userId } }
      );

      io.to(code).emit("room:user_left", {
        userId,
        socketId
      });
    } catch (err) {
      console.error("Error during member disconnect grace cleanup:", err);
    } finally {
      memberDisconnectTimers.delete(key);
    }
  }, 25000);

  memberDisconnectTimers.set(key, timer);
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
    pingInterval: 25000,
    pingTimeout: 120000, // 2m tolerance so mobile background/screen-lock doesn't drop members
    connectTimeout: 45000,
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

        if (!room.isActive && !room.isSaved) {
          socket.emit("room:closed", {
            message: "This room is no longer available."
          });
          return;
        }

        // Cancel pending deletion/disconnect timers since user joined or reconnected
        cancelRoomCleanup(code);
        cancelMemberDisconnect(code, socket.user?.id);

        socket.join(code);
        socket.currentRoom = code;

        // Re-add user to room members and ensure room is marked active
        if (socket.user?.id) {
          await roomModel.findByIdAndUpdate(room._id, {
            $set: { isActive: true },
            $addToSet: { member: socket.user.id }
          });
        }

        // Hydrate saved tracks from MongoDB if server RAM cache isn't initialized yet
        hydrateRoomMusicState(code, room);

        // 1. Immediately send current room playback & queue state to the joining user
        const currentPlayback = await getCalculatedPlayback(code);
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

      cancelMemberDisconnect(code, socket.user?.id);
      socket.leave(code);
      socket.to(code).emit("room:user_left", {
        userId: socket.user?.id,
        socketId: socket.id
      });
      socket.currentRoom = null;
    });

    // Handle host updating playback permissions (everyone vs admins)
    socket.on("room:set_permission", async ({ roomCode, permission }) => {
      if (!roomCode || !permission) return;
      const code = roomCode.toString().trim().toUpperCase();
      const state = await ensureRoomMusicState(code);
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

    // Handle user disconnection (network loss, page refresh, background sleep, etc.)
    socket.on("disconnect", async () => {
      console.log(`Socket disconnected: ${socket.id}`);

      if (socket.currentRoom) {
        const roomCode = socket.currentRoom;
        const userId = socket.user?.id;

        if (userId) {
          if (!isUserConnectedToRoom(roomCode, userId)) {
            scheduleMemberDisconnect(roomCode, userId, socket.id);
          }
        } else {
          socket.to(roomCode).emit("room:user_left", {
            userId,
            socketId: socket.id
          });
        }

        const remainingSockets = io.sockets.adapter.rooms.get(roomCode);
        if (!remainingSockets || remainingSockets.size === 0) {
          console.log(`All sockets disconnected from Room ${roomCode}. Starting 10m grace period.`);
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
