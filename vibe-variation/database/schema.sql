-- SQLite Database Schema for Session Management
-- Optimized for high-throughput realtime audio session handling

-- Enable Write-Ahead Logging (WAL) mode for better concurrent access
PRAGMA journal_mode = WAL;

-- Increase cache size for better performance (10MB)
PRAGMA cache_size = -10000;

-- Use memory for temporary tables
PRAGMA temp_store = MEMORY;

-- Faster synchronous mode (still safe with WAL)
PRAGMA synchronous = NORMAL;

-- Enable foreign key constraints
PRAGMA foreign_keys = ON;

-- ============================================================================
-- Sessions Table
-- ============================================================================
-- Stores metadata about each realtime session
CREATE TABLE IF NOT EXISTS sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
    last_active INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
    metadata TEXT DEFAULT '{}',  -- JSON data for flexible session attributes
    status TEXT DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'closed')),

    -- Timestamps are stored as Unix epoch (seconds) for efficiency
    CONSTRAINT valid_timestamps CHECK(last_active >= created_at)
);

-- Index for fast session lookups by session_id (most common operation)
CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_session_id
ON sessions(session_id);

-- Index for querying sessions by status and activity
CREATE INDEX IF NOT EXISTS idx_sessions_status_active
ON sessions(status, last_active DESC);

-- Index for finding old sessions (cleanup operations)
CREATE INDEX IF NOT EXISTS idx_sessions_created_at
ON sessions(created_at DESC);

-- ============================================================================
-- Messages Table
-- ============================================================================
-- Stores all messages exchanged during sessions
CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    timestamp INTEGER NOT NULL DEFAULT (strftime('%s', 'now') || substr(strftime('%f', 'now'), 4)),
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant', 'system')),
    message_type TEXT NOT NULL,  -- e.g., 'text', 'audio', 'function_call', 'error'
    content TEXT,  -- JSON or text content depending on message_type
    audio_data BLOB,  -- Binary audio data if applicable
    duration_ms INTEGER,  -- Audio duration or processing time
    metadata TEXT DEFAULT '{}',  -- Additional metadata as JSON

    -- Foreign key to sessions table
    FOREIGN KEY (session_id) REFERENCES sessions(session_id) ON DELETE CASCADE
);

-- Composite index for retrieving messages by session in chronological order
CREATE INDEX IF NOT EXISTS idx_messages_session_timestamp
ON messages(session_id, timestamp ASC);

-- Index for filtering by message type (analytics/debugging)
CREATE INDEX IF NOT EXISTS idx_messages_type
ON messages(message_type);

-- Index for filtering by role
CREATE INDEX IF NOT EXISTS idx_messages_role
ON messages(role);

-- Composite index for session + role queries
CREATE INDEX IF NOT EXISTS idx_messages_session_role
ON messages(session_id, role, timestamp ASC);

-- ============================================================================
-- Message Statistics View (Optional - for monitoring)
-- ============================================================================
-- Provides aggregated statistics per session
CREATE VIEW IF NOT EXISTS session_stats AS
SELECT
    s.session_id,
    s.created_at,
    s.last_active,
    s.status,
    COUNT(m.id) as message_count,
    SUM(CASE WHEN m.role = 'user' THEN 1 ELSE 0 END) as user_messages,
    SUM(CASE WHEN m.role = 'assistant' THEN 1 ELSE 0 END) as assistant_messages,
    SUM(CASE WHEN m.message_type = 'audio' THEN 1 ELSE 0 END) as audio_messages,
    MAX(m.timestamp) as last_message_timestamp,
    SUM(m.duration_ms) as total_duration_ms
FROM sessions s
LEFT JOIN messages m ON s.session_id = m.session_id
GROUP BY s.session_id;

-- ============================================================================
-- Cleanup Triggers (Optional - for automatic maintenance)
-- ============================================================================
-- Automatically update last_active when new messages are added
CREATE TRIGGER IF NOT EXISTS update_session_activity
AFTER INSERT ON messages
FOR EACH ROW
BEGIN
    UPDATE sessions
    SET last_active = NEW.timestamp
    WHERE session_id = NEW.session_id;
END;

-- ============================================================================
-- Performance Optimization Notes
-- ============================================================================
-- 1. WAL mode allows concurrent reads during writes
-- 2. Indexes are chosen based on common query patterns:
--    - Session lookups by session_id (UNIQUE index)
--    - Message retrieval by session in chronological order
--    - Status-based session queries
-- 3. Unix timestamps provide efficient sorting and comparisons
-- 4. JSON storage in TEXT fields provides flexibility without schema changes
-- 5. Foreign key cascade ensures data integrity on session deletion
-- 6. Check constraints ensure data validity at database level
-- 7. The trigger automatically maintains session activity timestamps
