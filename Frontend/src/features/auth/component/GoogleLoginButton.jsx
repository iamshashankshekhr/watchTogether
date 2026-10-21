import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { googleAuthLogin } from "../services/authService";

const GoogleLoginButton = ({ onError }) => {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [loading, setLoading] = useState(false);

    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "644119673585-tr360vfol0339ufgsm68cdvuagdo0dii.apps.googleusercontent.com";

    // Handle OAuth redirect token if present in URL hash (#access_token=...)
    useEffect(() => {
        if (window.location.hash.includes("access_token=")) {
            const params = new URLSearchParams(window.location.hash.substring(1));
            const accessToken = params.get("access_token");
            if (accessToken) {
                window.history.replaceState(null, null, window.location.pathname);
                setLoading(true);
                googleAuthLogin({ accessToken })
                    .then((data) => {
                        login(data.user, data.token);
                        navigate("/");
                    })
                    .catch((err) => {
                        console.error("Google Hash Login Error:", err);
                        if (onError) onError(err.response?.data?.message || "Google sign-in failed.");
                    })
                    .finally(() => setLoading(false));
                return;
            }
        }

        // Initialize Google One-Tap if script is available
        if (!googleClientId) return;

        const initOneTap = () => {
            if (window.google?.accounts?.id) {
                try {
                    window.google.accounts.id.initialize({
                        client_id: googleClientId,
                        callback: async (response) => {
                            if (!response.credential) return;
                            setLoading(true);
                            try {
                                const data = await googleAuthLogin(response.credential);
                                login(data.user, data.token);
                                navigate("/");
                            } catch (err) {
                                console.error("Google One-Tap Login Error:", err);
                                if (onError) onError(err.response?.data?.message || "Google sign-in failed.");
                            } finally {
                                setLoading(false);
                            }
                        }
                    });
                } catch (e) {
                    console.warn("Google One-Tap initialization skipped:", e);
                }
            }
        };

        if (window.google?.accounts?.id) {
            initOneTap();
        } else {
            const timer = setInterval(() => {
                if (window.google?.accounts?.id) {
                    clearInterval(timer);
                    initOneTap();
                }
            }, 500);
            return () => clearInterval(timer);
        }
    }, [googleClientId, navigate, login, onError]);

    const handleGoogleClick = () => {
        if (!googleClientId) {
            if (onError) onError("Google Client ID is not configured.");
            return;
        }

        setLoading(true);

        // 1. Primary method: Google Identity Services OAuth 2.0 Token Client (Popup)
        if (window.google?.accounts?.oauth2) {
            try {
                const tokenClient = window.google.accounts.oauth2.initTokenClient({
                    client_id: googleClientId,
                    scope: "email profile openid",
                    callback: async (tokenResponse) => {
                        if (tokenResponse.error) {
                            console.warn("Google OAuth popup cancelled or failed:", tokenResponse);
                            setLoading(false);
                            if (tokenResponse.error !== "access_denied") {
                                if (onError) onError(tokenResponse.error_description || "Google sign-in was cancelled.");
                            }
                            return;
                        }

                        if (tokenResponse.access_token) {
                            try {
                                const data = await googleAuthLogin({ accessToken: tokenResponse.access_token });
                                login(data.user, data.token);
                                navigate("/");
                            } catch (err) {
                                console.error("Server Google Auth Error:", err);
                                if (onError) {
                                    onError(err.response?.data?.message || "Google login failed on server. Please try again.");
                                }
                            } finally {
                                setLoading(false);
                            }
                        }
                    }
                });

                tokenClient.requestAccessToken({ prompt: "select_account" });
                return;
            } catch (err) {
                console.warn("Google initTokenClient failed, falling back to direct auth:", err);
            }
        }

        // 2. Secondary fallback: direct Google OAuth authorization URL redirect
        const redirectUri = window.location.origin + window.location.pathname;
        const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${googleClientId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=email%20profile%20openid&prompt=select_account`;
        window.location.href = authUrl;
    };

    return (
        <button
            type="button"
            onClick={handleGoogleClick}
            disabled={loading}
            className="btn btn-secondary google-btn"
            style={{
                width: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "10px",
                background: "#12141a",
                borderColor: "rgba(255, 255, 255, 0.12)",
                color: "#ffffff",
                fontWeight: 600,
                fontSize: "0.95rem",
                padding: "11px 16px",
                borderRadius: "var(--radius-md)",
                cursor: loading ? "not-allowed" : "pointer",
                transition: "all 0.2s ease"
            }}
        >
            <svg width="18" height="18" viewBox="0 0 24 24" style={{ flexShrink: 0 }}>
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            <span>{loading ? "Connecting to Google..." : "Continue with Google"}</span>
        </button>
    );
};

export default GoogleLoginButton;
