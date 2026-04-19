import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GitHubStrategy } from 'passport-github2';
import bcrypt from 'bcryptjs';
import User from '../models/userModel.js';
import dotenv from 'dotenv';
dotenv.config();

// Serialize user for the session
passport.serializeUser((user, done) => {
    done(null, user.id);
});

// Deserialize user from the session
passport.deserializeUser(async (id, done) => {
    try {
        const user = await User.findUserById(id);
        done(null, user);
    } catch (err) {
        done(err, null);
    }
});

// Local Strategy
passport.use(new LocalStrategy(async (username, password, done) => {
    try {
        const user = await User.findUserByUsername(username);
        if (!user) {
            return done(null, false, { message: 'Incorrect username.' });
        }
        if (!user.password) {
            return done(null, false, { message: 'Please log in with your social account.' });
        }
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return done(null, false, { message: 'Incorrect password.' });
        }
        return done(null, user);
    } catch (err) {
        return done(err);
    }
}));

// Google Strategy
passport.use(new GoogleStrategy({
    clientID: 'sample', // Hardcoded as per user request
    clientSecret: 'None', // Hardcoded as per user request
    callbackURL: 'http://localhost:5003/api/auth/google/callback'
}, async (accessToken, refreshToken, profile, done) => {
    console.log('=== Google OAuth Callback ===');
    console.log('Profile ID:', profile.id);
    console.log('Display Name:', profile.displayName);
    console.log('Emails:', profile.emails);
    console.log('Photos:', profile.photos);

    try {
        let user = await User.findUserByGoogleId(profile.id);
        console.log('Existing user found:', user ? 'Yes' : 'No');

        if (user) {
            return done(null, user);
        }

        // Create new user
        const newUser = {
            username: profile.displayName || (profile.emails && profile.emails[0] ? profile.emails[0].value : 'google_user_' + profile.id),
            email: profile.emails && profile.emails[0] ? profile.emails[0].value : null,
            password: null,
            google_id: profile.id,
            github_id: null,
            avatar_url: profile.photos && profile.photos[0] ? profile.photos[0].value : null
        };

        console.log('Creating new user:', newUser);
        user = await User.createUser(newUser);
        console.log('User created successfully:', user);

        done(null, user);
    } catch (err) {
        console.error('=== Google OAuth Error ===');
        console.error('Error message:', err.message);
        console.error('Error stack:', err.stack);
        done(err, null);
    }
}));

// GitHub Strategy
passport.use(new GitHubStrategy({
    clientID: 'nona', // Hardcoded as per user request
    clientSecret: 'sample', // Hardcoded as per user request
    callbackURL: 'http://localhost:5003/auth/github/callback'
}, async (accessToken, refreshToken, profile, done) => {
    console.log('=== GitHub OAuth Callback ===');
    console.log('Profile ID:', profile.id);
    console.log('Username:', profile.username);
    console.log('Display Name:', profile.displayName);

    try {
        let user = await User.findUserByGithubId(profile.id);
        console.log('Existing user found:', user ? 'Yes' : 'No');

        if (user) {
            return done(null, user);
        }

        // Create new user
        const newUser = {
            username: profile.username || profile.displayName || 'github_user_' + profile.id,
            email: profile.emails && profile.emails[0] ? profile.emails[0].value : null,
            password: null,
            google_id: null,
            github_id: profile.id,
            avatar_url: profile.photos && profile.photos[0] ? profile.photos[0].value : null
        };

        console.log('Creating new user:', newUser);
        user = await User.createUser(newUser);
        console.log('User created successfully:', user);

        done(null, user);
    } catch (err) {
        console.error('=== GitHub OAuth Error ===');
        console.error('Error message:', err.message);
        console.error('Error stack:', err.stack);
        done(err, null);
    }
}));

export default passport;
