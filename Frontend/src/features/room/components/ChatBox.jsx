import { useState, useRef, useEffect } from "react";

const ChatBox = ({ messages = [], onSendMessage, currentUser, onClose, isMobile = false }) => {
    const [chatInput, setChatInput] = useState("");
    const messagesEndRef = useRef(null);

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!chatInput.trim()) return;
        if (onSendMessage) {
            onSendMessage(chatInput.trim());
        }
        setChatInput("");
    };

    return (
        <aside
            style={{
                borderLeft: isMobile ? "none" : "1px solid rgba(255, 255, 255, 0.08)",
                display: "flex",
                flexDirection: "column",
                background: "#000000",
                height: "100%",
                paddingBottom: isMobile ? "138px" : "0"
            }}
        >
            {/* Chat Header */}
            <div
                style={{
                    padding: isMobile ? "calc(64px + env(safe-area-inset-top)) 16px 12px" : "14px 16px",
                    borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
                    fontWeight: 700,
                    fontSize: "0.9rem",
                    color: "#ffffff",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                }}
            >
                <span>Room Chat</span>
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        title="Hide chat"
                        style={{
                            background: "transparent",
                            border: "none",
                            color: "#8e8e93",
                            fontSize: "1rem",
                            cursor: "pointer",
                            padding: "2px 6px",
                            borderRadius: "6px"
                        }}
                    >
                        ✕
                    </button>
                )}
            </div>

            {/* Chat Messages Body */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "14px 16px", overflowY: "auto" }}>
                {messages.length === 0 ? (
                    <div style={{ flex: 1, textAlign: "center", color: "#8e8e93", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "6px" }}>
                        <div style={{ fontSize: "0.95rem", fontWeight: 600, color: "#ffffff" }}>No messages yet</div>
                        <div style={{ fontSize: "0.8rem" }}>Say hello to everyone in the room</div>
                    </div>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%" }}>
                        {messages.map((m) => {
                            const isMine = m.sender === currentUser?.name;
                            return (
                                <div
                                    key={m.id}
                                    style={{
                                        background: isMine ? "rgba(250, 36, 60, 0.16)" : "#1c1c1e",
                                        border: isMine ? "1px solid rgba(250, 36, 60, 0.3)" : "1px solid rgba(255, 255, 255, 0.06)",
                                        padding: "9px 12px",
                                        borderRadius: "14px"
                                    }}
                                >
                                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: "#8e8e93", marginBottom: "3px" }}>
                                        <span style={{ fontWeight: 700, color: isMine ? "#ff6b81" : "#ffffff" }}>
                                            {m.sender}
                                        </span>
                                        <span>{m.time}</span>
                                    </div>
                                    <div style={{ fontSize: "0.88rem", color: "#f2f2f7", wordBreak: "break-word", lineHeight: 1.4 }}>
                                        {m.text}
                                    </div>
                                </div>
                            );
                        })}
                        <div ref={messagesEndRef} />
                    </div>
                )}
            </div>

            {/* Chat Input */}
            <form onSubmit={handleSubmit} style={{ padding: "10px 14px", borderTop: "1px solid rgba(255, 255, 255, 0.08)", display: "flex", gap: "8px", alignItems: "center", background: "#09090b" }}>
                <input
                    type="text"
                    placeholder="iMessage..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    style={{
                        flex: 1,
                        background: "#1c1c1e",
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                        borderRadius: "999px",
                        padding: "10px 16px",
                        color: "#ffffff",
                        outline: "none",
                        fontSize: "0.88rem"
                    }}
                />
                <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    style={{
                        background: chatInput.trim() ? "var(--am-red)" : "#1c1c1e",
                        color: chatInput.trim() ? "#ffffff" : "#636366",
                        border: "none",
                        borderRadius: "999px",
                        padding: "10px 16px",
                        fontSize: "0.84rem",
                        fontWeight: 700,
                        cursor: chatInput.trim() ? "pointer" : "default",
                        whiteSpace: "nowrap"
                    }}
                >
                    Send
                </button>
            </form>
        </aside>
    );
};

export default ChatBox;
