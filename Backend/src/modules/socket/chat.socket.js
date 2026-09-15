






export async function registerChatHandler(io,socket) {



    // Listen for incoming chat messages from a user

     socket.on("chat:send", ({ roomCode, message }) => {
    
    // message is not empty or just empty spaces
    if (!message?.trim()) {
      return; 
    }

    // Block the action if the user is a guest
    if (socket.user.isGuest) {
      return socket.emit("error:permission", {
        message: "Guests cannot send messages. Please register to chat!"
      });
    }

     // Broadcast the clean message to EVERYONE in the room (including the sender)
    io.to(roomCode).emit("chat:message", {
      userId: socket.user.id,
      name: socket.user.name,
      message: message.trim(),
      timestamp: new Date().toISOString()
    });
  });
}