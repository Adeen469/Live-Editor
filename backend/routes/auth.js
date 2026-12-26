import express from 'express';
import passport from 'passport';
import bcrypt from 'bcryptjs';
import User from '../models/userModel.js';

const router = express.Router();

// Register (Local)
router.post('/register', async (req, res) => {
    const { username, password } = req.body;
    try {
        const existingUser = await User.findUserByUsername(username);
        if (existingUser) {
            return res.status(400).json({ error: 'Username already exists' });
        }
        const hashedPassword = await bcrypt.hash(password, 10);
        const newUser = await User.createUser({
            username,
            email: null, // Local users don't have email initially
            password: hashedPassword,
            google_id: null,
            github_id: null,
            avatar_url: null
        });
        req.login(newUser, (err) => {
            if (err) return res.status(500).json({ error: 'Login failed after registration' });
            return res.json({ message: 'Registered and logged in', user: newUser });
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});

// Login (Local)
router.post('/login', (req, res, next) => {
    passport.authenticate('local', (err, user, info) => {
        if (err) return next(err);
        if (!user) return res.status(400).json({ error: info.message });
        req.login(user, (err) => {
            if (err) return next(err);
            return res.json({ message: 'Logged in successfully', user });
        });
    })(req, res, next);
});

// Logout
router.post('/logout', (req, res) => {
    req.logout((err) => {
        if (err) return res.status(500).json({ error: 'Logout failed' });
        res.json({ message: 'Logged out' });
    });
});

// Get Current User
router.get('/me', (req, res) => {
    if (req.isAuthenticated()) {
        res.json({ user: req.user });
    } else {
        res.status(401).json({ error: 'Not authenticated' });
    }
});

// Google Auth
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

// Google Callback
router.get('/google/callback',
    passport.authenticate('google', { failureRedirect: process.env.FRONTEND_URL || 'http://localhost:4000' }), // Redirect to frontend on failure
    (req, res) => {
        // Successful authentication
        res.redirect(process.env.FRONTEND_URL || 'http://localhost:4000'); // Redirect to frontend
    }
);

// GitHub Auth
router.get('/github', passport.authenticate('github', { scope: ['user:email'] }));

// GitHub Callback
router.get('/github/callback',
    passport.authenticate('github', { failureRedirect: process.env.FRONTEND_URL || 'http://localhost:4000' }),
    (req, res) => {
        res.redirect(process.env.FRONTEND_URL || 'http://localhost:4000');
    }
);

export default router;
