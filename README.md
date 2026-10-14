# 🎬 WatchTogether

<div align="center">

**Watch YouTube videos in perfect real-time sync with your friends, wherever they are.**

[Features](#-features) • [Architecture](#-architecture) • [Project Structure](#-project-structure) • [API Reference](#-api-reference) • [Socket Events](#-real-time-socket-events) • [Getting Started](#-getting-started) • [Roadmap](#-roadmap)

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
│   │  - register               │      │  - create (/create)       │      │  - video-play      │   │
│   │  - login                  │      │  - join (/join)           │      │  - video-pause     │   │
│   │  - guest (/guest)         │      │  - leave (/leave)         │      │  - video-seek      │   │
│   │  - logout                 │      │  - get details (/:code)   │      │  - room chat       │   │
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

Socket connections require authenticated cookies validated by middleware during handshake:

| Event | Direction | Payload | Description |
|:---|:---|:---|:---|
| `join-room` | Client $\rightarrow$ Server | `{ roomCode }` | Join the socket room channel |
| `video-play` | Client $\leftrightarrow$ Server | `{ roomCode, currentTime }` | Broadcast playback start |
| `video-pause` | Client $\leftrightarrow$ Server | `{ roomCode, currentTime }` | Broadcast playback pause |
| `video-seek` | Client $\leftrightarrow$ Server | `{ roomCode, targetTime }` | Synchronize player scrubber position |
| `change-video` | Client $\leftrightarrow$ Server | `{ roomCode, videoId }` | Switch video source for all members |
| `send-message` | Client $\rightarrow$ Server | `{ roomCode, message }` | Send a chat message |
| `receive-message` | Server $\rightarrow$ Client | `{ sender, message, timestamp }` | Broadcast message to room |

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
