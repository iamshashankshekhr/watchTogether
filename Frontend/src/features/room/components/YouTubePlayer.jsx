import { useEffect, useRef, useState } from "react";

let youtubeApiPromise = null;

function loadYouTubeIframeApi() {
    if (typeof window === "undefined") return Promise.reject(new Error("No window"));
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (youtubeApiPromise) return youtubeApiPromise;

    youtubeApiPromise = new Promise((resolve) => {
        const existingCallback = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            if (typeof existingCallback === "function") {
                try {
                    existingCallback();
                } catch {
                    // Ignore previous callback error
                }
            }
            resolve(window.YT);
        };

        if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
            const tag = document.createElement("script");
            tag.src = "https://www.youtube.com/iframe_api";
            tag.async = true;
            document.head.appendChild(tag);
        }
    });

    return youtubeApiPromise;
}

const YouTubePlayer = ({
    videoId,
    title,
    isPlaying,
    seekRequest,
    volume = 0.8,
    canControl = true,
    onTimeUpdate,
    onDurationChange,
    onEnded,
    onPlayerPlay,
    onPlayerPause,
    onAutoplayBlocked
}) => {
    const containerRef = useRef(null);
    const playerRef = useRef(null);
    const [playerReady, setPlayerReady] = useState(false);
    const [collapsed, setCollapsed] = useState(false);

    // Keep latest props in a ref so YT event handlers never read stale values
    const propsRef = useRef({
        videoId,
        isPlaying,
        volume,
        canControl,
        onTimeUpdate,
        onDurationChange,
        onEnded,
        onPlayerPlay,
        onPlayerPause,
        onAutoplayBlocked
    });

    useEffect(() => {
        propsRef.current = {
            videoId,
            isPlaying,
            volume,
            canControl,
            onTimeUpdate,
            onDurationChange,
            onEnded,
            onPlayerPlay,
            onPlayerPause,
            onAutoplayBlocked
        };
    });

    const suppressRemoteEchoUntilRef = useRef(0);
    const lastVideoIdRef = useRef("");

    // Initialize YT.Player once while YouTube mode is active
    useEffect(() => {
        let destroyed = false;

        loadYouTubeIframeApi().then((YT) => {
            if (destroyed || !containerRef.current) return;

            lastVideoIdRef.current = propsRef.current.videoId || "";
            const player = new YT.Player(containerRef.current, {
                videoId: propsRef.current.videoId,
                width: "100%",
                height: "100%",
                playerVars: {
                    autoplay: propsRef.current.isPlaying ? 1 : 0,
                    controls: 1,
                    rel: 0,
                    modestbranding: 1,
                    playsinline: 1,
                    enablejsapi: 1,
                    origin: window.location.origin
                },
                events: {
                    onReady: (event) => {
                        if (destroyed) return;
                        playerRef.current = event.target;
                        setPlayerReady(true);
                        event.target.setVolume(Math.round((propsRef.current.volume ?? 0.8) * 100));

                        const dur = event.target.getDuration?.() || 0;
                        if (dur > 0) propsRef.current.onDurationChange?.(dur);

                        if (propsRef.current.isPlaying) {
                            suppressRemoteEchoUntilRef.current = Date.now() + 1200;
                            event.target.playVideo();
                            // Detect if mobile browser blocked unmuted autoplay
                            setTimeout(() => {
                                if (destroyed || !playerRef.current) return;
                                const state = playerRef.current.getPlayerState?.();
                                if (propsRef.current.isPlaying && state !== YT.PlayerState.PLAYING && state !== YT.PlayerState.BUFFERING) {
                                    propsRef.current.onAutoplayBlocked?.();
                                }
                            }, 900);
                        }
                    },
                    onStateChange: (event) => {
                        if (destroyed) return;
                        const state = event.data;

                        if (state === YT.PlayerState.PLAYING) {
                            const dur = event.target.getDuration?.() || 0;
                            if (dur > 0) propsRef.current.onDurationChange?.(dur);
                            if (Date.now() > suppressRemoteEchoUntilRef.current) {
                                propsRef.current.onPlayerPlay?.(event.target.getCurrentTime?.() || 0);
                            }
                        } else if (state === YT.PlayerState.PAUSED) {
                            // Ignore automatic OS/browser pauses triggered when app/tab is minimized
                            if (document.hidden || document.visibilityState === "hidden") {
                                return;
                            }
                            if (Date.now() > suppressRemoteEchoUntilRef.current) {
                                propsRef.current.onPlayerPause?.(event.target.getCurrentTime?.() || 0);
                            }
                        } else if (state === YT.PlayerState.ENDED) {
                            propsRef.current.onEnded?.();
                        }
                    }
                }
            });

            playerRef.current = player;
        });

        return () => {
            destroyed = true;
            setPlayerReady(false);
            if (playerRef.current?.destroy) {
                try {
                    playerRef.current.destroy();
                } catch {
                    // Ignore destroy errors during unmount
                }
            }
            playerRef.current = null;
        };
    }, []);

    // Switch video when videoId changes
    useEffect(() => {
        const player = playerRef.current;
        if (!playerReady || !player || !videoId || lastVideoIdRef.current === videoId) return;

        lastVideoIdRef.current = videoId;
        suppressRemoteEchoUntilRef.current = Date.now() + 1200;
        const startSeconds = seekRequest?.time > 0 ? seekRequest.time : 0;

        if (isPlaying) {
            player.loadVideoById({ videoId, startSeconds });
        } else {
            player.cueVideoById({ videoId, startSeconds });
        }
    }, [videoId, playerReady, isPlaying, seekRequest]);

    // Sync play / pause state
    useEffect(() => {
        const player = playerRef.current;
        const YT = window.YT;
        if (!playerReady || !player || !YT) return;

        const currentState = player.getPlayerState?.();
        suppressRemoteEchoUntilRef.current = Date.now() + 900;

        if (isPlaying) {
            if (currentState !== YT.PlayerState.PLAYING && currentState !== YT.PlayerState.BUFFERING) {
                player.playVideo?.();
            }
        } else if (currentState === YT.PlayerState.PLAYING || currentState === YT.PlayerState.BUFFERING) {
            player.pauseVideo?.();
        }
    }, [isPlaying, playerReady]);

    // Sync explicit seeks (from scrubber or remote seek/initial sync)
    useEffect(() => {
        const player = playerRef.current;
        if (!playerReady || !player || !seekRequest || typeof seekRequest.time !== "number") return;
        suppressRemoteEchoUntilRef.current = Date.now() + 900;
        player.seekTo?.(seekRequest.time, true);
    }, [seekRequest, playerReady]);

    // Sync volume
    useEffect(() => {
        const player = playerRef.current;
        if (!playerReady || !player) return;
        player.setVolume?.(Math.round((volume ?? 0.8) * 100));
    }, [volume, playerReady]);

    // Poll current time & duration while playing so PlayerBar scrubber stays updated
    useEffect(() => {
        if (!playerReady || !isPlaying) return;
        const timer = setInterval(() => {
            const player = playerRef.current;
            if (!player) return;
            const current = player.getCurrentTime?.();
            const dur = player.getDuration?.();
            if (typeof current === "number") propsRef.current.onTimeUpdate?.(current);
            if (typeof dur === "number" && dur > 0) propsRef.current.onDurationChange?.(dur);
        }, 500);

        return () => clearInterval(timer);
    }, [playerReady, isPlaying]);

    // Auto-resume YouTube player if OS paused it while minimized and user returns to app
    useEffect(() => {
        if (!playerReady) return;
        const handleVisibilityChange = () => {
            if (document.visibilityState !== "visible" || !playerRef.current || !window.YT) return;
            if (propsRef.current.isPlaying) {
                const state = playerRef.current.getPlayerState?.();
                if (state !== window.YT.PlayerState.PLAYING && state !== window.YT.PlayerState.BUFFERING) {
                    suppressRemoteEchoUntilRef.current = Date.now() + 900;
                    playerRef.current.playVideo?.();
                }
            }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);
        return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
    }, [playerReady]);

    return (
        <div
            style={{
                background: "rgba(18, 18, 22, 0.72)",
                backdropFilter: "blur(24px)",
                WebkitBackdropFilter: "blur(24px)",
                borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
                padding: "10px 16px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                flexShrink: 0
            }}
        >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", minWidth: 0 }}>
                    <span
                        style={{
                            fontSize: "0.68rem",
                            fontWeight: 800,
                            padding: "2px 7px",
                            borderRadius: "4px",
                            background: "rgba(239, 68, 68, 0.18)",
                            color: "#f87171",
                            border: "1px solid rgba(239, 68, 68, 0.4)",
                            flexShrink: 0
                        }}
                    >
                        YOUTUBE
                    </span>
                    <span
                        style={{
                            fontSize: "0.82rem",
                            fontWeight: 600,
                            color: "#e5e7eb",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap"
                        }}
                    >
                        {title || "YouTube Player"}
                    </span>
                </div>

                <button
                    type="button"
                    onClick={() => setCollapsed((prev) => !prev)}
                    className="btn btn-secondary"
                    style={{ padding: "4px 10px", fontSize: "0.72rem", flexShrink: 0 }}
                >
                    {collapsed ? "Show Video" : "Mini View"}
                </button>
            </div>

            <div
                style={{
                    width: "100%",
                    maxWidth: collapsed ? "220px" : "640px",
                    aspectRatio: "16 / 9",
                    margin: collapsed ? "0" : "0 auto",
                    borderRadius: "8px",
                    overflow: "hidden",
                    background: "#000",
                    border: "1px solid rgba(255, 255, 255, 0.08)"
                }}
            >
                <div ref={containerRef} style={{ width: "100%", height: "100%" }} />
            </div>
        </div>
    );
};

export default YouTubePlayer;
