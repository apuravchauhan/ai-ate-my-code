# Session Management Database Layer

Production-ready SQLite database persistence layer for realtime audio session management, optimized for high-throughput operations.

## Features

- **High Performance**: Synchronous operations with better-sqlite3, prepared statement caching, and WAL mode
- **Batch Operations**: Efficient bulk inserts for high-throughput scenarios (up to 10x faster)
- **Queue System**: Automatic batching with configurable queue size and timeout
- **Transaction Support**: ACID-compliant transactions for data integrity
- **Connection Pooling**: Singleton pattern with connection reuse
- **Audio Support**: Binary BLOB storage for audio data
- **Flexible Schema**: JSON metadata fields for extensibility
- **Automatic Triggers**: Session activity automatically updated on message insert
- **Comprehensive API**: Full CRUD operations with statistics and analytics

## Installation

```bash
npm install better-sqlite3
```

## Quick Start

```javascript
const { getDatabase } = require('./database/db');

// Get singleton database instance
const db = getDatabase();

// Create a session
const session = db.createSession('session-123', {
    userId: 'user-456',
    clientInfo: { browser: 'Chrome' }
});

// Save messages
db.saveMessage('session-123', 'user', 'text', 'Hello!');
db.saveMessage('session-123', 'assistant', 'text', 'Hi there!');

// Retrieve messages
const messages = db.getSessionMessages('session-123');
console.log(messages);
```

## Database Schema

### Sessions Table

```sql
CREATE TABLE sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL,
    last_active INTEGER NOT NULL,
    metadata TEXT DEFAULT '{}',
    status TEXT DEFAULT 'active'
);
```

**Indexes:**
- `idx_sessions_session_id` - Unique index on session_id (primary lookup)
- `idx_sessions_status_active` - Composite index for status queries
- `idx_sessions_created_at` - Index for cleanup operations

### Messages Table

```sql
CREATE TABLE messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL,
    timestamp INTEGER NOT NULL,
    role TEXT NOT NULL,
    message_type TEXT NOT NULL,
    content TEXT,
    audio_data BLOB,
    duration_ms INTEGER,
    metadata TEXT DEFAULT '{}'
);
```

**Indexes:**
- `idx_messages_session_timestamp` - Composite index for chronological retrieval
- `idx_messages_type` - Index for message type filtering
- `idx_messages_role` - Index for role-based queries
- `idx_messages_session_role` - Composite index for session + role queries

### Session Stats View

Aggregated statistics for monitoring:

```sql
CREATE VIEW session_stats AS
SELECT
    session_id,
    created_at,
    last_active,
    status,
    COUNT(*) as message_count,
    SUM(CASE WHEN role = 'user' THEN 1 ELSE 0 END) as user_messages,
    SUM(CASE WHEN role = 'assistant' THEN 1 ELSE 0 END) as assistant_messages,
    SUM(CASE WHEN message_type = 'audio' THEN 1 ELSE 0 END) as audio_messages,
    MAX(timestamp) as last_message_timestamp,
    SUM(duration_ms) as total_duration_ms
FROM sessions
LEFT JOIN messages USING (session_id)
GROUP BY session_id;
```

## API Reference

### SessionDatabase Class

#### Constructor

```javascript
const db = new SessionDatabase(dbPath, options);
```

**Options:**
- `dbPath` (string): Database file path (default: './data/sessions.db')
- `verbose` (boolean): Enable SQL logging
- `timeout` (number): Query timeout in ms (default: 5000)
- `batchSize` (number): Batch queue size (default: 100)

### Session Operations

#### createSession(sessionId, metadata)

Create a new session.

```javascript
const session = db.createSession('session-123', {
    userId: 'user-456',
    clientInfo: { browser: 'Chrome', platform: 'MacOS' }
});
```

**Returns:** Session object with id, session_id, created_at, last_active, metadata, status

#### getSession(sessionId)

Retrieve a session by ID.

```javascript
const session = db.getSession('session-123');
```

**Returns:** Session object or null if not found

#### updateSessionActivity(sessionId)

Update the last_active timestamp.

```javascript
db.updateSessionActivity('session-123');
```

**Returns:** Boolean indicating success

#### updateSessionStatus(sessionId, status)

Update session status ('active', 'inactive', 'closed').

```javascript
db.updateSessionStatus('session-123', 'inactive');
```

#### updateSessionMetadata(sessionId, metadata)

Update session metadata.

```javascript
db.updateSessionMetadata('session-123', {
    endReason: 'user_disconnect',
    totalDuration: 120000
});
```

