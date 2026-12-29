import { useState } from "react";

const RoomSidebar = ({
    roomCode,
    members = [],
    user,
    hostId,
    isHost = false,
    permission = "admins",
    onPermissionChange,
    showChat = true,
    onToggleChat,
    unreadChatCount = 0,
    isMobile = false
}) => {
    const [copiedCode, setCopiedCode] = useState(false);
    const [copiedLink, setCopiedLink] = useState(false);

    const handleCopyCode = () => {
        navigator.clipboard.writeText(roomCode);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
    };

    const handleCopyLink = () => {
        const inviteUrl = `${window.location.origin}/room/${roomCode}`;
        navigator.clipboard.writeText(inviteUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
    };

    const currentUserId = user?._id || user?.id;
    const userList = members && members.length > 0 ? members : (user ? [user] : []);

    return (
        <aside
            style={{
                borderRight: isMobile ? "none" : "1px solid rgba(255, 255, 255, 0.08)",
                padding: isMobile ? "calc(64px + env(safe-area-inset-top)) 16px 172px" : "18px",
                display: "flex",
                flexDirection: "column",
                gap: "18px",
                background: "#000000",
                height: "100%",
                minHeight: 0,
                overflowY: "auto"
            }}
        >
            {/* Brand Header on Desktop */}
            {!isMobile && (
                <div style={{ display: "flex", alignItems: "center", gap: "12px", paddingBottom: "4px" }}>
                    <img src="/favicon.svg" alt="mehfeel" style={{ width: "42px", height: "42px", borderRadius: "11px", flexShrink: 0 }} />
                    <span style={{ fontSize: "1.15rem", fontWeight: 700, color: "#ffffff", letterSpacing: "-0.02em" }}>mehfeel</span>
                </div>
            )}

            {/* Room Code & Invite Card */}
            <div className="card" style={{ padding: "16px", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div>
                        <div style={{ fontSize: "0.7rem", color: "#8e8e93", fontWeight: 700, letterSpacing: "0.06em" }}>ROOM CODE</div>
                        <div style={{ fontSize: "1.2rem", fontWeight: 800, color: "#ffffff", letterSpacing: "1.5px", fontFamily: "var(--font-mono)" }}>#{roomCode}</div>
                    </div>

                    <button
                        type="button"
                        onClick={handleCopyCode}
                        className="btn btn-secondary"
                        style={{ padding: "7px 14px", fontSize: "0.78rem", borderRadius: "999px" }}
                    >
                        {copiedCode ? "Copied" : "Copy"}
                    </button>
                </div>

                <button
                    type="button"
                    onClick={handleCopyLink}
                    style={{
                        width: "100%",
                        background: copiedLink ? "rgba(48, 209, 88, 0.18)" : "var(--am-red)",
                        border: "none",
                        color: copiedLink ? "#6ee79c" : "#ffffff",
                        borderRadius: "999px",
                        padding: "10px 14px",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        cursor: "pointer"
                    }}
                >
                    {copiedLink ? "Invite Link Copied ✓" : "Share Invite Link"}
                </button>
            </div>

            {/* Desktop Chat Toggle */}
            {!isMobile && (
                <button
                    type="button"
                    onClick={onToggleChat}
                    style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        width: "100%",
                        background: "#1c1c1e",
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                        borderRadius: "12px",
                        padding: "10px 14px",
                        color: "#ffffff",
                        cursor: "pointer",
                        fontSize: "0.84rem",
                        fontWeight: 600
                    }}
                >
                    <span>Chat Panel</span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "7px", color: showChat ? "var(--am-red)" : "#8e8e93", fontSize: "0.74rem", fontWeight: 700 }}>
                        {unreadChatCount > 0 && (
                            <span
                                aria-label={`${unreadChatCount} unread messages`}
                                style={{
                                    minWidth: "18px",
                                    height: "18px",
                                    padding: "0 5px",
                                    borderRadius: "999px",
                                    background: "var(--am-gradient)",
                                    color: "#ffffff",
                                    fontSize: "0.66rem",
                                    fontWeight: 800,
                                    display: "inline-flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    boxShadow: "0 2px 8px rgba(250, 35, 59, 0.55)"
                                }}
                            >
                                {unreadChatCount > 99 ? "99+" : unreadChatCount}
                            </span>
                        )}
                        {showChat ? "Hide" : "Show"}
                    </span>
                </button>
            )}

            {/* Playback Permissions Toggle */}
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <span style={{ fontSize: "0.72rem", fontWeight: 700, color: "#8e8e93", letterSpacing: "0.06em" }}>
                        PLAYBACK CONTROLS
                    </span>
                    {!isHost && (
                        <span style={{ fontSize: "0.68rem", color: "#8e8e93" }}>Host decides</span>
                    )}
                </div>

                <div style={{ display: "flex", background: "#1c1c1e", padding: "3px", borderRadius: "999px", gap: "4px", opacity: isHost ? 1 : 0.7 }}>
                    <button
                        type="button"
                        disabled={!isHost}
                        onClick={() => onPermissionChange && onPermissionChange("everyone")}
                        style={{
                            flex: 1,
                            padding: "7px 0",
                            borderRadius: "999px",
                            border: "none",
                            cursor: isHost ? "pointer" : "not-allowed",
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            background: permission === "everyone" ? "var(--am-red)" : "transparent",
                            color: permission === "everyone" ? "#ffffff" : "#8e8e93"
                        }}
                    >
                        Everyone
                    </button>
                    <button
                        type="button"
                        disabled={!isHost}
                        onClick={() => onPermissionChange && onPermissionChange("admins")}
                        style={{
                            flex: 1,
                            padding: "7px 0",
                            borderRadius: "999px",
                            border: "none",
                            cursor: isHost ? "pointer" : "not-allowed",
                            fontSize: "0.78rem",
                            fontWeight: 700,
                            background: permission === "admins" ? "var(--am-red)" : "transparent",
                            color: permission === "admins" ? "#ffffff" : "#8e8e93"
                        }}
                    >
                        Host Only
                    </button>
                </div>
            </div>

            {/* Connected Members List */}
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "0.72rem", fontWeight: 700, color: "#8e8e93", letterSpacing: "0.06em" }}>
                    <span>LISTENERS</span>
                    <span>{userList.length} online</span>
                </div>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {userList.map((m, idx) => {
                        const mId = m._id || m.id;
                        const isSelf = Boolean(mId && currentUserId && mId.toString() === currentUserId.toString());
                        const isUserHost = Boolean(mId && hostId && mId.toString() === hostId.toString());
                        const displayName = m.name || (isSelf ? (user?.name || "Anonymous") : "Member");

                        return (
                            <div
                                key={mId || idx}
                                style={{
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "space-between",
                                    background: "#1c1c1e",
                                    padding: "10px 14px",
                                    borderRadius: "12px"
                                }}
                            >
                                <div style={{ display: "flex", alignItems: "center", gap: "10px", minWidth: 0 }}>
                                    <div style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--am-green)", flexShrink: 0 }} />
                                    <span style={{ fontSize: "0.86rem", fontWeight: 600, color: "#ffffff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                        {displayName}
                                    </span>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: "6px", flexShrink: 0 }}>
                                    {isUserHost && (
                                        <span style={{ background: "rgba(250, 36, 60, 0.18)", color: "#ff6b81", fontWeight: 700, fontSize: "0.66rem", padding: "3px 8px", borderRadius: "999px" }}>
                                            Host
                                        </span>
                                    )}
                                    {isSelf && (
                                        <span style={{ background: "rgba(48, 209, 88, 0.2)", color: "#6ee79c", fontWeight: 700, fontSize: "0.66rem", padding: "3px 8px", borderRadius: "999px" }}>
                                            You
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </aside>
    );
};

export default RoomSidebar;
