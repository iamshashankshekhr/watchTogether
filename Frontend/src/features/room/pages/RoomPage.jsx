import { useState, useRef, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getRoomDetails, leaveRoom, saveRoom, unsaveRoom  } from "../services/roomService";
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
import SettingsModal from "../../../components/SettingsModal";
import YouTubePlayer from "../components/YouTubePlayer";

const MAX_ROOM_TRACKS = 1000;

const isYouTubeTrack = (track) => Boolean(track && (track.source === "youtube" || track.videoId));

export const RoomPage = () => {
    const { roomCode } = useParams();
    const navigate = useNavigate();
    const { user, updateUser } = useAuth();

    const audioRef = useRef(null);
    const loadedSrcRef = useRef("");
    const pendingSeekTimeRef = useRef(null);
    const emitRespondRef = useRef(null);
    const isPlayingRef = useRef(false);
    const currentTrackRef = useRef(null);
    const currentTrackIndexRef = useRef(0);
    const permissionRef = useRef("admins");
    const tracksRef = useRef([]);
    const ytTimeRef = useRef(0);
    const ytSeekSeqRef = useRef(0);
    const [ytSeekRequest, setYtSeekRequest] = useState(null);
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
    // Mobile View Tab ("queue" | "search" | "chat" | "info")
    const [mobileTab, setMobileTab] = useState("queue");
    const [isMobile, setIsMobile] = useState(typeof window !== "undefined" ? window.innerWidth <= 900 : false);

    // Desktop Show/Hide Chat Panel & Unread Counter
    const [showChat, setShowChat] = useState(true);
    const [unreadChatCount, setUnreadChatCount] = useState(0);
    const [savedOverride, setSavedOverride] = useState(null);
    const [isTogglingSave, setIsTogglingSave] = useState(false);
    const [copiedInvite, setCopiedInvite] = useState(false);
    const [showSettings, setShowSettings] = useState(false);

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
                    if (data.room.permission) {
                        permissionRef.current = data.room.permission;
                        setPermission(data.room.permission);
                    }
                    if (Array.isArray(data.room.tracks) && data.room.tracks.length > 0 && tracksRef.current.length === 0) {
                        tracksRef.current = data.room.tracks;
                        setTracks(data.room.tracks);
                        const idx = typeof data.room.currentTrackIndex === "number" ? data.room.currentTrackIndex : 0;
                        const safeIdx = Math.min(Math.max(0, idx), data.room.tracks.length - 1);
                        currentTrackIndexRef.current = safeIdx;
                        setCurrentTrackIndex(safeIdx);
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

    const isMobileRef = useRef(isMobile);
    const mobileTabRef = useRef(mobileTab);
    const showChatRef = useRef(showChat);
    const currentUserIdRef = useRef(currentUserId);

    useEffect(() => {
        isMobileRef.current = isMobile;
        mobileTabRef.current = mobileTab;
        showChatRef.current = showChat;
        currentUserIdRef.current = currentUserId;
    }, [isMobile, mobileTab, showChat, currentUserId]);

    const handleChatMessage = useCallback((msg) => {
        const senderId = msg?.userId;
        const myId = currentUserIdRef.current;
        if (senderId && myId && senderId.toString() === myId.toString()) {
            return;
        }
        const isChatVisible = isMobileRef.current
            ? mobileTabRef.current === "chat"
            : showChatRef.current;
        if (!isChatVisible) {
            setUnreadChatCount((prev) => prev + 1);
        }
    }, []);

    const openMobileChat = useCallback(() => {
        setMobileTab("chat");
        setUnreadChatCount(0);
    }, []);

    const toggleDesktopChat = useCallback(() => {
        setShowChat((prev) => {
            const next = !prev;
            if (next) setUnreadChatCount(0);
            return next;
        });
    }, []);

    const visibleUnreadCount = (isMobile ? mobileTab !== "chat" : !showChat) ? unreadChatCount : 0;
    const formattedUnread = visibleUnreadCount > 99 ? "99+" : visibleUnreadCount;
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

        if (isYouTubeTrack(track)) {
            if (audio) {
                audio.pause();
                audio.removeAttribute("src");
                audio.load();
                loadedSrcRef.current = "";
            }
            if (typeof targetTime === "number") {
                ytTimeRef.current = targetTime;
                setCurrentTime(targetTime);
                ytSeekSeqRef.current += 1;
                setYtSeekRequest({ time: targetTime, seq: ytSeekSeqRef.current });
            }
            return;
        }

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
        if (typeof syncTime !== "number") return;
        setCurrentTime(syncTime);
        if (isYouTubeTrack(currentTrackRef.current)) {
            ytTimeRef.current = syncTime;
            ytSeekSeqRef.current += 1;
            setYtSeekRequest({ time: syncTime, seq: ytSeekSeqRef.current });
            return;
        }
        if (audioRef.current) {
            audioRef.current.currentTime = syncTime;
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
            const next = [...prev, track];
            tracksRef.current = next;
            return next;
        });
    }, []);

    const handleSyncRemoveTrack = useCallback(({ trackId }) => {
        if (!trackId) return;
        setTracks((prev) => {
            const next = prev.filter((t) => t.id !== trackId);
            tracksRef.current = next;
            return next;
        });
    }, []);

    const handleSyncShuffle = useCallback(({ tracks: nextTracks, currentTrackIndex: nextIdx }) => {
        if (!Array.isArray(nextTracks) || nextTracks.length === 0) return;
        tracksRef.current = nextTracks;
        setTracks(nextTracks);
        if (typeof nextIdx === "number" && nextIdx >= 0 && nextIdx < nextTracks.length) {
            currentTrackIndexRef.current = nextIdx;
            setCurrentTrackIndex(nextIdx);
        }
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

    const handleRoomRenamed = useCallback(({ name }) => {
        if (!name) return;
        setRoom((prev) => (prev ? { ...prev, name } : prev));
    }, []);

    const handleMemberUpdated = useCallback(({ userId, name }) => {
        if (!userId || !name) return;
        setMembers((prev) =>
            prev.map((m) => ((m._id || m.id)?.toString() === userId.toString() ? { ...m, name } : m))
        );
    }, []);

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
        emitShuffleTracks,
        emitSetPermission,
        emitRespondStateSync
    } = useRoomSocket({
        roomCode: room?.roomCode,
        user,
        onInitialSync: handleInitialSync,
        onRequestStateSync: (targetSocketId) => {
            if (!emitRespondRef.current || tracksRef.current.length === 0) return;
            const activeTrack = currentTrackRef.current || tracksRef.current[currentTrackIndexRef.current] || null;
            const currentPos = isYouTubeTrack(activeTrack)
                ? (ytTimeRef.current || 0)
                : (audioRef.current?.currentTime ?? 0);
            emitRespondRef.current(targetSocketId, {
                tracks: tracksRef.current,
                currentTrackIndex: currentTrackIndexRef.current,
                currentTrack: activeTrack,
                isPlaying: isPlayingRef.current,
                currentTime: currentPos,
                permission: permissionRef.current
            });
        },
        onSyncPlay: handleSyncPlay,
        onSyncPause: handleSyncPause,
        onSyncSeek: handleSyncSeek,
        onSyncTrackChange: handleSyncTrackChange,
        onSyncAddTrack: handleSyncAddTrack,
        onSyncRemoveTrack: handleSyncRemoveTrack,
        onSyncShuffle: handleSyncShuffle,
        onPermissionChanged: handlePermissionChanged,
        onUserJoined: handleUserJoined,
        onUserLeft: handleUserLeft,
        onRoomClosed: handleRoomClosed,
        onRoomRenamed: handleRoomRenamed,
        onMemberUpdated: handleMemberUpdated,
        onChatMessage: handleChatMessage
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

    // Audio / YouTube Handlers (with broadcast sync & host permission checks)
    const togglePlay = () => {
        if (tracks.length === 0) return;
        if (!canControl) {
            alert("Playback controls are restricted to Host Only.");
            return;
        }
        const activeIsYt = isYouTubeTrack(currentTrack);
        const currentPos = activeIsYt ? (ytTimeRef.current || 0) : (audioRef.current?.currentTime || 0);

        if (isPlaying) {
            isPlayingRef.current = false;
            if (!activeIsYt && audioRef.current) {
                audioRef.current.pause();
            }
            setIsPlaying(false);
            emitPause(currentPos);
        } else {
            isPlayingRef.current = true;
            setIsPlaying(true);
            if (!activeIsYt) {
                tryPlayAudio();
            }
            emitPlay(currentTrack, currentPos);
        }
    };

    const handleSeek = (e) => {
        if (!canControl) return;
        const newTime = parseFloat(e.target.value);
        setCurrentTime(newTime);
        if (isYouTubeTrack(currentTrack)) {
            ytTimeRef.current = newTime;
            ytSeekSeqRef.current += 1;
            setYtSeekRequest({ time: newTime, seq: ytSeekSeqRef.current });
            emitSeek(newTime);
            return;
        }
        if (audioRef.current) {
            audioRef.current.currentTime = newTime;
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
        if (!newTrack) return;
        if (tracksRef.current.length >= MAX_ROOM_TRACKS) {
            alert(`Queue limit reached (max ${MAX_ROOM_TRACKS} songs per jam).`);
            return;
        }
        const alreadyExists = tracksRef.current.some((t) => String(t.id) === String(newTrack.id));
        const trackToAdd = alreadyExists
            ? { ...newTrack, id: `${newTrack.id}__${Date.now()}` }
            : newTrack;
        const updated = [...tracksRef.current, trackToAdd];
        tracksRef.current = updated;
        setTracks(updated);
        emitAddTrack(trackToAdd);
    };

    const handleRemoveTrack = (trackId) => {
        if (!canControl) {
            alert("Playback controls are restricted to Host Only.");
            return;
        }
        const next = tracksRef.current.filter((t) => t.id !== trackId);
        tracksRef.current = next;
        setTracks(next);
        emitRemoveTrack(trackId);
    };

    const handleShuffleTracks = () => {
        if (!canControl) {
            alert("Playback controls are restricted to Host Only.");
            return;
        }
        const currentList = tracksRef.current;
        if (currentList.length < 2) return;

        const shuffled = [...currentList];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        // Ensure visible order change when only 2 tracks or rare identical permutation
        const unchanged = shuffled.every((t, idx) => String(t.id) === String(currentList[idx].id));
        if (unchanged) {
            [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
        }

        const activeTrack = currentTrackRef.current;
        const nextIndex = activeTrack
            ? Math.max(0, shuffled.findIndex((t) => String(t.id) === String(activeTrack.id)))
            : currentTrackIndexRef.current;

        tracksRef.current = shuffled;
        setTracks(shuffled);
        currentTrackIndexRef.current = nextIndex;
        setCurrentTrackIndex(nextIndex);

        emitShuffleTracks(
            shuffled.map((t) => t.id),
            activeTrack?.id
        );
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
        const existingIdx = tracksRef.current.findIndex(
            (t) =>
                String(t.id) === String(track.id) ||
                String(t.id).startsWith(`${track.id}__`) ||
                (track.videoId && t.videoId === track.videoId)
        );
        if (existingIdx !== -1) {
            const matchedTrack = tracksRef.current[existingIdx];
            setCurrentTrackIndex(existingIdx);
            syncAudioTrack(matchedTrack, 0, true);
            emitTrackChange(existingIdx, matchedTrack);
            emitPlay(matchedTrack, 0);
        } else {
            if (tracksRef.current.length >= MAX_ROOM_TRACKS) {
                alert(`Queue limit reached (max ${MAX_ROOM_TRACKS} songs per jam).`);
                return;
            }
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
        if (!currentTrackRef.current) return;
        const activeIsYt = isYouTubeTrack(currentTrackRef.current);
        const pos = activeIsYt ? (ytTimeRef.current || 0) : (audioRef.current?.currentTime || 0);
        isPlayingRef.current = true;
        setIsPlaying(true);
        if (!activeIsYt) tryPlayAudio();
        if (canControl) {
            emitPlay(currentTrackRef.current, pos);
        }
    }, [canControl, emitPlay, tryPlayAudio]);

    const handleMediaPause = useCallback(() => {
        const activeIsYt = isYouTubeTrack(currentTrackRef.current);
        const pos = activeIsYt ? (ytTimeRef.current || 0) : (audioRef.current?.currentTime || 0);
        isPlayingRef.current = false;
        if (!activeIsYt && audioRef.current) {
            audioRef.current.pause();
        }
        setIsPlaying(false);
        if (canControl) {
            emitPause(pos);
        }
    }, [canControl, emitPause]);

    const handleMediaSeekTo = useCallback((seekTime) => {
        if (!canControl || typeof seekTime !== "number") return;
        setCurrentTime(seekTime);
        if (isYouTubeTrack(currentTrackRef.current)) {
            ytTimeRef.current = seekTime;
            ytSeekSeqRef.current += 1;
            setYtSeekRequest({ time: seekTime, seq: ytSeekSeqRef.current });
            emitSeek(seekTime);
            return;
        }
        if (audioRef.current) {
            audioRef.current.currentTime = seekTime;
            emitSeek(seekTime);
        }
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

    // Fallback safety sync if HTML5 audio currentTrack changes via state without direct syncAudioTrack call
    useEffect(() => {
        if (isYouTubeTrack(currentTrack)) return;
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
        <div className="room-shell">
            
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

            {/* Top Header Bar (Apple Music Playlist Navbar) */}
            <header className="room-top-header">
                <div className="room-header-left">
                    <button
                        type="button"
                        onClick={() => { leaveRoom(roomCode); navigate("/"); }}
                        className="am-circle-btn"
                        title="Leave Room"
                        aria-label="Leave Room"
                    >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="15 18 9 12 15 6" />
                        </svg>
                    </button>

                    <div className="room-header-pill">
                        <span className="room-header-title" title={room?.name ? `${room.name} (#${roomCode})` : `#${roomCode}`}>
                            {room?.name || `#${roomCode}`}
                        </span>
                        <span className="room-header-online">
                            <span className="room-online-dot" aria-hidden="true"></span>
                            <span>{members.length || 1}</span>
                            <span className="room-online-label"> online</span>
                        </span>
                        <span className="room-header-ping" style={{ color: "#6ee79c", fontSize: "0.7rem", fontWeight: 700 }}>
                            {ping !== null ? `${ping}ms` : "..."}
                        </span>
                    </div>
                </div>

                <div className="room-header-actions">
                    {!isMobile && (
                        <button
                            type="button"
                            onClick={toggleDesktopChat}
                            className="am-circle-btn"
                            title={showChat ? "Hide Chat" : "Open Chat"}
                            aria-label={visibleUnreadCount > 0 ? `Open Chat (${visibleUnreadCount} unread messages)` : (showChat ? "Hide Chat" : "Open Chat")}
                            style={showChat ? { background: "rgba(255, 255, 255, 0.16)", borderColor: "rgba(255, 255, 255, 0.3)" } : undefined}
                        >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                            </svg>
                            {visibleUnreadCount > 0 && <span className="am-header-badge" aria-hidden="true">{formattedUnread}</span>}
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={() => {
                            navigator.clipboard.writeText(`${window.location.origin}/room/${roomCode}`);
                            setCopiedInvite(true);
                            setTimeout(() => setCopiedInvite(false), 1800);
                        }}
                        className={`am-circle-btn ${copiedInvite ? "active" : ""}`}
                        title={copiedInvite ? "Invite Link Copied" : "Share Invite Link"}
                        aria-label="Share Invite Link"
                    >
                        {copiedInvite ? (
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                            </svg>
                        ) : (
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                                <polyline points="16 6 12 2 8 6" />
                                <line x1="12" y1="2" x2="12" y2="15" />
                            </svg>
                        )}
                    </button>

                    {canSaveThisRoom && (
                        <button
                            type="button"
                            onClick={handleToggleSaveRoom}
                            disabled={isTogglingSave}
                            className={`am-circle-btn ${isSavedByMe ? "active" : ""}`}
                            title={isSavedByMe ? "Saved in your Library (click to remove)" : "Save room to your Library"}
                            aria-label={isSavedByMe ? "Saved Room" : "Save Room"}
                        >
                            <svg width="15" height="15" viewBox="0 0 24 24" fill={isSavedByMe ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                            </svg>
                        </button>
                    )}

                    <InstallAppButton variant="header" />

                    <button
                        type="button"
                        onClick={() => setShowSettings(true)}
                        className="am-circle-btn"
                        title="Settings (Name & Jam Name)"
                        aria-label="Settings"
                    >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="12" cy="12" r="3" />
                            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
                        </svg>
                    </button>
                </div>
            </header>

            {/* Browser Autoplay Notification Pill */}
            {autoplayBlocked && (
                <div 
                    onClick={() => {
                        setAutoplayBlocked(false);
                        if (!isYouTubeTrack(currentTrack)) {
                            tryPlayAudio();
                        }
                    }}
                    style={{
                        position: "absolute",
                        top: "calc(60px + env(safe-area-inset-top))",
                        left: "50%",
                        transform: "translateX(-50%)",
                        zIndex: 35,
                        width: "min(92vw, 380px)",
                        background: "rgba(250, 35, 59, 0.24)",
                        border: "1px solid rgba(255, 255, 255, 0.25)",
                        backdropFilter: "blur(24px)",
                        WebkitBackdropFilter: "blur(24px)",
                        borderRadius: "999px",
                        padding: "8px 16px",
                        textAlign: "center",
                        fontSize: "0.8rem",
                        color: "#ffffff",
                        cursor: "pointer",
                        userSelect: "none",
                        fontWeight: 600,
                        boxShadow: "0 8px 24px rgba(0, 0, 0, 0.45)"
                    }}
                >
                    {isYouTubeTrack(currentTrack)
                        ? "Tap the YouTube player to enable playback."
                        : "Tap here to start synced audio playback."}
                </div>
            )}

            {/* Main Area: Mobile Tab Views / Desktop 3-Column Layout */}
            {isMobile ? (
                <div style={{ flex: 1, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                    {isYouTubeTrack(currentTrack) && (
                        <div style={{ paddingTop: "calc(56px + env(safe-area-inset-top))" }}>
                            <YouTubePlayer
                                videoId={currentTrack.videoId}
                                title={currentTrack.title}
                                isPlaying={isPlaying}
                                seekRequest={ytSeekRequest}
                                volume={volume}
                                canControl={canControl}
                                onTimeUpdate={(sec) => {
                                    ytTimeRef.current = sec;
                                    setCurrentTime(sec);
                                }}
                                onDurationChange={(dur) => setDuration(dur)}
                                onEnded={handleNext}
                                onPlayerPlay={(pos) => {
                                    if (!canControl) return;
                                    isPlayingRef.current = true;
                                    setIsPlaying(true);
                                    emitPlay(currentTrack, pos);
                                }}
                                onPlayerPause={(pos) => {
                                    if (!canControl) return;
                                    isPlayingRef.current = false;
                                    setIsPlaying(false);
                                    emitPause(pos);
                                }}
                                onAutoplayBlocked={() => setAutoplayBlocked(true)}
                            />
                        </div>
                    )}
                    <div style={{ flex: 1, minHeight: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
                        {mobileTab === "queue" && (
                            <SongQueue
                                mode="queue"
                                roomName={room?.name}
                                roomCode={roomCode}
                                membersCount={members.length || 1}
                                tracks={tracks}
                                currentTrack={currentTrack}
                                currentTrackIndex={currentTrackIndex}
                                isPlaying={isPlaying}
                                canControl={canControl}
                                onTogglePlay={togglePlay}
                                onSelectTrack={handleSelectTrack}
                                onAddTrack={handleAddTrack}
                                onPlayNow={handlePlayNow}
                                onShuffleTracks={handleShuffleTracks}
                                onRemoveTrack={canControl ? handleRemoveTrack : undefined}
                            />
                        )}
                        {mobileTab === "search" && (
                            <SongQueue
                                mode="search"
                                tracks={tracks}
                                currentTrack={currentTrack}
                                currentTrackIndex={currentTrackIndex}
                                isPlaying={isPlaying}
                                canControl={canControl}
                                onSelectTrack={handleSelectTrack}
                                onAddTrack={handleAddTrack}
                                onPlayNow={handlePlayNow}
                                onShuffleTracks={handleShuffleTracks}
                                onRemoveTrack={canControl ? handleRemoveTrack : undefined}
                            />
                        )}
                        {mobileTab === "chat" && (
                            <ChatBox 
                                isMobile={true}
                                messages={messages}
                                onSendMessage={sendMessage}
                                currentUser={user}
                            />
                        )}
                        {mobileTab === "info" && (
                            <RoomSidebar 
                                isMobile={true}
                                roomCode={roomCode}
                                members={members}
                                user={user}
                                hostId={hostId}
                                isHost={isHost}
                                permission={permission}
                                onPermissionChange={handlePermissionChange}
                                showChat={mobileTab === "chat"}
                                unreadChatCount={visibleUnreadCount}
                                onToggleChat={() => {
                                    if (mobileTab === "chat") {
                                        setMobileTab("queue");
                                    } else {
                                        openMobileChat();
                                    }
                                }}
                            />
                        )}
                    </div>

                    {/* Floating Apple Music Mini Player + Frosted Bottom Tab Pill */}
                    <div className="am-floating-dock">
                        <PlayerBar
                            variant="mini"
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

                        <nav className="am-bottom-tabs" aria-label="Room navigation">
                            <button
                                type="button"
                                onClick={() => setMobileTab("queue")}
                                className={`am-tab-item ${mobileTab === "queue" ? "active" : ""}`}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M9 18V5l12-2v13" />
                                    <circle cx="6" cy="18" r="3" />
                                    <circle cx="18" cy="16" r="3" />
                                </svg>
                                <span>Queue</span>
                                {tracks.length > 0 && <span className="am-tab-badge">{tracks.length}</span>}
                            </button>

                            <button
                                type="button"
                                onClick={() => setMobileTab("search")}
                                className={`am-tab-item ${mobileTab === "search" ? "active" : ""}`}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="11" cy="11" r="8" />
                                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                </svg>
                                <span>Search</span>
                            </button>

                            <button
                                type="button"
                                onClick={openMobileChat}
                                className={`am-tab-item ${mobileTab === "chat" ? "active" : ""}`}
                                aria-label={visibleUnreadCount > 0 ? `Chat (${visibleUnreadCount} unread messages)` : "Chat"}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                                </svg>
                                <span>Chat</span>
                                {visibleUnreadCount > 0 && <span className="am-tab-badge" aria-hidden="true">{formattedUnread}</span>}
                            </button>

                            <button
                                type="button"
                                onClick={() => setMobileTab("info")}
                                className={`am-tab-item ${mobileTab === "info" ? "active" : ""}`}
                            >
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                                    <circle cx="9" cy="7" r="4" />
                                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                                </svg>
                                <span>Room</span>
                            </button>
                        </nav>
                    </div>
                </div>
            ) : (
                <>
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
                            unreadChatCount={visibleUnreadCount}
                            onToggleChat={toggleDesktopChat}
                        />

                        {/* Column 2: Center YouTube Player (when active) + Songs & Queue */}
                        <div style={{ display: "flex", flexDirection: "column", overflow: "hidden", height: "100%", minHeight: 0 }}>
                            {isYouTubeTrack(currentTrack) && (
                                <YouTubePlayer
                                    videoId={currentTrack.videoId}
                                    title={currentTrack.title}
                                    isPlaying={isPlaying}
                                    seekRequest={ytSeekRequest}
                                    volume={volume}
                                    canControl={canControl}
                                    onTimeUpdate={(sec) => {
                                        ytTimeRef.current = sec;
                                        setCurrentTime(sec);
                                    }}
                                    onDurationChange={(dur) => setDuration(dur)}
                                    onEnded={handleNext}
                                    onPlayerPlay={(pos) => {
                                        if (!canControl) return;
                                        isPlayingRef.current = true;
                                        setIsPlaying(true);
                                        emitPlay(currentTrack, pos);
                                    }}
                                    onPlayerPause={(pos) => {
                                        if (!canControl) return;
                                        isPlayingRef.current = false;
                                        setIsPlaying(false);
                                        emitPause(pos);
                                    }}
                                    onAutoplayBlocked={() => setAutoplayBlocked(true)}
                                />
                            )}
                            <div style={{ flex: 1, overflow: "hidden" }}>
                                <SongQueue 
                                    mode="all"
                                    tracks={tracks}
                                    currentTrack={currentTrack}
                                    currentTrackIndex={currentTrackIndex}
                                    isPlaying={isPlaying}
                                    canControl={canControl}
                                    onSelectTrack={handleSelectTrack}
                                    onAddTrack={handleAddTrack}
                                    onPlayNow={handlePlayNow}
                                    onShuffleTracks={handleShuffleTracks}
                                    onRemoveTrack={canControl ? handleRemoveTrack : undefined}
                                />
                            </div>
                        </div>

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

                    {/* Desktop Persistent Bottom Player Bar */}
                    <PlayerBar 
                        variant="desktop"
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
                </>
            )}

            {showSettings && (
                <SettingsModal
                    onClose={() => setShowSettings(false)}
                    user={user}
                    roomCode={room?.roomCode || roomCode}
                    roomName={room?.name || ""}
                    canRenameJam={canControl}
                    onUserUpdated={(newName) => {
                        updateUser({ name: newName });
                        if (currentUserId) {
                            handleMemberUpdated({ userId: currentUserId, name: newName });
                        }
                    }}
                    onRoomRenamed={(newName) => handleRoomRenamed({ name: newName })}
                />
            )}

        </div>
    );
};

export default RoomPage;