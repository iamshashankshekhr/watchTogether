import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { createRoom, joinRoom } from "../services/dashboardService";

const HomePage = () => {
    const navigate = useNavigate();
    const { user, logout } = useAuth();

    const [joinCode, setJoinCode] = useState("");
    const [isCreating, setIsCreating] = useState(false);
    const [isJoining, setIsJoining] = useState(false);
    const [error, setError] = useState("");
    const [statusMessage, setStatusMessage] = useState("");

    // Console me dekho kaunsa user dashboard pe hai
    useEffect(() => {
        console.log("🟢 Current User on Dashboard 👉", user);
    }, [user]);

    // 1. Create Room Handler
    const handleCreateRoom = async () => {
        setIsCreating(true);
        setError("");
        setStatusMessage("Creating room on backend...");

        console.log("🚀 Sending Create Room request to backend...");

        try {
            const data = await createRoom();
            console.log("✅ Room Created Successfully! Backend Response 👉", data);
            
            setStatusMessage(`Room created! Code: ${data.room.roomCode}`);

            // Video party room me navigate karenge:
            navigate(`/room/${data.room.roomCode}`);
        } catch (err) {
            console.error("❌ Create Room Error 👉", err.response?.data || err.message);
            setError(err.response?.data?.message || "Failed to create room");
            setStatusMessage("");
        } finally {
            setIsCreating(false);
        }
    };

    // 2. Join Room Handler
    const handleJoinRoom = async (e) => {
        e.preventDefault();
        if (!joinCode.trim()) {
            setError("Please enter a 6-digit room code");
            return;
        }

        setIsJoining(true);
        setError("");
        setStatusMessage(`Joining room ${joinCode}...`);

        console.log("🔗 Sending Join Room request for code 👉", joinCode);

        try {
            const data = await joinRoom(joinCode.trim());
            console.log("✅ Joined Room Successfully! Backend Response 👉", data);

            setStatusMessage(`Joined room: ${data.room.roomCode}`);

            // Video party room me navigate karenge:
            navigate(`/room/${data.room.roomCode}`);
        } catch (err) {
            console.error("❌ Join Room Error 👉", err.response?.data || err.message);
            setError(err.response?.data?.message || "Invalid or inactive room code");
            setStatusMessage("");
        } finally {
            setIsJoining(false);
        }
    };

    // 3. Logout Handler
    const handleLogout = () => {
        console.log("🚪 Logging out user 👉", user?.name);
        logout();
        navigate("/login");
    };

    return (
        <div style={{ width: '100%', maxWidth: '900px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '30px' }}>
            
            {/* Top Navbar */}
            <header className="glass-card" style={{ padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '1.6rem' }}>🎬</span>
                    <h1 className="text-gradient" style={{ fontSize: '1.4rem' }}>WatchTogether</h1>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className={user?.isGuest ? "badge badge-purple" : "badge badge-cyan"}>
                            {user?.isGuest ? "⚡ Guest" : "👤 Member"}
                        </span>
                        <span style={{ fontWeight: 600, fontSize: '0.95rem' }}>{user?.name || "Anonymous"}</span>
                    </div>

                    <button onClick={handleLogout} className="btn btn-secondary" style={{ padding: '8px 16px', fontSize: '0.85rem' }}>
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
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px' }}>
                
                {/* Card 1: Create Watch Party */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '20px' }}>
                    <div>
                        <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>🚀</div>
                        <h2 style={{ fontSize: '1.4rem', marginBottom: '8px' }}>Create Watch Party</h2>
                        <p className="text-muted" style={{ fontSize: '0.9rem', lineHeight: '1.5' }}>
                            Start a new private room. You will get a unique 6-digit code to invite friends and sync YouTube videos in real time.
                        </p>
                    </div>

                    <button 
                        onClick={handleCreateRoom} 
                        className="btn btn-neon" 
                        disabled={isCreating}
                        style={{ width: '100%' }}
                    >
                        {isCreating ? "Generating Room..." : "Create New Room"}
                    </button>
                </div>

                {/* Card 2: Join Watch Party */}
                <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '20px' }}>
                    <div>
                        <div style={{ fontSize: '2.5rem', marginBottom: '12px' }}>🔗</div>
                        <h2 style={{ fontSize: '1.4rem', marginBottom: '8px' }}>Join Existing Party</h2>
                        <p className="text-muted" style={{ fontSize: '0.9rem', lineHeight: '1.5' }}>
                            Have a room code from a friend? Enter the 6-digit code below to jump right into their watch session.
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

        </div>
    );
};

export default HomePage;
