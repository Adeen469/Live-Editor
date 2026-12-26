import pool from '../db.js';

/**
 * Advanced database cleanup options
 * Allows selective deletion of:
 * - Files only
 * - Files and folders
 * - All data from specific room
 */

async function cleanupDatabase(option = 'files') {
    const connection = await pool.getConnection();
    
    try {
        console.log('🗑️  Starting database cleanup...\n');
        
        if (option === 'files') {
            // Delete all files only
            const [fileResult] = await connection.query('DELETE FROM files');
            console.log(`✅ Deleted ${fileResult.affectedRows} files`);
            
        } else if (option === 'all') {
            // Delete files and folders
            const [fileResult] = await connection.query('DELETE FROM files');
            console.log(`✅ Deleted ${fileResult.affectedRows} files`);
            
            const [folderResult] = await connection.query('DELETE FROM folders');
            console.log(`✅ Deleted ${folderResult.affectedRows} folders`);
            
        } else if (option === 'room' && process.argv[3]) {
            // Delete data from specific room
            const roomId = process.argv[3];
            const [fileResult] = await connection.query('DELETE FROM files WHERE room_id = ?', [roomId]);
            console.log(`✅ Deleted ${fileResult.affectedRows} files from room ${roomId}`);
            
            const [folderResult] = await connection.query('DELETE FROM folders WHERE room_id = ?', [roomId]);
            console.log(`✅ Deleted ${folderResult.affectedRows} folders from room ${roomId}`);
        }
        
        // Show remaining counts
        const [fileCounts] = await connection.query('SELECT COUNT(*) as count FROM files');
        const [folderCounts] = await connection.query('SELECT COUNT(*) as count FROM folders');
        
        console.log('\n📊 Database Statistics:');
        console.log(`   Files: ${fileCounts[0].count}`);
        console.log(`   Folders: ${folderCounts[0].count}`);
        console.log('\n✨ Cleanup completed successfully!');
        
    } catch (error) {
        console.error('❌ Error:', error.message);
        throw error;
    } finally {
        await connection.release();
        await pool.end();
        process.exit(0);
    }
}

// Get option from command line arguments
const option = process.argv[2] || 'files';

console.log(`
╔════════════════════════════════════════╗
║    Database Cleanup Tool              ║
╚════════════════════════════════════════╝
`);

cleanupDatabase(option).catch(err => {
    console.error('Fatal error:', err);
    process.exit(1);
});
