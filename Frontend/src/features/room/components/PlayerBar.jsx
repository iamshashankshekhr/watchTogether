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
    onNext,
    canControl = true
}) => {
    const formatTime = (time) => {
        if (!time || isNaN(time)) return "00:00";
        const m = Math.floor(time / 60);
        const s = Math.floor(time % 60);
        return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
    };

    return (
        <footer className="player-bar-container">
            
            {/* Left: Current Track Details */}
            <div className="player-track-info">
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
            <div className="player-center-controls">
                
                {/* Control Buttons: Prev, Play/Pause, Next */}
                <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
                    <button 
                        type="button"
                        onClick={onPrev}
                        disabled={!canControl}
                        title={!canControl ? "Controls locked to Host" : "Previous track"}
                        style={{ 
                            background: "transparent", 
                            border: "none", 
                            color: canControl ? "#9ca3af" : "#4b5563", 
                            cursor: canControl ? "pointer" : "not-allowed", 
                            fontSize: "0.8rem", 
                            fontWeight: 700 
                        }}
                    >
                        PREV
                    </button>
                    
                    {/* Circular Play/Pause */}
                    <button 
                        type="button"
                        onClick={togglePlay}
                        disabled={!currentTrack || !canControl}
                        title={!canControl ? "Controls locked to Host" : isPlaying ? "Pause" : "Play"}
                        style={{ 
                            width: "32px", 
                            height: "32px", 
                            borderRadius: "50%", 
                            background: !canControl ? "#4b5563" : currentTrack ? "#ffffff" : "#4b5563", 
                            color: "#000000", 
                            border: "none", 
                            display: "flex", 
                            alignItems: "center", 
                            justifyContent: "center", 
                            cursor: (!currentTrack || !canControl) ? "not-allowed" : "pointer",
                            fontSize: "0.85rem",
                            fontWeight: 900,
                            opacity: canControl ? 1 : 0.6
                        }}
                    >
                        {isPlaying ? "||" : ">"}
                    </button>

                    <button 
                        type="button"
                        onClick={onNext}
                        disabled={!canControl}
                        title={!canControl ? "Controls locked to Host" : "Next track"}
                        style={{ 
                            background: "transparent", 
                            border: "none", 
                            color: canControl ? "#9ca3af" : "#4b5563", 
                            cursor: canControl ? "pointer" : "not-allowed", 
                            fontSize: "0.8rem", 
                            fontWeight: 700 
                        }}
                    >
                        NEXT
                    </button>
                </div>

                {/* Timeline Slider with time */}
                <div style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%" }}>
                    <span style={{ fontSize: "0.7rem", color: "#6b7280", fontFamily: "var(--font-mono)", minWidth: "35px" }}>
                        {formatTime(currentTime)}
                    </span>
                    
                    <input 
                        type="range"
                        min="0"
                        max={duration || 100}
                        value={currentTime}
                        onChange={onSeek}
                        disabled={!canControl}
                        title={!canControl ? "Controls locked to Host" : "Seek track"}
                        style={{ 
                            flex: 1, 
                            accentColor: "#ffffff", 
                            cursor: canControl ? "pointer" : "not-allowed", 
                            height: "3px",
                            opacity: canControl ? 1 : 0.5
                        }}
                    />

                    <span style={{ fontSize: "0.7rem", color: "#6b7280", fontFamily: "var(--font-mono)", minWidth: "35px" }}>
                        {formatTime(duration)}
                    </span>
                </div>

            </div>

            {/* Right: Volume Slider (Desktop) */}
            <div className="player-volume-control">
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
