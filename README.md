# 🎬 WatchTogether

<div align="center">

**Watch YouTube videos in perfect real-time sync with your friends, wherever they are.**

[Features](#-features) • [Architecture](#-architecture) • [API Reference](#-api-reference) • [Getting Started](#-getting-started) • [Roadmap](#-roadmap)

</div>

---

## 🌟 Overview

**WatchTogether** is a collaborative watch-party platform. Users can create private virtual rooms with a unique 6-digit room code, invite friends, and watch videos in real time with synchronized playback (play, pause, seek) and live interaction.

---

## ✨ Features

- 🔑 **Secure Authentication**: Register and login with password hashing and HTTP-only JWT cookies.
- 🚪 **Virtual Rooms**: Instant 6-digit unique room codes generated cryptographically.
- 👥 **Member Management**: Join with a code, see who is in the room, and handle graceful leaves (room auto-closes if host leaves).
- 🎬 **Synced Video State**: Room tracking for video status, playback state, and current timestamp.
- 📡 **Real-time Sync** *(In Progress)*: Live video playback controls across all participants.

---

## 🏛️ Architecture

```
                                  ┌───────────────────────────────┐
                                  │      Client (Web Browser)     │
                                  │  - YouTube Player (Iframe)    │
                                  │  - Chat & Participant UI      │
                                  └───────────────┬───────────────┘
                                                  │
                                  HTTP (REST)     │     WebSockets
                                  [Auth & Rooms]  │     [Live Sync]
                                                  ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                             Backend                                              │
│                                                                                                  │
│   ┌───────────────────────────┐      ┌───────────────────────────┐      ┌────────────────────┐   │
│   │        Auth Module        │      │        Room Module        │      │   Real-Time Sync   │   │
│   │  /api/auth                │      │  /api/rooms               │      │   (WebSockets)     │   │
│   │                           │      │                           │      │                    │   │
│   │  - register               │      │  - create (/create)       │      │  - join room       │   │
│   │  - login                  │      │  - join (/join)           │      │  - sync play       │   │
│   │  - logout                 │      │  - leave (/leave)         │      │  - sync pause      │   │
│   │                           │      │  - get details (/:code)   │      │  - sync seek       │   │
│   └─────────────┬─────────────┘      └─────────────┬─────────────┘      └─────────┬──────────┘   │
│                 │                                  │                              │              │
│                 └─────────────────┬────────────────┘                              │              │
│                                   │                                               │              │
│                         verifyToken Middleware                                    │              │
└───────────────────────────────────┼───────────────────────────────────────────────┼──────────────┘
                                    │                                               │
                                    ▼                                               ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                            Database                                              │
│       User Collection                              Room Collection                               │
│       - user profiles & credentials                - roomCode, host, member[], video state       │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 📡 API Reference

### Authentication (`/api/auth`)

| Method | Endpoint | Description | Auth Required |
|:---|:---|:---|:---:|
| `POST` | `/api/auth/register` | Register a new user | ❌ |
| `POST` | `/api/auth/login` | Login user and create session | ❌ |
| `POST` | `/api/auth/logout` | End current session | ✅ |

### Room Management (`/api/rooms`)

| Method | Endpoint | Description | Auth Required |
|:---|:---|:---|:---:|
| `POST` | `/api/rooms/create` | Create a new room with a unique 6-digit code | ✅ |
| `POST` | `/api/rooms/join` | Join an existing room via `roomCode` | ✅ |
| `POST` | `/api/rooms/leave` | Leave a room (host leaving closes room) | ✅ |
| `GET` | `/api/rooms/:roomCode` | Fetch full room details and member list | ✅ |

---

## 🚀 Getting Started

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/iamshashankshekhr/watchTogether.git
   cd watchTogether
   ```

2. **Navigate to the Backend**:
   ```bash
   cd Backend
   npm install
   ```

3. **Run the server**:
   ```bash
   npm run dev
   ```

---

## 📊 Current Status & Progress

```
Backend Core & Auth API : [████████████████████] 100% ✅
Room Management REST    : [████████████████████] 100% ✅
Live Sync Engine        : [░░░░░░░░░░░░░░░░░░░░]   0% ⏳
Frontend Interface      : [░░░░░░░░░░░░░░░░░░░░]   0% ⏳
```

---

## 🗺️ Roadmap

- [x] User registration, login, logout
- [x] Room creation with collision-free 6-digit code generation
- [x] Room join, leave, and detail lookup endpoints
- [ ] Real-time WebSocket connection setup
- [ ] Real-time playback synchronization (`play`, `pause`, `seek`, `change-video`)
- [ ] In-room live chat
- [ ] Frontend setup & UI
- [ ] YouTube Iframe Player integration
