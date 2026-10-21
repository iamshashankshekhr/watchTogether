export function registerMusicHandler(io, socket) {
    // 1. Play Event
    socket.on("music:play", ({ roomCode, track, currentTime }) => {
        if (!roomCode) return;
        socket.to(roomCode).emit("music:sync_play", {
            track,
            currentTime: currentTime || 0,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 2. Pause Event
    socket.on("music:pause", ({ roomCode, currentTime }) => {
        if (!roomCode) return;
        socket.to(roomCode).emit("music:sync_pause", {
            currentTime: currentTime || 0,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 3. Seek Timeline Event
    socket.on("music:seek", ({ roomCode, currentTime }) => {
        if (!roomCode) return;
        socket.to(roomCode).emit("music:sync_seek", {
            currentTime: currentTime || 0,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 4. Change Current Track Index Event
    socket.on("music:change_track", ({ roomCode, trackIndex, track }) => {
        if (!roomCode) return;
        socket.to(roomCode).emit("music:sync_track_change", {
            trackIndex,
            track,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 5. Add New Track to Room Queue Event
    socket.on("music:add_track", ({ roomCode, track }) => {
        if (!roomCode || !track) return;
        socket.to(roomCode).emit("music:sync_add_track", {
            track,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 6. Remove Track from Room Queue Event
    socket.on("music:remove_track", ({ roomCode, trackId }) => {
        if (!roomCode || !trackId) return;
        socket.to(roomCode).emit("music:sync_remove_track", {
            trackId,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });
}
