# Quick Start Guide

Get started with the Session Database in under 5 minutes.

## Installation

```bash
npm install
```

## Basic Usage

```javascript
const { getDatabase } = require('./database/db');

// Get database instance
const db = getDatabase();

// Create a session
const session = db.createSession('session-abc123', {
    userId: 'user-456',
    metadata: { client: 'web' }
});

// Save a text message
db.saveMessage('session-abc123', 'user', 'text', 'Hello!');

// Save an audio message
db.saveMessage('session-abc123', 'user', 'audio', {
    transcript: 'Hello from audio',
    format: 'pcm16'
}, {
    audioData: audioBuffer,  // Buffer object
    durationMs: 2500
});

// Get all messages
const messages = db.getSessionMessages('session-abc123');
console.log(messages);

// Get session stats
const stats = db.getSessionStats('session-abc123');
console.log(stats);
```

## High-Throughput Usage

For realtime streaming with many messages:

```javascript
const { getDatabase } = require('./database/db');

const db = getDatabase(null, { batchSize: 100 });

// Queue messages - automatically batched
for (const audioChunk of audioStream) {
    db.queueMessage(
        sessionId,
        'user',
        'audio',
        { transcript: audioChunk.text },
        { audioData: audioChunk.data, durationMs: audioChunk.duration }
    );
}

// Flush remaining at end of session
db.flushBatch();
```

## Available Commands

```bash
# Run tests
npm run test:db

# Initialize database
npm run init:db

# Get database statistics
npm run stats:db

# Create backup
npm run backup:db

# Optimize database
npm run optimize:db

# Cleanup old sessions (30+ days)
npm run cleanup:db
```

## Testing

Run the comprehensive test suite:

```bash
node database/test.js
```

Expected output:
```
Running Database Tests...
Tests Passed: 53
Tests Failed: 0
```

## Example Application

See `database/example.js` for comprehensive usage examples:

```bash
node database/example.js
```

## Database Location

By default, the database is created at:
```
./data/sessions.db
```

Additional files (WAL mode):
- `./data/sessions.db-wal` (Write-Ahead Log)
- `./data/sessions.db-shm` (Shared Memory)

## Production Deployment

### 1. Environment Variables

```bash
# Optional: Set custom database path
export DB_PATH=/var/lib/sessions/sessions.db
```

### 2. Database Initialization

```javascript
const { getDatabase } = require('./database/db');

const db = getDatabase(process.env.DB_PATH || './data/sessions.db');
```

### 3. Graceful Shutdown

The database automatically handles SIGINT/SIGTERM:

```javascript
// Automatic cleanup on process exit
process.on('SIGTERM', () => {
    // Database connection closed automatically
});
```

### 4. Maintenance Schedule

Set up cron jobs for maintenance:

```bash
# Daily optimization (run during low traffic)
0 2 * * * cd /app && npm run optimize:db

# Weekly cleanup of old sessions
0 3 * * 0 cd /app && npm run cleanup:db

# Weekly backup
0 4 * * 0 cd /app && npm run backup:db
```

## Performance Tips

1. **Use Batch Operations**: For bulk inserts, use `saveMessagesBatch()` instead of individual `saveMessage()` calls
2. **Queue Messages**: Use `queueMessage()` for automatic batching in realtime scenarios
3. **Limit Query Results**: Use `{ limit: N }` option when retrieving messages
4. **Exclude Audio Data**: Omit `includeAudio` option unless you need the binary data
5. **Regular Optimization**: Run `optimize()` weekly during low traffic periods
6. **Monitor Stats**: Use `getStats()` to monitor database growth

## Common Patterns

### Realtime Session Handling

```javascript
// On user connect
const session = db.createSession(sessionId, {
    userId: userId,
    connectedAt: Date.now()
});

// During conversation (use queuing for performance)
db.queueMessage(sessionId, 'user', 'audio', audioData);
db.queueMessage(sessionId, 'assistant', 'text', response);

// On disconnect
db.flushBatch();
db.updateSessionStatus(sessionId, 'closed');
db.updateSessionMetadata(sessionId, {
    disconnectedAt: Date.now(),
    totalMessages: db.getMessageCount(sessionId)
});
```

### Session Recovery

```javascript
// Check if session exists
const existingSession = db.getSession(sessionId);

if (existingSession) {
    // Resume session
    db.updateSessionActivity(sessionId);
    const messages = db.getSessionMessages(sessionId);
    // Restore conversation state
} else {
    // Create new session
    const newSession = db.createSession(sessionId, metadata);
}
```

### Analytics Query

```javascript
// Get all active sessions
const activeSessions = db.query(`
    SELECT session_id, created_at, last_active
    FROM sessions
    WHERE status = 'active'
    ORDER BY last_active DESC
`);

// Get message statistics
const stats = db.query(`
    SELECT * FROM session_stats
    WHERE message_count > 10
    ORDER BY total_duration_ms DESC
    LIMIT 10
`);
```

## Troubleshooting

### Database is locked

This is rare with WAL mode, but if it occurs:
- Increase timeout: `getDatabase(null, { timeout: 10000 })`
- Check for long-running transactions
- Ensure you're calling `db.close()` properly

### Large database size

- Run cleanup: `npm run cleanup:db`
- Archive old sessions to separate database
- Consider implementing data retention policy

### Slow queries

- Check indexes are being used: `EXPLAIN QUERY PLAN SELECT ...`
- Run optimization: `npm run optimize:db`
- Use batch operations instead of individual inserts
- Add indexes for custom queries

## API Documentation

See `database/README.md` for complete API documentation.

## Support

For issues or questions:
1. Check `database/README.md` for detailed documentation
2. Run `node database/example.js` to see working examples
3. Run `node database/test.js` to verify installation
