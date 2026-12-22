import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { createRoom, joinRoom, getMyRooms, deleteRoom, unsaveRoom } from "../services/dashboardService";
import InstallAppButton from "../../../components/InstallAppButton";
import SettingsModal from "../../../components/SettingsModal";

const ROOM_GRADIENTS = [
    "radial-gradient(circle at 30% 30%, #f59e0b 0%, #92400e 48%, #291808 100%)",
    "radial-gradient(circle at 70% 25%, #34d399 0%, #047857 48%, #06281e 100%)",
    "radial-gradient(circle at 40% 30%, #fa243c 0%, #9f1239 50%, #2a0714 100%)",
    "radial-gradient(circle at 65% 30%, #60a5fa 0%, #1d4ed8 50%, #0b163b 100%)",
    "radial-gradient(circle at 35% 35%, #c084fc 0%, #6d28d9 50%, #1d0c3d 100%)",
    "radial-gradient(circle at 60% 35%, #fb7185 0%, #be123c 50%, #2f0915 100%)"
];

function getRoomGradient(seed = "") {
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = (hash * 31 + seed.charCodeAt(i)) | 0;
    }
    return ROOM_GRADIENTS[Math.abs(hash) % ROOM_GRADIENTS.length];
}

const HomePage = () => {
    const [roomName, setRoomName] = useState("");
    const [joinCode, setJoinCode] = useState("");
    const [isCreating, setIsCreating] = useState(false);
    const [isJoining, setIsJoining] = useState(false);
    const [openingCode, setOpeningCode] = useState(null);
    const [deletingCode, setDeletingCode] = useState(null);
    const [confirmDeleteCode, setConfirmDeleteCode] = useState(null);
    const [myRooms, setMyRooms] = useState([]);
    const [error, setError] = useState("");
    const [statusMessage, setStatusMessage] = useState("");
    const [mobileTab, setMobileTab] = useState("home"); // "home" | "library"
    const [showSettings, setShowSettings] = useState(false);
    const [isMobile, setIsMobile] = useState(typeof window !== "undefined" ? window.innerWidth <= 900 : false);

    const { user, logout, updateUser } = useAuth();
    const navigate = useNavigate();
    const isGuest = Boolean(user?.isGuest);
    const [loadingRooms, setLoadingRooms] = useState(!isGuest);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 900);
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    useEffect(() => {
        if (isGuest) return;

        let cancelled = false;
        getMyRooms()
            .then((data) => {
                if (!cancelled) {
                    setMyRooms(Array.isArray(data?.rooms) ? data.rooms : []);
                }
            })
            .catch((err) => {
                console.error("Failed to fetch saved rooms:", err);
            })
            .finally(() => {
                if (!cancelled) {
                    setLoadingRooms(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [isGuest]);

    const handleCreateRoom = async (e) => {
        if (e) e.preventDefault();
        setIsCreating(true);
        setError("");
        setStatusMessage("Creating room...");

        try {
            const data = await createRoom(roomName.trim());
            navigate(`/room/${data.room.roomCode}`);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to create room");
            setStatusMessage("");
        } finally {
            setIsCreating(false);
        }
    };

    const handleJoinByCode = async (targetCode) => {
        const cleanCode = targetCode?.trim().toUpperCase();
        if (!cleanCode) {
            setError("Please enter a 6-digit room code");
            return false;
        }

        setError("");
        try {
            const data = await joinRoom(cleanCode);
            navigate(`/room/${data.room.roomCode}`);
            return true;
        } catch (err) {
            setError(err.response?.data?.message || "Invalid or inactive room code");
            setStatusMessage("");
            return false;
        }
    };

    const handleJoinRoom = async (e) => {
        e.preventDefault();
        if (!joinCode.trim()) {
            setError("Please enter a 6-digit room code");
            return;
        }
        setIsJoining(true);
        setStatusMessage(`Joining #${joinCode.trim()}...`);
        await handleJoinByCode(joinCode);
        setIsJoining(false);
    };

    const handleOpenSavedRoom = async (roomItem) => {
        setOpeningCode(roomItem.roomCode);
        setStatusMessage(`Opening #${roomItem.roomCode}...`);
        await handleJoinByCode(roomItem.roomCode);
        setOpeningCode(null);
    };

    const handleDeleteSavedRoom = async (roomItem) => {
        const targetCode = roomItem.roomCode;
        setDeletingCode(targetCode);
        setError("");
        try {
            if (roomItem.isHost) {
                await deleteRoom(targetCode);
                setStatusMessage(`Room #${targetCode} deleted.`);
            } else {
                await unsaveRoom(targetCode);
                setStatusMessage(`Room #${targetCode} removed.`);
            }
            setMyRooms((prev) => prev.filter((r) => r.roomCode !== targetCode));
            setConfirmDeleteCode(null);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update saved room");
        } finally {
            setDeletingCode(null);
        }
    };

    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    const showHomeSection = !isMobile || mobileTab === "home";
    const showLibrarySection = !isMobile || mobileTab === "library";

    return (
        <div className="am-dashboard-shell">
            {/* Top Apple Music Style Header */}
            <header className="am-dashboard-top">
                <div className="am-dashboard-heading">
                    <img
                        src="/favicon.svg"
                        alt="mehfeel"
                        style={{
                            width: isMobile ? "42px" : "48px",
                            height: isMobile ? "42px" : "48px",
                            borderRadius: "12px",
                            flexShrink: 0
                        }}
                    />
                    <h1
                        className="am-dashboard-title"
                        style={{
                            fontSize: isMobile ? "1.28rem" : "1.45rem",
                            fontWeight: 700,
                            letterSpacing: "-0.02em"
                        }}
                    >
                        {isMobile ? (mobileTab === "library" ? "Library" : "mehfeel") : "mehfeel"}
                    </h1>
                </div>

                <div className="am-dashboard-actions">
                    <span className={isGuest ? "badge badge-purple" : "badge badge-cyan"}>
                        {isGuest ? "Guest" : user?.name?.split(" ")[0] || "Member"}
                    </span>
                    <button
                        type="button"
                        onClick={() => setShowSettings(true)}
                        className="am-circle-btn"
                        title="Settings (Name & Jam Name)"
                        aria-label="Settings"
                    >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="3" />
                            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                        </svg>
                    </button>
                    <button
                        type="button"
                        onClick={handleLogout}
                        className="btn btn-secondary"
                        style={{ padding: "8px 14px", fontSize: "0.82rem", borderRadius: "999px" }}
                    >
                        Logout
                    </button>
                </div>
            </header>

            {statusMessage && (
                <div style={{ padding: "12px 16px", background: "rgba(48, 209, 88, 0.12)", border: "1px solid rgba(48, 209, 88, 0.35)", borderRadius: "14px", color: "#6ee79c", fontSize: "0.88rem" }}>
                    {statusMessage}
                </div>
            )}

            {error && (
                <div style={{ padding: "12px 16px", background: "rgba(255, 69, 58, 0.12)", border: "1px solid rgba(255, 69, 58, 0.38)", borderRadius: "14px", color: "#ff6961", fontSize: "0.88rem" }}>
                    {error}
                </div>
            )}

            {/* Home Section: Create & Join Cards */}
            {showHomeSection && (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 300px), 1fr))", gap: "16px" }}>
                    {/* Create Room */}
                    <form onSubmit={handleCreateRoom} className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "16px" }}>
                        <div>
                            <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--am-red)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "6px" }}>
                                Start Listening
                            </div>
                            <h2 style={{ fontSize: "1.3rem", marginBottom: "6px" }}>Create a Jam Room</h2>
                            <p className="text-muted" style={{ fontSize: "0.86rem", lineHeight: 1.45 }}>
                                {isGuest
                                    ? "Temporary guest session. Sign in with Google or Email to save rooms."
                                    : "Your room and playlist stay saved in your Library until you delete them."}
                            </p>
                        </div>

                        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                            {!isGuest && (
                                <input
                                    type="text"
                                    className="input-field"
                                    placeholder="Room name (e.g. Late Night Vibes)"
                                    value={roomName}
                                    onChange={(e) => setRoomName(e.target.value)}
                                    maxLength={50}
                                />
                            )}
                            <button type="submit" className="btn btn-neon" disabled={isCreating} style={{ width: "100%", borderRadius: "999px" }}>
                                {isCreating ? "Starting..." : "Create Room"}
                            </button>
                        </div>
                    </form>

                    {/* Join Room */}
                    <div className="card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: "16px" }}>
                        <div>
                            <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-secondary)", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: "6px" }}>
                                Tune In
                            </div>
                            <h2 style={{ fontSize: "1.3rem", marginBottom: "6px" }}>Join with Code</h2>
                            <p className="text-muted" style={{ fontSize: "0.86rem", lineHeight: 1.45 }}>
                                Enter a friend&apos;s 6-digit code to jump into their live room.
                            </p>
                        </div>

                        <form onSubmit={handleJoinRoom} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                            <input
                                type="text"
                                className="input-field"
                                placeholder="6-digit code (e.g. 482019)"
                                value={joinCode}
                                onChange={(e) => setJoinCode(e.target.value)}
                                maxLength={6}
                                style={{ textAlign: "center", letterSpacing: "4px", fontSize: "1.05rem", fontWeight: 700 }}
                            />
                            <button type="submit" className="btn btn-purple" disabled={isJoining} style={{ width: "100%", borderRadius: "999px" }}>
                                {isJoining ? "Joining..." : "Join Room"}
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Library Section: Apple Music 2-Column Artwork Grid for Saved Rooms */}
            {showLibrarySection && (
                <section style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    <div className="am-section-header">
                        <h2 className="am-section-title">My Saved Rooms</h2>
                        {!isGuest && (
                            <span style={{ fontSize: "0.8rem", color: "var(--text-secondary)", fontWeight: 600 }}>
                                {myRooms.length} {myRooms.length === 1 ? "room" : "rooms"}
                            </span>
                        )}
                    </div>

                    {isGuest ? (
                        <div className="card" style={{ textAlign: "center", padding: "24px", color: "var(--text-secondary)", fontSize: "0.88rem" }}>
                            Guest accounts are temporary. Sign in with Email or Google to save rooms and playlists in your Library.
                        </div>
                    ) : loadingRooms ? (
                        <div style={{ color: "var(--text-secondary)", fontSize: "0.9rem", padding: "12px 0" }}>
                            Loading your Library...
                        </div>
                    ) : myRooms.length === 0 ? (
                        <div className="card" style={{ textAlign: "center", padding: "26px", color: "var(--text-secondary)", fontSize: "0.88rem" }}>
                            No saved rooms yet. Create one in Home and it will appear right here.
                        </div>
                    ) : (
                        <div className="am-rooms-grid">
                            {myRooms.map((r) => {
                                return (
                                    <div key={r._id || r.roomCode} className="am-room-tile">
                                        <div
                                            onClick={() => handleOpenSavedRoom(r)}
                                            className="am-room-cover"
                                            style={{
                                                background: getRoomGradient(`${r.roomCode}${r.name}`)
                                            }}
                                        >
                                            <div className="am-room-cover-badges">
                                                <span className="am-room-pill">
                                                    {r.isHost ? "Host" : "Saved"}
                                                </span>
                                                <span className={`am-room-pill ${r.isActive ? "live" : ""}`}>
                                                    {openingCode === r.roomCode
                                                        ? "..."
                                                        : r.isActive
                                                            ? "Live"
                                                            : "Ready"}
                                                </span>
                                            </div>

                                            <div className="am-room-cover-title">{r.name}</div>
                                        </div>

                                        <div className="am-room-meta-row">
                                            <div style={{ minWidth: 0, flex: 1 }}>
                                                <div className="am-room-meta-name">{r.name}</div>
                                                <div className="am-room-meta-sub">
                                                    #{r.roomCode} • {r.trackCount} {r.trackCount === 1 ? "song" : "songs"}
                                                    {!r.isHost && r.hostName ? ` • ${r.hostName}` : ""}
                                                </div>
                                            </div>

                                            {confirmDeleteCode === r.roomCode ? (
                                                <div style={{ display: "flex", gap: "4px", flexShrink: 0 }}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteSavedRoom(r)}
                                                        disabled={deletingCode === r.roomCode}
                                                        className="am-room-mini-del"
                                                        style={{ color: "#ff453a" }}
                                                    >
                                                        {deletingCode === r.roomCode ? "..." : "Yes"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmDeleteCode(null)}
                                                        className="am-room-mini-del"
                                                    >
                                                        No
                                                    </button>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmDeleteCode(r.roomCode)}
                                                    className="am-room-mini-del"
                                                    title={r.isHost ? "Delete room" : "Remove from Library"}
                                                >
                                                    {r.isHost ? "Delete" : "Remove"}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}

            {/* Mobile Floating Frosted Bottom Tab Pill (Home / Library / Get App) */}
            {isMobile && (
                <div className="am-floating-dock">
                    <nav className="am-bottom-tabs" aria-label="Dashboard navigation">
                        <button
                            type="button"
                            onClick={() => setMobileTab("home")}
                            className={`am-tab-item ${mobileTab === "home" ? "active" : ""}`}
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill={mobileTab === "home" ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                                <polyline points="9 22 9 12 15 12 15 22" />
                            </svg>
                            <span>Home</span>
                        </button>

                        <button
                            type="button"
                            onClick={() => setMobileTab("library")}
                            className={`am-tab-item ${mobileTab === "library" ? "active" : ""}`}
                        >
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M9 18V5l12-2v13" />
                                <circle cx="6" cy="18" r="3" />
                                <circle cx="18" cy="16" r="3" />
                            </svg>
                            <span>Library</span>
                            {!isGuest && myRooms.length > 0 && (
                                <span className="am-tab-badge">{myRooms.length}</span>
                            )}
                        </button>

                        <InstallAppButton variant="tab" />
                    </nav>
                </div>
            )}

            {showSettings && (
                <SettingsModal
                    onClose={() => setShowSettings(false)}
                    user={user}
                    hostedRooms={myRooms.filter((r) => r.isHost)}
                    onUserUpdated={(newName) => {
                        updateUser({ name: newName });
                        setStatusMessage("Display name updated.");
                    }}
                    onHostedRoomRenamed={(code, newName) => {
                        setMyRooms((prev) =>
                            prev.map((r) => (r.roomCode === code ? { ...r, name: newName } : r))
                        );
                        setStatusMessage(`Jam #${code} renamed to "${newName}".`);
                    }}
                />
            )}
        </div>
    );
};

export default HomePage;
