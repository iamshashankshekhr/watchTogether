# WatchTogether

> Real-time watch party platform to stream music and videos with friends in perfect synchronization.

[![Node.js](https://img.shields.io/badge/Node.js-v18+-339933?style=flat&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Socket.io](https://img.shields.io/badge/Socket.io-v4-010101?style=flat&logo=socketdotio&logoColor=white)](https://socket.io/)
[![Render](https://img.shields.io/badge/Render-Backend-46E3B7?style=flat&logo=render&logoColor=white)](https://render.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Frontend-000000?style=flat&logo=vercel&logoColor=white)](https://vercel.com/)

---

## 🔗 Live Demo

- **Frontend App**: [https://watch-together-gilt.vercel.app/login](https://watch-together-gilt.vercel.app/login)
- **Backend API**: [https://watchtogether-eybg.onrender.com](https://watchtogether-eybg.onrender.com)

---

## 📸 Demo Preview

```
+-----------------------------------------------------------------------------------+
|                                                                                   |
|                           [ WatchTogether Demo Preview ]                          |
|                                                                                   |
|           +----------------------------------+  +----------------------+          |
|           |                                  |  |   Live Room Chat     |          |
|           |        Real-Time Audio Player    |  |                      |          |
|           |       Synchronized In Milliseconds|  |  [Member]: Nice song!|          |
|           |                                  |  |  [Host]: Playing now |          |
|           +----------------------------------+  +----------------------+          |
|           |                                                            |          |
|           |       Shared Room Queue (Search & Direct Streams)          |          |
|           +------------------------------------------------------------+          |
|                                                                                   |
+-----------------------------------------------------------------------------------+
```
*(Add a screenshot or animated GIF at `./assets/preview.png`)*

---

## 💡 About the Project

WatchTogether eliminates the hassle of trying to press play at the exact same second while on calls with friends. It delivers an ultra-low latency, synchronized streaming experience directly inside the browser without requiring third-party extensions.

### How It Works

1. **Access**: Sign in with an account or join in 1 click using **Login as a Guest**.
2. **Create Room**: Generate a private room secured with a unique 6-digit code.
3. **Share Code**: Send the 6-digit room code to your friends.
4. **Join & Connect**: Friends enter the code and connect to the room's real-time socket channel.
5. **Stream in Sync**: Play, pause, seek, and queue tracks. Every action synchronizes across all devices in under 50ms.

---

## 🚀 v1.0 Features

### Authentication
- User registration and login with encrypted passwords (bcrypt).
- **Google OAuth Sign-In**: 1-click Google authentication via Google Identity Services.
- Stateless JWT authentication supporting both HTTP-only cookies and `Authorization: Bearer` headers.
- Instant 1-click **Guest Login** generating an ephemeral session (`Guest_XXXX`).
- Client-side route protection redirecting unauthenticated traffic to `/login`.

### Room Management
- Collision-resistant 6-digit alphanumeric room code generation.
- Real-time member list with online participant count and dynamic host assignment.
- Host-level playback permission toggle (`everyone` vs `admins`).
- **60-Second Reconnection Grace Period**: Prevents room deactivation during browser page reloads or temporary network drops.
- Clean session teardown when users explicitly leave.

### Real-Time Synchronization
- Dual-layer synchronization combining server-calculated elapsed playback time with active peer state sync.
- Bi-directional broadcast of playback events: `play`, `pause`, `seek`, and `change_track`.
- Shared room queue with real-time add, reorder, and remove capabilities.
- Late-joiner catch-up: Automatically seeks new participants to the exact second currently playing.
- In-room network latency monitor with live ping display.

### Live Chat
- Real-time in-room messaging powered by Socket.io.
- Formatted timestamps, sender identity badges, and user avatars.
- Desktop multi-column layout with collapsible chat panel and dedicated mobile tabs.

### Music Search & Streaming
- Integrated live music search powered by a public audio provider.
- Automatic DES decryption of media streams to 320kbps high-quality audio.
- Support for custom direct MP3 and audio stream URLs.

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite, React Router 7 | Single Page Application UI and client routing |
| **Backend** | Node.js, Express 5 | REST API and WebSocket orchestration |
| **Database** | MongoDB, Mongoose 9 | User credentials and room state persistence |
| **Real-time** | Socket.io 4 | Bi-directional WebSocket communication |
| **Auth** | JWT, Bcrypt, Cookie-Parser | Authentication and token verification |
| **Deployment** | Vercel (Frontend), Render (Backend) | Cloud hosting and continuous deployment |

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Client ["Client Layer (React 19 + Vite)"]
        UI["React SPA UI"]
        Player["HTML5 Audio / Video Player"]
        ChatUI["Live Chat Panel"]
        SocketClient["Socket.io Client"]
    end

    subgraph Server ["Server Layer (Express 5 + Node.js)"]
        ExpressApp["Express REST API"]
        AuthMiddleware["JWT Auth Middleware"]
        SocketServer["Socket.io Server"]
        StateEngine["In-Memory Room State Engine"]
    end

    subgraph Data ["Data Layer"]
        MongoDB[("MongoDB Database")]
        MusicProvider["Music Stream Provider"]
    end

    UI -->|"HTTP (Auth, Rooms)"| ExpressApp
    Player <-->|"WebSocket (Sync Events)"| SocketClient
    ChatUI <-->|"WebSocket (Chat Messages)"| SocketClient
    SocketClient <-->|"Real-Time Events"| SocketServer

    ExpressApp --> AuthMiddleware
    AuthMiddleware --> MongoDB
    ExpressApp -->|"Search Music"| MusicProvider
    SocketServer <--> StateEngine
    SocketServer -->|"Persist Member / Video State"| MongoDB
```

---

## ⚡ Socket Events

| Event Name | Direction | Description |
| :--- | :--- | :--- |
| `room:join` | Client $\rightarrow$ Server | Joins the room channel and triggers state synchronization |
| `room:leave` | Client $\rightarrow$ Server | Explicitly leaves the room channel |
| `room:user_joined` | Server $\rightarrow$ Room | Broadcasts that a new user joined the room |
| `room:user_left` | Server $\rightarrow$ Room | Broadcasts that a user disconnected or left |
| `room:set_permission` | Client $\rightarrow$ Server | Host updates playback permissions (`everyone` vs `admins`) |
| `room:permission_changed` | Server $\rightarrow$ Room | Broadcasts updated control permissions to all members |
| `room:request_state_sync` | Server $\rightarrow$ Room | Asks active members to report exact playback timestamp for newcomer |
| `room:closed` | Server $\rightarrow$ Room | Notifies members when a room is disbanded |
| `music:initial_state` | Server $\rightarrow$ Client | Delivers current playlist, selected track, and elapsed time to new joiner |
| `music:play` | Client $\rightarrow$ Server | Emits playback start event with current timestamp |
| `music:sync_play` | Server $\rightarrow$ Room | Broadcasts playback start command to other room members |
| `music:pause` | Client $\rightarrow$ Server | Emits playback pause event |
| `music:sync_pause` | Server $\rightarrow$ Room | Broadcasts playback pause command to other room members |
| `music:seek` | Client $\rightarrow$ Server | Emits scrubbed timeline position |
| `music:sync_seek` | Server $\rightarrow$ Room | Synchronizes player timeline across all members |
| `music:change_track` | Client $\rightarrow$ Server | Selects a new track to play from the queue |
| `music:sync_track_change` | Server $\rightarrow$ Room | Switches active track for all members |
| `music:add_track` | Client $\rightarrow$ Server | Adds a new song to the shared queue |
| `music:sync_add_track` | Server $\rightarrow$ Room | Adds new song to everyone's queue |
| `music:remove_track` | Client $\rightarrow$ Server | Removes a song from the shared queue |
| `music:sync_remove_track` | Server $\rightarrow$ Room | Removes song from everyone's queue |
| `music:respond_state_sync` | Client $\rightarrow$ Server | Host sends exact current audio position to newcomer |
| `chat:send` | Client $\rightarrow$ Server | Dispatches chat message from a member |
| `chat:message` | Server $\rightarrow$ Room | Broadcasts message payload to all room participants |
| `video:play` | Client $\leftrightarrow$ Server | Synchronizes video playback start |
| `video:pause` | Client $\leftrightarrow$ Server | Synchronizes video playback pause |
| `video:seek` | Client $\leftrightarrow$ Server | Synchronizes video seek position |
| `video:change` | Client $\leftrightarrow$ Server | Updates room's active video and persists to database |

---

## 📡 API Endpoints

| Method | Endpoint | Protected | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/` | No | Server health check endpoint |
| `GET` | `/api/ping` | No | Latency and ping check |
| `POST` | `/api/auth/register` | No | Create a new user account |
| `POST` | `/api/auth/login` | No | Authenticate user with email and password |
| `POST` | `/api/auth/google` | No | Authenticate and login with Google ID token |
| `POST` | `/api/auth/guest` | No | Instant 1-click guest authentication |
| `POST` | `/api/auth/logout` | Yes | Invalidate session cookie and clear auth token |
| `POST` | `/api/rooms/create` | Yes | Generate 6-digit code and create a new room |
| `POST` | `/api/rooms/join` | Yes | Add user to an active room using room code |
| `POST` | `/api/rooms/leave` | Yes | Remove user from room and reassign host or disband |
| `GET` | `/api/rooms/:roomCode` | Yes | Retrieve room metadata, host info, and active members |
| `GET` | `/api/music/search` | No | Search songs with provider decryption (`?q=query`) |

---

## 📂 Folder Structure

```text
watchTogether/
├── Backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── db.js                 # MongoDB connection logic
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── auth.controller.js # Auth handlers (register, login, guest)
│   │   │   │   ├── auth.middleware.js # JWT verification (Bearer & Cookie)
│   │   │   │   ├── auth.model.js      # User schema definition
│   │   │   │   └── auth.routes.js     # /api/auth routes
│   │   │   ├── music/
│   │   │   │   ├── music.controller.js # JioSaavn search & decryption
│   │   │   │   └── music.routes.js     # /api/music routes
│   │   │   ├── room/
│   │   │   │   ├── room.controller.js  # Room lifecycle handlers
│   │   │   │   ├── room.model.js       # Room schema definition
│   │   │   │   ├── room.routes.js      # /api/rooms routes
│   │   │   │   └── room.utils.js       # 6-digit code generation
│   │   │   └── socket/
│   │   │       ├── chat.socket.js      # Real-time room chat handlers
│   │   │       ├── index.js            # Socket server init & grace period
│   │   │       ├── music.socket.js     # Music sync state engine
│   │   │       ├── socket.middleware.js# Socket handshake JWT verification
│   │   │       └── video.socket.js     # Video sync handlers
│   │   ├── app.js                    # Express app configuration & middleware
│   │   └── server.js                 # HTTP & Socket server bootstrap
│   ├── .env.example
│   └── package.json
│
├── Frontend/
│   ├── public/
│   │   └── favicon.svg               # Brand vector logo
│   ├── src/
│   │   ├── api/
│   │   │   └── axios.jsx             # Axios client with auth interceptor
│   │   ├── config/
│   │   │   └── appConfig.js          # Dynamic environment configuration
│   │   ├── context/
│   │   │   └── AuthContext.jsx       # Global user & auth provider
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   │   ├── component/        # LoginForm and RegisterForm
│   │   │   │   └── services/         # Auth HTTP service calls
│   │   │   ├── dashboard/
│   │   │   │   ├── pages/            # HomePage (Create & Join cards)
│   │   │   │   └── services/         # Room creation HTTP service calls
│   │   │   └── room/
│   │   │       ├── components/       # ChatBox, PlayerBar, RoomSidebar, SongQueue
│   │   │       ├── hooks/            # useRoomSocket and usePing hooks
│   │   │       ├── pages/            # RoomPage main controller
│   │   │       └── services/         # Room and music API services
│   │   ├── App.jsx                   # Route protection and app routing
│   │   ├── index.css                 # Obsidian dark theme and responsive tokens
│   │   └── main.jsx                  # React DOM mount entry
│   ├── vercel.json                   # SPA routing rewrites configuration
│   └── package.json
│
├── vercel.json                       # Root deployment rewrite configuration
└── README.md
```

---

## 💻 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18.0.0 or higher)
- [npm](https://www.npmjs.com/) (v9.0.0 or higher)
- [MongoDB](https://www.mongodb.com/) (Local server or MongoDB Atlas cluster URI)

### 1. Clone the Repository
```bash
git clone https://github.com/iamshashankshekhr/watchTogether.git
cd watchTogether
```

### 2. Configure Environment Variables

#### Backend Configuration
Create a `.env` file inside the `Backend/` directory:
```env
PORT=3001
MONGO_URI=mongodb+srv://<username>:<password>@cluster0.mongodb.net/watchTogether
JWT_SECRET=your_jwt_secret_key_here
CLIENT_URL=http://localhost:5173,http://localhost:5174
```

#### Frontend Configuration
Create a `.env` file inside the `Frontend/` directory:
```env
VITE_BACKEND_URL=http://localhost:3001
VITE_GOOGLE_CLIENT_ID=your_google_client_id_here.apps.googleusercontent.com
```

### 3. Install Dependencies & Run

#### Start Backend
```bash
cd Backend
npm install
npm run dev
```
*Backend runs on `http://localhost:3001`.*

#### Start Frontend
Open a new terminal window:
```bash
cd Frontend
npm install
npm run dev
```
*Frontend runs on `http://localhost:5173`.*

---

## 🌿 Git Workflow

The project follows a standard Git feature branching strategy:

- `main`: Production-ready branch automatically deployed to Vercel and Render.
- `develop`: Integration branch for stabilizing upcoming releases.
- `feature/*`: Dedicated branches for isolated feature development (e.g., `feature/socket-sync`).

```text
feature/socket-sync ──> PR / Merge ──> develop ──> Release ──> main (Production)
```

---

## 🔮 Roadmap (v2 Ideas)

- [ ] Spotify and YouTube Music direct catalog search integration.
- [ ] User custom playlists and persistent saved queues.
- [ ] Customized user profile avatars and status indicators.
- [ ] WebRTC-based low-latency voice chat rooms.
- [ ] Native picture-in-picture mode on mobile browsers.

---

## 👨‍💻 Author

**Shashank Shekhar Ojha**
- GitHub: [@iamshashankshekhr](https://github.com/iamshashankshekhr)
- LinkedIn: [Connect on LinkedIn](https://www.linkedin.com/in/iamshashankshekhr)
