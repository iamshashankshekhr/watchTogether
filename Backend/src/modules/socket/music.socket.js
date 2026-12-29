import roomModel from "../room/room.model.js";

// In-memory room music playback & queue state storage
// Map<roomCode, { tracks, currentTrackIndex, currentTrack, isPlaying, currentTime, lastUpdated, permission }>
const roomMusicStates = new Map();

const MAX_SAVED_TRACKS = 1000;
const persistChains = new Map();

const sanitizeTrack = (t) => ({
    id: t.id,
    source: t.source || (t.videoId ? "youtube" : "jiosaavn"),
    videoId: t.videoId || "",
    title: t.title || "",
    artist: t.artist || "",
    album: t.album || "",
    image: t.image || "",
    duration: t.duration || "",
    src: t.src || ""
});

/**
 * Persists playlist & playback metadata sequentially per room so rapid updates
 * never overwrite newer track additions out of order in MongoDB.
 */
export function persistRoomMusicState(roomCode, state) {
    if (!roomCode || !state) return;
    const code = roomCode.toString().trim().toUpperCase();
    const compactTracks = (state.tracks || []).slice(0, MAX_SAVED_TRACKS).map(sanitizeTrack);
    const safeIndex =
        compactTracks.length > 0
            ? Math.min(Math.max(0, state.currentTrackIndex || 0), compactTracks.length - 1)
            : 0;
    const permission = state.permission || "admins";

    const prev = persistChains.get(code) || Promise.resolve();
    const next = prev
        .catch(() => {})
        .then(() =>
            roomModel.findOneAndUpdate(
                { roomCode: code, isSaved: true },
                {
                    $set: {
                        tracks: compactTracks,
                        currentTrackIndex: safeIndex,
                        permission
                    }
                }
            )
        )
        .catch((err) => console.error("Error persisting saved room tracks:", err));

    persistChains.set(code, next);
}

/**
 * Hydrates in-memory room state from MongoDB when a saved room is reopened.
 */
export function hydrateRoomMusicState(roomCode, roomDoc) {
    if (!roomCode) return null;
    const code = roomCode.toString().trim().toUpperCase();
    if (roomMusicStates.has(code)) {
        return roomMusicStates.get(code);
    }

    const tracks = Array.isArray(roomDoc?.tracks) ? roomDoc.tracks.map(sanitizeTrack) : [];
    const safeIndex =
        tracks.length > 0
            ? Math.min(Math.max(0, roomDoc?.currentTrackIndex || 0), tracks.length - 1)
            : 0;

    const initialState = {
        tracks,
        currentTrackIndex: safeIndex,
        currentTrack: tracks[safeIndex] || null,
        isPlaying: false,
        currentTime: 0,
        lastUpdated: Date.now(),
        permission: roomDoc?.permission || "admins"
    };
    roomMusicStates.set(code, initialState);
    return initialState;
}

/**
 * Returns or initializes the state for a given room
 */
export function getRoomMusicState(roomCode) {
    if (!roomCode) return null;
    const code = roomCode.toString().trim().toUpperCase();
    if (!roomMusicStates.has(code)) {
        roomMusicStates.set(code, {
            tracks: [],
            currentTrackIndex: 0,
            currentTrack: null,
            isPlaying: false,
            currentTime: 0,
            lastUpdated: Date.now(),
            permission: "admins"
        });
    }
    return roomMusicStates.get(code);
}

/**
 * Calculates the exact playback timestamp taking elapsed time into account
 */
export function getCalculatedPlayback(roomCode) {
    if (!roomCode) return null;
    const code = roomCode.toString().trim().toUpperCase();
    const state = getRoomMusicState(code);
    if (!state) return null;

    let exactTime = state.currentTime || 0;
    if (state.isPlaying && state.lastUpdated) {
        const elapsed = (Date.now() - state.lastUpdated) / 1000;
        exactTime += elapsed;
    }

    return {
        tracks: state.tracks,
        currentTrackIndex: state.currentTrackIndex,
        currentTrack: state.currentTrack,
        isPlaying: state.isPlaying,
        currentTime: exactTime,
        permission: state.permission
    };
}

/**
 * Clean up room state when all users leave or room closes
 */
export function cleanupRoomMusicState(roomCode) {
    if (!roomCode) return;
    roomMusicStates.delete(roomCode.toString().trim().toUpperCase());
}

