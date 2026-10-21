export async function registerChatHandler(io, socket) {
    // Listen for incoming chat messages from a user
    socket.on("chat:send", ({ roomCode, message }) => {
        if (!roomCode || !message || !message.trim()) {
            return;
        }

        // Format message payload
        const chatPayload = {
            id: Date.now() + "_" + Math.random().toString(36).substring(2, 7),
            userId: socket.user?.id || "anonymous",
            sender: socket.user?.name || "Member",
            avatar: socket.user?.avatar || "",
            text: message.trim(),
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            timestamp: new Date().toISOString()
        };

        // Broadcast to EVERYONE in the room (including sender)
        io.to(roomCode).emit("chat:message", chatPayload);
    });
}