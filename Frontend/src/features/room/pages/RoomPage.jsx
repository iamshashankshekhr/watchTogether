import { useState, useRef, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getRoomDetails, leaveRoom } from "../services/RoomService";
import { useAuth } from "../../../context/AuthContext";
import usePing from "../hooks/usePing";

// Modular Components
import RoomSidebar from "../components/RoomSidebar";
import SongQueue from "../components/SongQueue";
import ChatBox from "../components/ChatBox";
import PlayerBar from "../components/PlayerBar";

export const RoomPage = () => {
    const { roomCode } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const audioRef = useRef(null);

    // Room Details
    const [room, setRoom] = useState(null);
    const [loading, setLoading] = useState(true);
    const [permission, setPermission] = useState("admins");

    // Real-time Ping Hook
    const ping = usePing();

    // Audio Playback States (No fake tracks!)
    const [tracks, setTracks] = useState([]);
    const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(0.8);

    // Live Chat State
    const [messages, setMessages] = useState([]);

    // 1. Fetch Room Data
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

    // Audio Handlers
    const togglePlay = () => {
        if (!audioRef.current || tracks.length === 0) return;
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

    const handleAddTrack = (newTrack) => {
        setTracks((prev) => [...prev, newTrack]);
    };

    const handlePlayNow = (track) => {
        setTracks((prev) => {
            const existingIdx = prev.findIndex((t) => t.id === track.id);
            if (existingIdx !== -1) {
                setCurrentTrackIndex(existingIdx);
                setIsPlaying(true);
                return prev;
            } else {
                const updated = [...prev, track];
                setCurrentTrackIndex(updated.length - 1);
                setIsPlaying(true);
                return updated;
            }
        });
    };

    // Auto-play when currentTrack or track index changes while isPlaying is active
    useEffect(() => {
        if (audioRef.current && currentTrack && isPlaying) {
            audioRef.current.play().catch(console.error);
        }
    }, [currentTrackIndex, tracks]);

    const handleSendMessage = (text) => {
        setMessages((prev) => [
            ...prev,
            { 
                id: Date.now(), 
                sender: user?.name || "You", 
                text, 
                time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
            }
        ]);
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
            
            {/* Hidden HTML5 Audio */}
            {currentTrack && (
                <audio 
                    ref={audioRef}
                    src={currentTrack.src}
                    onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
                    onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
                    onEnded={() => setIsPlaying(false)}
                />
            )}

            {/* Top Header Bar */}
            <header style={{ 
                height: "44px", 
                borderBottom: "1px solid rgba(255, 255, 255, 0.06)", 
                display: "flex", 
                alignItems: "center", 
                justifyContent: "space-between", 
                padding: "0 20px",
                fontSize: "0.82rem",
                color: "#9ca3af",
                background: "#0c0d12",
                userSelect: "none"
            }}>
                <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
                    <span style={{ fontWeight: 700, color: "var(--neon-cyan)", fontSize: "0.95rem" }}>WatchTogether</span>
                    <span style={{ color: "rgba(255, 255, 255, 0.15)" }}>|</span>
                    <span style={{ color: "#e5e7eb", fontWeight: 600 }}>Room #{roomCode}</span>
                    <span>{room?.member?.length || 1} online</span>
                    <span style={{ color: "rgba(255, 255, 255, 0.15)" }}>|</span>
                    
                    {/* Real-time Ping Display */}
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", color: "#10b981", fontSize: "0.75rem" }}>
                        <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#10b981", display: "inline-block" }}></span>
                        <span>{ping !== null ? `Ping: ${ping}ms` : "Ping: measuring..."}</span>
                    </div>
                </div>

                <button 
                    onClick={() => { leaveRoom(roomCode); navigate("/"); }} 
                    className="btn btn-secondary" 
                    style={{ padding: "5px 12px", fontSize: "0.75rem", color: "#ef4444", borderColor: "rgba(239, 68, 68, 0.3)" }}
                >
                    Leave Room
                </button>
            </header>

            {/* Main 3-Column Layout */}
            <div style={{ flex: 1, display: "grid", gridTemplateColumns: "270px 1fr 320px", overflow: "hidden" }}>
                
                {/* Column 1: Left Sidebar */}
                <RoomSidebar 
                    roomCode={roomCode}
                    members={room?.member || []}
                    user={user}
                    permission={permission}
                    setPermission={setPermission}
                />

                {/* Column 2: Center Songs & Queue */}
                <SongQueue 
                    tracks={tracks}
                    currentTrackIndex={currentTrackIndex}
                    isPlaying={isPlaying}
                    onSelectTrack={(idx) => { setCurrentTrackIndex(idx); setIsPlaying(true); }}
                    onAddTrack={handleAddTrack}
                    onPlayNow={handlePlayNow}
                />

                {/* Column 3: Right Live Chat */}
                <ChatBox 
                    messages={messages}
                    onSendMessage={handleSendMessage}
                    currentUser={user}
                />

            </div>

            {/* Bottom Persistent Audio Player Bar */}
            <PlayerBar 
                currentTrack={currentTrack}
                isPlaying={isPlaying}
                togglePlay={togglePlay}
                currentTime={currentTime}
                duration={duration}
                onSeek={handleSeek}
                volume={volume}
                onVolumeChange={handleVolume}
                onPrev={() => setCurrentTrackIndex((prev) => (prev > 0 ? prev - 1 : tracks.length - 1))}
                onNext={() => setCurrentTrackIndex((prev) => (prev < tracks.length - 1 ? prev + 1 : 0))}
            />

        </div>
    );
};

export default RoomPage;