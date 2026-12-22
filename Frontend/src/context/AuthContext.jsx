import { createContext, useState, useContext, useEffect, useCallback } from "react";

const AuthContext = createContext();

const MAX_TIMEOUT_MS = 2_147_483_647;

/**
 * Decodes JWT expiration timestamp (in milliseconds) without verifying signature.
 */
function getTokenExpiryMs(token) {
    if (!token || typeof token !== "string") return null;
    try {
        const parts = token.split(".");
        if (parts.length !== 3) return null;
        const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
        const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
        const payload = JSON.parse(atob(padded));
        return typeof payload.exp === "number" ? payload.exp * 1000 : null;
    } catch {
        return null;
    }
}

function readValidStoredUser() {
    if (typeof window === "undefined") return null;
    try {
        const storedUser = localStorage.getItem("user");
        if (!storedUser) return null;
        const parsedUser = JSON.parse(storedUser);
        const token = parsedUser?.token || localStorage.getItem("token");
        const expMs = getTokenExpiryMs(token);
        if (expMs !== null && Date.now() >= expMs) {
            localStorage.removeItem("user");
            localStorage.removeItem("token");
            return null;
        }
        return parsedUser;
    } catch {
        localStorage.removeItem("user");
        localStorage.removeItem("token");
        return null;
    }
}

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(readValidStoredUser);

    const login = useCallback((userData, token) => {
        const authToken = token || userData?.token;
        const userObj = { ...userData, token: authToken };
        setUser(userObj);
        localStorage.setItem("user", JSON.stringify(userObj));
        if (authToken) {
            localStorage.setItem("token", authToken);
        }
    }, []);

    const logout = useCallback(() => {
        setUser(null);
        localStorage.removeItem("user");
        localStorage.removeItem("token");
    }, []);

    const updateUser = useCallback((partial) => {
        setUser((prev) => {
            if (!prev) return prev;
            const updated = { ...prev, ...partial };
            localStorage.setItem("user", JSON.stringify(updated));
            return updated;
        });
    }, []);

    // Automatically log out when the JWT expires (e.g., 1h guest or 7d account),
    // on app resume from background, or when the backend rejects an expired token.
    useEffect(() => {
        const handleAuthExpired = () => logout();
        window.addEventListener("auth:expired", handleAuthExpired);

        const activeToken = user?.token || localStorage.getItem("token");
        const expMs = getTokenExpiryMs(activeToken);

        let timerId = null;
        const checkExpiry = () => {
            if (expMs !== null && Date.now() >= expMs) {
                logout();
                return true;
            }
            return false;
        };

        if (user && expMs !== null && !checkExpiry()) {
            const remainingMs = expMs - Date.now();
            if (remainingMs <= MAX_TIMEOUT_MS) {
                timerId = setTimeout(logout, remainingMs);
            }
        }

        const handleVisibilityChange = () => {
            if (document.visibilityState === "visible" && user) {
                checkExpiry();
            }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            if (timerId) clearTimeout(timerId);
            window.removeEventListener("auth:expired", handleAuthExpired);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
        };
    }, [user, logout]);

    return (
        <AuthContext.Provider value={{ user, setUser, updateUser, loading: false, login, logout, isAuthenticated: !!user }}>
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => useContext(AuthContext);
