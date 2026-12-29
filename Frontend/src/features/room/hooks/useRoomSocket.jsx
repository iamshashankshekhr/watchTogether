import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";
import { SOCKET_URL } from "../../../config/appConfig";

export const useRoomSocket = ({
    roomCode,
    user,
    onInitialSync,
    onRequestStateSync,
    onSyncPlay,
    onSyncPause,
    onSyncSeek,
    onSyncTrackChange,
    onSyncAddTrack,
    onSyncRemoveTrack,
    onSyncShuffle,
    onPermissionChanged,
    onUserJoined,
    onUserLeft,
    onRoomClosed,
    onRoomRenamed,
    onMemberUpdated,
    onChatMessage
}) => {
    const socketRef = useRef(null);
    const [isConnected, setIsConnected] = useState(false);
    const [messages, setMessages] = useState([]);

    // Keep latest callback props in a ref so socket listeners never call stale closures
    const handlersRef = useRef({
        onInitialSync,
        onRequestStateSync,
        onSyncPlay,
        onSyncPause,
        onSyncSeek,
        onSyncTrackChange,
        onSyncAddTrack,
        onSyncRemoveTrack,
        onSyncShuffle,
        onPermissionChanged,
        onUserJoined,
        onUserLeft,
        onRoomClosed,
        onRoomRenamed,
        onMemberUpdated,
        onChatMessage
    });

    useEffect(() => {
        handlersRef.current = {
            onInitialSync,
            onRequestStateSync,
            onSyncPlay,
            onSyncPause,
            onSyncSeek,
            onSyncTrackChange,
            onSyncAddTrack,
            onSyncRemoveTrack,
            onSyncShuffle,
            onPermissionChanged,
            onUserJoined,
            onUserLeft,
            onRoomClosed,
            onRoomRenamed,
            onMemberUpdated,
            onChatMessage
        };
    });

    const tokenFromUser = user?.token;

    // 1. Initialize Socket Connection
    useEffect(() => {
        if (!roomCode) return;

        const storedUser = localStorage.getItem("user");
        let token = tokenFromUser || localStorage.getItem("token");
        if (!token && storedUser) {
            try {
                token = JSON.parse(storedUser)?.token;
            } catch {
                // Ignore malformed stored user JSON
            }
        }

        const socket = io(SOCKET_URL, {
            withCredentials: true,
            auth: { token },
            transports: ["websocket", "polling"],
            reconnection: true,
            reconnectionAttempts: Infinity,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            timeout: 20000,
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
            if (err?.message?.startsWith("Authentication error:")) {
                localStorage.removeItem("user");
                localStorage.removeItem("token");
                window.dispatchEvent(new Event("auth:expired"));
            }
        });

        socket.on("disconnect", () => {
            setIsConnected(false);
        });

        // Initial Room State & Live Sync Listeners
        socket.on("music:initial_state", (data) => {
            handlersRef.current.onInitialSync?.(data);
        });

        socket.on("room:request_state_sync", ({ targetSocketId }) => {
            handlersRef.current.onRequestStateSync?.(targetSocketId);
        });

        // Live Chat Message
        socket.on("chat:message", (msg) => {
            setMessages((prev) => [...prev, msg]);
            handlersRef.current.onChatMessage?.(msg);
        });

        // Music Synchronization Listeners
        socket.on("music:sync_play", (data) => {
            handlersRef.current.onSyncPlay?.(data);
        });

        socket.on("music:sync_pause", (data) => {
            handlersRef.current.onSyncPause?.(data);
        });

        socket.on("music:sync_seek", (data) => {
            handlersRef.current.onSyncSeek?.(data);
        });

        socket.on("music:sync_track_change", (data) => {
            handlersRef.current.onSyncTrackChange?.(data);
        });

        socket.on("music:sync_add_track", (data) => {
            handlersRef.current.onSyncAddTrack?.(data);
        });

        socket.on("music:sync_remove_track", (data) => {
            handlersRef.current.onSyncRemoveTrack?.(data);
        });

        socket.on("music:sync_shuffle", (data) => {
            handlersRef.current.onSyncShuffle?.(data);
        });

        socket.on("room:permission_changed", (data) => {
            handlersRef.current.onPermissionChanged?.(data);
        });

        // Member presence listeners
        socket.on("room:user_joined", (data) => {
            handlersRef.current.onUserJoined?.(data);
        });

        socket.on("room:user_left", (data) => {
            handlersRef.current.onUserLeft?.(data);
        });

        socket.on("room:closed", (data) => {
            handlersRef.current.onRoomClosed?.(data);
        });

        socket.on("room:renamed", (data) => {
            handlersRef.current.onRoomRenamed?.(data);
        });

        socket.on("room:member_updated", (data) => {
            handlersRef.current.onMemberUpdated?.(data);
        });

        // Reconnect or pull latest state if OS suspended socket/timers while app was minimized
        const handleWakeReconnect = () => {
            if (document.visibilityState === "hidden" || !socket) return;
            if (!socket.connected) {
                socket.connect();
            } else {
                socket.emit("music:request_state", { roomCode });
            }
        };
        document.addEventListener("visibilitychange", handleWakeReconnect);
        window.addEventListener("online", handleWakeReconnect);
        window.addEventListener("pageshow", handleWakeReconnect);

        // Cleanup on unmount (page refresh or component destroy)
        return () => {
            document.removeEventListener("visibilitychange", handleWakeReconnect);
            window.removeEventListener("online", handleWakeReconnect);
            window.removeEventListener("pageshow", handleWakeReconnect);
            socket.disconnect();
            socketRef.current = null;
        };
    }, [roomCode, tokenFromUser]);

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

    // Emit Shuffle Queue Order
    const emitShuffleTracks = useCallback((orderedIds, activeTrackId) => {
        if (!socketRef.current || !Array.isArray(orderedIds)) return;
        socketRef.current.emit("music:shuffle", {
            roomCode,
            orderedIds,
            activeTrackId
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

    // Emit live state sync response to a target socket that just joined
    const emitRespondStateSync = useCallback((targetSocketId, state) => {
        if (!socketRef.current || !targetSocketId || !state) return;
        socketRef.current.emit("music:respond_state_sync", {
            targetSocketId,
            state
        });
    }, []);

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
        emitShuffleTracks,
        emitSetPermission,
        emitRespondStateSync
    };
};

export default useRoomSocket;
