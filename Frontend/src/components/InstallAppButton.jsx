import { useEffect, useMemo, useRef } from "react";
import { useLocation } from "react-router-dom";
import usePwaInstall from "../hooks/usePwaInstall";

/**
 * Always-visible, user-friendly "Download App" button.
 * - Floating in the bottom-right corner on Dashboard / Auth pages
 * - Compact button in the top-right header inside active Rooms so it never overlaps player controls
 * - Automatically hidden when already running inside the installed standalone app
 */
const InstallAppButton = ({ variant = "floating" }) => {
    const location = useLocation();
    const dialogRef = useRef(null);
    const { canInstall, isStandalone, promptInstall } = usePwaInstall();

    const platformInfo = useMemo(() => {
        if (typeof window === "undefined") {
            return { isIos: false, isAndroid: false, isHttpLan: false };
        }
        const ua = window.navigator.userAgent || "";
        const isIos = /iphone|ipad|ipod/i.test(ua);
        const isAndroid = /android/i.test(ua);
        const isLocalhost =
            window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
        const isHttpLan = window.location.protocol === "http:" && !isLocalhost;
        return { isIos, isAndroid, isHttpLan };
    }, []);

    // Fallback light-dismiss for browsers without <dialog closedby="any"> (e.g. Safari)
    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;

        let pressedOutside = false;
        const isOutside = (e) => {
            const rect = dialog.getBoundingClientRect();
            return (
                e.clientX < rect.left ||
                e.clientX > rect.right ||
                e.clientY < rect.top ||
                e.clientY > rect.bottom
            );
        };

        const handlePointerDown = (e) => {
            pressedOutside = isOutside(e);
        };
        const handlePointerUp = (e) => {
            if (pressedOutside && isOutside(e)) {
                dialog.close();
            }
            pressedOutside = false;
        };

        dialog.addEventListener("pointerdown", handlePointerDown);
        dialog.addEventListener("pointerup", handlePointerUp);
        return () => {
            dialog.removeEventListener("pointerdown", handlePointerDown);
            dialog.removeEventListener("pointerup", handlePointerUp);
        };
    }, []);

    // Hide when already installed as standalone app
    if (isStandalone) return null;

    // On room routes, the header variant handles the corner so bottom player/chat stays unobstructed
    const isRoomRoute = location.pathname.startsWith("/room/");
    if (variant === "floating" && isRoomRoute) return null;

    // On mobile HomePage, the floating bottom tab dock includes the "tab" variant so hide floating FAB on <=900px
    const isHomeRoute = location.pathname === "/";

    const handleClick = async () => {
        if (canInstall) {
            const accepted = await promptInstall();
            if (accepted) return;
        }
        dialogRef.current?.showModal();
    };

    const closeModal = () => {
        dialogRef.current?.close();
    };

    const { isIos, isAndroid, isHttpLan } = platformInfo;

    return (
        <>
            <button
                type="button"
                onClick={handleClick}
                className={
                    variant === "header"
                        ? "install-header-btn"
                        : variant === "tab"
                            ? "am-tab-item"
                            : isHomeRoute
                                ? "install-fab am-desktop-only"
                                : "install-fab"
                }
                title="Download mehfeel App"
                aria-label="Download mehfeel App"
            >
                <svg
                    width={variant === "header" ? "15" : variant === "tab" ? "20" : "18"}
                    height={variant === "header" ? "15" : variant === "tab" ? "20" : "18"}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                >
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                <span className={variant === "header" ? "install-header-label" : undefined}>
                    {variant === "header" ? "App" : variant === "tab" ? "Get App" : "Download App"}
                </span>
            </button>

            <dialog
                ref={dialogRef}
                closedby="any"
                aria-labelledby="install-dialog-title"
                className="install-dialog"
            >
                <div className="install-dialog-header">
                    <div className="install-dialog-brand">
                        <img src="/favicon.svg" alt="" width="40" height="40" style={{ borderRadius: "10px", flexShrink: 0 }} />
                        <h1 id="install-dialog-title" className="install-dialog-title" style={{ fontSize: "1.05rem" }}>
                            Get mehfeel App
                        </h1>
                    </div>
                    <button
                        type="button"
                        onClick={closeModal}
                        className="install-dialog-close"
                        aria-label="Close install guide"
                    >
                        ✕
                    </button>
                </div>

                <p className="install-dialog-subtitle">
                    Install mehfeel on your device for instant launch and background music playback even when minimized.
                </p>

                <div className="install-dialog-steps">
                    {isIos ? (
                        <>
                            <div className="install-step">
                                <span className="install-step-num">1</span>
                                <span>
                                    Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                                </span>
                            </div>
                            <div className="install-step">
                                <span className="install-step-num">2</span>
                                <span>
                                    Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                                </span>
                            </div>
                        </>
                    ) : isAndroid ? (
                        <>
                            <div className="install-step">
                                <span className="install-step-num">1</span>
                                <span>
                                    Tap the browser menu <strong>⋮</strong> in the top-right corner.
                                </span>
                            </div>
                            <div className="install-step">
                                <span className="install-step-num">2</span>
                                <span>
                                    Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                                </span>
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="install-step">
                                <span className="install-step-num">1</span>
                                <span>
                                    Look for the <strong>Install</strong> icon on the right side of your browser&apos;s address bar.
                                </span>
                            </div>
                            <div className="install-step">
                                <span className="install-step-num">2</span>
                                <span>
                                    Or open browser menu <strong>⋮</strong> → <strong>Cast, save, and share</strong> → <strong>Install mehfeel</strong>.
                                </span>
                            </div>
                            <div className="install-step">
                                <span className="install-step-num">3</span>
                                <span>
                                    <a href="https://www.imshashank.space/" target="blank" > Contact Developer Shashank</a>
                                </span>
                            </div>
                        </>
                    )}
                </div>

                {isHttpLan && (
                    <div className="install-dialog-note">
                        Note: Mobile browsers require an <strong>HTTPS</strong> link (such as your Vercel URL) to show the 1-tap install prompt.
                    </div>
                )}

                <form method="dialog" className="install-dialog-footer">
                    <button type="submit" className="btn btn-neon install-dialog-ok" autoFocus>
                        Got it
                    </button>
                </form>
            </dialog>
        </>
    );
};

export default InstallAppButton;
