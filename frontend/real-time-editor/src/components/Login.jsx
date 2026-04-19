import React, { useState } from 'react';
import './Login.css'; // We'll create this for styling

const Login = ({ onLogin }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [isRegistering, setIsRegistering] = useState(false);
    const [error, setError] = useState('');

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        const endpoint = isRegistering ? '/api/auth/register' : '/api/auth/login';

        try {
            const res = await fetch(`http://localhost:5003${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',  // CRITICAL: Save session cookies
                body: JSON.stringify({ username, password })
            });
            const data = await res.json();

            if (res.ok) {
                onLogin(data.user);
            } else {
                setError(data.error || 'Authentication failed');
            }
        } catch (err) {
            setError('Server error');
        }
    };

    const handleGoogleLogin = () => {
        window.location.href = 'http://localhost:5003/api/auth/google';
    };

    const handleGithubLogin = () => {
        window.location.href = 'http://localhost:5003/api/auth/github';
    };

    return (
        <div className="login-container">
            <div className="login-card">
                <h2>{isRegistering ? 'Register' : 'Login'}</h2>
                {error && <p className="error-message">{error}</p>}

                <form onSubmit={handleSubmit}>
                    <input
                        type="text"
                        placeholder="Username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                    />
                    <input
                        type="password"
                        placeholder="Password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                    <button type="submit">{isRegistering ? 'Sign Up' : 'Login'}</button>
                </form>

                <p className="toggle-auth" onClick={() => setIsRegistering(!isRegistering)}>
                    {isRegistering ? 'Already have an account? Login' : "Don't have an account? Register"}
                </p>

                <div className="divider">OR</div>

                <div className="social-login">
                    <button className="google-btn" onClick={handleGoogleLogin}>
                        Login with Google
                    </button>
                    <button className="github-btn" onClick={handleGithubLogin}>
                        Login with GitHub
                    </button>
                </div>
            </div>
        </div>
    );
};

export default Login;
