import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { registerUser } from "../services/authService";
import GoogleLoginButton from "./GoogleLoginButton";

const RegisterForm = () => {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError("");
        setIsSubmitting(true);

        // Console me dekhne ke liye kya data send ho raha hai
        console.log("Submitting Registration Data 👉", { name, email, password });

        try {
            const response = await registerUser({ name, email, password });
            console.log("Backend Response 👉", response);

            login(response.user, response.token); // Global AuthContext me save
            navigate('/');        // Home page pe redirect
        } catch (error) {
            console.error("Backend Error 👉", error.response?.data);
            setError(error.response?.data?.message || "Registration failed");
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
                <p className="text-muted" style={{ fontSize: '0.88rem' }}>Create your account and listen with friends</p>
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

            {/* Name Field */}
            <div className="input-group">
                <label className="input-label">Full Name / Username</label>
                <input 
                    type="text" 
                    className="input-field" 
                    placeholder="e.g. John Doe"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                />
            </div>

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
            <button type="submit" className="btn btn-purple" disabled={isSubmitting} style={{ marginTop: '8px' }}>
                {isSubmitting ? "Creating Account..." : "Sign Up"}
            </button>

            {/* Divider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', margin: '4px 0' }}>
                <div style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>OR</span>
                <div style={{ flex: 1, height: '1px', background: 'var(--border-subtle)' }} />
            </div>

            {/* Google Signup Button */}
            <GoogleLoginButton onError={(msg) => setError(msg)} />

            {/* Switch back to Login */}
            <p style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '6px' }}>
                Already have an account?{' '}
                <Link to="/login" style={{ color: 'var(--neon-cyan)', textDecoration: 'none', fontWeight: 600 }}>
                    Log in
                </Link>
            </p>

        </form>
    );
};

export default RegisterForm;