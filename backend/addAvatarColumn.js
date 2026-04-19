import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function addAvatarColumn() {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'code_editor_db'
        });

        console.log('Connected to database');

        // Check if column exists
        const [columns] = await connection.query(
            `SHOW COLUMNS FROM users LIKE 'avatar_url'`
        );

        if (columns.length === 0) {
            console.log('avatar_url column not found. Adding it now...');
            await connection.query(
                `ALTER TABLE users ADD COLUMN avatar_url VARCHAR(255) AFTER github_id`
            );
            console.log('✓ avatar_url column added successfully');
        } else {
            console.log('✓ avatar_url column already exists');
        }

        await connection.end();
        console.log('Migration completed successfully');
    } catch (error) {
        console.error('Migration failed:', error);
        process.exit(1);
    }
}

addAvatarColumn();
