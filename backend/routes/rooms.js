import express from 'express';
import bcrypt from 'bcryptjs';
import { generateUniqueRoomId, validatePinFormat, validateRoomIdFormat } from '../utils/roomGenerator.js';
import { isAuthenticated } from '../middleware/auth.js';
import pool from '../db.js';

const router = express.Router();

/**
 * POST /api/rooms/create
 * Create a new room with auto-generated ID and PIN protection
 * Requires authentication
 */
router.post('/create', isAuthenticated, async (req, res) => {
    try {
        const { pin } = req.body;
        const userId = req.user.id;

        // Validate PIN format
        if (!validatePinFormat(pin)) {
            return res.status(400).json({
                error: 'Invalid PIN format. PIN must be exactly 6 digits.'
            });
        }

        // Generate unique room ID
        const roomId = await generateUniqueRoomId();

        // Hash PIN
        const pinHash = await bcrypt.hash(pin, 10);

        // Create room in database
        await pool.query(
            'INSERT INTO rooms (room_id, pin_hash, created_by) VALUES (?, ?, ?)',
            [roomId, pinHash, userId]
        );

        console.log(`Room ${roomId} created by user ${userId}`);

        // Store room authorization in session (for socket authorization)
        if (!req.session.authorizedRooms) {
            req.session.authorizedRooms = {};
        }
        req.session.authorizedRooms[roomId] = true;

        // Explicitly save session to ensure it persists before socket connection
        req.session.save((err) => {
            if (err) {
                console.error('Session save error:', err);
                return res.status(500).json({ error: 'Failed to save session' });
            }

            res.status(201).json({
                message: 'Room created successfully',
                roomId: roomId,
                createdBy: userId
            });
        });
    } catch (error) {
        console.error('Error creating room:', error);
        res.status(500).json({ error: 'Failed to create room. Please try again.' });
    }
});

/**
 * POST /api/rooms/join
 * Join an existing room by providing room ID and PIN
 * Requires authentication
 */
router.post('/join', isAuthenticated, async (req, res) => {
    try {
        const { roomId, pin } = req.body;
        const userId = req.user.id;

        // Validate inputs
        if (!validateRoomIdFormat(roomId)) {
            return res.status(400).json({
                error: 'Invalid room ID format. Room ID must be 6 alphanumeric characters.'
            });
        }

        if (!validatePinFormat(pin)) {
            return res.status(400).json({
                error: 'Invalid PIN format. PIN must be exactly 6 digits.'
            });
        }

        // Check if room exists
        const [rooms] = await pool.query(
            'SELECT room_id, pin_hash, created_by FROM rooms WHERE room_id = ?',
            [roomId]
        );

        if (rooms.length === 0) {
            return res.status(404).json({
                error: 'Room not found. Please check the room ID and try again.'
            });
        }

        const room = rooms[0];

        // Verify PIN
        const pinMatch = await bcrypt.compare(pin, room.pin_hash);
        if (!pinMatch) {
            console.log(`Failed join attempt for room ${roomId} by user ${userId}`);
            return res.status(403).json({
                error: 'Incorrect PIN. Please check and try again.'
            });
        }

        // Store room authorization in session (for socket authorization)
        if (!req.session.authorizedRooms) {
            req.session.authorizedRooms = {};
        }
        req.session.authorizedRooms[roomId] = true;

        console.log(`User ${userId} joined room ${roomId}`);

        // Explicitly save session to ensure it persists before socket connection
        req.session.save((err) => {
            if (err) {
                console.error('Session save error:', err);
                return res.status(500).json({ error: 'Failed to save session' });
            }

            res.json({
                message: 'Successfully joined room',
                roomId: roomId,
                createdBy: room.created_by
            });
        });
    } catch (error) {
        console.error('Error joining room:', error);
        res.status(500).json({ error: 'Failed to join room. Please try again.' });
    }
});

/**
 * GET /api/rooms/:roomId
 * Get room metadata (NOT including PIN)
 * Requires authentication and room authorization
 */
router.get('/:roomId', isAuthenticated, async (req, res) => {
    try {
        const { roomId } = req.params;
        const userId = req.user.id;

        // Check if user is authorized for this room
        const isAuthorized = req.session.authorizedRooms?.[roomId];
        if (!isAuthorized) {
            return res.status(403).json({
                error: 'Not authorized to access this room. Please join the room first.'
            });
        }

        // Get room details
        const [rooms] = await pool.query(
            'SELECT room_id, created_by, created_at FROM rooms WHERE room_id = ?',
            [roomId]
        );

        if (rooms.length === 0) {
            return res.status(404).json({ error: 'Room not found' });
        }

        res.json(rooms[0]);
    } catch (error) {
        console.error('Error fetching room:', error);
        res.status(500).json({ error: 'Failed to fetch room details' });
    }
});

export default router;
