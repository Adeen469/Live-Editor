import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function fixEmailColumn() {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || 'localhost',
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'code_editor_db'
        });

        console.log('Connected to database');

        // Check current schema
        const [columns] = await connection.query(`SHOW COLUMNS FROM users`);
        console.log('Current users table columns:');
        columns.forEach(col => {
            console.log(`  - ${col.Field} (${col.Type}) ${col.Null === 'YES' ? 'NULL' : 'NOT NULL'} ${col.Default !== null ? `DEFAULT ${col.Default}` : ''}`);
        });

        // Check if email column exists
        const emailColumn = columns.find(col => col.Field === 'email');

        if (emailColumn) {
            console.log('\nemail column found. Making it nullable...');
            await connection.query(
                `ALTER TABLE users MODIFY COLUMN email VARCHAR(255) NULL`
            );
            console.log('✓ email column is now nullable');
        } else {
            console.log('\nemail column not found. Adding it as nullable...');
            await connection.query(
                `ALTER TABLE users ADD COLUMN email VARCHAR(255) NULL AFTER username`
            );
            console.log('✓ email column added as nullable');
        }

        await connection.end();
        console.log('\nMigration completed successfully');
    } catch (error) {
        console.error('Migration failed:', error);
        process.exit(1);
    }
}

fixEmailColumn();
