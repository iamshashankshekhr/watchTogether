import { useState, useEffect, useCallback } from "react";

/**
 * Tracks PWA installability via standard beforeinstallprompt and standalone detection,
 * plus iOS Safari fallback detection for manual "Add to Home Screen".
 */
export function usePwaInstall() {
    const [deferredPrompt, setDeferredPrompt] = useState(null);
    const [isStandalone, setIsStandalone] = useState(() => {
        if (typeof window === "undefined") return false;
        return (
            window.matchMedia("(display-mode: standalone)").matches ||
            window.navigator.standalone === true
        );
    });

    const isIos =
        typeof window !== "undefined" &&
        /iphone|ipad|ipod/i.test(window.navigator.userAgent || "");

    useEffect(() => {
        const mediaQuery = window.matchMedia("(display-mode: standalone)");
        const handleDisplayChange = () => {
            setIsStandalone(mediaQuery.matches || window.navigator.standalone === true);
        };

        const handleBeforeInstallPrompt = (e) => {
            e.preventDefault();
            setDeferredPrompt(e);
        };

        const handleAppInstalled = () => {
            setDeferredPrompt(null);
            setIsStandalone(true);
        };

        window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
        window.addEventListener("appinstalled", handleAppInstalled);
        mediaQuery.addEventListener?.("change", handleDisplayChange);

        return () => {
            window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
            window.removeEventListener("appinstalled", handleAppInstalled);
            mediaQuery.removeEventListener?.("change", handleDisplayChange);
        };
    }, []);

    const promptInstall = useCallback(async () => {
        if (!deferredPrompt) return false;
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === "accepted") {
            setDeferredPrompt(null);
        }
        return outcome === "accepted";
    }, [deferredPrompt]);

    return {
        canInstall: Boolean(deferredPrompt) && !isStandalone,
        canShowIosHint: isIos && !isStandalone && !deferredPrompt,
        isStandalone,
        promptInstall,
    };
}

export default usePwaInstall;
