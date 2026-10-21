import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { googleAuthLogin } from "../services/authService";

const GoogleLoginButton = ({ onError }) => {
    const navigate = useNavigate();
    const { login } = useAuth();
    const [loading, setLoading] = useState(false);
    const googleBtnRef = useRef(null);

    const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || "644119673585-tr360vfol0339ufgsm68cdvuagdo0dii.apps.googleusercontent.com";

    useEffect(() => {
        if (!googleClientId) return;

        const handleCredentialResponse = async (response) => {
            if (!response.credential) return;
            setLoading(true);
            try {
                const data = await googleAuthLogin(response.credential);
                login(data.user, data.token);
                navigate("/");
            } catch (err) {
                console.error("Google Auth Error:", err);
                if (onError) {
                    onError(err.response?.data?.message || "Google sign-in failed. Please try again.");
                }
            } finally {
                setLoading(false);
            }
        };

        const initGoogle = () => {
            if (window.google?.accounts?.id && googleBtnRef.current) {
                window.google.accounts.id.initialize({
                    client_id: googleClientId,
                    callback: handleCredentialResponse
                });

                // Render standard Google Sign In Button
                window.google.accounts.id.renderButton(googleBtnRef.current, {
                    theme: "filled_black",
                    size: "large",
                    width: "100%",
                    text: "continue_with",
                    shape: "rectangular"
                });
            }
        };

        if (window.google?.accounts?.id) {
            initGoogle();
        } else {
            const timer = setInterval(() => {
                if (window.google?.accounts?.id) {
                    clearInterval(timer);
                    initGoogle();
                }
            }, 300);
            return () => clearInterval(timer);
        }
    }, [googleClientId, navigate, login, onError]);

    const handleFallbackClick = () => {
        if (!googleClientId) {
            if (onError) {
                onError("Google Client ID is not configured yet. Set VITE_GOOGLE_CLIENT_ID in your environment variables.");
            }
            return;
        }

        if (window.google?.accounts?.id) {
            window.google.accounts.id.prompt();
        } else {
            if (onError) onError("Google services are loading. Please check your connection.");
        }
    };

    return (
        <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center" }}>
            {/* If Google Client ID is configured, render official Google button */}
            <div 
                ref={googleBtnRef} 
                style={{ width: "100%", minHeight: "44px", display: googleClientId ? "flex" : "none", justifyContent: "center" }} 
            />

            {/* Custom styled Fallback Google Button if Google Client ID is missing or script didn't render */}
            {(!googleClientId || !window.google?.accounts?.id) && (
                <button
                    type="button"
                    onClick={handleFallbackClick}
                    disabled={loading}
                    className="btn btn-secondary"
                    style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: "10px",
                        background: "#12141a",
                        borderColor: "rgba(255, 255, 255, 0.12)",
                        fontWeight: 600,
                        padding: "11px 16px"
                    }}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
                    </svg>
                    Continue with Google
                </button>
            )}
        </div>
    );
};

export default GoogleLoginButton;
