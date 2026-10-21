import { useState, useEffect } from "react";
import { searchMusic } from "../services/musicService";

const SongQueue = ({ tracks = [], currentTrackIndex = 0, isPlaying = false, onSelectTrack, onAddTrack, onPlayNow, onRemoveTrack }) => {
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    
    // Custom URL modal
    const [showAddModal, setShowAddModal] = useState(false);
    const [newTrackUrl, setNewTrackUrl] = useState("");
    const [newTrackTitle, setNewTrackTitle] = useState("");

    // Live search debounce
    useEffect(() => {
        if (!searchQuery.trim()) {
            setSearchResults([]);
            setIsSearching(false);
            return;
        }

        const timer = setTimeout(async () => {
            setIsSearching(true);
            try {
                const songs = await searchMusic(searchQuery);
                setSearchResults(songs);
            } catch (err) {
                console.error("Search error:", err);
            } finally {
                setIsSearching(false);
            }
        }, 350);

        return () => clearTimeout(timer);
    }, [searchQuery]);

    // Handle play now directly from search result
    const handlePlaySearchResult = (song) => {
        const track = {
            id: song.id,
            title: song.title,
            artist: song.artist,
            album: song.album,
            image: song.image,
            duration: formatDuration(song.duration),
            src: song.streamUrl
        };

        if (onPlayNow) {
            onPlayNow(track);
        } else if (onAddTrack) {
            onAddTrack(track);
        }
    };

    // Handle add to queue from search result
    const handleAddToQueue = (song) => {
        const track = {
            id: song.id,
            title: song.title,
            artist: song.artist,
            album: song.album,
            image: song.image,
            duration: formatDuration(song.duration),
            src: song.streamUrl
        };
        if (onAddTrack) onAddTrack(track);
    };

    // Handle manual custom audio stream
    const handleAddCustom = (e) => {
        e.preventDefault();
        if (!newTrackUrl.trim()) return;

        const track = {
            id: Date.now(),
            title: newTrackTitle.trim() || `Track ${tracks.length + 1}`,
            artist: "Custom Stream",
            duration: "--:--",
            src: newTrackUrl.trim(),
            image: null
        };

        if (onAddTrack) onAddTrack(track);
        setNewTrackUrl("");
        setNewTrackTitle("");
        setShowAddModal(false);
    };

    const formatDuration = (sec) => {
        if (!sec) return "--:--";
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return `${m}:${s < 10 ? "0" : ""}${s}`;
    };

    return (
        <main style={{ 
            display: "flex", 
            flexDirection: "column", 
            background: "#08090c", 
            overflowY: "auto",
            padding: "18px 24px",
            height: "100%",
            gap: "18px"
        }}>
            
            {/* Top Search Bar & Custom Stream Button */}
            <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                <div style={{ 
                    flex: 1,
                    display: "flex", 
                    alignItems: "center", 
                    background: "#12141a", 
                    border: "1px solid rgba(255, 255, 255, 0.08)", 
                    borderRadius: "10px", 
                    padding: "10px 16px",
                    gap: "10px"
                }}>
                    <span style={{ color: "#6b7280", fontSize: "0.85rem" }}>Search</span>
                    <input 
                        type="text" 
                        placeholder="Search songs, artists (e.g. Arijit Singh, Eminem, Kesariya)..."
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
                    {searchQuery && (
                        <button 
                            type="button" 
                            onClick={() => setSearchQuery("")} 
                            style={{ background: "transparent", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: "0.8rem" }}
                        >
                            Clear
                        </button>
                    )}
                </div>

                <button 
                    onClick={() => setShowAddModal(!showAddModal)}
                    className="btn btn-secondary"
                    style={{ padding: "10px 16px", fontSize: "0.85rem", whiteSpace: "nowrap" }}
                >
                    + Custom URL
                </button>
            </div>

            {/* Custom URL Input Section (Toggled) */}
            {showAddModal && (
                <form onSubmit={handleAddCustom} className="card" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ fontSize: "0.85rem", fontWeight: 600 }}>Add Direct Audio Stream URL</div>
                    <div style={{ display: "flex", gap: "10px" }}>
                        <input 
                            type="text" 
                            className="input-field" 
                            placeholder="Track Title (Optional)"
                            value={newTrackTitle}
                            onChange={(e) => setNewTrackTitle(e.target.value)}
                            style={{ flex: 1, fontSize: "0.85rem" }}
                        />
                        <input 
                            type="url" 
                            className="input-field" 
                            placeholder="Direct MP3 / Stream URL"
                            value={newTrackUrl}
                            onChange={(e) => setNewTrackUrl(e.target.value)}
                            required
                            style={{ flex: 2, fontSize: "0.85rem" }}
                        />
                        <button type="submit" className="btn btn-neon" style={{ padding: "8px 18px" }}>
                            Add
                        </button>
                    </div>
                </form>
            )}

            {/* Live Search Results Section */}
            {searchQuery.trim() !== "" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ fontSize: "0.75rem", color: "#9ca3af", fontWeight: 700, letterSpacing: "0.08em", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span>SEARCH RESULTS ({isSearching ? "Searching..." : searchResults.length})</span>
                    </div>

                    {isSearching ? (
                        <div style={{ padding: "20px", textAlign: "center", color: "#6b7280", fontSize: "0.85rem" }}>
                            Searching live music database...
                        </div>
                    ) : searchResults.length === 0 ? (
                        <div style={{ padding: "20px", textAlign: "center", color: "#6b7280", fontSize: "0.85rem" }}>
                            No songs found for "{searchQuery}". Try another keyword.
                        </div>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                            {searchResults.map((song) => (
                                <div 
                                    key={song.id}
                                    style={{ 
                                        display: "flex", 
                                        alignItems: "center", 
                                        justifyContent: "space-between", 
                                        padding: "10px 14px", 
                                        background: "#101218",
                                        border: "1px solid rgba(255, 255, 255, 0.05)",
                                        borderRadius: "8px",
                                        gap: "12px"
                                    }}
                                >
                                    <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0, flex: 1 }}>
                                        <img 
                                            src={song.image} 
                                            alt={song.title} 
                                            style={{ width: "44px", height: "44px", borderRadius: "6px", objectFit: "cover", flexShrink: 0 }}
                                        />
                                        <div style={{ minWidth: 0, overflow: "hidden" }}>
                                            <div style={{ fontSize: "0.88rem", fontWeight: 600, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                {song.title}
                                            </div>
                                            <div style={{ fontSize: "0.75rem", color: "#6b7280", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                {song.artist}
                                            </div>
                                        </div>
                                    </div>

                                    <div style={{ display: "flex", alignItems: "center", gap: "10px", flexShrink: 0 }}>
                                        <span style={{ fontSize: "0.75rem", color: "#6b7280", fontFamily: "var(--font-mono)" }}>
                                            {formatDuration(song.duration)}
                                        </span>
                                        <button 
                                            type="button"
                                            onClick={() => handlePlaySearchResult(song)}
                                            style={{ 
                                                background: "#10b981", 
                                                color: "#000", 
                                                border: "none", 
                                                borderRadius: "6px", 
                                                padding: "6px 12px", 
                                                fontSize: "0.75rem", 
                                                fontWeight: 700, 
                                                cursor: "pointer" 
                                            }}
                                        >
                                            Play Now
                                        </button>
                                        <button 
                                            type="button"
                                            onClick={() => handleAddToQueue(song)}
                                            style={{ 
                                                background: "#1f2430", 
                                                color: "#e5e7eb", 
                                                border: "1px solid rgba(255, 255, 255, 0.08)", 
                                                borderRadius: "6px", 
                                                padding: "6px 12px", 
                                                fontSize: "0.75rem", 
                                                fontWeight: 600, 
                                                cursor: "pointer" 
                                            }}
                                        >
                                            + Queue
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Room Queue Section */}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: searchQuery ? "12px" : "0" }}>
                <div style={{ fontSize: "0.75rem", color: "#6b7280", fontWeight: 700, letterSpacing: "0.08em" }}>
                    ROOM QUEUE ({tracks.length} TRACKS)
                </div>

                {tracks.length === 0 ? (
                    <div style={{ 
                        border: "1px dashed rgba(255, 255, 255, 0.08)", 
                        borderRadius: "10px", 
                        padding: "36px 20px", 
                        textAlign: "center",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "8px"
                    }}>
                        <p style={{ fontSize: "0.95rem", color: "#9ca3af", fontWeight: 500 }}>Room queue is empty</p>
                        <p style={{ fontSize: "0.8rem", color: "#6b7280" }}>Search any song above or click "+ Custom URL" to add a song to the room.</p>
                    </div>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                        {tracks.map((t, idx) => (
                            <div 
                                key={t.id || idx} 
                                onClick={() => onSelectTrack && onSelectTrack(idx)}
                                style={{ 
                                    display: "flex", 
                                    alignItems: "center", 
                                    justifyContent: "space-between", 
                                    padding: "10px 14px", 
                                    background: currentTrackIndex === idx ? "#181b24" : "#101218",
                                    border: currentTrackIndex === idx ? "1px solid #10b981" : "1px solid rgba(255, 255, 255, 0.04)",
                                    borderRadius: "8px",
                                    cursor: "pointer",
                                    transition: "background 0.2s"
                                }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
                                    <span style={{ color: currentTrackIndex === idx ? "#10b981" : "#6b7280", fontSize: "0.8rem", width: "18px" }}>
                                        {currentTrackIndex === idx && isPlaying ? "Playing" : idx + 1}
                                    </span>
                                    {t.image ? (
                                        <img 
                                            src={t.image} 
                                            alt={t.title} 
                                            style={{ width: "38px", height: "38px", borderRadius: "5px", objectFit: "cover", flexShrink: 0 }}
                                        />
                                    ) : (
                                        <div style={{ width: "38px", height: "38px", borderRadius: "5px", background: "#1f2430", display: "flex", alignItems: "center", justifyContent: "center", color: "#6b7280", fontSize: "0.65rem", flexShrink: 0 }}>
                                            AUDIO
                                        </div>
                                    )}
                                    <div style={{ minWidth: 0, overflow: "hidden" }}>
                                        <div style={{ fontSize: "0.88rem", fontWeight: 600, color: currentTrackIndex === idx ? "#10b981" : "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                            {t.title}
                                        </div>
                                        <div style={{ fontSize: "0.75rem", color: "#6b7280", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                            {t.artist}
                                        </div>
                                    </div>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                                    <span style={{ fontSize: "0.75rem", color: "#6b7280", fontFamily: "var(--font-mono)" }}>
                                        {t.duration || "--:--"}
                                    </span>
                                    {onRemoveTrack && (
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                onRemoveTrack(t.id);
                                            }}
                                            title="Remove from queue"
                                            style={{
                                                background: "transparent",
                                                border: "none",
                                                color: "#ef4444",
                                                cursor: "pointer",
                                                fontSize: "0.85rem",
                                                padding: "2px 6px",
                                                borderRadius: "4px"
                                            }}
                                        >
                                            ✕
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

        </main>
    );
};

export default SongQueue;
