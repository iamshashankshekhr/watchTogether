import { useState } from "react";

const ChatBox = ({ messages = [], onSendMessage, currentUser }) => {
    const [chatInput, setChatInput] = useState("");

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
            <div style={{ padding: "14px 18px", borderBottom: "1px solid rgba(255, 255, 255, 0.06)", fontWeight: 600, fontSize: "0.85rem", color: "#e5e7eb" }}>
                Room Chat
            </div>

            {/* Chat Messages Body */}
            <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "16px", overflowY: "auto" }}>
                
                {messages.length === 0 ? (
                    <div style={{ textAlign: "center", color: "#6b7280", display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                        <div style={{ fontSize: "0.9rem", fontWeight: 600, color: "#9ca3af" }}>No messages yet</div>
                        <div style={{ fontSize: "0.75rem" }}>Start the conversation</div>
                    </div>
                ) : (
                    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", gap: "10px", justifyContent: "flex-start" }}>
                        {messages.map((m) => (
                            <div key={m.id} style={{ background: "#14161f", padding: "8px 12px", borderRadius: "8px" }}>
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.7rem", color: "#6b7280", marginBottom: "2px" }}>
                                    <span style={{ fontWeight: 600, color: m.sender === currentUser?.name ? "#10b981" : "#00f0ff" }}>
                                        {m.sender}
                                    </span>
                                    <span>{m.time}</span>
                                </div>
                                <div style={{ fontSize: "0.85rem", color: "#e5e7eb" }}>{m.text}</div>
                            </div>
                        ))}
                    </div>
                )}

            </div>

            {/* Chat Input */}
            <form onSubmit={handleSubmit} style={{ padding: "14px 16px", borderTop: "1px solid rgba(255, 255, 255, 0.06)" }}>
                <input 
                    type="text" 
                    placeholder="Message"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    style={{ 
                        width: "100%", 
                        background: "#12141a", 
                        border: "1px solid rgba(255, 255, 255, 0.08)", 
                        borderRadius: "8px", 
                        padding: "10px 14px", 
                        color: "#f3f4f6", 
                        outline: "none", 
                        fontSize: "0.85rem" 
                    }}
                />
            </form>

        </aside>
    );
};

export default ChatBox;
