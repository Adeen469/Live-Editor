import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function migrateRooms() {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'code_editor_db'
        });

        console.log('Connected to database');
        console.log('⚠️  WARNING: This will delete all existing rooms and files!');
        console.log('Proceeding with migration in 3 seconds...');

        await new Promise(resolve => setTimeout(resolve, 3000));

        // Disable foreign key checks temporarily
        console.log('Disabling foreign key checks...');
        await connection.query('SET FOREIGN_KEY_CHECKS = 0');

        // Drop all tables that might depend on rooms
        console.log('Dropping all dependent tables...');
        const [tables] = await connection.query("SHOW TABLES LIKE '%'");
        const tableList = tables.map(row => Object.values(row)[0]);

        for (const table of tableList) {
            if (table !== 'users') {  // Keep users table
                console.log(`  Dropping table: ${table}`);
                await connection.query(`DROP TABLE IF EXISTS ${table}`);
            }
        }

        // Re-enable foreign key checks
        console.log('Re-enabling foreign key checks...');
        await connection.query('SET FOREIGN_KEY_CHECKS = 1');


        // Recreate rooms table with new schema
        console.log('Creating new rooms table...');
        await connection.query(`
            CREATE TABLE IF NOT EXISTS rooms (
                room_id VARCHAR(6) PRIMARY KEY,
                pin_hash VARCHAR(255) NOT NULL,
                created_by INT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE,
                INDEX idx_created_by (created_by)
            )
        `);

        // Recreate files table with updated room_id type
        console.log('Creating new files table...');
        await connection.query(`
            CREATE TABLE IF NOT EXISTS files (
                file_id INT AUTO_INCREMENT PRIMARY KEY,
                room_id VARCHAR(6) NOT NULL,
                filename VARCHAR(255) NOT NULL,
                content LONGTEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                FOREIGN KEY (room_id) REFERENCES rooms(room_id) ON DELETE CASCADE,
                UNIQUE KEY unique_file_in_room (room_id, filename)
            )
        `);

        await connection.end();
        console.log('\n✓ Migration completed successfully!');
        console.log('✓ Rooms table updated with pin_hash and created_by columns');
        console.log('✓ Files table updated with new room_id type');
    } catch (error) {
        console.error('Migration failed:', error);
        process.exit(1);
    }
}

migrateRooms();
