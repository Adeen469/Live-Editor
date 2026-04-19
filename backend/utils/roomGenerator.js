import crypto from 'crypto';
import pool from '../db.js';

/**
 * Generate a cryptographically secure random alphanumeric room ID
 * Character set: A-Z, a-z, 0-9 (62 characters)
 * Length: 6 characters
 * Total combinations: 62^6 = ~56 billion
 * @returns {Promise<string>} A unique 6-character room ID
 */
export async function generateUniqueRoomId() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let roomId;
    let isUnique = false;
    let attempts = 0;
    const MAX_ATTEMPTS = 10;

    while (!isUnique && attempts < MAX_ATTEMPTS) {
        roomId = '';

        // Generate 6 random characters
        for (let i = 0; i < 6; i++) {
            const randomIndex = crypto.randomInt(0, chars.length);
            roomId += chars[randomIndex];
        }

        // Check uniqueness in database
        const [rows] = await pool.query('SELECT room_id FROM rooms WHERE room_id = ?', [roomId]);

        if (rows.length === 0) {
            isUnique = true;
        }

        attempts++;
    }

    if (!isUnique) {
        throw new Error('Failed to generate unique room ID after maximum attempts');
    }

    return roomId;
}

/**
 * Validate PIN format
 * @param {string} pin - The PIN to validate
 * @returns {boolean} True if valid, false otherwise
 */
export function validatePinFormat(pin) {
    // PIN must be exactly 6 digits
    return /^\d{6}$/.test(pin);
}

/**
 * Validate room ID format
 * @param {string} roomId - The room ID to validate
 * @returns {boolean} True if valid, false otherwise
 */
export function validateRoomIdFormat(roomId) {
    // Room ID must be exactly 6 alphanumeric characters
    return /^[A-Za-z0-9]{6}$/.test(roomId);
}
