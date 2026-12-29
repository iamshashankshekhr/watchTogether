import { useState, useRef, useEffect } from "react";

const CHAT_EMOJIS = [
    "❤️", "🔥", "😂", "😍", "🥹", "😭", "🎵", "🎶",
    "🎧", "✨", "🙌", "👏", "💯", "🫶", "🥳", "😎",
    "🤝", "👀", "💀", "🫠", "🤩", "😇", "💃", "🕺",
    "🎤", "🎸", "💔", "🌙", "⚡", "🙏", "👌", "🎉"
];

const ChatBox = ({ messages = [], onSendMessage, currentUser, onClose, isMobile = false }) => {
    const [chatInput, setChatInput] = useState("");
    const [showEmojiPicker, setShowEmojiPicker] = useState(false);
    const messagesContainerRef = useRef(null);
    const inputRef = useRef(null);
    const shouldStickToBottomRef = useRef(true);

    const handleScrollMessages = () => {
        const el = messagesContainerRef.current;
        if (!el) return;
        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        shouldStickToBottomRef.current = distanceFromBottom < 80;
    };

    useEffect(() => {
        const el = messagesContainerRef.current;
        if (!el) return;
        if (shouldStickToBottomRef.current) {
            el.scrollTop = el.scrollHeight;
        }
    }, [messages]);

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!chatInput.trim()) return;
        shouldStickToBottomRef.current = true;
        if (onSendMessage) {
            onSendMessage(chatInput.trim());
        }
        setChatInput("");
        setShowEmojiPicker(false);
    };

    const handleInsertEmoji = (emoji) => {
        setChatInput((prev) => `${prev}${emoji}`);
        inputRef.current?.focus();
    };

    return (
        <aside
            style={{
                borderLeft: isMobile ? "none" : "1px solid rgba(255, 255, 255, 0.08)",
                display: "flex",
                flexDirection: "column",
                background: "#000000",
                height: "100%",
                minHeight: 0,
                overflow: "hidden",
                position: "relative",
                paddingBottom: isMobile ? "162px" : "0"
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
                    alignItems: "center",
                    flexShrink: 0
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

            {/* Independent Scrollable Chat Messages Body */}
            <div
                ref={messagesContainerRef}
                onScroll={handleScrollMessages}
                style={{
                    flex: 1,
                    minHeight: 0,
                    display: "flex",
                    flexDirection: "column",
                    padding: "14px 16px",
                    overflowY: "auto",
                    overscrollBehavior: "contain"
                }}
            >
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
                    </div>
                )}
            </div>

            {/* Emoji Picker Popover */}
            {showEmojiPicker && (
                <div
                    style={{
                        margin: "0 12px 8px",
                        padding: "10px",
                        borderRadius: "16px",
                        background: "rgba(24, 24, 28, 0.96)",
                        border: "1px solid rgba(255, 255, 255, 0.14)",
                        boxShadow: "0 12px 32px rgba(0, 0, 0, 0.7)",
                        backdropFilter: "blur(24px)",
                        WebkitBackdropFilter: "blur(24px)",
                        display: "grid",
                        gridTemplateColumns: "repeat(8, 1fr)",
                        gap: "4px",
                        flexShrink: 0
                    }}
                >
                    {CHAT_EMOJIS.map((emoji) => (
                        <button
                            key={emoji}
                            type="button"
                            onClick={() => handleInsertEmoji(emoji)}
                            style={{
                                background: "transparent",
                                border: "none",
                                borderRadius: "8px",
                                padding: "5px 0",
                                fontSize: "1.18rem",
                                cursor: "pointer",
                                lineHeight: 1.1
                            }}
                        >
                            {emoji}
                        </button>
                    ))}
                </div>
            )}

            {/* Chat Input */}
            <form
                onSubmit={handleSubmit}
                style={{
                    padding: "10px 12px",
                    borderTop: "1px solid rgba(255, 255, 255, 0.08)",
                    display: "flex",
                    gap: "7px",
                    alignItems: "center",
                    background: "#09090b",
                    flexShrink: 0
                }}
            >
                <button
                    type="button"
                    onClick={() => setShowEmojiPicker((prev) => !prev)}
                    title="Insert emoji"
                    aria-label="Toggle emoji picker"
                    style={{
                        width: "36px",
                        height: "36px",
                        borderRadius: "50%",
                        border: "1px solid rgba(255, 255, 255, 0.1)",
                        background: showEmojiPicker ? "rgba(250, 36, 60, 0.22)" : "#1c1c1e",
                        color: showEmojiPicker ? "#ff8598" : "#d1d1d6",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        flexShrink: 0
                    }}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M8 14s1.5 2 4 2 4-2 4-2" />
                        <line x1="9" y1="9" x2="9.01" y2="9" />
                        <line x1="15" y1="9" x2="15.01" y2="9" />
                    </svg>
                </button>

                <input
                    ref={inputRef}
                    type="text"
                    placeholder="iMessage..."
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onFocus={() => setShowEmojiPicker(false)}
                    style={{
                        flex: 1,
                        minWidth: 0,
                        background: "#1c1c1e",
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                        borderRadius: "999px",
                        padding: "10px 14px",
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
                        padding: "10px 15px",
                        fontSize: "0.84rem",
                        fontWeight: 700,
                        cursor: chatInput.trim() ? "pointer" : "default",
                        whiteSpace: "nowrap",
                        flexShrink: 0
                    }}
                >
                    Send
                </button>
            </form>
        </aside>
    );
};

export default ChatBox;
