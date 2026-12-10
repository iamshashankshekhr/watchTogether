import { useEffect, useRef } from "react";

/**
 * Integrates the browser Media Session API so audio keeps playing when the
 * mobile PWA is minimized or the screen is locked, and exposes lock-screen /
 * notification media controls.
 */
export function useMediaSession({
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    canControl,
    hasMultipleTracks,
    onPlay,
    onPause,
    onPrev,
    onNext,
    onSeekTo,
}) {
    const callbacksRef = useRef({
        onPlay,
        onPause,
        onPrev,
        onNext,
        onSeekTo,
        currentTime,
        duration,
    });

    useEffect(() => {
        callbacksRef.current = {
            onPlay,
            onPause,
            onPrev,
            onNext,
            onSeekTo,
            currentTime,
            duration,
        };
    }, [onPlay, onPause, onPrev, onNext, onSeekTo, currentTime, duration]);

    const lastPositionSyncRef = useRef(0);

    // Update lock-screen track metadata (title, artist, artwork)
    useEffect(() => {
        if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;

        if (!currentTrack) {
            navigator.mediaSession.metadata = null;
            navigator.mediaSession.playbackState = "none";
            return;
        }

        const artworkSrc = currentTrack.image || "/pwa-512x512.png";
        try {
            navigator.mediaSession.metadata = new window.MediaMetadata({
                title: currentTrack.title || "WatchTogether",
                artist: currentTrack.artist || "WatchTogether Room",
                album: "WatchTogether",
                artwork: [
                    { src: artworkSrc, sizes: "512x512", type: "image/png" },
                ],
            });
        } catch (err) {
            console.warn("MediaMetadata error:", err);
        }
    }, [currentTrack]);

    // Sync lock-screen play/pause indicator
    useEffect(() => {
        if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
        if (!currentTrack) {
            navigator.mediaSession.playbackState = "none";
            return;
        }
        navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
    }, [currentTrack, isPlaying]);

    // Sync lock-screen progress scrubber (throttled to ~1s)
    useEffect(() => {
        if (
            typeof navigator === "undefined" ||
            !("mediaSession" in navigator) ||
            typeof navigator.mediaSession.setPositionState !== "function"
        ) {
            return;
        }
        if (!currentTrack || !Number.isFinite(duration) || duration <= 0) return;

        const now = Date.now();
        if (now - lastPositionSyncRef.current < 1000 && isPlaying) return;
        lastPositionSyncRef.current = now;

        const safePos = Math.min(Math.max(0, Number.isFinite(currentTime) ? currentTime : 0), duration);
        try {
            navigator.mediaSession.setPositionState({
                duration,
                playbackRate: 1,
                position: safePos,
            });
        } catch {
            // Ignore browsers rejecting transient position state during track load
        }
    }, [currentTrack, currentTime, duration, isPlaying]);

    // Register lock-screen / headset / notification controls
    useEffect(() => {
        if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;

        const setHandler = (action, handler) => {
            try {
                navigator.mediaSession.setActionHandler(action, handler);
            } catch {
                // Unsupported MediaSession action on this browser/OS
            }
        };

        if (!currentTrack) {
            ["play", "pause", "previoustrack", "nexttrack", "seekto", "seekbackward", "seekforward"].forEach(
                (action) => setHandler(action, null)
            );
            return;
        }

        // Allow play/pause locally even for listeners so OS/headset pause works cleanly
        setHandler("play", () => callbacksRef.current.onPlay?.());
        setHandler("pause", () => callbacksRef.current.onPause?.());

        if (canControl && hasMultipleTracks) {
            setHandler("previoustrack", () => callbacksRef.current.onPrev?.());
            setHandler("nexttrack", () => callbacksRef.current.onNext?.());
        } else {
            setHandler("previoustrack", null);
            setHandler("nexttrack", null);
        }

        if (canControl) {
            setHandler("seekto", (details) => {
                if (typeof details?.seekTime === "number") {
                    callbacksRef.current.onSeekTo?.(details.seekTime);
                }
            });
            setHandler("seekbackward", (details) => {
                const offset = details?.seekOffset || 10;
                const target = Math.max(0, (callbacksRef.current.currentTime || 0) - offset);
                callbacksRef.current.onSeekTo?.(target);
            });
            setHandler("seekforward", (details) => {
                const offset = details?.seekOffset || 10;
                const maxDur = callbacksRef.current.duration || Infinity;
                const target = Math.min(maxDur, (callbacksRef.current.currentTime || 0) + offset);
                callbacksRef.current.onSeekTo?.(target);
            });
        } else {
            setHandler("seekto", null);
            setHandler("seekbackward", null);
            setHandler("seekforward", null);
        }

        return () => {
            ["play", "pause", "previoustrack", "nexttrack", "seekto", "seekbackward", "seekforward"].forEach(
                (action) => setHandler(action, null)
            );
        };
    }, [currentTrack, canControl, hasMultipleTracks]);
}

export default useMediaSession;