### Message Operations

#### saveMessage(sessionId, role, messageType, content, options)

Save a single message.

```javascript
db.saveMessage('session-123', 'user', 'text', 'Hello!', {
    durationMs: 1500,
    metadata: { language: 'en-US' }
});

// With audio data
db.saveMessage('session-123', 'user', 'audio', {
    transcript: 'Audio message'
}, {
    audioData: audioBuffer,
    durationMs: 3500
});
```

**Parameters:**
- `sessionId` (string): Session identifier
- `role` (string): 'user', 'assistant', or 'system'
- `messageType` (string): 'text', 'audio', 'function_call', etc.
- `content` (any): Message content (auto-stringified if object)
- `options` (object):
  - `audioData` (Buffer): Binary audio data
  - `durationMs` (number): Duration in milliseconds
  - `timestamp` (number): Custom timestamp (default: Date.now())
  - `metadata` (object): Additional metadata

**Returns:** Inserted message object

#### saveMessagesBatch(messages)

Batch insert multiple messages (10x faster for bulk operations).

```javascript
const messages = [
    {
        sessionId: 'session-123',
        role: 'user',
        messageType: 'text',
        content: 'Message 1'
    },
    {
        sessionId: 'session-123',
        role: 'assistant',
        messageType: 'text',
        content: 'Message 2'
    }
];

const count = db.saveMessagesBatch(messages);
```

**Returns:** Number of messages inserted

#### queueMessage(sessionId, role, messageType, content, options)

Add message to batch queue for automatic batching.

```javascript
// Messages are automatically flushed when queue reaches batchSize
for (let i = 0; i < 500; i++) {
    db.queueMessage('session-123', 'user', 'text', `Message ${i}`);
}
```

#### flushBatch()

Manually flush the batch queue.

```javascript
const flushed = db.flushBatch();
console.log(`Flushed ${flushed} messages`);
```

#### getSessionMessages(sessionId, options)

Retrieve messages for a session.

```javascript
// Get all messages
const messages = db.getSessionMessages('session-123');

// Get recent 10 messages
const recent = db.getSessionMessages('session-123', { limit: 10 });

// Include audio data in results
const withAudio = db.getSessionMessages('session-123', { includeAudio: true });
```

**Options:**
- `limit` (number): Limit number of messages (retrieves most recent)
- `includeAudio` (boolean): Include audio_data in results (default: false)

**Returns:** Array of message objects

### Statistics and Analytics

#### getSessionStats(sessionId)

Get aggregated session statistics.

```javascript
const stats = db.getSessionStats('session-123');
// {
//   session_id: 'session-123',
//   message_count: 45,
//   user_messages: 23,
//   assistant_messages: 22,
//   audio_messages: 15,
//   total_duration_ms: 45000
// }
```

#### getMessageCount(sessionId)

Get total message count for a session.

```javascript
const count = db.getMessageCount('session-123');
```

#### getStats()

Get overall database statistics.

```javascript
const dbStats = db.getStats();
// {
//   sessions: 150,
//   messages: 5420,
//   databaseSizeBytes: 1048576,
//   databaseSizeMB: '1.00',
//   databasePath: './data/sessions.db'
// }
```

### Advanced Operations

#### transaction(fn)

Execute operations in a transaction.

```javascript
const result = db.transaction(() => {
    db.createSession('session-1', {});
    db.createSession('session-2', {});
    db.saveMessage('session-1', 'user', 'text', 'Hello');
    return 'completed';
});
```

#### query(sql, params)

Execute custom SQL query.

```javascript
const activeSessions = db.query(`
    SELECT session_id, created_at
    FROM sessions
    WHERE status = ?
    ORDER BY last_active DESC
`, ['active']);
```

### Maintenance Operations

#### deleteSession(sessionId)

Delete a session and all its messages (CASCADE).

```javascript
db.deleteSession('session-123');
```

#### cleanupOldSessions(olderThanDays)

Remove inactive sessions older than specified days.

```javascript
const deleted = db.cleanupOldSessions(30); // Delete sessions older than 30 days
console.log(`Deleted ${deleted} old sessions`);
```

#### optimize()

Optimize database performance (run periodically).

```javascript
db.optimize();
```

#### backup(backupPath)

Create a database backup.

```javascript
db.backup('./backups/sessions_backup.db');
```

#### close()

Close database connection (automatically flushes batch queue).

```javascript
db.close();
```

## Performance Optimization

### Batch vs Individual Inserts

