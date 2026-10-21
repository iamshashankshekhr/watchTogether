import { useState, useRef, useEffect } from "react";

const MusicPlayer = ({ onPlay, onPause, onSeek }) => {
    const audioRef = useRef(null);

    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(0.8);
    const [trackUrl, setTrackUrl] = useState("");
    
    const [currentTrack, setCurrentTrack] = useState({
        title: "Midnight Drive",
        artist: "Synthwave Session",
        src: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3"
    });

    // Time Formatter helper: seconds to mm:ss
    const formatTime = (timeInSeconds) => {
        if (isNaN(timeInSeconds) || timeInSeconds === null) return "00:00";
        const minutes = Math.floor(timeInSeconds / 60);
        const seconds = Math.floor(timeInSeconds % 60);
        return `${minutes < 10 ? "0" : ""}${minutes}:${seconds < 10 ? "0" : ""}${seconds}`;
    };

    // Toggle Play / Pause
    const togglePlay = () => {
        if (!audioRef.current) return;

        if (isPlaying) {
            audioRef.current.pause();
            setIsPlaying(false);
            if (onPause) onPause(audioRef.current.currentTime);
        } else {
            audioRef.current.play().catch((err) => {
                console.error("Playback error:", err);
            });
            setIsPlaying(true);
            if (onPlay) onPlay(audioRef.current.currentTime);
        }
    };

    // Handle Timeline Scrubbing / Seeking
    const handleSeek = (e) => {
        const newTime = parseFloat(e.target.value);
        if (!audioRef.current) return;
        audioRef.current.currentTime = newTime;
        setCurrentTime(newTime);
        if (onSeek) onSeek(newTime);
    };

    // Handle Volume
    const handleVolume = (e) => {
        const newVolume = parseFloat(e.target.value);
        setVolume(newVolume);
        if (audioRef.current) {
            audioRef.current.volume = newVolume;
        }
    };

    // Load custom track from URL
    const handleLoadCustomTrack = (e) => {
        e.preventDefault();
        if (!trackUrl.trim()) return;

        setCurrentTrack({
            title: "Custom Stream",
            artist: "Shared Audio",
            src: trackUrl.trim()
        });

        setIsPlaying(false);
        setCurrentTime(0);
        setTrackUrl("");
    };

    // Sync volume on mount
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.volume = volume;
        }
    }, []);

    return (
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: "24px", padding: "30px" }}>
            
            {/* Hidden HTML5 Audio Element */}
            <audio 
                ref={audioRef}
                src={currentTrack.src}
                onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
                onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
                onEnded={() => setIsPlaying(false)}
            />

            {/* Vinyl Record Visualizer and Track Info */}
            <div style={{ display: "flex", alignItems: "center", gap: "28px" }}>
                
                {/* Vinyl Disc Animation Container */}
                <div style={{ 
                    width: "120px", 
                    height: "120px", 
                    borderRadius: "50%", 
                    background: "radial-gradient(circle, #1a1a24 20%, #0d0f17 70%, #00f0ff 100%)",
                    border: "3px solid var(--border-neon)",
                    boxShadow: isPlaying ? "0 0 25px var(--neon-cyan-glow)" : "none",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    animation: isPlaying ? "spin 4s linear infinite" : "none",
                    flexShrink: 0
                }}>
                    <div style={{ 
                        width: "36px", 
                        height: "36px", 
                        borderRadius: "50%", 
                        background: "var(--bg-main)",
                        border: "2px solid var(--neon-purple)" 
                    }} />
                </div>

                {/* Track Meta Details */}
                <div style={{ display: "flex", flexDirection: "column", gap: "6px", flex: 1 }}>
                    <span className="badge badge-cyan" style={{ width: "fit-content" }}>
                        Now Playing
                    </span>
                    <h2 style={{ fontSize: "1.4rem", letterSpacing: "-0.01em" }}>
                        {currentTrack.title}
                    </h2>
                    <p className="text-muted" style={{ fontSize: "0.95rem" }}>
                        {currentTrack.artist}
                    </p>
                </div>

            </div>

            {/* Timeline Progress Bar */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <input 
                    type="range"
                    min="0"
                    max={duration || 100}
                    value={currentTime}
                    onChange={handleSeek}
                    style={{ 
                        width: "100%", 
                        accentColor: "var(--neon-cyan)",
                        cursor: "pointer",
                        height: "6px"
                    }}
                />
                
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", color: "var(--text-muted)", fontFamily: "var(--font-mono)" }}>
                    <span>{formatTime(currentTime)}</span>
                    <span>{formatTime(duration)}</span>
                </div>
            </div>

            {/* Main Playback and Volume Controls */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "16px" }}>
                
                {/* Play / Pause Action Button */}
                <button 
                    onClick={togglePlay}
                    className="btn btn-neon"
                    style={{ minWidth: "140px", padding: "12px 28px", fontWeight: 700 }}
                >
                    {isPlaying ? "PAUSE" : "PLAY"}
                </button>

                {/* Volume Slider */}
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                    <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Volume</span>
                    <input 
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={volume}
                        onChange={handleVolume}
                        style={{ width: "90px", accentColor: "var(--neon-purple)", cursor: "pointer" }}
                    />
                </div>

            </div>

            {/* Custom Audio Stream Input Bar */}
            <form onSubmit={handleLoadCustomTrack} style={{ display: "flex", gap: "12px", marginTop: "8px", borderTop: "1px solid var(--border-subtle)", paddingTop: "18px" }}>
                <input 
                    type="text"
                    className="input-field"
                    placeholder="Paste direct audio URL (.mp3 or audio stream)"
                    value={trackUrl}
                    onChange={(e) => setTrackUrl(e.target.value)}
                    style={{ flex: 1, fontSize: "0.9rem" }}
                />
                <button type="submit" className="btn btn-secondary" style={{ whiteSpace: "nowrap" }}>
                    Load Track
                </button>
            </form>

            {/* CSS Animation for spinning disc */}
            <style>{`
                @keyframes spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
            `}</style>

        </div>
    );
};

export default MusicPlayer;
