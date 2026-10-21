import { useState, useRef, useEffect } from "react";

const ChatBox = ({ messages = [], onSendMessage, currentUser, onClose }) => {
    const [chatInput, setChatInput] = useState("");
    const messagesEndRef = useRef(null);

    // Auto-scroll to bottom whenever new message arrives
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
        <aside style={{ 
            borderLeft: "1px solid rgba(255, 255, 255, 0.06)", 
            display: "flex", 
            flexDirection: "column", 
            background: "#0c0d12", 
            height: "100%"
        }}>
            
            {/* Chat Header */}
            <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(255, 255, 255, 0.06)", fontWeight: 600, fontSize: "0.85rem", color: "#e5e7eb", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span>Room Chat</span>
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        title="Hide chat"
                        style={{
                            background: "transparent",
                            border: "none",
                            color: "#6b7280",
                            fontSize: "1rem",
                            cursor: "pointer",
                            padding: "2px 6px",
                            borderRadius: "4px"
                        }}
                    >
                        ✕
                    </button>
                )}
            </div>

            {/* Chat Messages Body */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", padding: "16px", overflowY: "auto" }}>
                
                {messages.length === 0 ? (
                    <div style={{ flex: 1, textAlign: "center", color: "#6b7280", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "8px" }}>
                        <div style={{ fontSize: "0.9rem", fontWeight: 600, color: "#9ca3af" }}>No messages yet</div>
                        <div style={{ fontSize: "0.75rem" }}>Start the conversation</div>
                    </div>
                ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "10px", width: "100%" }}>
                        {messages.map((m) => (
                            <div key={m.id} style={{ background: "#14161f", padding: "8px 12px", borderRadius: "8px" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.7rem", color: "#6b7280", marginBottom: "2px" }}>
                                    <span style={{ fontWeight: 600, color: m.sender === currentUser?.name ? "#10b981" : "#00f0ff" }}>
                                        {m.sender}
                                    </span>
                                    <span>{m.time}</span>
                                </div>
                                <div style={{ fontSize: "0.85rem", color: "#e5e7eb", wordBreak: "break-word" }}>{m.text}</div>
                            </div>
                        ))}
                        <div ref={messagesEndRef} />
                    </div>
                )}

            </div>

            {/* Chat Input */}
            <form onSubmit={handleSubmit} style={{ padding: "12px 14px", borderTop: "1px solid rgba(255, 255, 255, 0.06)", display: "flex", gap: "8px", alignItems: "center" }}>
                <input 
                    type="text" 
                    placeholder="Message..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    style={{ 
                        flex: 1, 
                        background: "#12141a", 
                        border: "1px solid rgba(255, 255, 255, 0.08)", 
                        borderRadius: "8px", 
                        padding: "10px 14px", 
                        color: "#f3f4f6", 
                        outline: "none", 
                        fontSize: "0.85rem" 
                    }}
                />
                <button
                    type="submit"
                    disabled={!chatInput.trim()}
                    style={{
                        background: chatInput.trim() ? "linear-gradient(135deg, #00f0ff 0%, #0099ff 100%)" : "#1f2430",
                        color: chatInput.trim() ? "#05070f" : "#6b7280",
                        border: "none",
                        borderRadius: "8px",
                        padding: "10px 16px",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        cursor: chatInput.trim() ? "pointer" : "default",
                        transition: "all 0.2s ease",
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
