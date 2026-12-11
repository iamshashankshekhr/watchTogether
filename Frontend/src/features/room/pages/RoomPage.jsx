import { useState, useRef, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getRoomDetails, leaveRoom, saveRoom, unsaveRoom } from "../services/roomService";
import { useAuth } from "../../../context/AuthContext";
import usePing from "../hooks/usePing";
import useRoomSocket from "../hooks/useRoomSocket";
import useMediaSession from "../hooks/useMediaSession";

// Modular Components
import RoomSidebar from "../components/RoomSidebar";
import SongQueue from "../components/SongQueue";
import ChatBox from "../components/ChatBox";
import PlayerBar from "../components/PlayerBar";
import InstallAppButton from "../../../components/InstallAppButton";

export const RoomPage = () => {
    const { roomCode } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const audioRef = useRef(null);
    const loadedSrcRef = useRef("");
    const pendingSeekTimeRef = useRef(null);
    const emitRespondRef = useRef(null);
    const isPlayingRef = useRef(false);
    const currentTrackRef = useRef(null);
    const currentTrackIndexRef = useRef(0);
    const permissionRef = useRef("admins");
    const tracksRef = useRef([]);
    const [autoplayBlocked, setAutoplayBlocked] = useState(false);

    // Room Details
    const [room, setRoom] = useState(null);
    const [members, setMembers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [permission, setPermission] = useState("admins");

    // Real-time Ping Hook
    const ping = usePing();

    // Audio Playback States
    const [tracks, setTracks] = useState([]);
    const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [volume, setVolume] = useState(0.8);
    // Mobile View Tab ("queue" | "chat" | "info")
    const [mobileTab, setMobileTab] = useState("queue");
    const [isMobile, setIsMobile] = useState(typeof window !== "undefined" ? window.innerWidth <= 900 : false);

    // Desktop Show/Hide Chat Panel
    const [showChat, setShowChat] = useState(true);
    const [savedOverride, setSavedOverride] = useState(null);
    const [isTogglingSave, setIsTogglingSave] = useState(false);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth <= 900);
        window.addEventListener("resize", handleResize);
        return () => window.removeEventListener("resize", handleResize);
    }, []);

    // 1. Fetch Room Data
    useEffect(() => {
        const fetchRoomData = async () => {
            try {
                setLoading(true);
                const data = await getRoomDetails(roomCode);
                if (data?.room) {
                    setRoom(data.room);
                    setSavedOverride(null);
                    if (data.room.member && Array.isArray(data.room.member)) {
                        setMembers(data.room.member);
                    }
                }
            } catch (err) {
                console.error("Room fetch error:", err);
                if (err?.response?.status === 404) {
                    alert(err?.response?.data?.message || "This room does not exist or is currently offline.");
                    navigate("/");
                }
            } finally {
                setLoading(false);
            }
        };

        if (roomCode) {
            fetchRoomData();
        }
    }, [roomCode, navigate]);

    // Permissions & Host check
    const hostId = room?.host?._id || room?.host;
    const currentUserId = user?._id || user?.id;
    const isHost = Boolean(hostId && currentUserId && hostId.toString() === currentUserId.toString());
    const canControl = permission === "everyone" || isHost;
    const canSaveThisRoom = Boolean(room?.isSaved && !isHost && !user?.isGuest);
    const isSavedByMe =
        savedOverride !== null
            ? savedOverride
            : Boolean(
                  currentUserId &&
                  Array.isArray(room?.savedBy) &&
                  room.savedBy.some((id) => id?.toString() === currentUserId.toString())
              );

    const handleToggleSaveRoom = async () => {
        if (!canSaveThisRoom || isTogglingSave) return;
        setIsTogglingSave(true);
        try {
            if (isSavedByMe) {
                await unsaveRoom(roomCode);
                setSavedOverride(false);
            } else {
                await saveRoom(roomCode);
                setSavedOverride(true);
            }
        } catch (err) {
            alert(err?.response?.data?.message || "Failed to update saved room.");
        } finally {
            setIsTogglingSave(false);
        }
    };

    const tryPlayAudio = useCallback(() => {
        const audio = audioRef.current;
        if (!audio || !audio.src || !isPlayingRef.current) return;
        audio.play()
            .then(() => {
                setAutoplayBlocked(false);
            })
            .catch((err) => {
                if (err?.name === "AbortError") return;
                if (err?.name === "NotAllowedError") {
                    console.warn("Autoplay blocked by browser until user gesture:", err);
                    setAutoplayBlocked(true);
                } else {
                    console.warn("Audio play note:", err);
                }
            });
    }, []);

    const syncAudioTrack = useCallback((track, targetTime = null, shouldPlay = true) => {
        const audio = audioRef.current;
        isPlayingRef.current = shouldPlay;
        setIsPlaying(shouldPlay);

        if (!audio) return;

        if (!track?.src) {
            audio.pause();
            audio.removeAttribute("src");
            audio.load();
            loadedSrcRef.current = "";
            setDuration(0);
            setCurrentTime(0);
            return;
        }

        const isNewSource = loadedSrcRef.current !== track.src;
        if (isNewSource) {
            loadedSrcRef.current = track.src;
            const seekTo = typeof targetTime === "number" ? targetTime : 0;
            pendingSeekTimeRef.current = seekTo;
            setCurrentTime(seekTo);
            audio.src = track.src;
            audio.load();
            if (shouldPlay) {
                tryPlayAudio();
            } else {
                audio.pause();
            }
            return;
        }

        if (typeof targetTime === "number" && Math.abs((audio.currentTime || 0) - targetTime) > 1.5) {
            if (audio.readyState >= 1) {
                audio.currentTime = targetTime;
            } else {
                pendingSeekTimeRef.current = targetTime;
            }
            setCurrentTime(targetTime);
        }

        if (shouldPlay) {
            if (audio.paused) {
                tryPlayAudio();
            }
        } else {
            audio.pause();
        }
    }, [tryPlayAudio]);

    // Initial Room State Synchronization (Receives full queue + current playback time from server/host)
    const handleInitialSync = useCallback((syncData) => {
        if (!syncData) return;
        console.log("Synchronizing Room State with Server/Host:", syncData);

        const incomingTracks = Array.isArray(syncData.tracks) ? syncData.tracks : [];
        if (incomingTracks.length === 0 && !syncData.currentTrack && tracksRef.current.length > 0) {
            return;
        }

        // 1. Synchronize Room Queue
        if (incomingTracks.length > 0) {
            tracksRef.current = incomingTracks;
            setTracks(incomingTracks);
        }

        // 2. Synchronize Room Permission
        if (syncData.permission) {
            permissionRef.current = syncData.permission;
            setPermission(syncData.permission);
        }

        // 3. Synchronize Track Index & Playback Timeline
        const targetTrackIndex = typeof syncData.currentTrackIndex === "number" ? syncData.currentTrackIndex : 0;
        currentTrackIndexRef.current = targetTrackIndex;
        setCurrentTrackIndex(targetTrackIndex);

        const activeTracks = incomingTracks.length > 0 ? incomingTracks : tracksRef.current;
        const targetTrack = syncData.currentTrack || activeTracks[targetTrackIndex] || null;
        const targetTime = typeof syncData.currentTime === "number" ? syncData.currentTime : 0;

        syncAudioTrack(targetTrack, targetTime, Boolean(syncData.isPlaying));
    }, [syncAudioTrack]);

    // Socket Synchronized Callbacks
    const handleSyncPlay = useCallback(({ track, currentTime: syncTime }) => {
        let resolvedTrack = track || currentTrackRef.current;
        if (track) {
            const existingIdx = tracksRef.current.findIndex((t) => t.id === track.id);
            if (existingIdx !== -1) {
                setCurrentTrackIndex(existingIdx);
                resolvedTrack = tracksRef.current[existingIdx];
            } else {
                const updated = [...tracksRef.current, track];
                tracksRef.current = updated;
                setTracks(updated);
                setCurrentTrackIndex(updated.length - 1);
            }
        }
        syncAudioTrack(resolvedTrack, typeof syncTime === "number" ? syncTime : null, true);
    }, [syncAudioTrack]);

    const handleSyncPause = useCallback(({ currentTime: syncTime }) => {
        isPlayingRef.current = false;
        setIsPlaying(false);
        if (audioRef.current) {
            audioRef.current.pause();
            if (typeof syncTime === "number") {
                audioRef.current.currentTime = syncTime;
                setCurrentTime(syncTime);
            }
        }
    }, []);

    const handleSyncSeek = useCallback(({ currentTime: syncTime }) => {
        if (audioRef.current && typeof syncTime === "number") {
            audioRef.current.currentTime = syncTime;
            setCurrentTime(syncTime);
        }
    }, []);

    const handleSyncTrackChange = useCallback(({ trackIndex, track }) => {
        let resolvedTrack = track || null;
        if (track) {
            const existingIdx = tracksRef.current.findIndex((t) => t.id === track.id);
            if (existingIdx !== -1) {
                setCurrentTrackIndex(existingIdx);
                resolvedTrack = tracksRef.current[existingIdx];
            } else {
                const updated = [...tracksRef.current, track];
                tracksRef.current = updated;
                setTracks(updated);
                setCurrentTrackIndex(updated.length - 1);
            }
        } else if (typeof trackIndex === "number") {
            setCurrentTrackIndex(trackIndex);
            resolvedTrack = tracksRef.current[trackIndex] || null;
        }
        syncAudioTrack(resolvedTrack, 0, true);
    }, [syncAudioTrack]);

    const handleSyncAddTrack = useCallback(({ track }) => {
        if (!track) return;
        setTracks((prev) => {
            if (prev.some((t) => t.id === track.id)) return prev;
            return [...prev, track];
        });
    }, []);

    const handleSyncRemoveTrack = useCallback(({ trackId }) => {
        if (!trackId) return;
        setTracks((prev) => prev.filter((t) => t.id !== trackId));
    }, []);

    const handlePermissionChanged = useCallback(({ permission: newPerm }) => {
        if (newPerm) setPermission(newPerm);
    }, []);

    const handleUserJoined = useCallback(({ user: newUser }) => {
        if (!newUser) return;
        setMembers((prev) => {
            const newId = newUser._id || newUser.id;
            if (!newId) return prev;
            const exists = prev.some((m) => (m._id || m.id)?.toString() === newId.toString());
            if (exists) return prev;
            return [...prev, newUser];
        });
    }, []);

    const handleUserLeft = useCallback(({ userId }) => {
        if (!userId) return;
        setMembers((prev) => prev.filter((m) => (m._id || m.id)?.toString() !== userId.toString()));
    }, []);

    const handleRoomClosed = useCallback((data) => {
        alert(data?.message || "Room has been closed.");
        navigate("/");
    }, [navigate]);

    // Connect Socket Hook (only connects when room is confirmed in DB)
    const {
        messages,
        sendMessage,
        emitPlay,
        emitPause,
        emitSeek,
        emitTrackChange,
        emitAddTrack,
        emitRemoveTrack,
        emitSetPermission,
        emitRespondStateSync
    } = useRoomSocket({
        roomCode: room?.roomCode,
        user,
        onInitialSync: handleInitialSync,
        onRequestStateSync: (targetSocketId) => {
            if (!emitRespondRef.current || tracksRef.current.length === 0) return;
            const currentAudioTime = audioRef.current?.currentTime ?? 0;
            emitRespondRef.current(targetSocketId, {
                tracks: tracksRef.current,
                currentTrackIndex: currentTrackIndexRef.current,
                currentTrack: currentTrackRef.current || tracksRef.current[currentTrackIndexRef.current] || null,
                isPlaying: isPlayingRef.current,
                currentTime: currentAudioTime,
                permission: permissionRef.current
            });
        },
        onSyncPlay: handleSyncPlay,
        onSyncPause: handleSyncPause,
        onSyncSeek: handleSyncSeek,
        onSyncTrackChange: handleSyncTrackChange,
        onSyncAddTrack: handleSyncAddTrack,
        onSyncRemoveTrack: handleSyncRemoveTrack,
        onPermissionChanged: handlePermissionChanged,
        onUserJoined: handleUserJoined,
        onUserLeft: handleUserLeft,
        onRoomClosed: handleRoomClosed
    });

    // Keep emitRespondRef updated
    useEffect(() => {
        emitRespondRef.current = emitRespondStateSync;
    }, [emitRespondStateSync]);

    const currentTrack = tracks[currentTrackIndex] || null;

    useEffect(() => {
        isPlayingRef.current = isPlaying;
        currentTrackRef.current = currentTrack;
        currentTrackIndexRef.current = currentTrackIndex;
        permissionRef.current = permission;
        tracksRef.current = tracks;
    }, [isPlaying, currentTrack, currentTrackIndex, permission, tracks]);

    // Unlock audio immediately on the user's first tap/key press if browser blocked initial autoplay
    useEffect(() => {
        if (!autoplayBlocked) return;
        const unlockAudio = () => {
            if (isPlayingRef.current && audioRef.current) {
                tryPlayAudio();
            }
        };
        window.addEventListener("pointerdown", unlockAudio, { once: true });
        window.addEventListener("keydown", unlockAudio, { once: true });
        return () => {
            window.removeEventListener("pointerdown", unlockAudio);
            window.removeEventListener("keydown", unlockAudio);
        };
    }, [autoplayBlocked, tryPlayAudio]);

    // Keep audio volume synchronized with slider state
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.volume = volume;
        }
    }, [volume]);

    // Sync local UI state when returning from minimized/background state
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === "visible" && audioRef.current && currentTrackRef.current) {
                setCurrentTime(audioRef.current.currentTime || 0);
                if (isPlayingRef.current && audioRef.current.paused) {
                    tryPlayAudio();
                }
            }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
    }, [tryPlayAudio]);

    // Audio Handlers (with broadcast sync & host permission checks)
    const togglePlay = () => {
        if (!audioRef.current || tracks.length === 0) return;
        if (!canControl) {
            alert("Playback controls are restricted to Host Only.");
            return;
        }
        if (isPlaying) {
            isPlayingRef.current = false;
            audioRef.current.pause();
            setIsPlaying(false);
            emitPause(audioRef.current.currentTime || 0);
        } else {
            isPlayingRef.current = true;
            setIsPlaying(true);
            tryPlayAudio();
            emitPlay(currentTrack, audioRef.current.currentTime || 0);
        }
    };

    const handleSeek = (e) => {
        if (!canControl) return;
        const newTime = parseFloat(e.target.value);
        if (audioRef.current) {
            audioRef.current.currentTime = newTime;
            setCurrentTime(newTime);
            emitSeek(newTime);
        }
    };

    const handleVolume = (e) => {
        const newVol = parseFloat(e.target.value);
        setVolume(newVol);
        if (audioRef.current) {
            audioRef.current.volume = newVol;
        }
    };

    const handleAddTrack = (newTrack) => {
        setTracks((prev) => [...prev, newTrack]);
        emitAddTrack(newTrack);
    };

    const handleRemoveTrack = (trackId) => {
        if (!canControl) {
            alert("Playback controls are restricted to Host Only.");
            return;
        }
        setTracks((prev) => prev.filter((t) => t.id !== trackId));
        emitRemoveTrack(trackId);
    };

    const handlePermissionChange = (newPerm) => {
        if (!isHost) return;
        setPermission(newPerm);
        emitSetPermission(newPerm);
    };

    const handleSelectTrack = (idx) => {
        if (!canControl) {
            alert("Playback controls are restricted to Host Only.");
            return;
        }
        setCurrentTrackIndex(idx);
        const selected = tracksRef.current[idx];
        syncAudioTrack(selected, 0, true);
        if (selected) {
            emitTrackChange(idx, selected);
            emitPlay(selected, 0);
        }
    };

    const handlePlayNow = (track) => {
        if (!canControl) {
            alert("Playback controls are restricted to Host Only.");
            return;
        }
        const existingIdx = tracksRef.current.findIndex((t) => t.id === track.id);
        if (existingIdx !== -1) {
            setCurrentTrackIndex(existingIdx);
            syncAudioTrack(tracksRef.current[existingIdx], 0, true);
            emitTrackChange(existingIdx, track);
            emitPlay(track, 0);
        } else {
            const updated = [...tracksRef.current, track];
            const newIdx = updated.length - 1;
            tracksRef.current = updated;
            setTracks(updated);
            setCurrentTrackIndex(newIdx);
            syncAudioTrack(track, 0, true);
            emitAddTrack(track);
            emitTrackChange(newIdx, track);
            emitPlay(track, 0);
        }
    };

    const handlePrev = () => {
        if (tracks.length === 0 || !canControl) return;
        const newIdx = currentTrackIndex > 0 ? currentTrackIndex - 1 : tracks.length - 1;
        setCurrentTrackIndex(newIdx);
        const prevTrack = tracksRef.current[newIdx];
        syncAudioTrack(prevTrack, 0, true);
        if (prevTrack) {
            emitTrackChange(newIdx, prevTrack);
            emitPlay(prevTrack, 0);
        }
    };

    const handleNext = () => {
        if (tracks.length === 0 || !canControl) return;
        const newIdx = currentTrackIndex < tracks.length - 1 ? currentTrackIndex + 1 : 0;
        setCurrentTrackIndex(newIdx);
        const nextTrack = tracksRef.current[newIdx];
        syncAudioTrack(nextTrack, 0, true);
        if (nextTrack) {
            emitTrackChange(newIdx, nextTrack);
            emitPlay(nextTrack, 0);
        }
    };

    // Media Session handlers for background playback & lock-screen / headset controls
    const handleMediaPlay = useCallback(() => {
        if (!audioRef.current || !currentTrackRef.current) return;
        isPlayingRef.current = true;
        setIsPlaying(true);
        tryPlayAudio();
        if (canControl) {
            emitPlay(currentTrackRef.current, audioRef.current.currentTime || 0);
        }
    }, [canControl, emitPlay, tryPlayAudio]);

    const handleMediaPause = useCallback(() => {
        if (!audioRef.current) return;
        isPlayingRef.current = false;
        audioRef.current.pause();
        setIsPlaying(false);
        if (canControl) {
            emitPause(audioRef.current.currentTime || 0);
        }
    }, [canControl, emitPause]);

    const handleMediaSeekTo = useCallback((seekTime) => {
        if (!canControl || !audioRef.current || typeof seekTime !== "number") return;
        audioRef.current.currentTime = seekTime;
        setCurrentTime(seekTime);
        emitSeek(seekTime);
    }, [canControl, emitSeek]);

    useMediaSession({
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        canControl,
        hasMultipleTracks: tracks.length > 1,
        onPlay: handleMediaPlay,
        onPause: handleMediaPause,
        onPrev: handlePrev,
        onNext: handleNext,
        onSeekTo: handleMediaSeekTo,
    });

    // Fallback safety sync if currentTrack changes via state without direct syncAudioTrack call
    useEffect(() => {
        const nextSrc = currentTrack?.src || "";
        if (loadedSrcRef.current !== nextSrc) {
            syncAudioTrack(currentTrack, pendingSeekTimeRef.current ?? 0, isPlayingRef.current);
        }
    }, [currentTrack, syncAudioTrack]);

    if (loading) {
        return (
            <div style={{ height: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0b0e", color: "#6b7280" }}>
                Connecting to Room #{roomCode}...
            </div>
        );
    }

    return (
        <div style={{ height: "100dvh", width: "100vw", display: "flex", flexDirection: "column", background: "#0a0b0e", color: "#f3f4f6", overflow: "hidden", fontFamily: "var(--font-main)" }}>
            
            {/* Persistent HTML5 Audio element (src managed imperatively for seamless background track switches) */}
            <audio 
                ref={audioRef}
                playsInline
                preload="auto"
                onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
                onPlay={() => setAutoplayBlocked(false)}
                onLoadedMetadata={() => {
                    const audio = audioRef.current;
                    if (!audio) return;
                    setDuration(audio.duration || 0);
                    if (pendingSeekTimeRef.current !== null) {
                        audio.currentTime = pendingSeekTimeRef.current;
                        setCurrentTime(pendingSeekTimeRef.current);
                        pendingSeekTimeRef.current = null;
                    }
                    if (isPlayingRef.current && audio.paused) {
                        tryPlayAudio();
                    }
                }}
                onCanPlay={() => {
                    if (isPlayingRef.current && audioRef.current?.paused) {
                        tryPlayAudio();
                    }
                }}
                onEnded={() => {
                    handleNext();
                }}
            />

            {/* Top Header Bar */}
            <header className="room-top-header">
                <div className="room-header-left">
                    <div className="room-header-brand">
                        <img src="/favicon.svg" alt="WatchTogether" style={{ width: "20px", height: "20px", flexShrink: 0 }} />
                        <span className="room-header-brand-text" style={{ fontWeight: 700, color: "var(--neon-cyan)", fontSize: "0.95rem" }}>
                            WatchTogether
                        </span>
                    </div>
                    <span className="room-header-divider room-header-brand-divider">|</span>
                    <span className="room-header-title" title={room?.name ? `${room.name} (#${roomCode})` : `#${roomCode}`}>
                        {room?.name ? `${room.name} (#${roomCode})` : `#${roomCode}`}
                    </span>
                    <span className="room-header-online">
                        <span className="room-online-dot" aria-hidden="true"></span>
                        <span>{members.length || 1}</span>
                        <span className="room-online-label"> online</span>
                    </span>
                    <span className="room-header-divider">|</span>
                    
                    {/* Real-time Ping Display */}
                    <div className="room-header-ping" style={{ display: "flex", alignItems: "center", gap: "6px", color: "#10b981", fontSize: "0.75rem" }}>
                        <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#10b981", display: "inline-block" }}></span>
                        <span>{ping !== null ? `${ping}ms` : "..."}</span>
                    </div>
                </div>

                <div className="room-header-actions">
                    {canSaveThisRoom && (
                        <button
                            type="button"
                            onClick={handleToggleSaveRoom}
                            disabled={isTogglingSave}
                            className={`room-save-btn ${isSavedByMe ? "saved" : ""}`}
                            title={isSavedByMe ? "Remove from your saved rooms" : "Save this room to your dashboard"}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill={isSavedByMe ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                            </svg>
                            <span className="room-save-full">{isTogglingSave ? "..." : isSavedByMe ? "Saved" : "Save Room"}</span>
                            <span className="room-save-short">{isTogglingSave ? "..." : isSavedByMe ? "Saved" : "Save"}</span>
                        </button>
                    )}
                    <InstallAppButton variant="header" />
                    <button 
                        type="button"
                        onClick={() => { leaveRoom(roomCode); navigate("/"); }} 
                        className="btn btn-secondary room-header-leave-btn" 
                    >
                        <span className="room-leave-full">Leave Room</span>
                        <span className="room-leave-short">Leave</span>
                    </button>
                </div>
            </header>

            {/* Browser Autoplay Notification Banner */}
            {autoplayBlocked && (
                <div 
                    onClick={() => {
                        if (audioRef.current) {
                            audioRef.current.play().then(() => {
                                setAutoplayBlocked(false);
                            }).catch(console.error);
                        }
                    }}
                    style={{
                        background: "rgba(0, 240, 255, 0.12)",
                        borderBottom: "1px solid var(--neon-cyan)",
                        padding: "8px 16px",
                        textAlign: "center",
                        fontSize: "0.85rem",
                        color: "var(--neon-cyan)",
                        cursor: "pointer",
                        userSelect: "none",
                        fontWeight: 600
                    }}
                >
                    Audio is synchronized with the room. Click here to enable audio playback.
                </div>
            )}

            {/* Mobile Tab Switcher (Visible on <= 900px) */}
            {isMobile && (
                <div className="mobile-room-tabs">
                    <button 
                        type="button"
                        onClick={() => setMobileTab("queue")} 
                        className={`mobile-room-tab-btn ${mobileTab === "queue" ? "active" : ""}`}
                    >
                        Songs ({tracks.length})
                    </button>
                    <button 
                        type="button"
                        onClick={() => setMobileTab("chat")} 
                        className={`mobile-room-tab-btn ${mobileTab === "chat" ? "active" : ""}`}
                    >
                        Chat {messages.length > 0 && `(${messages.length})`}
                    </button>
                    <button 
                        type="button"
                        onClick={() => setMobileTab("info")} 
                        className={`mobile-room-tab-btn ${mobileTab === "info" ? "active" : ""}`}
                    >
                        Room Info
                    </button>
                </div>
            )}

            {/* Main Area: Full width active tab on Mobile / 3-Column on Desktop */}
            {isMobile ? (
                <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                    {mobileTab === "queue" && (
                        <SongQueue 
                            tracks={tracks}
                            currentTrackIndex={currentTrackIndex}
                            isPlaying={isPlaying}
                            onSelectTrack={handleSelectTrack}
                            onAddTrack={handleAddTrack}
                            onPlayNow={handlePlayNow}
                            onRemoveTrack={canControl ? handleRemoveTrack : undefined}
                        />
                    )}
                    {mobileTab === "chat" && (
                        <ChatBox 
                            messages={messages}
                            onSendMessage={sendMessage}
                            currentUser={user}
                        />
                    )}
                    {mobileTab === "info" && (
                        <RoomSidebar 
                            roomCode={roomCode}
                            members={members}
                            user={user}
                            hostId={hostId}
                            isHost={isHost}
                            permission={permission}
                            onPermissionChange={handlePermissionChange}
                            showChat={mobileTab === "chat"}
                            onToggleChat={() => setMobileTab(mobileTab === "chat" ? "queue" : "chat")}
                        />
                    )}
                </div>
            ) : (
                <div className="room-main-grid" style={{ gridTemplateColumns: showChat ? "270px 1fr 320px" : "270px 1fr" }}>
                    {/* Column 1: Left Sidebar */}
                    <RoomSidebar 
                        roomCode={roomCode}
                        members={members}
                        user={user}
                        hostId={hostId}
                        isHost={isHost}
                        permission={permission}
                        onPermissionChange={handlePermissionChange}
                        showChat={showChat}
                        onToggleChat={() => setShowChat((prev) => !prev)}
                    />

                    {/* Column 2: Center Songs & Queue */}
                    <SongQueue 
                        tracks={tracks}
                        currentTrackIndex={currentTrackIndex}
                        isPlaying={isPlaying}
                        onSelectTrack={handleSelectTrack}
                        onAddTrack={handleAddTrack}
                        onPlayNow={handlePlayNow}
                        onRemoveTrack={canControl ? handleRemoveTrack : undefined}
                    />

                    {/* Column 3: Right Live Chat (Collapsible) */}
                    {showChat && (
                        <ChatBox 
                            messages={messages}
                            onSendMessage={sendMessage}
                            currentUser={user}
                            onClose={() => setShowChat(false)}
                        />
                    )}
                </div>
            )}

            {/* Bottom Persistent Audio Player Bar */}
            <PlayerBar 
                currentTrack={currentTrack}
                isPlaying={isPlaying}
                togglePlay={togglePlay}
                currentTime={currentTime}
                duration={duration}
                onSeek={handleSeek}
                volume={volume}
                onVolumeChange={handleVolume}
                onPrev={handlePrev}
                onNext={handleNext}
                canControl={canControl}
            />

        </div>
    );
};

export default RoomPage;