```javascript
// Individual inserts: ~1000 ops/sec
for (let i = 0; i < 1000; i++) {
    db.saveMessage('session', 'user', 'text', `Message ${i}`);
}

// Batch inserts: ~10,000 ops/sec (10x faster)
const messages = [];
for (let i = 0; i < 1000; i++) {
    messages.push({
        sessionId: 'session',
        role: 'user',
        messageType: 'text',
        content: `Message ${i}`
    });
}
db.saveMessagesBatch(messages);
```

### Queue-based Auto-batching

```javascript
// Configure batch size
const db = new SessionDatabase('./data/sessions.db', {
    batchSize: 100  // Auto-flush every 100 messages
});

// Messages are automatically batched
for (let i = 0; i < 500; i++) {
    db.queueMessage('session', 'user', 'text', `Message ${i}`);
    // Auto-flushes at 100, 200, 300, 400, 500
}
```

### Connection Pooling

```javascript
// Use singleton pattern for shared connection
const { getDatabase } = require('./database/db');

// Multiple modules can share the same connection
const db = getDatabase();  // Returns same instance across modules
```

## Configuration

### WAL Mode

The database uses Write-Ahead Logging (WAL) mode for better concurrency:

- Multiple readers can access the database simultaneously
- Writers don't block readers
- Better performance for high-throughput scenarios

### PRAGMA Settings

```sql
PRAGMA journal_mode = WAL;      -- Enable WAL mode
PRAGMA cache_size = -10000;     -- 10MB cache
PRAGMA temp_store = MEMORY;     -- Use memory for temp tables
PRAGMA synchronous = NORMAL;    -- Balanced durability/performance
PRAGMA foreign_keys = ON;       -- Enforce referential integrity
```

## Error Handling

```javascript
try {
    const session = db.createSession('session-123', {});
} catch (error) {
    if (error.message.includes('already exists')) {
        // Handle duplicate session
        console.log('Session already exists');
    } else {
        // Handle other errors
        console.error('Database error:', error);
    }
}
```

## Best Practices

1. **Use Batch Operations**: For bulk inserts, always use `saveMessagesBatch()` or `queueMessage()`
2. **Leverage Transactions**: Group related operations in transactions for atomicity
3. **Index Usage**: The schema includes optimized indexes for common queries
4. **Cleanup Regularly**: Run `cleanupOldSessions()` periodically to remove old data
5. **Optimize Periodically**: Run `optimize()` during low-traffic periods
6. **Backup Strategy**: Implement regular backups using `backup()`
7. **Singleton Pattern**: Use `getDatabase()` for connection pooling
8. **Graceful Shutdown**: Database auto-closes on SIGINT/SIGTERM

## Example Use Cases

### Realtime Audio Session

```javascript
const db = getDatabase();

// Create session when user connects
const session = db.createSession(sessionId, {
    userId: userId,
    startTime: Date.now()
});

// Save audio messages as they arrive
db.queueMessage(sessionId, 'user', 'audio', {
    transcript: transcription,
    format: 'pcm16',
    sampleRate: 24000
}, {
    audioData: audioBuffer,
    durationMs: duration
});

// Update session when user disconnects
db.updateSessionStatus(sessionId, 'closed');
db.updateSessionMetadata(sessionId, {
    endTime: Date.now(),
    totalMessages: db.getMessageCount(sessionId)
});
```

### Analytics Dashboard

```javascript
// Get all session statistics
const allStats = db.query('SELECT * FROM session_stats');

// Get database overview
const dbStats = db.getStats();

// Find most active sessions
const topSessions = db.query(`
    SELECT session_id, message_count, total_duration_ms
    FROM session_stats
    ORDER BY message_count DESC
    LIMIT 10
`);
```

## Testing

Run the comprehensive example suite:

```bash
node database/example.js
```

This will demonstrate all features and run performance benchmarks.

## Troubleshooting

### Database Locked Error

If you encounter "database is locked" errors:
- Ensure WAL mode is enabled (it is by default)
- Increase timeout: `new SessionDatabase(path, { timeout: 10000 })`
- Check for long-running transactions

### Performance Issues

- Use batch operations for bulk inserts
- Run `optimize()` periodically
- Ensure indexes are being used (check with `EXPLAIN QUERY PLAN`)
- Consider increasing cache size: `PRAGMA cache_size = -20000` (20MB)

### Large Database Size

- Run `cleanupOldSessions()` to remove old data
- Consider archiving old sessions to separate database
- Use `VACUUM` periodically (note: this locks the database)

## License

See project license.
