import { useState } from "react";

const formatTime = (time) => {
    if (!time || isNaN(time)) return "0:00";
    const m = Math.floor(time / 60);
    const s = Math.floor(time % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
};

const PlayerBar = ({
    variant = "desktop", // "desktop" | "mini"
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
    const [expanded, setExpanded] = useState(false);

    const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

    if (variant === "mini") {
        if (!currentTrack) return null;

        return (
            <>
                {/* Floating Apple Music Mini Player Pill */}
                <div className="am-mini-player" onClick={() => setExpanded(true)}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0, flex: 1 }}>
                        <img
                            src={currentTrack.image || "/pwa-192x192.png"}
                            alt={currentTrack.title}
                            style={{ width: "40px", height: "40px", borderRadius: "8px", objectFit: "cover", flexShrink: 0 }}
                        />
                        <div style={{ minWidth: 0, overflow: "hidden" }}>
                            <div style={{ fontSize: "0.86rem", fontWeight: 600, color: "#ffffff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {currentTrack.title}
                            </div>
                            <div style={{ fontSize: "0.74rem", color: "#8e8e93", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {currentTrack.artist}
                            </div>
                        </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                        <button
                            type="button"
                            onClick={togglePlay}
                            disabled={!canControl}
                            aria-label={isPlaying ? "Pause" : "Play"}
                            style={{
                                width: "34px",
                                height: "34px",
                                borderRadius: "50%",
                                border: "none",
                                background: "transparent",
                                color: canControl ? "#ffffff" : "#636366",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: canControl ? "pointer" : "not-allowed"
                            }}
                        >
                            {isPlaying ? (
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                    <rect x="6" y="4" width="4" height="16" rx="1" />
                                    <rect x="14" y="4" width="4" height="16" rx="1" />
                                </svg>
                            ) : (
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                    <polygon points="6 3 20 12 6 21 6 3" />
                                </svg>
                            )}
                        </button>

                        <button
                            type="button"
                            onClick={onNext}
                            disabled={!canControl}
                            aria-label="Next track"
                            style={{
                                width: "32px",
                                height: "32px",
                                borderRadius: "50%",
                                border: "none",
                                background: "transparent",
                                color: canControl ? "#ffffff" : "#636366",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                cursor: canControl ? "pointer" : "not-allowed"
                            }}
                        >
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                                <polygon points="5 4 15 12 5 20 5 4" />
                                <rect x="17" y="4" width="2.5" height="16" rx="1" />
                            </svg>
                        </button>
                    </div>

                    <div className="am-mini-progress-track">
                        <div className="am-mini-progress-fill" style={{ width: `${progressPercent}%` }} />
                    </div>
                </div>

                {/* Full-Screen Apple Music Now Playing Sheet */}
                {expanded && (
                    <div className="am-now-playing-sheet">
                        <div
                            className="am-now-playing-backdrop"
                            style={{ backgroundImage: currentTrack.image ? `url(${currentTrack.image})` : undefined }}
                        />

                        {/* Drag Handle / Dismiss */}
                        <div style={{ position: "relative", zIndex: 1, display: "flex", justifyContent: "center" }}>
                            <button
                                type="button"
                                onClick={() => setExpanded(false)}
                                aria-label="Close player"
                                style={{
                                    background: "rgba(255, 255, 255, 0.28)",
                                    border: "none",
                                    width: "44px",
                                    height: "5px",
                                    borderRadius: "999px",
                                    cursor: "pointer"
                                }}
                            />
                        </div>

                        {/* Large Cover Art */}
                        <div style={{ position: "relative", zIndex: 1, display: "flex", justifyContent: "center", margin: "18px 0" }}>
                            <img
                                src={currentTrack.image || "/pwa-512x512.png"}
                                alt={currentTrack.title}
                                style={{
                                    width: "min(78vw, 340px)",
                                    aspectRatio: "1 / 1",
                                    borderRadius: "16px",
                                    objectFit: "cover",
                                    boxShadow: "0 24px 60px rgba(0, 0, 0, 0.7)"
                                }}
                            />
                        </div>

                        {/* Track Details + Scrubber + Transport */}
                        <div style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", gap: "20px" }}>
                            <div>
                                <div style={{ fontSize: "1.35rem", fontWeight: 700, color: "#ffffff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                    {currentTrack.title}
                                </div>
                                <div style={{ fontSize: "0.98rem", color: "rgba(255, 255, 255, 0.7)", marginTop: "2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                    {currentTrack.artist}
                                </div>
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                                <input
                                    type="range"
                                    min="0"
                                    max={duration || 100}
                                    value={currentTime}
                                    onChange={onSeek}
                                    disabled={!canControl}
                                    style={{ width: "100%", accentColor: "#ffffff", cursor: canControl ? "pointer" : "not-allowed", height: "4px" }}
                                />
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.75rem", color: "rgba(255,255,255,0.65)", fontFamily: "var(--font-mono)" }}>
                                    <span>{formatTime(currentTime)}</span>
                                    <span>{formatTime(duration)}</span>
                                </div>
                            </div>

                            {/* Large Transport Controls */}
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: "36px" }}>
                                <button
                                    type="button"
                                    onClick={onPrev}
                                    disabled={!canControl}
                                    aria-label="Previous"
                                    style={{ background: "transparent", border: "none", color: canControl ? "#ffffff" : "#636366", cursor: canControl ? "pointer" : "not-allowed" }}
                                >
                                    <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
                                        <rect x="4.5" y="4" width="2.5" height="16" rx="1" />
                                        <polygon points="19 4 9 12 19 20 19 4" />
                                    </svg>
                                </button>

                                <button
                                    type="button"
                                    onClick={togglePlay}
                                    disabled={!canControl}
                                    aria-label={isPlaying ? "Pause" : "Play"}
                                    style={{
                                        width: "66px",
                                        height: "66px",
                                        borderRadius: "50%",
                                        border: "none",
                                        background: "#ffffff",
                                        color: "#000000",
                                        display: "inline-flex",
                                        alignItems: "center",
                                        justifyContent: "center",
                                        cursor: canControl ? "pointer" : "not-allowed"
                                    }}
                                >
                                    {isPlaying ? (
                                        <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                                            <rect x="6" y="4" width="4" height="16" rx="1" />
                                            <rect x="14" y="4" width="4" height="16" rx="1" />
                                        </svg>
                                    ) : (
                                        <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
                                            <polygon points="7 4 21 12 7 20 7 4" />
                                        </svg>
                                    )}
                                </button>

                                <button
                                    type="button"
                                    onClick={onNext}
                                    disabled={!canControl}
                                    aria-label="Next"
                                    style={{ background: "transparent", border: "none", color: canControl ? "#ffffff" : "#636366", cursor: canControl ? "pointer" : "not-allowed" }}
                                >
                                    <svg width="32" height="32" viewBox="0 0 24 24" fill="currentColor">
                                        <polygon points="5 4 15 12 5 20 5 4" />
                                        <rect x="17" y="4" width="2.5" height="16" rx="1" />
                                    </svg>
                                </button>
                            </div>

                            {/* Volume */}
                            <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "4px 0" }}>
                                <span style={{ fontSize: "0.75rem", color: "rgba(255,255,255,0.6)" }}>VOL</span>
                                <input
                                    type="range"
                                    min="0"
                                    max="1"
                                    step="0.05"
                                    value={volume}
                                    onChange={onVolumeChange}
                                    style={{ flex: 1, accentColor: "#ffffff", height: "4px" }}
                                />
                            </div>

                            <button
                                type="button"
                                onClick={() => setExpanded(false)}
                                className="btn btn-secondary"
                                style={{ width: "100%", borderRadius: "999px", background: "rgba(255,255,255,0.12)", border: "none" }}
                            >
                                Minimize
                            </button>
                        </div>
                    </div>
                )}
            </>
        );
    }

    // Desktop Player Bar
    return (
        <footer className="player-bar-container">
            <div className="player-track-info">
                {currentTrack?.image ? (
                    <img
                        src={currentTrack.image}
                        alt={currentTrack.title}
                        style={{ width: "44px", height: "44px", borderRadius: "7px", objectFit: "cover", flexShrink: 0 }}
                    />
                ) : (
                    <div style={{ width: "44px", height: "44px", borderRadius: "7px", background: "#1c1c1e", display: "flex", alignItems: "center", justifyContent: "center", color: "#8e8e93", fontSize: "0.68rem", fontWeight: 700, flexShrink: 0 }}>
                        MUSIC
                    </div>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: "2px", minWidth: 0, overflow: "hidden" }}>
                    <div style={{ fontSize: "0.86rem", fontWeight: 600, color: "#ffffff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {currentTrack ? currentTrack.title : "Not Playing"}
                    </div>
                    <div style={{ fontSize: "0.75rem", color: "#8e8e93", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {currentTrack ? currentTrack.artist : "Search a song to play"}
                    </div>
                </div>
            </div>

            <div className="player-center-controls">
                <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
                    <button
                        type="button"
                        onClick={onPrev}
                        disabled={!canControl}
                        title={!canControl ? "Controls locked to Host" : "Previous track"}
                        style={{ background: "transparent", border: "none", color: canControl ? "#e5e5ea" : "#636366", cursor: canControl ? "pointer" : "not-allowed", display: "inline-flex" }}
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                            <rect x="4.5" y="4" width="2.5" height="16" rx="1" />
                            <polygon points="19 4 9 12 19 20 19 4" />
                        </svg>
                    </button>

                    <button
                        type="button"
                        onClick={togglePlay}
                        disabled={!currentTrack || !canControl}
                        title={!canControl ? "Controls locked to Host" : isPlaying ? "Pause" : "Play"}
                        style={{
                            width: "34px",
                            height: "34px",
                            borderRadius: "50%",
                            background: !currentTrack || !canControl ? "#3a3a3c" : "#ffffff",
                            color: "#000000",
                            border: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: !currentTrack || !canControl ? "not-allowed" : "pointer"
                        }}
                    >
                        {isPlaying ? (
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                                <rect x="6" y="4" width="4" height="16" rx="1" />
                                <rect x="14" y="4" width="4" height="16" rx="1" />
                            </svg>
                        ) : (
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                                <polygon points="7 4 21 12 7 20 7 4" />
                            </svg>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={onNext}
                        disabled={!canControl}
                        title={!canControl ? "Controls locked to Host" : "Next track"}
                        style={{ background: "transparent", border: "none", color: canControl ? "#e5e5ea" : "#636366", cursor: canControl ? "pointer" : "not-allowed", display: "inline-flex" }}
                    >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                            <polygon points="5 4 15 12 5 20 5 4" />
                            <rect x="17" y="4" width="2.5" height="16" rx="1" />
                        </svg>
                    </button>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px", width: "100%" }}>
                    <span style={{ fontSize: "0.7rem", color: "#8e8e93", fontFamily: "var(--font-mono)", minWidth: "35px" }}>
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
                            accentColor: "var(--am-red)",
                            cursor: canControl ? "pointer" : "not-allowed",
                            height: "3px",
                            opacity: canControl ? 1 : 0.5
                        }}
                    />

                    <span style={{ fontSize: "0.7rem", color: "#8e8e93", fontFamily: "var(--font-mono)", minWidth: "35px", textAlign: "right" }}>
                        {formatTime(duration)}
                    </span>
                </div>
            </div>

            <div className="player-volume-control">
                <span style={{ color: "#8e8e93", fontSize: "0.74rem" }}>VOL</span>
                <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={onVolumeChange}
                    style={{ width: "86px", accentColor: "#ffffff", cursor: "pointer", height: "3px" }}
                />
            </div>
        </footer>
    );
};

export default PlayerBar;
