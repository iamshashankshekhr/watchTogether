import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getRoomDetails, leaveRoom } from "../services/roomService";
import { useAuth } from "../../../context/AuthContext";

export const RoomPage = () => {
    const { roomCode } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [room, setRoom] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [copied, setCopied] = useState(false);
    const [activeTab, setActiveTab] = useState("chat"); // "chat" ya "members"

    // 1. Page load hone par room data fetch karo
    useEffect(() => {
        const fetchRoomData = async () => {
            try {
                setLoading(true);
                setError("");

                const data = await getRoomDetails(roomCode);
                console.log("Room details fetched 👉", data);
                setRoom(data.room);
            } catch (err) {
                console.error("Room fetch error 👉", err);
                setError(err.response?.data?.message || err.message || "Failed to fetch room details");
            } finally {
                setLoading(false);
            }
        };

        if (roomCode) {
            fetchRoomData();
        }
    }, [roomCode]);

    // 2. Room Code Copy Handler
    const handleCopyCode = () => {
        navigator.clipboard.writeText(roomCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    // 3. Leave Room Handler
    const handleLeaveRoom = async () => {
        try {
            await leaveRoom(roomCode);
        } catch (err) {
            console.error("Leave room error 👉", err);
        } finally {
            navigate("/");
        }
    };

    if (loading) {
        return (
            <div style={{ textAlign: "center", padding: "60px 20px" }}>
                <h2 className="text-gradient" style={{ fontSize: "1.8rem", marginBottom: "12px" }}>Loading Watch Room...</h2>
                <p className="text-muted">Connecting to party room {roomCode}</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className="card" style={{ maxWidth: "500px", margin: "40px auto", textAlign: "center" }}>
                <h2 style={{ color: "var(--neon-red)", marginBottom: "12px" }}>Room Unavailable</h2>
                <p className="text-muted" style={{ marginBottom: "20px" }}>{error}</p>
                <button onClick={() => navigate("/")} className="btn btn-secondary">
                    Back to Home
                </button>
            </div>
        );
    }

    return (
        <div style={{ width: "100%", maxWidth: "1400px", margin: "0 auto", display: "flex", flexDirection: "column", gap: "20px" }}>
            
            {/* Top Room Header Bar */}
            <header className="glass-card" style={{ padding: "14px 24px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                
                {/* Room Info & Copy Button */}
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <h1 className="text-gradient" style={{ fontSize: "1.3rem" }}>WatchTogether</h1>
                    
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span className="badge badge-cyan" style={{ fontSize: "0.85rem", letterSpacing: "2px" }}>
                            ROOM: {roomCode}
                        </span>
                        
                        <button 
                            onClick={handleCopyCode} 
                            className="btn btn-secondary" 
                            style={{ padding: "6px 12px", fontSize: "0.8rem" }}
                        >
                            {copied ? "Copied!" : "📋 Copy Code"}
                        </button>
                    </div>
                </div>

                {/* Host Info & Leave Button */}
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                        Host: <span style={{ color: "var(--neon-purple)", fontWeight: 600 }}>{room?.host?.name || "Host"}</span>
                    </div>

                    <button 
                        onClick={handleLeaveRoom} 
                        className="btn btn-danger" 
                        style={{ padding: "6px 14px", fontSize: "0.85rem" }}
                    >
                        Leave Room
                    </button>
                </div>
            </header>

            {/* 2-Column Theater Layout */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 340px", gap: "20px", alignItems: "start" }}>
                
                {/* Left Column: Video Arena */}
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    
                    {/* YouTube Video Player Box */}
                    <div className="card" style={{ padding: "0", overflow: "hidden", position: "relative", aspectRatio: "16 / 9", background: "#000", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <div id="youtube-player" style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)" }}>
                            <div style={{ textAlign: "center" }}>
                                <p style={{ fontSize: "2rem", marginBottom: "8px" }}>🎬</p>
                                <p style={{ fontWeight: 600 }}>YouTube Player Stage</p>
                                <p style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>Video sync hookup ready</p>
                            </div>
                        </div>
                    </div>

                    {/* Change Video Input Bar */}
                    <div className="glass-card" style={{ padding: "14px 20px", display: "flex", gap: "12px", alignItems: "center" }}>
                        <input 
                            type="text" 
                            className="input-field" 
                            placeholder="Paste YouTube Video URL or ID (e.g. dQw4w9WgXcQ)"
                            style={{ flex: 1 }}
                        />
                        <button className="btn btn-neon" style={{ padding: "10px 18px", whiteSpace: "nowrap" }}>
                            Load Video
                        </button>
                    </div>

                </div>

                {/* Right Column: Interactive Sidebar (Chat & Members) */}
                <div className="card" style={{ padding: "16px", height: "650px", display: "flex", flexDirection: "column" }}>
                    
                    {/* Sidebar Tabs */}
                    <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid var(--border-subtle)", paddingBottom: "12px", marginBottom: "12px" }}>
                        <button 
                            onClick={() => setActiveTab("chat")}
                            className={activeTab === "chat" ? "btn btn-neon" : "btn btn-secondary"}
                            style={{ flex: 1, padding: "8px 12px", fontSize: "0.85rem" }}
                        >
                            💬 Live Chat
                        </button>

                        <button 
                            onClick={() => setActiveTab("members")}
                            className={activeTab === "members" ? "btn btn-purple" : "btn btn-secondary"}
                            style={{ flex: 1, padding: "8px 12px", fontSize: "0.85rem" }}
                        >
                            👥 Members ({room?.member?.length || 1})
                        </button>
                    </div>

                    {/* Tab Content: Live Chat */}
                    {activeTab === "chat" && (
                        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                            
                            {/* Messages Container */}
                            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "10px", paddingRight: "4px" }}>
                                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", textAlign: "center", margin: "10px 0" }}>
                                    Room chat started. Say hello to everyone! 👋
                                </div>
                            </div>

                            {/* Chat Input */}
                            <form onSubmit={(e) => e.preventDefault()} style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
                                <input 
                                    type="text" 
                                    className="input-field" 
                                    placeholder="Type a message..."
                                    style={{ fontSize: "0.85rem", padding: "10px 12px" }}
                                />
                                <button type="submit" className="btn btn-neon" style={{ padding: "8px 14px" }}>
                                    Send
                                </button>
                            </form>
                        </div>
                    )}

                    {/* Tab Content: Members List */}
                    {activeTab === "members" && (
                        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "8px" }}>
                            {room?.member?.map((member, index) => (
                                <div key={member._id || index} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 12px", background: "var(--bg-surface-elevated)", borderRadius: "var(--radius-sm)" }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                        <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--neon-green)" }} />
                                        <span style={{ fontSize: "0.9rem", fontWeight: 500 }}>{member.name}</span>
                                    </div>

                                    {member._id === room?.host?._id && (
                                        <span className="badge badge-purple" style={{ fontSize: "0.7rem" }}>HOST</span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}

                </div>

            </div>

        </div>
    );
};

export default RoomPage;