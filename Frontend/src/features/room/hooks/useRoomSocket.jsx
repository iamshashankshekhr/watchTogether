import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";

const SOCKET_SERVER_URL = "http://localhost:3001";

export const useRoomSocket = ({
    roomCode,
    user,
    onSyncPlay,
    onSyncPause,
    onSyncSeek,
    onSyncTrackChange,
    onSyncAddTrack,
    onSyncRemoveTrack,
    onPermissionChanged,
    onUserJoined,
    onUserLeft,
    onRoomClosed
}) => {
    const socketRef = useRef(null);
    const [isConnected, setIsConnected] = useState(false);
    const [messages, setMessages] = useState([]);

    // 1. Initialize Socket Connection
    useEffect(() => {
        if (!roomCode) return;

        const storedUser = localStorage.getItem("user");
        let token = user?.token || localStorage.getItem("token");
        if (!token && storedUser) {
            try {
                token = JSON.parse(storedUser)?.token;
            } catch (_) {}
        }

        const socket = io(SOCKET_SERVER_URL, {
            withCredentials: true,
            auth: { token },
            transports: ["websocket", "polling"],
            autoConnect: true
        });

        socketRef.current = socket;

        socket.on("connect", () => {
            setIsConnected(true);
            // Join Room Channel
            socket.emit("room:join", { roomCode });
        });

        socket.on("connect_error", (err) => {
            console.warn("Socket connection note:", err.message);
        });

        socket.on("disconnect", () => {
            setIsConnected(false);
        });

        // Live Chat Message
        socket.on("chat:message", (msg) => {
            setMessages((prev) => [...prev, msg]);
        });

        // Music Synchronization Listeners
        socket.on("music:sync_play", (data) => {
            if (onSyncPlay) onSyncPlay(data);
        });

        socket.on("music:sync_pause", (data) => {
            if (onSyncPause) onSyncPause(data);
        });

        socket.on("music:sync_seek", (data) => {
            if (onSyncSeek) onSyncSeek(data);
        });

        socket.on("music:sync_track_change", (data) => {
            if (onSyncTrackChange) onSyncTrackChange(data);
        });

        socket.on("music:sync_add_track", (data) => {
            if (onSyncAddTrack) onSyncAddTrack(data);
        });

        socket.on("music:sync_remove_track", (data) => {
            if (onSyncRemoveTrack) onSyncRemoveTrack(data);
        });

        socket.on("room:permission_changed", (data) => {
            if (onPermissionChanged) onPermissionChanged(data);
        });

        // Member presence listeners
        socket.on("room:user_joined", (data) => {
            if (onUserJoined) onUserJoined(data);
        });

        socket.on("room:user_left", (data) => {
            if (onUserLeft) onUserLeft(data);
        });

        socket.on("room:closed", (data) => {
            if (onRoomClosed) onRoomClosed(data);
        });

        // Cleanup on unmount or room leave
        return () => {
            socket.emit("room:leave", { roomCode });
            socket.disconnect();
            socketRef.current = null;
        };
    }, [roomCode]);

    // Send Live Chat Message
    const sendMessage = useCallback((text) => {
        if (!socketRef.current || !text?.trim()) return;
        socketRef.current.emit("chat:send", {
            roomCode,
            message: text.trim()
        });
    }, [roomCode]);

    // Emit Audio Play
    const emitPlay = useCallback((track, currentTime) => {
        if (!socketRef.current) return;
        socketRef.current.emit("music:play", {
            roomCode,
            track,
            currentTime: currentTime || 0
        });
    }, [roomCode]);

    // Emit Audio Pause
    const emitPause = useCallback((currentTime) => {
        if (!socketRef.current) return;
        socketRef.current.emit("music:pause", {
            roomCode,
            currentTime: currentTime || 0
        });
    }, [roomCode]);

    // Emit Audio Seek
    const emitSeek = useCallback((currentTime) => {
        if (!socketRef.current) return;
        socketRef.current.emit("music:seek", {
            roomCode,
            currentTime
        });
    }, [roomCode]);

    // Emit Track Change
    const emitTrackChange = useCallback((trackIndex, track) => {
        if (!socketRef.current) return;
        socketRef.current.emit("music:change_track", {
            roomCode,
            trackIndex,
            track
        });
    }, [roomCode]);

    // Emit Add Track to Queue
    const emitAddTrack = useCallback((track) => {
        if (!socketRef.current || !track) return;
        socketRef.current.emit("music:add_track", {
            roomCode,
            track
        });
    }, [roomCode]);

    // Emit Remove Track from Queue
    const emitRemoveTrack = useCallback((trackId) => {
        if (!socketRef.current || !trackId) return;
        socketRef.current.emit("music:remove_track", {
            roomCode,
            trackId
        });
    }, [roomCode]);

    // Emit Permission Change (everyone vs admins)
    const emitSetPermission = useCallback((permission) => {
        if (!socketRef.current || !permission) return;
        socketRef.current.emit("room:set_permission", {
            roomCode,
            permission
        });
    }, [roomCode]);

    return {
        isConnected,
        messages,
        setMessages,
        sendMessage,
        emitPlay,
        emitPause,
        emitSeek,
        emitTrackChange,
        emitAddTrack,
        emitRemoveTrack,
        emitSetPermission
    };
};

export default useRoomSocket;
