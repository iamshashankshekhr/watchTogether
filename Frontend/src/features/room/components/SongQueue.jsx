import { useState, useEffect } from "react";
import { searchMusic, searchYouTubeMusic, resolveYouTubeUrl } from "../services/musicService";

const isYouTubeLink = (val) =>
    /(?:youtube\.com|youtu\.be|music\.youtube\.com)/i.test(val || "");

const ShuffleIcon = ({ size = 13 }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="16 3 21 3 21 8" />
        <line x1="4" y1="20" x2="21" y2="3" />
        <polyline points="21 16 21 21 16 21" />
        <line x1="15" y1="15" x2="21" y2="21" />
        <line x1="4" y1="4" x2="9" y2="9" />
    </svg>
);

const RECENT_STORAGE_KEY = "wt_recent_searches";

function readRecentSearches() {
    if (typeof window === "undefined") return [];
    try {
        const raw = localStorage.getItem(RECENT_STORAGE_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

const SongQueue = ({
    mode = "all", // "all" (desktop) | "queue" (mobile playlist view) | "search" (mobile search view)
    roomName = "",
    roomCode = "",
    membersCount = 1,
    tracks = [],
    currentTrack = null,
    currentTrackIndex = 0,
    isPlaying = false,
    canControl = true,
    onTogglePlay,
    onSelectTrack,
    onAddTrack,
    onPlayNow,
    onShuffleTracks,
    onRemoveTrack
}) => {
    const [searchSource, setSearchSource] = useState("jiosaavn"); // "jiosaavn" | "youtube"
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const [searchNote, setSearchNote] = useState("");
    const [recentSongs, setRecentSongs] = useState(readRecentSearches);

    // Custom URL modal
    const [showAddModal, setShowAddModal] = useState(false);
    const [newTrackUrl, setNewTrackUrl] = useState("");
    const [newTrackTitle, setNewTrackTitle] = useState("");
    const [isResolvingCustom, setIsResolvingCustom] = useState(false);

    const showSearchSection = mode === "all" || mode === "search";
    const showQueueSection = mode === "all" || mode === "queue";

    // Live search debounce
    useEffect(() => {
        if (!searchQuery.trim()) return;

        let cancelled = false;
        const timer = setTimeout(async () => {
            setIsSearching(true);
            setSearchNote("");
            try {
                if (searchSource === "youtube" || isYouTubeLink(searchQuery)) {
                    const res = await searchYouTubeMusic(searchQuery);
                    if (!cancelled) {
                        setSearchResults(res.songs || []);
                        setSearchNote(res.message || "");
                    }
                } else {
                    const songs = await searchMusic(searchQuery);
                    if (!cancelled) {
                        setSearchResults(songs);
                    }
                }
            } catch (err) {
                console.error("Search error:", err);
            } finally {
                if (!cancelled) setIsSearching(false);
            }
        }, 950);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [searchQuery, searchSource]);

    const handleSearchInputChange = (nextVal) => {
        setSearchQuery(nextVal);
        if (!nextVal.trim()) {
            setSearchResults([]);
            setIsSearching(false);
            setSearchNote("");
        }
    };

    const formatDuration = (sec) => {
        if (!sec) return "--:--";
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m}:${s < 10 ? "0" : ""}${s}`;
    };

    const buildTrackFromResult = (song) => ({
        id: song.id,
        source: song.source || (song.videoId ? "youtube" : "jiosaavn"),
        videoId: song.videoId || "",
        title: song.title,
        artist: song.artist,
        album: song.album || "",
        image: song.image,
        duration: typeof song.duration === "number" ? formatDuration(song.duration) : (song.duration || "--:--"),
        src: song.streamUrl || ""
    });

    const saveToRecent = (song) => {
        setRecentSongs((prev) => {
            const filtered = prev.filter((item) => item.id !== song.id);
            const next = [song, ...filtered].slice(0, 12);
            try {
                localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
            } catch {
                // Ignore storage quota errors
            }
            return next;
        });
    };

    const clearRecentSearches = () => {
        setRecentSongs([]);
        try {
            localStorage.removeItem(RECENT_STORAGE_KEY);
        } catch {
            // Ignore
        }
    };

    const handlePlaySearchResult = (song) => {
        saveToRecent(song);
        const track = buildTrackFromResult(song);
        if (onPlayNow) {
            onPlayNow(track);
        } else if (onAddTrack) {
            onAddTrack(track);
        }
    };

    const handleAddToQueue = (song) => {
        saveToRecent(song);
        const track = buildTrackFromResult(song);
        if (onAddTrack) onAddTrack(track);
    };

    const handleAddCustom = async (e) => {
        e.preventDefault();
        const url = newTrackUrl.trim();
        if (!url) return;

        if (isYouTubeLink(url)) {
            setIsResolvingCustom(true);
            try {
                const ytSong = await resolveYouTubeUrl(url);
                if (ytSong) {
                    const track = buildTrackFromResult({
                        ...ytSong,
                        title: newTrackTitle.trim() || ytSong.title
                    });
                    if (onAddTrack) onAddTrack(track);
                    setNewTrackUrl("");
                    setNewTrackTitle("");
                    setShowAddModal(false);
                }
            } catch (err) {
                alert(err.response?.data?.message || "Could not load YouTube link.");
            } finally {
                setIsResolvingCustom(false);
            }
            return;
        }

        const track = {
            id: Date.now(),
            source: "custom",
            videoId: "",
            title: newTrackTitle.trim() || `Track ${tracks.length + 1}`,
            artist: "Custom Stream",
            duration: "--:--",
            src: url,
            image: null
        };

        if (onAddTrack) onAddTrack(track);
        setNewTrackUrl("");
        setNewTrackTitle("");
        setShowAddModal(false);
    };

    const renderSearchRow = (song) => {
        const isYt = song.source === "youtube" || Boolean(song.videoId);
        const durText = typeof song.duration === "number" && song.duration > 0 ? ` • ${formatDuration(song.duration)}` : "";
        const baseId = String(song.id);
        const addedCount = tracks.filter(
            (t) =>
                String(t.id) === baseId ||
                String(t.id).startsWith(`${baseId}__`) ||
                (song.videoId && t.videoId === song.videoId)
        ).length;
        return (
            <div key={song.id} className="am-track-row" onClick={() => handlePlaySearchResult(song)}>
                <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: 1 }}>
                    <img
                        src={song.image || "/pwa-192x192.png"}
                        alt={song.title}
                        className="am-track-art"
                    />
                    <div style={{ minWidth: 0, overflow: "hidden" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {isYt && (
                                <span style={{ fontSize: "0.58rem", fontWeight: 800, padding: "1px 5px", borderRadius: "4px", background: "rgba(250, 35, 59, 0.24)", color: "#ff8598", flexShrink: 0 }}>
                                    YT
                                </span>
                            )}
                            <span className="am-track-title">{song.title}</span>
                            {addedCount > 0 && (
                                <span
                                    style={{
                                        fontSize: "0.62rem",
                                        fontWeight: 700,
                                        padding: "2px 6px",
                                        borderRadius: "999px",
                                        background: "rgba(48, 209, 88, 0.16)",
                                        border: "1px solid rgba(48, 209, 88, 0.4)",
                                        color: "#6ee79c",
                                        flexShrink: 0,
                                        whiteSpace: "nowrap"
                                    }}
                                >
                                    {addedCount > 1 ? `Already Added ×${addedCount}` : "Already Added"}
                                </span>
                            )}
                        </div>
                        <div className="am-track-sub">
                            {isYt ? "Video" : "Song"} • {song.artist}{durText}
                        </div>
                    </div>
                </div>

                <div className="am-track-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                        type="button"
                        onClick={() => handlePlaySearchResult(song)}
                        className="am-action-glass-btn play"
                        title="Play now"
                        aria-label={`Play ${song.title}`}
                    >
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                            <polygon points="5 3 19 12 5 21 5 3" />
                        </svg>
                        <span>Play</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => handleAddToQueue(song)}
                        className="am-action-glass-btn"
                        title="Add to Queue"
                        aria-label={`Add ${song.title} to queue`}
                    >
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <line x1="12" y1="5" x2="12" y2="19" />
                            <line x1="5" y1="12" x2="19" y2="12" />
                        </svg>
                        <span>Queue</span>
                    </button>
                </div>
            </div>
        );
    };

    return (
        <main
            style={{
                display: "flex",
                flexDirection: "column",
                background: "#000000",
                overflowY: "auto",
                height: "100%",
                minHeight: 0,
                paddingBottom: mode === "all" ? "20px" : "172px"
            }}
        >
            {/* Mobile Playlist Hero Header (Apple Music Playlist Style) */}
            {mode === "queue" && (
                <section className="am-room-hero">
                    <div
                        className="am-room-hero-bg"
                        style={{
                            backgroundImage: currentTrack?.image ? `url(${currentTrack.image})` : undefined,
                            background: currentTrack?.image
                                ? undefined
                                : "radial-gradient(circle at 50% 25%, #d97706 0%, #9f1239 55%, #000000 100%)"
                        }}
                    />
                    <div className="am-room-hero-scrim" />

                    <div className="am-room-hero-content">
                        <h2 style={{ fontSize: "1.65rem", fontWeight: 800, letterSpacing: "-0.03em", color: "#ffffff" }}>
                            {roomName || `Room #${roomCode}`}
                        </h2>
                        <div style={{ fontSize: "0.8rem", color: "rgba(255, 255, 255, 0.72)", fontWeight: 500 }}>
                            #{roomCode} • {tracks.length} {tracks.length === 1 ? "song" : "songs"} • {membersCount} online
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "4px" }}>
                            <button
                                type="button"
                                onClick={onTogglePlay}
                                disabled={tracks.length === 0 || !canControl}
                                className="am-hero-play-btn"
                            >
                                {isPlaying ? (
                                    <>
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                                            <rect x="6" y="4" width="4" height="16" rx="1" />
                                            <rect x="14" y="4" width="4" height="16" rx="1" />
                                        </svg>
                                        <span>Pause</span>
                                    </>
                                ) : (
                                    <>
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                                            <polygon points="5 3 19 12 5 21 5 3" />
                                        </svg>
                                        <span>Play</span>
                                    </>
                                )}
                            </button>

                            {onShuffleTracks && (
                                <button
                                    type="button"
                                    onClick={onShuffleTracks}
                                    disabled={tracks.length < 2 || !canControl}
                                    className="am-action-glass-btn"
                                    style={{
                                        height: "36px",
                                        padding: "0 16px",
                                        fontSize: "0.84rem",
                                        opacity: tracks.length < 2 || !canControl ? 0.45 : 1,
                                        cursor: tracks.length < 2 || !canControl ? "not-allowed" : "pointer"
                                    }}
                                    title={canControl ? "Shuffle queue" : "Controls locked to Host"}
                                >
                                    <ShuffleIcon size={14} />
                                    <span>Shuffle</span>
                                </button>
                            )}
                        </div>
                    </div>
                </section>
            )}

            {/* Search View / Controls */}
            {showSearchSection && (
                <div
                    style={{
                        padding: mode === "search" ? "calc(62px + env(safe-area-inset-top)) 16px 8px" : "14px 16px 8px",
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px"
                    }}
                >
                    {/* Source Switcher Pills + Link Button */}
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap" }}>
                        <div
                            style={{
                                display: "inline-flex",
                                background: "rgba(255, 255, 255, 0.08)",
                                border: "1px solid rgba(255, 255, 255, 0.14)",
                                backdropFilter: "blur(20px)",
                                WebkitBackdropFilter: "blur(20px)",
                                padding: "3px",
                                borderRadius: "999px",
                                gap: "4px"
                            }}
                        >
                            <button
                                type="button"
                                onClick={() => setSearchSource("jiosaavn")}
                                style={{
                                    padding: "6px 14px",
                                    borderRadius: "999px",
                                    border: "none",
                                    fontSize: "0.76rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    background: searchSource === "jiosaavn" ? "var(--am-gradient)" : "transparent",
                                    color: searchSource === "jiosaavn" ? "#ffffff" : "rgba(255, 255, 255, 0.65)"
                                }}
                            >
                                Music
                            </button>
                            <button
                                type="button"
                                onClick={() => setSearchSource("youtube")}
                                style={{
                                    padding: "6px 14px",
                                    borderRadius: "999px",
                                    border: "none",
                                    fontSize: "0.76rem",
                                    fontWeight: 700,
                                    cursor: "pointer",
                                    background: searchSource === "youtube" ? "var(--am-gradient)" : "transparent",
                                    color: searchSource === "youtube" ? "#ffffff" : "rgba(255, 255, 255, 0.65)"
                                }}
                            >
                                YouTube
                            </button>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowAddModal(!showAddModal)}
                            className="am-action-glass-btn"
                            style={{ padding: "0 12px", fontSize: "0.74rem" }}
                        >
                            + Paste Link
                        </button>
                    </div>

                    {/* Apple Music Liquid Glass Search Input */}
                    <div
                        style={{
                            display: "flex",
                            alignItems: "center",
                            background: "rgba(255, 255, 255, 0.09)",
                            border: "1px solid rgba(255, 255, 255, 0.16)",
                            boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.14)",
                            backdropFilter: "blur(24px) saturate(180%)",
                            WebkitBackdropFilter: "blur(24px) saturate(180%)",
                            borderRadius: "14px",
                            padding: "10px 14px",
                            gap: "10px"
                        }}
                    >
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8e8e93" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                            <circle cx="11" cy="11" r="8" />
                            <line x1="21" y1="21" x2="16.65" y2="16.65" />
                        </svg>
                        <input
                            type="text"
                            placeholder={
                                searchSource === "youtube"
                                    ? "Artists, Songs, YouTube links and more"
                                    : "Artists, Songs, Lyrics and more"
                            }
                            value={searchQuery}
                            onChange={(e) => handleSearchInputChange(e.target.value)}
                            style={{
                                flex: 1,
                                background: "transparent",
                                border: "none",
                                color: "#ffffff",
                                outline: "none",
                                fontSize: "0.92rem",
                                minWidth: 0
                            }}
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => handleSearchInputChange("")}
                                style={{ background: "transparent", border: "none", color: "var(--am-red)", cursor: "pointer", fontSize: "0.82rem", fontWeight: 600 }}
                            >
                                Clear
                            </button>
                        )}
                    </div>

                    {/* Custom / YouTube URL Input */}
                    {showAddModal && (
                        <form onSubmit={handleAddCustom} className="card" style={{ padding: "14px", display: "flex", flexDirection: "column", gap: "10px" }}>
                            <div style={{ fontSize: "0.84rem", fontWeight: 600 }}>Paste YouTube or Audio Stream Link</div>
                            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                                <input
                                    type="text"
                                    className="input-field"
                                    placeholder="Title (Optional)"
                                    value={newTrackTitle}
                                    onChange={(e) => setNewTrackTitle(e.target.value)}
                                    style={{ flex: "1 1 150px", fontSize: "0.85rem", padding: "10px 12px" }}
                                />
                                <input
                                    type="url"
                                    className="input-field"
                                    placeholder="https://youtube.com/watch?v=... or MP3 URL"
                                    value={newTrackUrl}
                                    onChange={(e) => setNewTrackUrl(e.target.value)}
                                    required
                                    style={{ flex: "2 1 220px", fontSize: "0.85rem", padding: "10px 12px" }}
                                />
                                <button type="submit" disabled={isResolvingCustom} className="btn btn-neon" style={{ padding: "10px 18px", borderRadius: "999px" }}>
                                    {isResolvingCustom ? "Adding..." : "Add"}
                                </button>
                            </div>
                        </form>
                    )}

                    {/* Search Results */}
                    {searchQuery.trim() !== "" ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
                            <div style={{ fontSize: "0.78rem", color: "#8e8e93", fontWeight: 700, letterSpacing: "0.04em" }}>
                                {isSearching
                                    ? `Searching ${searchSource === "youtube" ? "YouTube" : "Music"}...`
                                    : `${searchSource === "youtube" || isYouTubeLink(searchQuery) ? "YOUTUBE" : "TOP"} RESULTS (${searchResults.length})`}
                            </div>

                            {isSearching ? (
                                <div style={{ padding: "24px", textAlign: "center", color: "#8e8e93", fontSize: "0.88rem" }}>
                                    Finding tracks...
                                </div>
                            ) : searchResults.length === 0 ? (
                                <div style={{ padding: "18px", textAlign: "center", color: "#8e8e93", fontSize: "0.86rem", background: "#121214", borderRadius: "12px" }}>
                                    {searchNote || `No songs found for "${searchQuery}".`}
                                </div>
                            ) : (
                                <div style={{ display: "flex", flexDirection: "column" }}>
                                    {searchResults.map(renderSearchRow)}
                                </div>
                            )}
                        </div>
                    ) : (
                        mode === "search" && recentSongs.length > 0 && (
                            <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "4px" }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                    <span style={{ fontSize: "1.05rem", fontWeight: 700, color: "#ffffff" }}>Recently Searched</span>
                                    <button
                                        type="button"
                                        onClick={clearRecentSearches}
                                        style={{ background: "transparent", border: "none", color: "var(--am-red)", fontSize: "0.86rem", fontWeight: 600, cursor: "pointer" }}
                                    >
                                        Clear
                                    </button>
                                </div>
                                <div style={{ display: "flex", flexDirection: "column" }}>
                                    {recentSongs.map(renderSearchRow)}
                                </div>
                            </div>
                        )
                    )}
                </div>
            )}

            {/* Room Queue Section */}
            {showQueueSection && (
                <div style={{ padding: "12px 16px", display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                        <span style={{ fontSize: "0.82rem", color: "#8e8e93", fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase" }}>
                            Up Next • {tracks.length}
                        </span>

                        {onShuffleTracks && tracks.length > 1 && (
                            <button
                                type="button"
                                onClick={onShuffleTracks}
                                disabled={!canControl}
                                className="am-action-glass-btn"
                                style={{
                                    opacity: canControl ? 1 : 0.45,
                                    cursor: canControl ? "pointer" : "not-allowed"
                                }}
                                title={canControl ? "Shuffle songs order" : "Controls locked to Host"}
                            >
                                <ShuffleIcon size={12} />
                                <span>Shuffle</span>
                            </button>
                        )}
                    </div>

                    {tracks.length === 0 ? (
                        <div
                            style={{
                                border: "1px dashed rgba(255, 255, 255, 0.12)",
                                borderRadius: "14px",
                                padding: "32px 20px",
                                textAlign: "center",
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",
                                gap: "8px"
                            }}
                        >
                            <p style={{ fontSize: "0.96rem", color: "#ffffff", fontWeight: 600 }}>Queue is empty</p>
                            <p style={{ fontSize: "0.82rem", color: "#8e8e93" }}>
                                {mode === "queue"
                                    ? "Tap Search below to play any song from Music or YouTube."
                                    : "Search any song above or switch to YouTube."}
                            </p>
                        </div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column" }}>
                            {tracks.map((t, idx) => {
                                const isYt = t.source === "youtube" || Boolean(t.videoId);
                                const isCurrent = currentTrackIndex === idx;
                                return (
                                    <div
                                        key={t.id || idx}
                                        onClick={() => onSelectTrack && onSelectTrack(idx)}
                                        className="am-track-row"
                                    >
                                        <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: 1 }}>
                                            {t.image ? (
                                                <img
                                                    src={t.image}
                                                    alt={t.title}
                                                    className="am-track-art"
                                                    style={{
                                                        outline: isCurrent ? "2px solid var(--am-red)" : "none"
                                                    }}
                                                />
                                            ) : (
                                                <div className="am-track-art" style={{ display: "flex", alignItems: "center", justifyContent: "center", color: "#8e8e93", fontSize: "0.68rem", fontWeight: 700 }}>
                                                    AUDIO
                                                </div>
                                            )}
                                            <div style={{ minWidth: 0, overflow: "hidden" }}>
                                                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                                    {isYt && (
                                                        <span style={{ fontSize: "0.58rem", fontWeight: 800, padding: "1px 5px", borderRadius: "4px", background: "rgba(250, 36, 60, 0.2)", color: "#ff6b81", flexShrink: 0 }}>
                                                            YT
                                                        </span>
                                                    )}
                                                    <span className={`am-track-title ${isCurrent ? "playing" : ""}`}>
                                                        {t.title}
                                                    </span>
                                                </div>
                                                <div className="am-track-sub">
                                                    {isCurrent && isPlaying ? "Now Playing • " : ""}
                                                    {t.artist}
                                                </div>
                                            </div>
                                        </div>

                                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                                            <span style={{ fontSize: "0.72rem", color: "#8e8e93", fontFamily: "var(--font-mono)" }}>
                                                {t.duration || "--:--"}
                                            </span>
                                            {onRemoveTrack && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        onRemoveTrack(t.id);
                                                    }}
                                                    className="am-action-glass-btn icon-only"
                                                    title="Remove from queue"
                                                    style={{ color: "#8e8e93" }}
                                                >
                                                    ✕
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </main>
    );
};

export default SongQueue;
