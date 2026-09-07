# 🎬 WatchTogether — Master Project Documentation

Welcome to the complete project blueprint for **WatchTogether**. This document explains what the project is, what we are building, what is already built, what remains to be built, and the exact roadmap forward.

---

## 1. 📌 What is this Project?

**WatchTogether** is a collaborative, real-time media streaming and watch-party web application. It allows friends, families, and communities to watch synchronized online videos (starting with YouTube) together in virtual rooms, no matter where they are in the world.

### Key Core Features
- 👥 **Virtual Watch Rooms**: Users can create private rooms identified by a unique 6-digit room code.
- 🔗 **Easy Sharing**: Friends can join instantly using the room code or invite link.
- ⏱️ **Synchronized Playback**: When the host plays, pauses, seeks, or changes the video, all participants' players stay in exact sync down to the second.
- 💬 **Live Social Interaction**: Text chat and presence indicators showing who is currently in the room.
- 🔒 **Secure Authentication**: User registration and login using JWT tokens stored in secure HTTP-only cookies.

---

## 2. 🏛️ System Architecture

```
                                  ┌───────────────────────────────┐
                                  │      Client (Web Browser)     │
                                  │  - YouTube Player (Iframe)    │
                                  │  - Chat & Participant UI      │
                                  └───────────────┬───────────────┘
                                                  │
                                  HTTP (REST)     │     WebSockets (Socket.io)
                                  [Auth & Rooms]  │     [Live Sync & Chat]
                                                  ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   Node.js / Express.js Backend                                   │
│                                                                                                  │
│   ┌───────────────────────────┐      ┌───────────────────────────┐      ┌────────────────────┐   │
│   │        Auth Module        │      │        Room Module        │      │   Socket Server    │   │
│   │  /api/auth                │      │  /api/rooms               │      │   (Real-Time Engine)│  │
│   │                           │      │                           │      │                    │   │
│   │  - register (bcrypt hash) │      │  - create (/create)       │      │  - join-room       │   │
│   │  - login (JWT cookie)     │      │  - join (/join)           │      │  - video-play      │   │
│   │  - logout (clear cookie)  │      │  - leave (/leave)         │      │  - video-pause     │   │
│   │                           │      │  - get details (/:code)   │      │  - video-seek      │   │
│   └─────────────┬─────────────┘      └─────────────┬─────────────┘      └─────────┬──────────┘   │
│                 │                                  │                              │              │
│                 └─────────────────┬────────────────┘                              │              │
│                                   │                                               │              │
│                         verifyToken Middleware                                    │              │
│                       (Validates JWT from Cookie)                                 │              │
└───────────────────────────────────┼───────────────────────────────────────────────┼──────────────┘
                                    │                                               │
                                    ▼                                               ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                         MongoDB Database                                         │
│                                                                                                  │
│       User Collection                                      Room Collection                       │
│       ─────────────────                                    ─────────────────                     │
│       _id: ObjectId                                        _id: ObjectId                         │
│       name: String                                         roomCode: String (unique, 6 digits)   │
│       email: String (unique)                               host: ObjectId -> ref User            │
│       password: String (hashed)                            member: [ObjectId -> ref User]        │
│       avatar: String                                       isActive: Boolean                     │
│       isGuest: Boolean                                     currentVideo: {                       │
│       guestExpiresAt: Date                                   videoId: String,                    │
│       createdAt, updatedAt                                   title: String,                      │
│                                                              playing: Boolean,                   │
│                                                              currentTime: Number                 │
│                                                            }                                     │
│                                                            createdAt, updatedAt                  │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 3. ✅ What We Have Built So Far (Completed)

### A. Infrastructure & Server Core
- [x] **Project Scaffolding**: Modular directory structure separating modules (`auth`, `room`), configs, and utilities.
- [x] **Express 5 Server**: Configured with JSON body parsing and cookie parsing.
- [x] **Database Connection**: MongoDB connection logic with Mongoose in `Backend/src/config/connectDB.js`.
- [x] **Environment Configuration**: Dotenv setup for port numbers, MongoDB URI, and JWT secrets.

### B. Authentication Module (`/api/auth`)
- [x] **User Schema (`auth.model.js`)**:
  - Name, email (normalized, lowercase), password, avatar.
  - Support for guest accounts (`isGuest`, `guestExpiresAt`).
- [x] **Registration Controller (`register`)**:
  - Validates input fields.
  - Checks if user email already exists.
  - Hashes passwords using `bcrypt` (salt rounds: 10).
  - Issues signed JWT token in HTTP-only, secure cookie.
- [x] **Login Controller (`login`)**:
  - Validates credentials against stored bcrypt hash.
  - Issues JWT token cookie upon successful authentication.
- [x] **Logout Controller (`logout`)**:
  - Clears authentication cookie.
- [x] **Authentication Middleware (`verifyToken`)**:
  - Reads token from cookies, verifies with `JWT_SECRET`, and attaches decoded payload (`req.user = { id }`) to protect routes.
- [x] **Auth Routes (`auth.routes.js`)**:
  - `POST /api/auth/register`
  - `POST /api/auth/login`
  - `POST /api/auth/logout` (protected with `verifyToken`)

### C. Room Management Module (`/api/rooms`)
- [x] **Room Schema (`room.model.js`)**:
  - `roomCode`: Unique uppercase 6-digit identifier with database indexing.
  - `host`: Reference to User model.
  - `member`: Array of references to User model.
  - `isActive`: Room status flag.
  - `currentVideo`: Sub-document containing `videoId`, `title`, `playing`, and `currentTime`.
- [x] **Room Code Generator (`room.utils.js`)**:
  - Generates 6-digit codes with crypto-random numbers (`crypto.randomInt`).
- [x] **Create Room Controller (`createRoom`)**:
  - Validates host authentication.
  - Generates a guaranteed unique room code (collision checking loop).
  - Creates the room with initial video data, assigns host, and adds host as first member.
  - Returns populated room document with host/member details (`name`, `email`, `avatar`).
- [x] **Join Room Controller (`joinRoom`)**:
  - Validates room code and user session.
  - Uses atomic `$addToSet` to add user to `member` array without duplicates.
  - Returns populated updated room details.
- [x] **Leave Room Controller (`leaveRoom`)**:
  - Host leaving logic: Closes the room for everyone (`isActive = false`, empties members).
  - Regular member leaving logic: Atomically removes member with `$pull`.
- [x] **Get Room Details Controller (`getRoomByCode`)**:
  - Finds active room by `roomCode` with populated host and member information.
- [x] **Room Routes (`room.routes.js`)**:
  - All room routes globally protected by `verifyToken`:
    - `POST /api/rooms/create`
    - `POST /api/rooms/join`
    - `POST /api/rooms/leave`
    - `GET  /api/rooms/:roomCode`

---

## 4. 📊 Project Completion Status

| Milestone | Status | Percentage | Notes |
|:---|:---:|:---:|:---|
| **Database & Config** | ✅ Complete | **100%** | MongoDB + Mongoose configured |
| **User Authentication** | ✅ Complete | **100%** | Register, login, logout, JWT cookies, middleware |
| **Room REST API** | ✅ Complete | **100%** | Create, join, leave, and get room endpoints |
| **Real-time Engine (Socket.io)** | ⏳ Not Started | **0%** | Package installation & event handlers needed |
| **Video Playback Sync** | ⏳ In Progress | **15%** | Database schema ready; socket sync logic needed |
| **In-Room Live Chat** | ⏳ Not Started | **0%** | Optional/Next feature |
| **Frontend UI** | ⏳ Not Started | **0%** | Directory empty; UI to be created |

### Overall Completion: **~35% – 40%**

```
Backend Core & Auth : [████████████████████] 100%
Room REST API       : [████████████████████] 100%
Socket.io Server    : [░░░░░░░░░░░░░░░░░░░░]   0%
Frontend Client     : [░░░░░░░░░░░░░░░░░░░░]   0%
------------------------------------------------
TOTAL PROGRESS      : [███████░░░░░░░░░░░░░]  ~38%
```

---

## 5. 🚀 What is Left to Build (Step-by-Step Roadmap)

### Phase 1: Real-Time Communication (Socket.io)
1. **Install Socket.io**: Add `socket.io` to Backend dependencies.
2. **HTTP Server Wrap**: Wrap Express `app` inside Node's native `http.createServer(app)`.
3. **Socket Authentication**: Read JWT cookie during WebSocket handshake to identify connected sockets.
4. **Room Socket Management**:
   - `socket.join(roomCode)`: Group sockets by room code.
   - `disconnect`: Detect when a user drops connection and notify room members.

### Phase 2: Playback Synchronization Logic
1. **Socket Event Handlers**:
   - `video:change` -> Update current video ID and broadcast new video to room.
   - `video:play` -> Broadcast play command with timestamp.
   - `video:pause` -> Broadcast pause command with timestamp.
   - `video:seek` -> Broadcast new `currentTime`.
   - `sync:request` -> When a new user joins, query current playback time and video state from host.
2. **State Persistence**: Save latest playback state to MongoDB `currentVideo` periodically.

### Phase 3: In-Room Live Chat (Optional Enhancement)
1. `chat:send` -> Send message to server.
2. `chat:message` -> Broadcast message with sender's name and avatar to the room.

### Phase 4: Frontend Application Setup
1. Initialize Frontend (e.g. React + Vite).
2. Set up routing:
   - `/login` & `/register` pages.
   - `/dashboard` (Create or Join room with 6-digit code).
   - `/room/:roomCode` (Watch room interface).

### Phase 5: YouTube Player Integration
1. Integrate YouTube Iframe Player API (`window.YT`).
2. Sync player state (`onStateChange`) with socket events:
   - Prevent sync loops (ignore echo events from self).
   - Handle buffer delays and drift correction (e.g., if user is > 2 seconds apart, seek to sync).

### Phase 6: Polish & Deployment
1. Error handling & reconnect toasts.
2. Responsive mobile + desktop layout.
3. Production deployment (Render/Railway/Fly.io for Backend + Vercel/Netlify for Frontend + MongoDB Atlas).

---

## 6. 📂 Current File Directory Map

```
watchTogether/
├── Backend/
│   ├── src/
│   │   ├── app.js                         # Main Express application & router mounting
│   │   ├── config/
│   │   │   └── connectDB.js               # Mongoose MongoDB connection
│   │   └── modules/
│   │       ├── auth/
│   │       │   ├── auth.controller.js     # register, login, logout
│   │       │   ├── auth.middleware.js     # verifyToken (JWT cookie verification)
│   │       │   ├── auth.model.js          # User schema
│   │       │   └── auth.routes.js         # /api/auth routes
│   │       └── room/
│   │           ├── room.controller.js     # createRoom, joinRoom, leaveRoom, getRoomByCode
│   │           ├── room.model.js          # Room schema (video state, members, host)
│   │           ├── room.routes.js         # /api/rooms routes (protected)
│   │           └── room.utils.js          # generateRoomCode utility
│   ├── .env                               # Environment variables (port, secrets, DB URI)
│   ├── package.json                       # Backend scripts and dependencies
│   └── server.js                          # Server entry point
├── Frontend/                              # (Ready for frontend initialization)
├── PROJECT_DOCUMENTATION.md               # Master documentation file
└── README.md                              # Workspace quick reference
```
