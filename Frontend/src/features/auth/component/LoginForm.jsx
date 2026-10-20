import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { loginUser } from "../services/authService";

const LoginForm = () => {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault(); // Browser reload rokne ke liye
        setError(''); // Purane errors clear karne ke liye
        setIsSubmitting(true); // Button disable karne ke liye

        try {
            const data = await loginUser({ email, password });

            login(data.user);

            // User ko Home page ("/") pe bhej do
            navigate('/');
        } catch (err) {
            setError(err.response?.data?.message || "Login failed");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="card" style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%', maxWidth: '420px', margin: '0 auto' }}>
            
            {/* Title */}
            <div style={{ textAlign: 'center', marginBottom: '8px' }}>
                <h2 className="text-gradient" style={{ fontSize: '1.8rem', marginBottom: '6px' }}>Welcome Back</h2>
                <p className="text-muted" style={{ fontSize: '0.9rem' }}>Enter your details to join your friends</p>
            </div>

            {/* Agar error aaye toh red message */}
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

        </form>
    );
};

export default LoginForm;
