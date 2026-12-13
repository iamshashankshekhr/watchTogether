import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { loginUser, guestLogin } from "../services/authService";
import GoogleLoginButton from "./GoogleLoginButton";

const LoginForm = () => {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setIsSubmitting(true);

        try {
            const data = await loginUser({ email, password });
            login(data.user, data.token);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || "Login failed");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleGuestLogin = async () => {
        setIsSubmitting(true);
        setError('');
        try {
            const data = await guestLogin();
            login(data.user, data.token);
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || "Guest login failed");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', maxWidth: '420px', margin: '0 auto' }}>
            
            {/* Title */}
            <div style={{ textAlign: 'center', marginBottom: '8px' }}>
                <img src="/favicon.svg" alt="mehfeel Logo" style={{ width: '76px', height: '76px', margin: '0 auto 12px', display: 'block', borderRadius: '20px' }} />
                <h2 className="text-gradient" style={{ fontSize: '1.45rem', marginBottom: '6px' }}>mehfeel</h2>
                <p className="text-muted" style={{ fontSize: '0.88rem' }}>Enter your details to join your friends</p>
            </div>

            {/* Error Message */}
            {error && (
                <div style={{ 
                    padding: '10px 14px', 
                    background: 'rgba(255, 51, 102, 0.1)', 
                    border: '1px solid var(--neon-red)', 
                    borderRadius: 'var(--radius-sm)',
                    color: 'var(--neon-red)',
                    fontSize: '0.85rem'
                }}>
                    {error}
                </div>
            )}

            {/* Email Field */}
            <div className="input-group">
                <label className="input-label">Email Address</label>
                <input 
                    type="email" 
                    className="input-field" 
                    placeholder="name@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                />
            </div>

            {/* Password Field */}
            <div className="input-group">
                <label className="input-label">Password</label>
                <input 
                    type="password" 
                    className="input-field" 
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                />
            </div>

            {/* Submit Button */}
            <button type="submit" className="btn btn-neon" disabled={isSubmitting} style={{ marginTop: '8px' }}>
                {isSubmitting ? "Logging in..." : "Log In"}
            </button>

            {/* Divider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '4px 0' }}>
                <div style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>OR</span>
                <div style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
            </div>

            {/* Google Login Button */}
            <GoogleLoginButton onError={(msg) => setError(msg)} />

            {/* Guest Login Button */}
            <button 
                type="button" 
                onClick={handleGuestLogin} 
                className="btn btn-secondary" 
                disabled={isSubmitting}
            >
                Login as a Guest
            </button>

            {/* Sign up redirect text */}
            <p style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
                Don't have an account?{' '}
                <Link to="/register" style={{ color: 'var(--neon-cyan)', textDecoration: 'none', fontWeight: 600 }}>
                    Sign up
                </Link>
            </p>

        </form>
    );
};

export default LoginForm;
