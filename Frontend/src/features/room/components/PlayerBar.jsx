const PlayerBar = ({ 
    currentTrack, 
    isPlaying = false, 
    togglePlay, 
    currentTime = 0, 
    duration = 0, 
    onSeek, 
    volume = 0.8, 
    onVolumeChange, 
    onPrev, 
    onNext 
}) => {
    const formatTime = (time) => {
        if (!time || isNaN(time)) return "00:00";
        const m = Math.floor(time / 60);
        const s = Math.floor(time % 60);
        return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
    };

    return (
        <footer style={{ 
            height: "68px", 
            borderTop: "1px solid rgba(255, 255, 255, 0.06)", 
            background: "#08090c", 
            display: "grid", 
            gridTemplateColumns: "240px 1fr 240px", 
            alignItems: "center", 
            padding: "0 24px",
            userSelect: "none"
        }}>
            
            {/* Left: Current Track Details */}
            <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                {currentTrack?.image ? (
                    <img 
                        src={currentTrack.image} 
                        alt={currentTrack.title} 
                        style={{ width: "42px", height: "42px", borderRadius: "6px", objectFit: "cover", flexShrink: 0 }}
                    />
                ) : (
                    <div style={{ width: "42px", height: "42px", borderRadius: "6px", background: "#181b24", display: "flex", alignItems: "center", justifyContent: "center", color: "#6b7280", fontSize: "0.7rem", flexShrink: 0 }}>
                        TRACK
                    </div>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0, overflow: "hidden" }}>
                    <div style={{ fontSize: "0.85rem", fontWeight: 600, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {currentTrack ? currentTrack.title : "No track playing"}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "#6b7280", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {currentTrack ? currentTrack.artist : "Search and play a song"}
                    </div>
                </div>
            </div>

            {/* Center: Controls + Timeline Scrubber */}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "4px", maxWidth: "620px", margin: "0 auto", width: "100%" }}>
                
                {/* Control Buttons: Prev, Play/Pause, Next */}
                <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
                    <button 
                        type="button"
                        onClick={onPrev}
                        style={{ background: "transparent", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: "0.8rem", fontWeight: 700 }}
                    >
                        PREV
                    </button>
                    
                    {/* Big White Circular Play/Pause */}
                    <button 
                        type="button"
                        onClick={togglePlay}
                        disabled={!currentTrack}
                        style={{ 
                            width: "32px", 
                            height: "32px", 
                            borderRadius: "50%", 
                            background: currentTrack ? "#ffffff" : "#4b5563", 
                            color: "#000000", 
                            border: "none", 
                            display: "flex", 
                            alignItems: "center", 
                            justifyContent: "center", 
                            cursor: currentTrack ? "pointer" : "not-allowed",
                            fontSize: "0.85rem",
                            fontWeight: 900
                        }}
                    >
                        {isPlaying ? "||" : ">"}
                    </button>

                    <button 
                        type="button"
                        onClick={onNext}
                        style={{ background: "transparent", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: "0.8rem", fontWeight: 700 }}
                    >
                        NEXT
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
                        onChange={onSeek}
                        style={{ 
                            flex: 1, 
                            accentColor: "#ffffff", 
                            cursor: "pointer", 
                            height: "3px" 
                        }}
                    />

                    <span style={{ fontSize: "0.7rem", color: "#6b7280", fontFamily: "var(--font-mono)" }}>
                        {formatTime(duration)}
                    </span>
                </div>

            </div>

            {/* Right: Volume Slider */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", gap: "10px" }}>
                <span style={{ color: "#6b7280", fontSize: "0.75rem" }}>VOL</span>
                <input 
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={onVolumeChange}
                    style={{ width: "80px", accentColor: "#ffffff", cursor: "pointer", height: "3px" }}
                />
            </div>

        </footer>
    );
};

export default PlayerBar;