export function registerMusicHandler(io, socket) {
    // 1. Play Event
    socket.on("music:play", ({ roomCode, track, currentTime }) => {
        if (!roomCode) return;
        const code = roomCode.toString().trim().toUpperCase();
        const state = getRoomMusicState(code);
        state.isPlaying = true;
        state.currentTime = typeof currentTime === "number" ? currentTime : 0;
        state.lastUpdated = Date.now();

        let tracksChanged = false;
        if (track) {
            const idx = state.tracks.findIndex((t) => t.id === track.id);
            if (idx !== -1) {
                state.currentTrack = state.tracks[idx];
                if (state.currentTrackIndex !== idx) tracksChanged = true;
                state.currentTrackIndex = idx;
            } else if (state.tracks.length < MAX_SAVED_TRACKS) {
                const clean = sanitizeTrack(track);
                state.currentTrack = clean;
                state.tracks.push(clean);
                state.currentTrackIndex = state.tracks.length - 1;
                tracksChanged = true;
            }
        }

        if (tracksChanged) {
            persistRoomMusicState(code, state);
        }

        socket.to(code).emit("music:sync_play", {
            track: state.currentTrack,
            currentTime: state.currentTime,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 2. Pause Event
    socket.on("music:pause", ({ roomCode, currentTime }) => {
        if (!roomCode) return;
        const code = roomCode.toString().trim().toUpperCase();
        const state = getRoomMusicState(code);
        state.isPlaying = false;
        state.currentTime = typeof currentTime === "number" ? currentTime : state.currentTime;
        state.lastUpdated = Date.now();

        socket.to(code).emit("music:sync_pause", {
            currentTime: state.currentTime,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 3. Seek Timeline Event
    socket.on("music:seek", ({ roomCode, currentTime }) => {
        if (!roomCode) return;
        const code = roomCode.toString().trim().toUpperCase();
        const state = getRoomMusicState(code);
        state.currentTime = typeof currentTime === "number" ? currentTime : 0;
        state.lastUpdated = Date.now();

        socket.to(code).emit("music:sync_seek", {
            currentTime: state.currentTime,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 4. Change Current Track Index Event
    socket.on("music:change_track", ({ roomCode, trackIndex, track }) => {
        if (!roomCode) return;
        const code = roomCode.toString().trim().toUpperCase();
        const state = getRoomMusicState(code);
        if (typeof trackIndex === "number") {
            state.currentTrackIndex = trackIndex;
        }

        if (track) {
            const idx = state.tracks.findIndex((t) => t.id === track.id);
            if (idx !== -1) {
                state.currentTrack = state.tracks[idx];
                state.currentTrackIndex = idx;
            } else if (state.tracks.length < MAX_SAVED_TRACKS) {
                const clean = sanitizeTrack(track);
                state.currentTrack = clean;
                state.tracks.push(clean);
                state.currentTrackIndex = state.tracks.length - 1;
            }
        } else if (state.tracks[state.currentTrackIndex]) {
            state.currentTrack = state.tracks[state.currentTrackIndex];
        }

        state.currentTime = 0;
        state.isPlaying = true;
        state.lastUpdated = Date.now();

        persistRoomMusicState(code, state);

        socket.to(code).emit("music:sync_track_change", {
            trackIndex: state.currentTrackIndex,
            track: state.currentTrack,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 5. Add New Track to Room Queue Event
    socket.on("music:add_track", ({ roomCode, track }) => {
        if (!roomCode || !track) return;
        const code = roomCode.toString().trim().toUpperCase();
        const state = getRoomMusicState(code);
        const exists = state.tracks.some((t) => t.id === track.id);
        if (!exists) {
            if (state.tracks.length >= MAX_SAVED_TRACKS) {
                socket.emit("music:limit_reached", {
                    limit: MAX_SAVED_TRACKS,
                    message: `Queue limit reached (${MAX_SAVED_TRACKS} songs max per jam).`
                });
                return;
            }
            const clean = sanitizeTrack(track);
            state.tracks.push(clean);
        }
        if (!state.currentTrack && state.tracks.length > 0) {
            state.currentTrack = state.tracks[0];
            state.currentTrackIndex = 0;
        }

        persistRoomMusicState(code, state);

        socket.to(code).emit("music:sync_add_track", {
            track: sanitizeTrack(track),
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 6. Remove Track from Room Queue Event
    socket.on("music:remove_track", ({ roomCode, trackId }) => {
        if (!roomCode || !trackId) return;
        const code = roomCode.toString().trim().toUpperCase();
        const state = getRoomMusicState(code);
        state.tracks = state.tracks.filter((t) => t.id !== trackId);
        if (state.currentTrackIndex >= state.tracks.length) {
            state.currentTrackIndex = Math.max(0, state.tracks.length - 1);
            state.currentTrack = state.tracks[state.currentTrackIndex] || null;
        }

        persistRoomMusicState(code, state);

        socket.to(code).emit("music:sync_remove_track", {
            trackId,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 7. Shuffle Queue Order Event
    socket.on("music:shuffle", ({ roomCode, orderedIds, activeTrackId }) => {
        if (!roomCode || !Array.isArray(orderedIds)) return;
        const code = roomCode.toString().trim().toUpperCase();
        const state = getRoomMusicState(code);
        if (!state || state.tracks.length < 2) return;

        const byId = new Map(state.tracks.map((t) => [String(t.id), t]));
        const reordered = [];
        const usedIds = new Set();

        for (const rawId of orderedIds) {
            const key = String(rawId);
            if (!usedIds.has(key) && byId.has(key)) {
                reordered.push(byId.get(key));
                usedIds.add(key);
            }
        }
        // Preserve any concurrently added tracks that weren't in orderedIds
        for (const track of state.tracks) {
            const key = String(track.id);
            if (!usedIds.has(key)) {
                reordered.push(track);
                usedIds.add(key);
            }
        }

        state.tracks = reordered;

        const targetActiveId = activeTrackId ?? state.currentTrack?.id;
        if (targetActiveId !== undefined && targetActiveId !== null) {
            const nextIdx = reordered.findIndex((t) => String(t.id) === String(targetActiveId));
            if (nextIdx !== -1) {
                state.currentTrackIndex = nextIdx;
                state.currentTrack = reordered[nextIdx];
            }
        }

        persistRoomMusicState(code, state);

        socket.to(code).emit("music:sync_shuffle", {
            tracks: state.tracks,
            currentTrackIndex: state.currentTrackIndex,
            senderId: socket.user?.id,
            senderName: socket.user?.name
        });
    });

    // 8. Direct live state request (used when mobile app wakes from background)
    socket.on("music:request_state", ({ roomCode }) => {
        if (!roomCode) return;
        const playback = getCalculatedPlayback(roomCode);
        if (playback) {
            socket.emit("music:initial_state", playback);
        }
    });

    // 8. Respond to State Sync Request (from existing active member to newcomer)
    // Server's tracks array is authoritative so a stale/backgrounded client never shrinks or wipes the queue.
    socket.on("music:respond_state_sync", ({ targetSocketId, state }) => {
        if (!targetSocketId || !state) return;

        if (!socket.currentRoom) {
            io.to(targetSocketId).emit("music:initial_state", state);
            return;
        }

        const roomState = getRoomMusicState(socket.currentRoom);
        const authoritativeTracks = roomState?.tracks?.length > 0
            ? roomState.tracks
            : (Array.isArray(state.tracks) ? state.tracks : []);

        if (roomState) {
            if (roomState.tracks.length === 0 && authoritativeTracks.length > 0) {
                roomState.tracks = authoritativeTracks.map(sanitizeTrack);
            }
            if (typeof state.isPlaying === "boolean") {
                roomState.isPlaying = state.isPlaying;
            }
            if (typeof state.currentTime === "number") {
                roomState.currentTime = state.currentTime;
                roomState.lastUpdated = Date.now();
            }
            if (state.currentTrack) {
                const idx = roomState.tracks.findIndex((t) => t.id === state.currentTrack.id);
                if (idx !== -1) {
                    roomState.currentTrackIndex = idx;
                    roomState.currentTrack = roomState.tracks[idx];
                }
            }
        }

        io.to(targetSocketId).emit("music:initial_state", {
            tracks: authoritativeTracks,
            currentTrackIndex: roomState?.currentTrackIndex ?? state.currentTrackIndex ?? 0,
            currentTrack: roomState?.currentTrack || state.currentTrack || null,
            isPlaying: typeof state.isPlaying === "boolean" ? state.isPlaying : Boolean(roomState?.isPlaying),
            currentTime: typeof state.currentTime === "number" ? state.currentTime : (roomState?.currentTime || 0),
            permission: roomState?.permission || state.permission || "admins"
        });
    });
}
