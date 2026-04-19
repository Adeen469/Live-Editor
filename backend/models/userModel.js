import pool from '../db.js';

const createUser = async (userData) => {
    const { username, email, password, google_id, github_id, avatar_url } = userData;
    const query = `
        INSERT INTO users (username, email, password, google_id, github_id, avatar_url)
        VALUES (?, ?, ?, ?, ?, ?)
    `;

    const [result] = await pool.query(query, [username, email || null, password, google_id, github_id, avatar_url]);
    return { id: result.insertId, ...userData };
};

const findUserById = async (id) => {
    const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [id]);
    return rows[0];
};

const findUserByUsername = async (username) => {
    const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', [username]);
    return rows[0];
};

const findUserByGoogleId = async (googleId) => {
    const [rows] = await pool.query('SELECT * FROM users WHERE google_id = ?', [googleId]);
    return rows[0];
};

const findUserByGithubId = async (githubId) => {
    const [rows] = await pool.query('SELECT * FROM users WHERE github_id = ?', [githubId]);
    return rows[0];
};

export default {
    createUser,
    findUserById,
    findUserByUsername,
    findUserByGoogleId,
    findUserByGithubId
};
