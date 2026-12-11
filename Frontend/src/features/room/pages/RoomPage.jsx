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
    const pendingSeekTimeRef = useRef(null);
    const emitRespondRef = useRef(null);
    const isPlayingRef = useRef(false);
    const currentTrackRef = useRef(null);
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

    // Initial Room State Synchronization (Receives full queue + current playback time from server/host)
    const handleInitialSync = useCallback((syncData) => {
        if (!syncData) return;
        console.log("Synchronizing Room State with Server/Host:", syncData);

        // 1. Synchronize Room Queue
        if (Array.isArray(syncData.tracks) && syncData.tracks.length > 0) {
            setTracks(syncData.tracks);
        }

        // 2. Synchronize Room Permission
        if (syncData.permission) {
            setPermission(syncData.permission);
        }

        // 3. Synchronize Track Index & Playback Timeline
        const targetTrackIndex = typeof syncData.currentTrackIndex === "number" ? syncData.currentTrackIndex : 0;
        setCurrentTrackIndex(targetTrackIndex);

        const targetTime = typeof syncData.currentTime === "number" ? syncData.currentTime : 0;
        const currentAudio = audioRef.current;
        const targetTrack = Array.isArray(syncData.tracks) ? syncData.tracks[targetTrackIndex] : null;
        const sameTrackLoaded = Boolean(
            targetTrack?.src &&
            currentAudio?.src &&
            currentAudio.src === targetTrack.src
        );
        const withinTolerance = currentAudio && Math.abs((currentAudio.currentTime || 0) - targetTime) <= 1.5;

        if (!sameTrackLoaded || !withinTolerance) {
            pendingSeekTimeRef.current = targetTime;
            setCurrentTime(targetTime);
        }

        if (syncData.isPlaying) {
            setIsPlaying(true);
            if (currentAudio && sameTrackLoaded) {
                if (!withinTolerance) {
                    currentAudio.currentTime = targetTime;
                }
                if (currentAudio.paused) {
                    currentAudio.play().catch((err) => {
                        console.warn("Autoplay needs user interaction first:", err);
                        setAutoplayBlocked(true);
                    });
                }
            }
        } else {
            setIsPlaying(false);
            if (currentAudio) {
                if (!withinTolerance) {
                    currentAudio.currentTime = targetTime;
                }
                currentAudio.pause();
            }
        }
    }, []);

    // Socket Synchronized Callbacks
    const handleSyncPlay = useCallback(({ track, currentTime: syncTime }) => {
        isPlayingRef.current = true;
        if (track) {
            setTracks((prev) => {
                const idx = prev.findIndex((t) => t.id === track.id);
                if (idx !== -1) {
                    setCurrentTrackIndex(idx);
                    return prev;
                }
                const updated = [...prev, track];
                setCurrentTrackIndex(updated.length - 1);
                return updated;
            });
        }
        if (audioRef.current) {
            if (Math.abs((audioRef.current.currentTime || 0) - (syncTime || 0)) > 1.5) {
                audioRef.current.currentTime = syncTime || 0;
            }
            audioRef.current.play().catch(console.error);
        }
        setIsPlaying(true);
    }, []);

    const handleSyncPause = useCallback(({ currentTime: syncTime }) => {
        isPlayingRef.current = false;
        if (audioRef.current) {
            audioRef.current.pause();
            if (typeof syncTime === "number") {
                audioRef.current.currentTime = syncTime;
            }
        }
        setIsPlaying(false);
    }, []);

    const handleSyncSeek = useCallback(({ currentTime: syncTime }) => {
        if (audioRef.current && typeof syncTime === "number") {
            audioRef.current.currentTime = syncTime;
            setCurrentTime(syncTime);
        }
    }, []);

    const handleSyncTrackChange = useCallback(({ trackIndex, track }) => {
        if (track) {
            setTracks((prev) => {
                const idx = prev.findIndex((t) => t.id === track.id);
                if (idx !== -1) {
                    setCurrentTrackIndex(idx);
                    return prev;
                }
                const updated = [...prev, track];
                setCurrentTrackIndex(updated.length - 1);
                return updated;
            });
        } else if (typeof trackIndex === "number") {
            setCurrentTrackIndex(trackIndex);
        }
        setIsPlaying(true);
    }, []);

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
            if (emitRespondRef.current) {
                const currentAudioTime = audioRef.current?.currentTime ?? currentTime ?? 0;
                emitRespondRef.current(targetSocketId, {
                    tracks,
                    currentTrackIndex,
                    currentTrack: tracks[currentTrackIndex] || null,
                    isPlaying,
                    currentTime: currentAudioTime,
                    permission
                });
            }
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
    }, [isPlaying, currentTrack]);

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
                    audioRef.current.play().catch(() => {});
                }
            }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
    }, []);

    // Audio Handlers (with broadcast sync & host permission checks)
    const togglePlay = () => {
        if (!audioRef.current || tracks.length === 0) return;
        if (!canControl) {
            alert("Playback controls are restricted to Host Only.");
            return;
        }
        if (isPlaying) {
            audioRef.current.pause();
            setIsPlaying(false);
            emitPause(audioRef.current.currentTime || 0);
        } else {
            audioRef.current.play().catch(console.error);
            setIsPlaying(true);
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
        setIsPlaying(true);
        if (tracks[idx]) {
            emitTrackChange(idx, tracks[idx]);
            emitPlay(tracks[idx], 0);
        }
    };

    const handlePlayNow = (track) => {
        if (!canControl) {
            alert("Playback controls are restricted to Host Only.");
            return;
        }
        setTracks((prev) => {
            const existingIdx = prev.findIndex((t) => t.id === track.id);
            if (existingIdx !== -1) {
                setCurrentTrackIndex(existingIdx);
                setIsPlaying(true);
                emitTrackChange(existingIdx, track);
                emitPlay(track, 0);
                return prev;
            } else {
                const updated = [...prev, track];
                const newIdx = updated.length - 1;
                setCurrentTrackIndex(newIdx);
                setIsPlaying(true);
                emitAddTrack(track);
                emitTrackChange(newIdx, track);
                emitPlay(track, 0);
                return updated;
            }
        });
    };

    const handlePrev = () => {
        if (tracks.length === 0 || !canControl) return;
        const newIdx = currentTrackIndex > 0 ? currentTrackIndex - 1 : tracks.length - 1;
        setCurrentTrackIndex(newIdx);
        setIsPlaying(true);
        if (newIdx === currentTrackIndex && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(console.error);
        }
        if (tracks[newIdx]) {
            emitTrackChange(newIdx, tracks[newIdx]);
            emitPlay(tracks[newIdx], 0);
        }
    };

    const handleNext = () => {
        if (tracks.length === 0 || !canControl) return;
        const newIdx = currentTrackIndex < tracks.length - 1 ? currentTrackIndex + 1 : 0;
        setCurrentTrackIndex(newIdx);
        setIsPlaying(true);
        if (newIdx === currentTrackIndex && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(console.error);
        }
        if (tracks[newIdx]) {
            emitTrackChange(newIdx, tracks[newIdx]);
            emitPlay(tracks[newIdx], 0);
        }
    };

    // Media Session handlers for background playback & lock-screen / headset controls
    const handleMediaPlay = useCallback(() => {
        if (!audioRef.current || !currentTrackRef.current) return;
        audioRef.current.play().then(() => {
            setAutoplayBlocked(false);
        }).catch(console.error);
        setIsPlaying(true);
        if (canControl) {
            emitPlay(currentTrackRef.current, audioRef.current.currentTime || 0);
        }
    }, [canControl, emitPlay]);

    const handleMediaPause = useCallback(() => {
        if (!audioRef.current) return;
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

    // Auto-play when currentTrack or track index changes while isPlaying is active
    useEffect(() => {
        if (audioRef.current && currentTrack && isPlaying) {
            audioRef.current.play().catch(console.error);
        }
    }, [currentTrackIndex, tracks]);

    if (loading) {
        return (
            <div style={{ height: "100dvh", display: "flex", alignItems: "center", justifyContent: "center", background: "#0a0b0e", color: "#6b7280" }}>
                Connecting to Room #{roomCode}...
            </div>
        );
    }

    return (
        <div style={{ height: "100dvh", width: "100vw", display: "flex", flexDirection: "column", background: "#0a0b0e", color: "#f3f4f6", overflow: "hidden", fontFamily: "var(--font-main)" }}>
            
            {/* Persistent HTML5 Audio element (kept mounted for reliable mobile background playback) */}
            <audio 
                ref={audioRef}
                src={currentTrack?.src || undefined}
                playsInline
                preload="auto"
                onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
                onPlay={() => setAutoplayBlocked(false)}
                onLoadedMetadata={() => {
                    if (audioRef.current) {
                        setDuration(audioRef.current.duration || 0);
                        if (pendingSeekTimeRef.current !== null) {
                            audioRef.current.currentTime = pendingSeekTimeRef.current;
                            setCurrentTime(pendingSeekTimeRef.current);
                            pendingSeekTimeRef.current = null;
                            if (isPlaying) {
                                audioRef.current.play().catch((err) => {
                                    console.warn("Autoplay blocked by browser until user gesture:", err);
                                    setAutoplayBlocked(true);
                                });
                            }
                        }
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
                        <img src="/favicon.svg" alt="WatchTogether" style={{ width: "20px", height: "20px" }} />
                        <span style={{ fontWeight: 700, color: "var(--neon-cyan)", fontSize: "0.95rem" }}>WatchTogether</span>
                    </div>
                    <span className="room-header-divider">|</span>
                    <span style={{ color: "#e5e7eb", fontWeight: 600 }}>
                        {room?.name ? `${room.name} (#${roomCode})` : `#${roomCode}`}
                    </span>
                    <span className="room-header-online">{members.length || 1} online</span>
                    <span className="room-header-divider">|</span>
                    
                    {/* Real-time Ping Display */}
                    <div className="room-header-ping" style={{ display: "flex", alignItems: "center", gap: "6px", color: "#10b981", fontSize: "0.75rem" }}>
                        <span style={{ width: "6px", height: "6px", borderRadius: "50%", background: "#10b981", display: "inline-block" }}></span>
                        <span>{ping !== null ? `${ping}ms` : "..."}</span>
                    </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                    {canSaveThisRoom && (
                        <button
                            type="button"
                            onClick={handleToggleSaveRoom}
                            disabled={isTogglingSave}
                            className="btn btn-secondary"
                            style={{
                                padding: "5px 11px",
                                fontSize: "0.75rem",
                                color: isSavedByMe ? "#10b981" : "var(--neon-purple)",
                                borderColor: isSavedByMe ? "rgba(16, 185, 129, 0.45)" : "rgba(168, 85, 247, 0.45)",
                                background: isSavedByMe ? "rgba(16, 185, 129, 0.12)" : "rgba(168, 85, 247, 0.1)",
                                flexShrink: 0
                            }}
                            title={isSavedByMe ? "Remove from your saved rooms" : "Save this room to your dashboard"}
                        >
                            {isTogglingSave ? "..." : isSavedByMe ? "Saved ✓" : "Save Room"}
                        </button>
                    )}
                    <InstallAppButton variant="header" />
                    <button 
                        onClick={() => { leaveRoom(roomCode); navigate("/"); }} 
                        className="btn btn-secondary room-header-leave-btn" 
                        style={{ padding: "5px 12px", fontSize: "0.75rem", color: "#ef4444", borderColor: "rgba(239, 68, 68, 0.3)", flexShrink: 0 }}
                    >
                        Leave Room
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