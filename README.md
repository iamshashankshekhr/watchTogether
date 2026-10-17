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

## 🗺️ User Journey & Application Flow

This visual flowchart illustrates the complete user experience from landing to the synchronized watch room, including mode selection (`Music` vs `YouTube [Coming Soon]`):

```mermaid
flowchart TD
    %% Global Nodes & Entry
    Start(["🚀 User Lands on WatchTogether"]) --> AuthDecision{"How do you want to enter?"}

    %% Authentication Branch
    AuthDecision -->|"Have an account"| Login["🔑 Login / Register<br/><i>(Email & Password)</i>"]
    AuthDecision -->|"Instant 1-Click"| Guest["⚡ Continue as Guest<br/><i>(No registration needed)</i>"]

    Login --> ModeSelect{"🎬 Choose Media Experience"}
    Guest --> ModeSelect

    %% Media Mode Selection
    ModeSelect -->|"Option 1: YouTube"| YT["🎥 YouTube Watch Party<br/><b>[ ⏳ COMING SOON ]</b>"]
    style YT fill:#ff4d4d,stroke:#b30000,stroke-width:2px,color:#ffffff,stroke-dasharray: 5 5

    ModeSelect -->|"Option 2: Music (Active)"| MusicLobby["🎵 Music Sync Lobby"]
    style MusicLobby fill:#4caf50,stroke:#2e7d32,stroke-width:2px,color:#ffffff

    %% Lobby Actions
    MusicLobby --> ActionDecision{"What would you like to do?"}

    %% Path A: Create Room (Host)
    ActionDecision -->|"👑 Host a Session"| CreateRoom["Create Room<br/><i>Auto-generates unique 6-digit code</i>"]
    CreateRoom --> HostRoom["🏠 Host enters Private Room<br/><b>Room Code: e.g. 748-291</b><br/><i>Shares code with friends</i>"]

    %% Path B: Join Room (Guest)
    ActionDecision -->|"👥 Join Friends"| JoinInput["Join Room<br/><i>Enter friend's 6-digit room code</i>"]
    JoinInput --> ValidateCode{"Valid Code?"}
    ValidateCode -->|"❌ Invalid / Expired"| ErrorToast["Show Error Toast<br/><i>'Room not found'</i>"]
    ErrorToast --> JoinInput
    ValidateCode -->|"✅ Code Verified"| GuestRoom["🚪 Guest enters Room"]

    %% Inside the Room Experience
    HostRoom --> SyncRoom
    GuestRoom --> SyncRoom

    subgraph SyncRoom ["🎧 Inside the Synchronized Room"]
        direction TB
        Player["▶️ Real-Time Music Player<br/><i>(Play, Pause, Seek & Next Track synchronized for all)</i>"]
        Chat["💬 Live Room Chat<br/><i>(Instant messaging & reactions)</i>"]
        Members["👥 Active Member List<br/><i>(Host badge & online participants)</i>"]
        CatchUp["⚡ Auto-Sync for Late Joiners<br/><i>(New guest jumps directly to current playing second)</i>"]
    end

    %% Exit Flows
    SyncRoom --> ExitDecision{"Member leaves room"}
    ExitDecision -->|"👤 Guest leaves"| GuestLeave["User removed from room<br/><i>Other members keep listening</i>"]
    ExitDecision -->|"👑 Host leaves"| HostLeave["Room Auto-Closes & Disbands<br/><i>All members redirected to lobby</i>"]
```

---

### 📱 User Flow Breakdown (Step-by-Step)

| Step | User Action | System Process | What Happens Next |
| :--- | :--- | :--- | :--- |
| **1. Access** | User visits site | Choose between **Login/Register** or **1-Click Guest** | Authenticated via secure cookie session |
| **2. Mode Selection** | User picks media type | **YouTube**: Displays `[ Coming Soon 🚀 ]`<br/>**Music**: Proceeds to Lobby | Directs user into active Music experience |
| **3. Lobby Choice** | User decides role | **Option A (Host)**: Clicks *Create Room* (creates 6-digit code)<br/>**Option B (Guest)**: Enters friend's 6-digit code | Both users route to `/room/:roomCode` |
| **4. In-Room Sync** | Host hits Play/Pause/Seek | WebSocket broadcasts timestamps in $<50$ms | Everyone's music player reacts in exact unison |
| **5. Live Chat** | Members type messages | Validates message & broadcasts via Socket.io | Appears immediately in real-time chat box |
| **6. Room Exit** | User leaves session | **Guest exit**: Room stays active<br/>**Host exit**: Room disbands safely | Clean session teardown |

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
