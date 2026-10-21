import { useState } from "react";

const RoomSidebar = ({ roomCode, members = [], user, permission, setPermission, onAddAudio, showChat = true, onToggleChat }) => {
    const [copied, setCopied] = useState(false);

    const handleCopyCode = () => {
        navigator.clipboard.writeText(roomCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <aside style={{ 
            borderRight: "1px solid rgba(255, 255, 255, 0.06)", 
            padding: "18px", 
            display: "flex", 
            flexDirection: "column", 
            justifyContent: "space-between",
            background: "#0c0d12", 
            height: "100%"
        }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
                
                {/* Room Code & Copy */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div>
                        <div style={{ fontSize: "0.7rem", color: "#6b7280", fontWeight: 700, letterSpacing: "0.08em" }}>ROOM CODE</div>
                        <div style={{ fontSize: "1.1rem", fontWeight: 700, color: "#fff", letterSpacing: "1px" }}>#{roomCode}</div>
                    </div>

                    <button 
                        onClick={handleCopyCode} 
                        className="btn btn-secondary" 
                        style={{ padding: "6px 12px", fontSize: "0.75rem" }}
                    >
                        {copied ? "Copied" : "Copy"}
                    </button>
                </div>

                {/* Hide / Unhide Chat Toggle Button */}
                <button
                    type="button"
                    onClick={onToggleChat}
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        width: "100%",
                        background: showChat ? "rgba(0, 240, 255, 0.08)" : "#14161f",
                        border: showChat ? "1px solid rgba(0, 240, 255, 0.3)" : "1px solid rgba(255, 255, 255, 0.06)",
                        borderRadius: "8px",
                        padding: "9px 12px",
                        color: showChat ? "#00f0ff" : "#9ca3af",
                        cursor: "pointer",
                        fontSize: "0.82rem",
                        fontWeight: 600,
                        transition: "all 0.2s ease"
                    }}
                >
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span>Chat Panel</span>
                    </div>
                    <span style={{ 
                        background: showChat ? "rgba(0, 240, 255, 0.2)" : "#1e212a", 
                        color: showChat ? "#00f0ff" : "#6b7280", 
                        fontSize: "0.7rem", 
                        padding: "2px 8px", 
                        borderRadius: "4px",
                        fontWeight: 700
                    }}>
                        {showChat ? "Hide Chat" : "Show Chat"}
                    </span>
                </button>

                {/* Playback Permissions Toggle */}
                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#6b7280", letterSpacing: "0.08em" }}>
                        PLAYBACK PERMISSIONS
                    </div>

                    <div style={{ display: "flex", background: "#14161f", padding: "3px", borderRadius: "8px", gap: "2px" }}>
                        <button 
                            type="button"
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
                            Everyone
                        </button>
                        <button 
                            type="button"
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
                            Host Only
                        </button>
                    </div>
                </div>

                {/* Connected Users List */}
                <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "0.7rem", fontWeight: 700, color: "#6b7280", letterSpacing: "0.08em" }}>
                        <span>MEMBERS</span>
                        <span style={{ background: "#1e212d", color: "#9ca3af", padding: "1px 6px", borderRadius: "10px", fontSize: "0.65rem" }}>
                            {members.length || 1}
                        </span>
                    </div>

                    <div style={{ 
                        display: "flex", 
                        alignItems: "center", 
                        justifyContent: "space-between", 
                        background: "#14161f", 
                        padding: "10px 12px", 
                        borderRadius: "8px",
                        border: "1px solid rgba(255, 255, 255, 0.04)"
                    }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "#10b981" }} />
                            <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                                {user?.name || "Anonymous"}
                            </span>
                        </div>
                        <span style={{ background: "#10b981", color: "#000", fontWeight: 700, fontSize: "0.65rem", padding: "2px 8px", borderRadius: "12px" }}>
                            You
                        </span>
                    </div>
                </div>

            </div>

            {/* Bottom Add Track Card */}
            <div 
                onClick={onAddAudio}
                style={{ 
                    background: "#14161f", 
                    border: "1px dashed rgba(255, 255, 255, 0.1)", 
                    borderRadius: "10px", 
                    padding: "14px", 
                    display: "flex", 
                    alignItems: "center", 
                    gap: "12px",
                    cursor: "pointer"
                }}
            >
                <div style={{ width: "32px", height: "32px", borderRadius: "6px", background: "#10b981", color: "#000", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: "1.1rem" }}>
                    +
                </div>
                <div>
                    <div style={{ fontSize: "0.85rem", fontWeight: 600 }}>Add Audio Stream</div>
                    <div style={{ fontSize: "0.72rem", color: "#6b7280" }}>Paste link to play</div>
                </div>
            </div>
        </aside>
    );
};

export default RoomSidebar;
