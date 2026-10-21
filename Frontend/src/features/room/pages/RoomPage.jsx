import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getRoomDetails, leaveRoom } from "../services/roomService";
import { useAuth } from "../../../context/AuthContext";

export const RoomPage = () => {
    const { roomCode } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const audioRef = useRef(null);

    // Room Data State
    const [room, setRoom] = useState(null);
    const [loading, setLoading] = useState(true);

    // Audio Playback States
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(0.8);
    const [permission, setPermission] = useState("admins"); // 'everyone' or 'admins'
    const [activeTab, setActiveTab] = useState("chat");

    // Tracks / Queue
    const [searchQuery, setSearchQuery] = useState("");
    const [tracks, setTracks] = useState([]);
    const [currentTrackIndex, setCurrentTrackIndex] = useState(0);

    // Chat
    const [messages, setMessages] = useState([]);
    const [chatInput, setChatInput] = useState("");

    // Default tracks for "Load default tracks" button
    const defaultPlaylist = [
        {
            id: 1,
            title: "Synthwave Sunset",
            artist: "CyberBeats",
            duration: "03:45",
            src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3"
        },
        {
            id: 2,
            title: "Midnight Chill Session",
            artist: "Lofi City",
            duration: "04:12",
            src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3"
        },
        {
            id: 3,
            title: "Neon Horizon",
            artist: "Aura Sound",
            duration: "03:20",
            src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3"
        }
    ];

    // Fetch Room Details
    useEffect(() => {
        const fetchRoomData = async () => {
            try {
                setLoading(true);
                const data = await getRoomDetails(roomCode);
                setRoom(data.room);
            } catch (err) {
                console.error("Room fetch error:", err);
            } finally {
                setLoading(false);
            }
        };

        if (roomCode) {
            fetchRoomData();
        }
    }, [roomCode]);

    // Audio Controls
    const togglePlay = () => {
        if (!audioRef.current) return;
        if (isPlaying) {
            audioRef.current.pause();
            setIsPlaying(false);
        } else {
            audioRef.current.play().catch(console.error);
            setIsPlaying(true);
        }
    };

    const handleSeek = (e) => {
        const newTime = parseFloat(e.target.value);
        if (audioRef.current) {
            audioRef.current.currentTime = newTime;
            setCurrentTime(newTime);
        }
    };

    const handleVolume = (e) => {
        const newVol = parseFloat(e.target.value);
        setVolume(newVol);
        if (audioRef.current) {
            audioRef.current.volume = newVol;
        }
    };

    const formatTime = (time) => {
        if (!time || isNaN(time)) return "00:00";
        const m = Math.floor(time / 60);
        const s = Math.floor(time % 60);
        return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
    };

    const handleLoadDefaultTracks = () => {
        setTracks(defaultPlaylist);
        setCurrentTrackIndex(0);
        setIsPlaying(false);
    };

    const handleSendMessage = (e) => {
        e.preventDefault();
        if (!chatInput.trim()) return;
        setMessages((prev) => [
            ...prev,
            { id: Date.now(), sender: user?.name || "You", text: chatInput.trim(), time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
        ]);
        setChatInput("");
    };

    const currentTrack = tracks[currentTrackIndex] || null;

    if (loading) {
        return (
            <div style={{ height: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0b0e", color: "#6b7280" }}>
                Connecting to Room #{roomCode}...
            </div>
        );
    }

    return (
        <div style={{ height: "100vh", width: "100vw", display: "flex", flexDirection: "column", background: "#0a0b0e", color: "#f3f4f6", overflow: "hidden", fontFamily: "var(--font-main)" }}>
            
            {/* Hidden Audio */}
            {currentTrack && (
                <audio 
                    ref={audioRef}
                    src={currentTrack.src}
                    onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
                    onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
                    onEnded={() => setIsPlaying(false)}
                />
            )}

            {/* 1. TOP HEADER BAR */}
            <header style={{ 
                height: "40px", 
                borderBottom: "1px solid rgba(255, 255, 255, 0.06)", 
                display: "flex", 
                alignItems: "center", 
                justifyContent: "space-between", 
                padding: "0 16px",
                fontSize: "0.78rem",
                color: "#9ca3af",
                background: "#0a0b0e",
                userSelect: "none"
            }}>
                {/* Left Header info */}
                <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#10b981", fontWeight: 600 }}>
                        <span>👑</span>
                        <span style={{ color: "#f3f4f6" }}>Beatsync</span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981", display: "inline-block" }}></span>
                        <span>16/16</span>
                    </div>

                    <span># {roomCode}</span>
                    <span>👤 {room?.member?.length || 1} user</span>
                    <span style={{ color: "rgba(255, 255, 255, 0.15)" }}>|</span>
                    <span style={{ color: "#6b7280" }}>Offset: -20.51ms &nbsp; RTT: 332.30ms &nbsp; OL: 0ms</span>
                </div>

                {/* Right Header icons */}
                <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                    <button onClick={() => { leaveRoom(roomCode); navigate("/"); }} style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer", fontSize: "0.75rem" }}>
                        Leave
                    </button>
                    <span style={{ cursor: "pointer" }}>💬</span>
                    <span style={{ cursor: "pointer" }}>🐙</span>
                </div>
            </header>

            {/* 2. MAIN 3-COLUMN BODY */}
            <div style={{ flex: 1, display: "grid", gridTemplateColumns: "260px 1fr 320px", overflow: "hidden" }}>
                
                {/* === COLUMN 1: LEFT SIDEBAR === */}
                <aside style={{ 
                    borderRight: "1px solid rgba(255, 255, 255, 0.06)", 
                    padding: "16px", 
                    display: "flex", 
                    flexDirection: "column", 
                    justifyContent: "space-between",
                    background: "#0c0d12"
                }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                        
                        {/* Room Code with QR */}
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "6px", fontWeight: 700, fontSize: "0.95rem" }}>
                                <span style={{ color: "#9ca3af" }}>#</span>
                                <span>Room {roomCode}</span>
                            </div>
                            <button 
                                onClick={() => navigator.clipboard.writeText(roomCode)} 
                                style={{ background: "transparent", border: "none", color: "#6b7280", cursor: "pointer", fontSize: "0.85rem" }}
                                title="Copy Room Code"
                            >
                                🔲 QR
                            </button>
                        </div>

                        {/* Playback Permissions */}
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#6b7280", letterSpacing: "0.08em" }}>
                                PLAYBACK PERMISSIONS
                            </div>

                            <div style={{ display: "flex", background: "#14161f", padding: "3px", borderRadius: "8px", gap: "2px" }}>
                                <button 
                                    onClick={() => setPermission("everyone")}
                                    style={{ 
                                        flex: 1, 
                                        padding: "6px 0", 
                                        borderRadius: "6px", 
                                        border: "none", 
                                        cursor: "pointer", 
                                        fontSize: "0.75rem", 
                                        fontWeight: 600,
                                        background: permission === "everyone" ? "#222533" : "transparent",
                                        color: permission === "everyone" ? "#fff" : "#6b7280"
                                    }}
                                >
                                    👥 Everyone
                                </button>
                                <button 
                                    onClick={() => setPermission("admins")}
                                    style={{ 
                                        flex: 1, 
                                        padding: "6px 0", 
                                        borderRadius: "6px", 
                                        border: "none", 
                                        cursor: "pointer", 
                                        fontSize: "0.75rem", 
                                        fontWeight: 600,
                                        background: permission === "admins" ? "#f59e0b" : "transparent",
                                        color: permission === "admins" ? "#000" : "#6b7280"
                                    }}
                                >
                                    👑 Admins
                                </button>
                            </div>
                        </div>

                        {/* Connected Users */}
                        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "0.7rem", fontWeight: 700, color: "#6b7280", letterSpacing: "0.08em" }}>
                                <span>CONNECTED USERS</span>
                                <span style={{ background: "#1e212d", color: "#9ca3af", padding: "1px 6px", borderRadius: "10px", fontSize: "0.65rem" }}>
                                    {room?.member?.length || 1}
                                </span>
                            </div>

                            {/* User card pill */}
                            <div style={{ 
                                display: "flex", 
                                alignItems: "center", 
                                justifyContent: "space-between", 
                                background: "#14161f", 
                                padding: "8px 12px", 
                                borderRadius: "8px",
                                border: "1px solid rgba(255, 255, 255, 0.03)"
                            }}>
                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                    <span style={{ fontSize: "1rem" }}>🇮🇳</span>
                                    <span style={{ fontSize: "0.85rem", fontWeight: 500 }}>
                                        {user?.name || "lovely-eagle"}
                                    </span>
                                </div>
                                <span style={{ background: "#10b981", color: "#000", fontWeight: 700, fontSize: "0.65rem", padding: "2px 8px", borderRadius: "12px" }}>
                                    You
                                </span>
                            </div>
                        </div>

                    </div>

                    {/* Bottom Tips & Upload card */}
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                        <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                            <div style={{ fontWeight: 600, color: "#9ca3af", marginBottom: "4px" }}>Tips</div>
                            <div>• Play on speaker directly. Don't use Bluetooth.</div>
                        </div>

                        <div style={{ 
                            background: "#14161f", 
                            border: "1px dashed rgba(255, 255, 255, 0.1)", 
                            borderRadius: "10px", 
                            padding: "12px", 
                            display: "flex", 
                            alignItems: "center", 
                            gap: "10px",
                            cursor: "pointer"
                        }}>
                            <div style={{ width: "28px", height: "28px", borderRadius: "6px", background: "#10b981", color: "#000", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>
                                +
                            </div>
                            <div>
                                <div style={{ fontSize: "0.8rem", fontWeight: 600 }}>Upload audio</div>
                                <div style={{ fontSize: "0.7rem", color: "#6b7280" }}>Add music to queue</div>
                            </div>
                        </div>
                    </div>
                </aside>

                {/* === COLUMN 2: CENTER WORKSPACE === */}
                <main style={{ 
                    display: "flex", 
                    flexDirection: "column", 
                    background: "#08090c", 
                    overflowY: "auto",
                    padding: "16px 24px"
                }}>
                    
                    {/* Search Bar with cmd+k */}
                    <div style={{ 
                        display: "flex", 
                        alignItems: "center", 
                        background: "#12141a", 
                        border: "1px solid rgba(255, 255, 255, 0.08)", 
                        borderRadius: "10px", 
                        padding: "8px 14px",
                        gap: "10px"
                    }}>
                        <span style={{ color: "#6b7280", fontSize: "0.9rem" }}>🔍</span>
                        <input 
                            type="text" 
                            placeholder="What do you want to play?"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            style={{ 
                                flex: 1, 
                                background: "transparent", 
                                border: "none", 
                                color: "#f3f4f6", 
                                outline: "none",
                                fontSize: "0.85rem"
                            }}
                        />
                        <span style={{ 
                            background: "#1e212a", 
                            border: "1px solid rgba(255, 255, 255, 0.08)", 
                            color: "#6b7280", 
                            padding: "2px 6px", 
                            borderRadius: "4px", 
                            fontSize: "0.7rem",
                            fontFamily: "var(--font-mono)"
                        }}>
                            ⌘K
                        </span>
                    </div>

                    <div style={{ fontSize: "0.65rem", color: "#6b7280", marginTop: "8px", letterSpacing: "0.08em" }}>
                        ⚡ [EXPERIMENTAL FREE BETA]
                    </div>

                    {/* Center Area: Empty State or Track List */}
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
                        
                        {tracks.length === 0 ? (
                            <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
                                <p style={{ fontSize: "0.95rem", color: "#9ca3af" }}>No tracks yet</p>
                                <button 
                                    onClick={handleLoadDefaultTracks}
                                    style={{ 
                                        background: "#ffffff", 
                                        color: "#000000", 
                                        fontWeight: 600, 
                                        fontSize: "0.85rem", 
                                        padding: "8px 20px", 
                                        borderRadius: "20px", 
                                        border: "none", 
                                        cursor: "pointer" 
                                    }}
                                >
                                    Load default tracks
                                </button>
                            </div>
                        ) : (
                            <div style={{ width: "100%", maxWidth: "600px", display: "flex", flexDirection: "column", gap: "8px" }}>
                                <div style={{ fontSize: "0.8rem", color: "#6b7280", fontWeight: 700, marginBottom: "4px" }}>
                                    QUEUE ({tracks.length} TRACKS)
                                </div>

                                {tracks.map((t, idx) => (
                                    <div 
                                        key={t.id} 
                                        onClick={() => { setCurrentTrackIndex(idx); setIsPlaying(true); }}
                                        style={{ 
                                            display: "flex", 
                                            alignItems: "center", 
                                            justifyContent: "space-between", 
                                            padding: "10px 14px", 
                                            background: currentTrackIndex === idx ? "#181b24" : "#101218",
                                            border: currentTrackIndex === idx ? "1px solid #10b981" : "1px solid rgba(255, 255, 255, 0.04)",
                                            borderRadius: "8px",
                                            cursor: "pointer"
                                        }}
                                    >
                                        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                                            <span style={{ color: currentTrackIndex === idx ? "#10b981" : "#6b7280", fontSize: "0.8rem", width: "16px" }}>
                                                {currentTrackIndex === idx && isPlaying ? "▶" : idx + 1}
                                            </span>
                                            <div>
                                                <div style={{ fontSize: "0.85rem", fontWeight: 600, color: currentTrackIndex === idx ? "#10b981" : "#fff" }}>
                                                    {t.title}
                                                </div>
                                                <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>{t.artist}</div>
                                            </div>
                                        </div>
                                        <span style={{ fontSize: "0.75rem", color: "#6b7280" }}>{t.duration}</span>
                                    </div>
                                ))}
                            </div>
                        )}

                    </div>

                </main>

                {/* === COLUMN 3: RIGHT SIDEBAR (CHAT) === */}
                <aside style={{ 
                    borderLeft: "1px solid rgba(255, 255, 255, 0.06)", 
                    display: "flex", 
                    flexDirection: "column", 
                    background: "#0c0d12"
                }}>
                    
                    {/* Chat Tabs */}
                    <div style={{ display: "flex", padding: "12px 16px", gap: "8px", borderBottom: "1px solid rgba(255, 255, 255, 0.04)" }}>
                        <button 
                            onClick={() => setActiveTab("chat")}
                            style={{ 
                                flex: 1, 
                                display: "flex", 
                                alignItems: "center", 
                                justifyContent: "center", 
                                gap: "6px", 
                                padding: "6px 0", 
                                borderRadius: "8px", 
                                border: "none", 
                                fontSize: "0.8rem", 
                                fontWeight: 600,
                                cursor: "pointer",
                                background: activeTab === "chat" ? "#1a1c26" : "transparent",
                                color: activeTab === "chat" ? "#fff" : "#6b7280"
                            }}
                        >
                            <span>💬</span>
                            <span>Chat</span>
                        </button>

                        <button 
                            onClick={() => setActiveTab("spatial")}
                            style={{ 
                                flex: 1, 
                                display: "flex", 
                                alignItems: "center", 
                                justifyContent: "center", 
                                gap: "6px", 
                                padding: "6px 0", 
                                borderRadius: "8px", 
                                border: "none", 
                                fontSize: "0.8rem", 
                                fontWeight: 600,
                                cursor: "pointer",
                                background: activeTab === "spatial" ? "#1a1c26" : "transparent",
                                color: activeTab === "spatial" ? "#fff" : "#6b7280"
                            }}
                        >
                            <span>🌐</span>
                            <span>Spatial</span>
                        </button>
                    </div>

                    {/* Chat Messages Body */}
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "16px", overflowY: "auto" }}>
                        
                        {messages.length === 0 ? (
                            <div style={{ textAlign: "center", color: "#6b7280", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                                <span style={{ fontSize: "2rem", opacity: 0.4 }}>💬</span>
                                <div style={{ fontSize: "0.9rem", fontWeight: 600, color: "#9ca3af" }}>No messages yet</div>
                                <div style={{ fontSize: "0.75rem" }}>Start the conversation</div>
                            </div>
                        ) : (
                            <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: "10px", justifyContent: "flex-start" }}>
                                {messages.map((m) => (
                                    <div key={m.id} style={{ background: "#14161f", padding: "8px 12px", borderRadius: "8px" }}>
                                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.7rem", color: "#6b7280", marginBottom: "2px" }}>
                                            <span style={{ fontWeight: 600, color: "#10b981" }}>{m.sender}</span>
                                            <span>{m.time}</span>
                                        </div>
                                        <div style={{ fontSize: "0.85rem", color: "#e5e7eb" }}>{m.text}</div>
                                    </div>
                                ))}
                            </div>
                        )}

                    </div>

                    {/* Chat Input */}
                    <form onSubmit={handleSendMessage} style={{ padding: "12px 16px", borderTop: "1px solid rgba(255, 255, 255, 0.04)" }}>
                        <input 
                            type="text" 
                            placeholder="Message"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            style={{ 
                                width: "100%", 
                                background: "#12141a", 
                                border: "1px solid rgba(255, 255, 255, 0.08)", 
                                borderRadius: "8px", 
                                padding: "10px 14px", 
                                color: "#f3f4f6", 
                                outline: "none", 
                                fontSize: "0.85rem" 
                            }}
                        />
                    </form>

                </aside>

            </div>

            {/* 3. BOTTOM PERSISTENT PLAYER BAR */}
            <footer style={{ 
                height: "64px", 
                borderTop: "1px solid rgba(255, 255, 255, 0.06)", 
                background: "#08090c", 
                display: "grid", 
                gridTemplateColumns: "240px 1fr 240px", 
                alignItems: "center", 
                padding: "0 20px",
                userSelect: "none"
            }}>
                
                {/* Left: Sync offsets & metronome */}
                <div style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "0.75rem", color: "#6b7280" }}>
                    <span style={{ cursor: "pointer" }}>«</span>
                    <span style={{ color: "#9ca3af", fontFamily: "var(--font-mono)" }}>+0ms</span>
                    <span style={{ cursor: "pointer" }}>»</span>
                    
                    <span style={{ background: "#1a1c26", padding: "2px 6px", borderRadius: "4px", fontSize: "0.65rem", color: "#9ca3af" }}>
                        50
                    </span>

                    <button style={{ background: "#14161f", border: "1px solid rgba(255, 255, 255, 0.06)", color: "#9ca3af", padding: "3px 8px", borderRadius: "12px", fontSize: "0.7rem", cursor: "pointer", display: "flex", alignItems: "center", gap: "4px" }}>
                        <span>⏱️</span>
                        <span>metronome</span>
                    </button>
                </div>

                {/* Center: Controls + Progress Bar */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", maxWidth: "600px", margin: "0 auto", width: "100%" }}>
                    
                    {/* Buttons: Shuffle, Prev, Play/Pause, Next, Repeat */}
                    <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
                        <button style={{ background: "transparent", border: "none", color: "#6b7280", cursor: "pointer", fontSize: "0.9rem" }}>
                            🔀
                        </button>
                        <button 
                            onClick={() => setCurrentTrackIndex((prev) => (prev > 0 ? prev - 1 : tracks.length - 1))}
                            style={{ background: "transparent", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: "0.9rem" }}
                        >
                            ⏮
                        </button>
                        
                        {/* Big White Circular Play/Pause */}
                        <button 
                            onClick={togglePlay}
                            style={{ 
                                width: "32px", 
                                height: "32px", 
                                borderRadius: "50%", 
                                background: "#ffffff", 
                                color: "#000000", 
                                border: "none", 
                                display: "flex", 
                                alignItems: "center", 
                                justifyContent: "center", 
                                cursor: "pointer",
                                fontSize: "0.85rem",
                                fontWeight: 900
                            }}
                        >
                            {isPlaying ? "❚❚" : "▶"}
                        </button>

                        <button 
                            onClick={() => setCurrentTrackIndex((prev) => (prev < tracks.length - 1 ? prev + 1 : 0))}
                            style={{ background: "transparent", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: "0.9rem" }}
                        >
                            ⏭
                        </button>
                        <button style={{ background: "transparent", border: "none", color: "#10b981", cursor: "pointer", fontSize: "0.9rem" }}>
                            🔁
                        </button>
                    </div>

                    {/* Timeline Slider with time */}
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%" }}>
                        <span style={{ fontSize: "0.7rem", color: "#6b7280", fontFamily: "var(--font-mono)" }}>
                            {formatTime(currentTime)}
                        </span>
                        
                        <input 
                            type="range"
                            min="0"
                            max={duration || 100}
                            value={currentTime}
                            onChange={handleSeek}
                            style={{ 
                                flex: 1, 
                                accentColor: "#ffffff", 
                                cursor: "pointer", 
                                height: "3px",
                                background: "rgba(255, 255, 255, 0.15)"
                            }}
                        />

                        <span style={{ fontSize: "0.7rem", color: "#6b7280", fontFamily: "var(--font-mono)" }}>
                            {formatTime(duration)}
                        </span>
                    </div>

                </div>

                {/* Right: Volume */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "8px" }}>
                    <span style={{ color: "#6b7280", fontSize: "0.85rem" }}>🔊</span>
                    <input 
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={volume}
                        onChange={handleVolume}
                        style={{ width: "80px", accentColor: "#ffffff", cursor: "pointer", height: "3px" }}
                    />
                </div>

            </footer>

        </div>
    );
};

export default RoomPage;