-- MIGRATION: Add folders table and update files table schema
-- Run this if you already have a database with the old schema

-- Create folders table
CREATE TABLE IF NOT EXISTS folders (
    folder_id INT AUTO_INCREMENT PRIMARY KEY,
    room_id VARCHAR(6) NOT NULL,
    folder_name VARCHAR(255) NOT NULL,
    parent_folder_id INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (room_id) REFERENCES rooms(room_id) ON DELETE CASCADE,
    FOREIGN KEY (parent_folder_id) REFERENCES folders(folder_id) ON DELETE CASCADE,
    UNIQUE KEY unique_folder_in_location (room_id, folder_name, parent_folder_id),
    INDEX idx_parent (parent_folder_id)
);

-- Add folder_id column to files table if it doesn't exist
ALTER TABLE files 
ADD COLUMN folder_id INT AFTER room_id,
ADD FOREIGN KEY (folder_id) REFERENCES folders(folder_id) ON DELETE CASCADE,
ADD INDEX idx_folder (folder_id);

-- Update unique constraint on files table
-- First drop the old constraint
ALTER TABLE files 
DROP INDEX unique_file_in_room;

-- Add new unique constraint that accounts for folder_id
ALTER TABLE files 
ADD UNIQUE KEY unique_file_in_location (room_id, filename, folder_id);
