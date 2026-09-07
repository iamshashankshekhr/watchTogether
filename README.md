# 🎬 WatchTogether

<div align="center">

![Node.js](https://img.shields.io/badge/Node.js-18+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-5.x-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![JWT](https://img.shields.io/badge/Auth-JWT_Cookie-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

**Watch YouTube videos in perfect real-time sync with your friends, wherever they are.**

[Features](#-features) • [Architecture](#-architecture) • [API Reference](#-api-reference) • [Getting Started](#-getting-started) • [Roadmap](#-roadmap) • [Detailed Docs](./PROJECT_DOCUMENTATION.md)

</div>

---

## 🌟 Overview

**WatchTogether** is a collaborative watch-party platform. Users can create private virtual rooms with a unique 6-digit room code, invite friends, and watch videos in real time with synchronized playback (play, pause, seek) and live interaction.

---

## ✨ Features

- 🔑 **Secure Authentication**: Register and login with password hashing (`bcrypt`) and HTTP-only JWT cookies.
- 🚪 **Virtual Rooms**: Instant 6-digit unique room codes generated cryptographically.
- 👥 **Member Management**: Join with a code, see who is in the room, and handle graceful leaves (room auto-closes if host leaves).
- 🎬 **Synced Video State**: Room schema tracking `videoId`, playback state, and current timestamp.
- 📡 **Real-time Sync** *(In Progress)*: WebSocket events powered by Socket.io for live video playback controls.

---

## 🏛️ Architecture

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
│       User Collection                              Room Collection                               │
│       - name, email, password                      - roomCode, host, member[], currentVideo      │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 📡 API Reference

### Authentication (`/api/auth`)

| Method | Endpoint | Description | Auth Required |
|:---|:---|:---|:---:|
| `POST` | `/api/auth/register` | Register a new user with name, email, password | ❌ |
| `POST` | `/api/auth/login` | Login with email & password (sets HTTP-only cookie) | ❌ |
| `POST` | `/api/auth/logout` | Clear auth token cookie and end session | ✅ |

### Room Management (`/api/rooms`)

| Method | Endpoint | Description | Auth Required |
|:---|:---|:---|:---:|
| `POST` | `/api/rooms/create` | Create a new room with a unique 6-digit code | ✅ |
| `POST` | `/api/rooms/join` | Join an existing room via `roomCode` | ✅ |
| `POST` | `/api/rooms/leave` | Leave a room (host leaving closes room) | ✅ |
| `GET` | `/api/rooms/:roomCode` | Fetch full room details and member list | ✅ |

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher)
- [MongoDB](https://www.mongodb.com/) (Local instance or MongoDB Atlas)

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/your-username/watchTogether.git
   cd watchTogether
   ```

2. **Navigate to the Backend**:
   ```bash
   cd Backend
   npm install
   ```

3. **Set up Environment Variables**:
   Create a `.env` file in the `Backend` directory:
   ```env
   PORT=3000
   MONGO_URI=mongodb://localhost:27017/watchtogether
   JWT_SECRET=your_jwt_secret_key_here
   NODE_ENV=development
   ```

4. **Run the server**:
   ```bash
   # Development mode with nodemon
   npm run dev

   # Production mode
   npm start
   ```

---

## 📊 Current Status & Progress

```
Backend Core & Auth API : [████████████████████] 100% ✅
Room Management REST    : [████████████████████] 100% ✅
Socket.io Live Sync     : [░░░░░░░░░░░░░░░░░░░░]   0% ⏳
Frontend Interface      : [░░░░░░░░░░░░░░░░░░░░]   0% ⏳
```

---

## 🗺️ Roadmap

- [x] User registration, login, logout with secure JWT cookies
- [x] Room creation with collision-free 6-digit code generation
- [x] Room join, leave, and detail lookup endpoints
- [ ] Socket.io setup with handshake cookie authentication
- [ ] Real-time playback synchronization (`play`, `pause`, `seek`, `change-video`)
- [ ] In-room live chat
- [ ] Frontend setup (React + Tailwind / Vanilla CSS)
- [ ] YouTube Iframe Player integration

---

## 📚 Detailed Documentation

For a comprehensive breakdown of schemas, implementation logic, and design decisions, check out [`PROJECT_DOCUMENTATION.md`](./PROJECT_DOCUMENTATION.md).
