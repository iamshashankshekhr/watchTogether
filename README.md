# 🎬 WatchTogether

<div align="center">

**Watch YouTube videos in perfect real-time sync with your friends, wherever they are.**

[Features](#-features) • [Architecture](#-architecture) • [System Workflow](#-end-to-end-system-workflow) • [Project Structure](#-project-structure) • [API Reference](#-api-reference) • [Socket Events](#-real-time-socket-events) • [Getting Started](#-getting-started) • [Roadmap](#-roadmap)

</div>

---

## 🌟 Overview

**WatchTogether** is a full-stack collaborative watch-party platform. Users can create private virtual rooms with unique 6-digit room codes, invite friends, and watch videos together in real time with synchronized playback (play, pause, seek), live room chat, and guest-friendly access.

---

## ✨ Features

- 🔑 **Flexible Authentication**: User registration and login with bcrypt password hashing and secure HTTP-only JWT cookies, plus instant **Guest Login** for quick access.
- 🚪 **Virtual Rooms**: Cryptographically secure, collision-free 6-digit room code generation.
- 👥 **Member Management**: Join with a code, track active participants, and handle graceful leaves (auto-closes if the host departs).
- 🎬 **Synchronized Video Playback**: Real-time broadcast and sync of player states (`play`, `pause`, `seek`, `change-video`) across all members.
- 💬 **In-Room Live Chat**: Real-time communication between room members while watching.
- 🎨 **Modern Frontend**: React 19 SPA built with Vite, vanilla CSS design tokens, and modular feature-based architecture.

---

## 🏛️ Architecture

```
                                  ┌───────────────────────────────┐
                                  │    Client (React 19 + Vite)   │
                                  │  - YouTube Iframe Player      │
                                  │  - Live Chat & Member List    │
                                  │  - Auth & Room Management     │
                                  └───────────────┬───────────────┘
                                                  │
                                  HTTP (REST)     │     WebSockets (Socket.io)
                                  [Auth & Rooms]  │     [Playback Sync & Chat]
                                  │               │
                                  ▼               ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                             Backend                                              │
│                                                                                                  │
│   ┌───────────────────────────┐      ┌───────────────────────────┐      ┌────────────────────┐   │
│   │        Auth Module        │      │        Room Module        │      │   Real-Time Sync   │   │
│   │  /api/auth                │      │  /api/rooms               │      │   (Socket.io)      │   │
│   │                           │      │                           │      │                    │   │
│   │  - register               │      │  - create (/create)       │      │  - video:play      │   │
│   │  - login                  │      │  - join (/join)           │      │  - video:pause     │   │
│   │  - guest (/guest)         │      │  - leave (/leave)         │      │  - video:seek      │   │
│   │  - logout                 │      │  - get details (/:code)   │      │  - chat:send       │   │
│   └─────────────┬─────────────┘      └─────────────┬─────────────┘      └─────────┬──────────┘   │
│                 │                                  │                              │              │
│                 └─────────────────┬────────────────┘                              │              │
│                                   │                                               │              │
│                         verifyToken Middleware                            verifyToken (Socket)   │
└───────────────────────────────────┼───────────────────────────────────────────────┼──────────────┘
                                    │                                               │
                                    ▼                                               ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                       MongoDB Database                                           │
│       User Collection                              Room Collection                               │
│       - user credentials & guest flags             - roomCode, host, members[], video state      │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 🔄 End-to-End System Workflow

WatchTogether operates through five distinct sequential phases, combining RESTful authentication/room orchestration with low-latency bidirectional WebSockets:

```mermaid
sequenceDiagram
    autonumber
    actor Host as 👑 Host User
    actor Guest as 👤 Participant / Guest
    participant FE as 💻 React Frontend
    participant API as 🛡️ Express REST API
    participant WS as ⚡ Socket.io Gateway
    participant DB as 🗄️ MongoDB

    Note over Host, DB: Phase 1: Authentication & Room Creation
    Host->>FE: Enters credentials or clicks "Guest Login"
    FE->>API: POST /api/auth/login (or /api/auth/guest)
    API->>DB: Verify credentials / create guest record
    API-->>FE: Set HTTP-only JWT Cookie
    Host->>FE: Clicks "Create Room"
    FE->>API: POST /api/rooms/create
    API->>DB: Generate 6-digit code & save room (Host assigned)
    API-->>FE: Return room details { roomCode: "A1B2C3" }
    FE->>Host: Display room & shareable invite code

    Note over Guest, DB: Phase 2: Joining the Room
    Guest->>FE: Logs in & enters 6-digit roomCode
    FE->>API: POST /api/rooms/join { roomCode: "A1B2C3" }
    API->>DB: Add guest to members[] array
    API-->>FE: Join confirmed

    Note over Host, DB: Phase 3: WebSocket Handshake & Catch-Up Sync
    FE->>WS: Connect WebSocket (with JWT Cookie)
    WS->>WS: Authenticate user in socketMiddleware
    FE->>WS: emit("room:join", { roomCode })
    WS-->>FE: broadcast to room ("room:user_joined")
    FE->>WS: emit("sync:request", { roomCode }) (New member catch-up)
    WS-->>Host: emit("sync:request", { requesterId })
    Host->>WS: emit("sync:response", { requesterId, currentTime, playing })
    WS-->>Guest: emit("sync:init", { currentTime, playing })
    Note over Guest: YouTube player jumps to Host's exact second!

    Note over Host, DB: Phase 4: Synchronized Video Playback & Chat
    Host->>FE: Pauses or seeks YouTube video (at 01:24)
    FE->>WS: emit("video:pause", { roomCode, currentTime: 84 })
    WS-->>Guest: emit("video:pause", { currentTime: 84 })
    Note over Guest: Guest player pauses automatically at 01:24

    Guest->>FE: Types message in chat box
    FE->>WS: emit("chat:send", { roomCode, message: "Awesome scene!" })
    WS->>WS: Check guest permissions
    WS-->>Host: emit("chat:message", { name, message, timestamp })
    WS-->>Guest: emit("chat:message", { name, message, timestamp })

    Note over Host, DB: Phase 5: Room Teardown & Graceful Exit
    Host->>FE: Leaves room
    FE->>API: POST /api/rooms/leave
    API->>DB: Detects Host departed -> Delete / disband room
    WS-->>Guest: Notify room disbanded -> Redirect to dashboard
```

### Detailed Step-by-Step Breakdown

#### 1️⃣ Step 1: Authentication (Registered or Guest)
* **Registered Users**: Submit credentials to `POST /api/auth/register` or `POST /api/auth/login`. Passwords are encrypted using `bcrypt`.
* **Guest Users**: Click "Continue as Guest" via `POST /api/auth/guest` without entering an email or password.
* **Token Session**: Both options issue a signed JSON Web Token (JWT) secured in an `httpOnly`, `sameSite` cookie.

#### 2️⃣ Step 2: Room Creation & Membership
* **Creating a Room**: The host clicks "Create Room" (`POST /api/rooms/create`). The server generates a unique, cryptographic 6-digit room code, sets the caller as the `host`, initializes the video state, and stores it in MongoDB.
* **Joining a Room**: Friends receive the 6-digit code and click "Join Room" (`POST /api/rooms/join`). The backend validates the code and pushes the user into the `members` array.

#### 3️⃣ Step 3: WebSocket Connection & Late-Joiner Catch-Up
* **Handshake Authentication**: The React client establishes a connection to Socket.io. The server's `socketMiddleware` validates the JWT cookie before granting connection access.
* **Room Subscription**: The client emits `room:join` with `{ roomCode }`. The socket enters the Socket.io room channel and notifies other members via `room:user_joined`.
* **State Catch-up**: A late-joining user emits `sync:request`. The server asks an active member for their playback timestamp (`sync:response`), which is routed via `sync:init` directly to the new user so their player jumps to the exact second.

#### 4️⃣ Step 4: Real-Time Playback Synchronization & Chat
* **Playback Controls**: When any participant triggers play, pause, or seek on the embedded YouTube iframe, the client emits `video:play`, `video:pause`, or `video:seek` with the current time. The server broadcasts this to all other room members without lag.
* **Video Change**: When a user inputs a new YouTube URL/ID, `video:change` persists the new video ID to MongoDB and notifies everyone in the room to load the new video.
* **In-Room Chat**: Members exchange live messages using `chat:send` and receive them through `chat:message`. Guest users are restricted from sending messages if required.

#### 5️⃣ Step 5: Graceful Leave & Teardown
* **Participant Leave**: If a regular member leaves or disconnects, `room:user_left` notifies the remaining participants, and `POST /api/rooms/leave` removes them from the database.
* **Host Departure**: If the room host leaves, the backend automatically closes the room and disbands all active connections, redirecting remaining participants to the dashboard.

---

## 📁 Project Structure

```text
watchTogether/
├── Backend/                 # Express REST API & Socket.io Server
│   ├── src/
│   │   ├── config/          # Database connection & configurations
│   │   ├── modules/
│   │   │   ├── auth/        # Auth controllers, routes, middleware, models
│   │   │   ├── room/        # Room management controllers, models, utils
│   │   │   └── socket/      # Socket.io gateways (video sync & chat handlers)
│   │   └── server.js        # Server entry point
│   └── package.json
│
├── Frontend/                # React 19 SPA (Vite)
│   ├── src/
│   │   ├── assets/          # Static assets & icons
│   │   ├── components/      # Reusable UI components
│   │   ├── context/         # AuthContext & global state providers
│   │   ├── features/        # Feature-driven slices (auth, room, player, chat)
│   │   ├── styles/          # Design tokens & global CSS styles
│   │   └── App.jsx          # Root application component & routing
│   └── package.json
│
└── README.md                # Unified Project Documentation
```

---

## 📡 API Reference

### Authentication (`/api/auth`)

| Method | Endpoint | Description | Auth Required |
|:---|:---|:---|:---:|
| `POST` | `/api/auth/register` | Register a new user with credentials | ❌ |
| `POST` | `/api/auth/login` | Login existing user and set JWT cookie | ❌ |
| `POST` | `/api/auth/guest` | Instant guest login without credentials | ❌ |
| `POST` | `/api/auth/logout` | Invalidate cookie and clear session | ✅ |

### Room Management (`/api/rooms`)

| Method | Endpoint | Description | Auth Required |
|:---|:---|:---|:---:|
| `POST` | `/api/rooms/create` | Create a new room with a random 6-digit code | ✅ |
| `POST` | `/api/rooms/join` | Join an existing room via `roomCode` | ✅ |
| `POST` | `/api/rooms/leave` | Leave a room (host leaving disbands the room) | ✅ |
| `GET` | `/api/rooms/:roomCode` | Fetch room metadata, member list, and video state | ✅ |

---

## ⚡ Real-Time Socket Events

Socket connections require authenticated cookies validated by `socketMiddleware` during handshake:

| Event | Direction | Payload | Description |
|:---|:---|:---|:---|
| `room:join` | Client $\rightarrow$ Server | `{ roomCode }` | Join the socket room channel |
| `room:leave` | Client $\rightarrow$ Server | `{ roomCode }` | Leave the socket room channel |
| `room:user_joined` | Server $\rightarrow$ Room | `{ user, socketId }` | Broadcast that a new user joined |
| `room:user_left` | Server $\rightarrow$ Room | `{ userId, socketId }` | Broadcast that a user departed |
| `video:play` | Client $\leftrightarrow$ Server | `{ roomCode, currentTime }` | Broadcast playback start to others |
| `video:pause` | Client $\leftrightarrow$ Server | `{ roomCode, currentTime }` | Broadcast playback pause to others |
| `video:seek` | Client $\leftrightarrow$ Server | `{ roomCode, currentTime }` | Synchronize player timestamp |
| `video:change` | Client $\leftrightarrow$ Server | `{ roomCode, videoId, title }` | Update MongoDB & change video for all |
| `sync:request` | Client $\rightarrow$ Server | `{ roomCode }` | Late joiner requests current room timestamp |
| `sync:response` | Member $\rightarrow$ Server | `{ requesterId, currentTime, playing }` | Active member shares current timestamp |
| `sync:init` | Server $\rightarrow$ Client | `{ currentTime, playing }` | Direct playback initialization to late joiner |
| `chat:send` | Client $\rightarrow$ Server | `{ roomCode, message }` | Send chat message (guest restrictions check) |
| `chat:message` | Server $\rightarrow$ Room | `{ userId, name, message, timestamp }` | Broadcast chat message to all members |

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [MongoDB](https://www.mongodb.com/) (Local instance or MongoDB Atlas)

---

### 1. Backend Setup

1. **Navigate to the Backend directory**:
   ```bash
   cd Backend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env` file inside `Backend/`:
   ```env
   PORT=3000
   MONGO_URI=mongodb://localhost:27017/watchtogether
   JWT_SECRET=your_jwt_secret_key_here
   NODE_ENV=development
   ```

4. **Start the backend server**:
   ```bash
   npm run dev
   ```
   *The server will run on `http://localhost:3000`.*

---

### 2. Frontend Setup

1. **Open a new terminal and navigate to Frontend**:
   ```bash
   cd Frontend
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Start the Vite dev server**:
   ```bash
   npm run dev
   ```
   *The client will run on `http://localhost:5173`.*

---

## 📊 Current Status & Progress

```
Backend Core & Auth API : [████████████████████] 100% ✅
Room Management REST    : [████████████████████] 100% ✅
Live Sync & Sockets     : [████████████████████] 100% ✅
Frontend Auth & Pages   : [████████████████░░░░]  80% 🔄
YouTube Sync Player UI  : [██████████░░░░░░░░░░]  50% ⏳
```

---

## 🗺️ Roadmap

- [x] User registration, login, and logout with HTTP-only cookies
- [x] Guest login access (`/api/auth/guest`)
- [x] Cryptographic 6-digit room code generation & management
- [x] Room lifecycle (create, join, leave, host auto-close)
- [x] Socket.io real-time playback synchronization (`play`, `pause`, `seek`, `change-video`)
- [x] Socket-based in-room live chat
- [x] React 19 + Vite frontend setup with design tokens and routing
- [ ] Embed YouTube Iframe Player with bi-directional socket event bindings
- [ ] Responsive theater layout and participant video controls
