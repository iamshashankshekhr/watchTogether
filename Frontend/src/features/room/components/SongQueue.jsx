import { useState } from "react";

const SongQueue = ({ tracks = [], currentTrackIndex = 0, isPlaying = false, onSelectTrack, onAddTrack }) => {
    const [searchQuery, setSearchQuery] = useState("");
    const [newTrackUrl, setNewTrackUrl] = useState("");
    const [newTrackTitle, setNewTrackTitle] = useState("");
    const [showAddModal, setShowAddModal] = useState(false);

    const handleAdd = (e) => {
        e.preventDefault();
        if (!newTrackUrl.trim()) return;

        const track = {
            id: Date.now(),
            title: newTrackTitle.trim() || `Track ${tracks.length + 1}`,
            artist: "Audio Stream",
            duration: "--:--",
            src: newTrackUrl.trim()
        };

        if (onAddTrack) onAddTrack(track);
        setNewTrackUrl("");
        setNewTrackTitle("");
        setShowAddModal(false);
    };

    const filteredTracks = tracks.filter((t) => 
        t.title?.toLowerCase().includes(searchQuery.toLowerCase()) || 
        t.artist?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <main style={{ 
            display: "flex", 
            flexDirection: "column", 
            background: "#08090c", 
            overflowY: "auto",
            padding: "18px 24px",
            height: "100%"
        }}>
            
            {/* Search Bar & Add Button */}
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
                        Ctrl+K
                    </span>
                </div>

                <button 
                    onClick={() => setShowAddModal(!showAddModal)}
                    className="btn btn-secondary"
                    style={{ padding: "10px 16px", fontSize: "0.85rem", whiteSpace: "nowrap" }}
                >
                    + Add Track
                </button>
            </div>

            {/* Add Track Input Section (Toggled) */}
            {showAddModal && (
                <form onSubmit={handleAdd} className="card" style={{ marginTop: "14px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ fontSize: "0.85rem", fontWeight: 600 }}>Add Audio Stream URL</div>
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
                            Add to Queue
                        </button>
                    </div>
                </form>
            )}

            {/* Center Area: Empty State or Track List */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "40px 0" }}>
                
                {filteredTracks.length === 0 ? (
                    <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: "14px" }}>
                        <p style={{ fontSize: "1rem", color: "#9ca3af", fontWeight: 500 }}>No tracks in queue</p>
                        <p style={{ fontSize: "0.8rem", color: "#6b7280" }}>Click "+ Add Track" above to add an audio stream to the room.</p>
                    </div>
                ) : (
                    <div style={{ width: "100%", maxWidth: "720px", display: "flex", flexDirection: "column", gap: "10px" }}>
                        <div style={{ fontSize: "0.75rem", color: "#6b7280", fontWeight: 700, letterSpacing: "0.08em", marginBottom: "4px" }}>
                            QUEUE ({filteredTracks.length} TRACKS)
                        </div>

                        {filteredTracks.map((t, idx) => (
                            <div 
                                key={t.id || idx} 
                                onClick={() => onSelectTrack && onSelectTrack(idx)}
                                style={{ 
                                    display: "flex", 
                                    alignItems: "center", 
                                    justifyContent: "space-between", 
                                    padding: "12px 16px", 
                                    background: currentTrackIndex === idx ? "#181b24" : "#101218",
                                    border: currentTrackIndex === idx ? "1px solid #10b981" : "1px solid rgba(255, 255, 255, 0.04)",
                                    borderRadius: "8px",
                                    cursor: "pointer",
                                    transition: "background 0.2s"
                                }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
                                    <span style={{ color: currentTrackIndex === idx ? "#10b981" : "#6b7280", fontSize: "0.85rem", width: "18px" }}>
                                        {currentTrackIndex === idx && isPlaying ? "Playing" : idx + 1}
                                    </span>
                                    <div>
                                        <div style={{ fontSize: "0.9rem", fontWeight: 600, color: currentTrackIndex === idx ? "#10b981" : "#fff" }}>
                                            {t.title}
                                        </div>
                                        <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>{t.artist}</div>
                                    </div>
                                </div>
                                <span style={{ fontSize: "0.78rem", color: "#6b7280", fontFamily: "var(--font-mono)" }}>{t.duration || "--:--"}</span>
                            </div>
                        ))}
                    </div>
                )}

            </div>

        </main>
    );
};

export default SongQueue;
