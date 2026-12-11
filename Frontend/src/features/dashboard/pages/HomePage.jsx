import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { createRoom, joinRoom, getMyRooms, deleteRoom, unsaveRoom } from "../services/dashboardService";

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

    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const isGuest = Boolean(user?.isGuest);
    const [loadingRooms, setLoadingRooms] = useState(!isGuest);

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

    // 1. Create Room Handler
    const handleCreateRoom = async (e) => {
        if (e) e.preventDefault();
        setIsCreating(true);
        setError("");
        setStatusMessage("Creating room on backend...");

        try {
            const data = await createRoom(roomName.trim());
            setStatusMessage(`Room created! Code: ${data.room.roomCode}`);
            navigate(`/room/${data.room.roomCode}`);
        } catch (err) {
            console.error("Create Room Error", err.response?.data || err.message);
            setError(err.response?.data?.message || "Failed to create room");
            setStatusMessage("");
        } finally {
            setIsCreating(false);
        }
    };

    // 2. Join Room Handler (or Open Saved Room)
    const handleJoinByCode = async (targetCode) => {
        const cleanCode = targetCode?.trim().toUpperCase();
        if (!cleanCode) {
            setError("Please enter a 6-digit room code");
            return false;
        }

        setError("");
        try {
            const data = await joinRoom(cleanCode);
            setStatusMessage(`Joined room: ${data.room.roomCode}`);
            navigate(`/room/${data.room.roomCode}`);
            return true;
        } catch (err) {
            console.error("Join Room Error", err.response?.data || err.message);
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
        setStatusMessage(`Joining room ${joinCode.trim()}...`);
        await handleJoinByCode(joinCode);
        setIsJoining(false);
    };

    const handleOpenSavedRoom = async (roomCode) => {
        setOpeningCode(roomCode);
        setStatusMessage(`Opening saved room #${roomCode}...`);
        await handleJoinByCode(roomCode);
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
                setStatusMessage(`Room #${targetCode} removed from your saved list.`);
            }
            setMyRooms((prev) => prev.filter((r) => r.roomCode !== targetCode));
            setConfirmDeleteCode(null);
        } catch (err) {
            setError(err.response?.data?.message || "Failed to update saved room");
        } finally {
            setDeletingCode(null);
        }
    };

    // 3. Logout Handler
    const handleLogout = () => {
        logout();
        navigate("/login");
    };

    return (
        <div style={{ width: '100%', maxWidth: '900px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '26px', paddingBottom: '64px' }}>
            
            {/* Top Navbar */}
            <header className="glass-card dashboard-header">
                <div className="dashboard-brand">
                    <img src="/favicon.svg" alt="WatchTogether Logo" className="dashboard-brand-logo" />
                    <h1 className="text-gradient dashboard-brand-title">WatchTogether</h1>
                </div>

                <div className="dashboard-user-actions">
                    <div className="dashboard-user-badge-wrap">
                        <span className={isGuest ? "badge badge-purple" : "badge badge-cyan"}>
                            {isGuest ? "Guest" : "Member"}
                        </span>
                        <span className="dashboard-username" title={user?.name || "User"}>
                            {user?.name || "User"}
                        </span>
                    </div>

                    <button onClick={handleLogout} className="btn btn-secondary dashboard-logout-btn">
                        Logout
                    </button>
                </div>
            </header>

            {/* Notification / Status Message */}
            {statusMessage && (
                <div style={{ padding: '12px 18px', background: 'rgba(0, 240, 255, 0.1)', border: '1px solid var(--neon-cyan)', borderRadius: 'var(--radius-md)', color: 'var(--neon-cyan)', fontSize: '0.9rem' }}>
                    {statusMessage}
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div style={{ padding: '12px 18px', background: 'rgba(255, 51, 102, 0.1)', border: '1px solid var(--neon-red)', borderRadius: 'var(--radius-md)', color: 'var(--neon-red)', fontSize: '0.9rem' }}>
                    {error}
                </div>
            )}

            {/* Hero / Action Cards Grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '20px' }}>
                
                {/* Card 1: Create Watch Party */}
                <form onSubmit={handleCreateRoom} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '20px' }}>
                    <div>
                        <h2 style={{ fontSize: '1.4rem', marginBottom: '8px' }}>Create Room</h2>
                        <p className="text-muted" style={{ fontSize: '0.9rem', lineHeight: '1.5' }}>
                            {isGuest
                                ? "Start a temporary guest room with a 6-digit code. Guest rooms expire when empty."
                                : "Start a new room saved to your account. All songs you add stay saved until you delete the room."}
                        </p>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        {!isGuest && (
                            <div className="input-group">
                                <input
                                    type="text"
                                    className="input-field"
                                    placeholder="Room name (e.g. Late Night Vibes)"
                                    value={roomName}
                                    onChange={(e) => setRoomName(e.target.value)}
                                    maxLength={50}
                                />
                            </div>
                        )}

                        <button 
                            type="submit"
                            className="btn btn-neon" 
                            disabled={isCreating}
                            style={{ width: '100%' }}
                        >
                            {isCreating ? "Generating Room..." : "Create New Room"}
                        </button>
                    </div>
                </form>

                {/* Card 2: Join Watch Party */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '20px' }}>
                    <div>
                        <h2 style={{ fontSize: '1.4rem', marginBottom: '8px' }}>Join Room</h2>
                        <p className="text-muted" style={{ fontSize: '0.9rem', lineHeight: '1.5' }}>
                            Have a room code from a friend? Enter the 6-digit code below to join their active watch session.
                        </p>
                    </div>

                    <form onSubmit={handleJoinRoom} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div className="input-group">
                            <input 
                                type="text"
                                className="input-field"
                                placeholder="Enter 6-digit code (e.g. 482019)"
                                value={joinCode}
                                onChange={(e) => setJoinCode(e.target.value)}
                                maxLength={6}
                                style={{ textAlign: 'center', letterSpacing: '4px', fontSize: '1.1rem', fontWeight: 'bold' }}
                            />
                        </div>

                        <button 
                            type="submit" 
                            className="btn btn-purple" 
                            disabled={isJoining}
                            style={{ width: '100%' }}
                        >
                            {isJoining ? "Checking Code..." : "Join Room"}
                        </button>
                    </form>
                </div>

            </div>

            {/* Saved Host Rooms Section (Non-Guest Accounts Only) */}
            {!isGuest ? (
                <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
                        <div>
                            <h2 style={{ fontSize: '1.25rem', marginBottom: '4px' }}>My Saved Rooms</h2>
                            <p className="text-muted" style={{ fontSize: '0.85rem' }}>
                                Reopen any room in 1 click with all your saved songs. Friends can join only while you are active inside.
                            </p>
                        </div>
                        <span className="badge badge-cyan">{myRooms.length} saved</span>
                    </div>

                    {loadingRooms ? (
                        <div className="text-muted" style={{ fontSize: '0.9rem', padding: '12px 0' }}>
                            Loading your saved rooms...
                        </div>
                    ) : myRooms.length === 0 ? (
                        <div style={{ padding: '16px', borderRadius: 'var(--radius-md)', border: '1px dashed var(--border-subtle)', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
                            No saved rooms yet. Create a room above and it will stay saved right here in your account.
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 250px), 1fr))', gap: '14px' }}>
                            {myRooms.map((r) => (
                                <div
                                    key={r._id || r.roomCode}
                                    style={{
                                        padding: '16px',
                                        borderRadius: 'var(--radius-md)',
                                        background: 'rgba(255, 255, 255, 0.03)',
                                        border: '1px solid var(--border-subtle)',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        justifyContent: 'space-between',
                                        gap: '14px'
                                    }}
                                >
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                            <span style={{ fontWeight: 700, fontSize: '1rem', color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                {r.name}
                                            </span>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                                <span
                                                    style={{
                                                        fontSize: '0.68rem',
                                                        fontWeight: 700,
                                                        padding: '2px 7px',
                                                        borderRadius: 'var(--radius-full)',
                                                        background: r.isHost ? 'rgba(0, 240, 255, 0.12)' : 'rgba(168, 85, 247, 0.14)',
                                                        color: r.isHost ? 'var(--neon-cyan)' : 'var(--neon-purple)'
                                                    }}
                                                >
                                                    {r.isHost ? 'Host' : 'Saved'}
                                                </span>
                                                <span
                                                    style={{
                                                        fontSize: '0.68rem',
                                                        fontWeight: 700,
                                                        padding: '2px 7px',
                                                        borderRadius: 'var(--radius-full)',
                                                        background: r.isActive ? 'rgba(0, 255, 136, 0.14)' : 'rgba(148, 163, 184, 0.12)',
                                                        color: r.isActive ? 'var(--neon-green)' : 'var(--text-muted)'
                                                    }}
                                                >
                                                    {r.isActive ? 'Live' : r.isHost ? 'Ready' : 'Offline'}
                                                </span>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                                            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--neon-cyan)', fontWeight: 600 }}>
                                                #{r.roomCode}
                                            </span>
                                            <span>•</span>
                                            <span>
                                                {r.trackCount} {r.trackCount === 1 ? 'song' : 'songs'}
                                            </span>
                                            {!r.isHost && r.hostName && (
                                                <>
                                                    <span>•</span>
                                                    <span>by {r.hostName}</span>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {confirmDeleteCode === r.roomCode ? (
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteSavedRoom(r)}
                                                disabled={deletingCode === r.roomCode}
                                                className="btn btn-secondary"
                                                style={{ flex: 1, padding: '8px 10px', fontSize: '0.8rem', color: '#ff3366', borderColor: 'rgba(255, 51, 102, 0.45)' }}
                                            >
                                                {deletingCode === r.roomCode ? 'Removing...' : r.isHost ? 'Confirm Delete' : 'Confirm Remove'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDeleteCode(null)}
                                                className="btn btn-secondary"
                                                style={{ padding: '8px 10px', fontSize: '0.8rem' }}
                                            >
                                                Cancel
                                            </button>
                                        </div>
                                    ) : (
                                        <div style={{ display: 'flex', gap: '8px' }}>
                                            <button
                                                type="button"
                                                onClick={() => handleOpenSavedRoom(r.roomCode)}
                                                disabled={openingCode === r.roomCode || (!r.isHost && !r.isActive)}
                                                className={r.isHost || r.isActive ? "btn btn-neon" : "btn btn-secondary"}
                                                style={{
                                                    flex: 1,
                                                    padding: '8px 12px',
                                                    fontSize: '0.84rem',
                                                    opacity: (!r.isHost && !r.isActive) ? 0.6 : 1,
                                                    cursor: (!r.isHost && !r.isActive) ? 'not-allowed' : 'pointer'
                                                }}
                                                title={!r.isHost && !r.isActive ? "Waiting for host to open this room" : "Enter room"}
                                            >
                                                {openingCode === r.roomCode
                                                    ? 'Opening...'
                                                    : !r.isHost && !r.isActive
                                                        ? 'Host Offline'
                                                        : r.isHost
                                                            ? 'Open Room'
                                                            : 'Join Room'}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setConfirmDeleteCode(r.roomCode)}
                                                className="btn btn-secondary"
                                                style={{ padding: '8px 12px', fontSize: '0.82rem', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                                                title={r.isHost ? "Delete saved room permanently" : "Remove from your saved rooms"}
                                            >
                                                {r.isHost ? 'Delete' : 'Remove'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            ) : (
                <div style={{ padding: '14px 18px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-subtle)', background: 'rgba(168, 85, 247, 0.08)', color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                    You are using a temporary Guest session. Sign in with Email or Google to permanently save rooms and song queues to your account.
                </div>
            )}

        </div>
    );
};

export default HomePage;
