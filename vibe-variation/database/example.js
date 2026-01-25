/**
 * Example Usage of Session Database
 *
 * Demonstrates all major features of the persistence layer
 */

const { SessionDatabase, getDatabase } = require('./db');

// Example 1: Basic Usage with Singleton
function basicUsageExample() {
    console.log('\n=== Example 1: Basic Usage ===\n');

    // Get singleton database instance
    const db = getDatabase();

    // Create a new session
    const session = db.createSession('session-123', {
        userId: 'user-456',
        clientInfo: {
            browser: 'Chrome',
            platform: 'MacOS'
        }
    });

    console.log('Created session:', session);

    // Save messages
    db.saveMessage('session-123', 'user', 'text', 'Hello, how are you?');
    db.saveMessage('session-123', 'assistant', 'text', 'I am doing well, thank you!');
    db.saveMessage('session-123', 'user', 'audio', { transcript: 'Tell me a joke' }, {
        durationMs: 1500,
        metadata: { language: 'en-US' }
    });

    // Retrieve messages
    const messages = db.getSessionMessages('session-123');
    console.log('\nMessages:', JSON.stringify(messages, null, 2));

    // Get session stats
    const stats = db.getSessionStats('session-123');
    console.log('\nSession stats:', stats);
}

// Example 2: High-Throughput Batch Operations
function batchOperationsExample() {
    console.log('\n=== Example 2: Batch Operations ===\n');

    const db = getDatabase();

    // Create a session for testing
    db.createSession('session-batch-test', { test: 'batch' });

    // Prepare batch of messages
    const messages = [];
    for (let i = 0; i < 1000; i++) {
        messages.push({
            sessionId: 'session-batch-test',
            role: i % 2 === 0 ? 'user' : 'assistant',
            messageType: 'text',
            content: `Message ${i}`,
            options: {
                metadata: { index: i }
            }
        });
    }

    // Batch insert (much faster than individual inserts)
    console.time('Batch insert 1000 messages');
    const count = db.saveMessagesBatch(messages);
    console.timeEnd('Batch insert 1000 messages');

    console.log(`Inserted ${count} messages`);

    // Verify count
    const messageCount = db.getMessageCount('session-batch-test');
    console.log(`Total messages in session: ${messageCount}`);
}

// Example 3: Queue-based High-Throughput Writes
function queueExample() {
    console.log('\n=== Example 3: Queue-based Operations ===\n');

    const db = getDatabase();

    db.createSession('session-queue-test', { test: 'queue' });

    // Queue messages (automatically batched)
    console.log('Queuing 150 messages...');
    for (let i = 0; i < 150; i++) {
        db.queueMessage(
            'session-queue-test',
            'user',
            'text',
            `Queued message ${i}`
        );
    }

    // Messages are automatically flushed when queue reaches batch size (100 by default)
    // Or you can manually flush
    console.log('Flushing remaining messages...');
    const flushed = db.flushBatch();
    console.log(`Flushed ${flushed} messages`);

    // Verify
    const messageCount = db.getMessageCount('session-queue-test');
    console.log(`Total messages: ${messageCount}`);
}

// Example 4: Transaction Example
function transactionExample() {
    console.log('\n=== Example 4: Transaction Example ===\n');

    const db = getDatabase();

    // Create multiple sessions and messages in a single transaction
    const result = db.transaction(() => {
        const sessions = [];
        for (let i = 0; i < 5; i++) {
            const session = db.createSession(`txn-session-${i}`, { test: 'transaction' });
            sessions.push(session);

            // Add messages to each session
            db.saveMessage(`txn-session-${i}`, 'user', 'text', `Hello ${i}`);
            db.saveMessage(`txn-session-${i}`, 'assistant', 'text', `Hi ${i}`);
        }
        return sessions;
    });

    console.log(`Created ${result.length} sessions in a transaction`);
}

// Example 5: Audio Message with Binary Data
function audioMessageExample() {
    console.log('\n=== Example 5: Audio Message ===\n');

    const db = getDatabase();

    db.createSession('session-audio-test', { test: 'audio' });

    // Simulate audio data (in real scenario, this would be actual audio buffer)
    const audioBuffer = Buffer.from('fake-audio-data-bytes');

    // Save message with audio data
    db.saveMessage('session-audio-test', 'user', 'audio', {
        transcript: 'This is audio message',
        format: 'pcm16',
        sampleRate: 24000
    }, {
        audioData: audioBuffer,
        durationMs: 3500,
        metadata: {
            language: 'en-US',
            confidence: 0.95
        }
    });

    // Retrieve messages with audio data
    const messages = db.getSessionMessages('session-audio-test', { includeAudio: true });
    console.log('Audio message retrieved:', {
        id: messages[0].id,
        role: messages[0].role,
        type: messages[0].message_type,
        content: messages[0].content,
        audioDataSize: messages[0].audio_data ? messages[0].audio_data.length : 0,
        duration: messages[0].duration_ms
    });
}

// Example 6: Session Management
function sessionManagementExample() {
    console.log('\n=== Example 6: Session Management ===\n');

    const db = getDatabase();

    // Create session
    const session = db.createSession('session-mgmt-test', { status: 'new' });
    console.log('Initial session:', session);

    // Update activity
    db.updateSessionActivity('session-mgmt-test');
    console.log('Updated activity');

    // Update status
    db.updateSessionStatus('session-mgmt-test', 'inactive');
    console.log('Updated status to inactive');

    // Update metadata
    db.updateSessionMetadata('session-mgmt-test', {
        status: 'completed',
        endReason: 'user_disconnect',
        totalDuration: 120000
    });
    console.log('Updated metadata');

    // Retrieve updated session
    const updatedSession = db.getSession('session-mgmt-test');
    console.log('Updated session:', updatedSession);
}

// Example 7: Querying and Analytics
function analyticsExample() {
    console.log('\n=== Example 7: Analytics ===\n');

    const db = getDatabase();

    // Get database statistics
    const dbStats = db.getStats();
    console.log('Database statistics:', dbStats);

    // Custom query example
    const activeSessions = db.query(`
        SELECT session_id, created_at, last_active
        FROM sessions
        WHERE status = 'active'
        ORDER BY last_active DESC
        LIMIT 10
    `);
    console.log('\nActive sessions:', activeSessions);

    // Get session stats view
    const allStats = db.query('SELECT * FROM session_stats LIMIT 5');
    console.log('\nSession stats:', allStats);
}

// Example 8: Cleanup Operations
function cleanupExample() {
    console.log('\n=== Example 8: Cleanup ===\n');

    const db = getDatabase();

    // Create some old sessions for testing
    const oldSessionId = 'old-session-test';
    db.createSession(oldSessionId, { test: 'cleanup' });

    // Manually set old timestamp (for testing)
    const thirtyOneDaysAgo = Date.now() - (31 * 24 * 60 * 60 * 1000);
    db.db.prepare(`
        UPDATE sessions
        SET last_active = ?, status = 'inactive'
        WHERE session_id = ?
    `).run(thirtyOneDaysAgo, oldSessionId);

    console.log('Created old inactive session');

    // Clean up sessions older than 30 days
    const deleted = db.cleanupOldSessions(30);
    console.log(`Deleted ${deleted} old sessions`);

    // Verify deletion
    const session = db.getSession(oldSessionId);
    console.log('Old session still exists:', session !== null);
}

// Example 9: Backup and Optimize
function maintenanceExample() {
    console.log('\n=== Example 9: Maintenance ===\n');

    const db = getDatabase();

    // Optimize database
    console.log('Optimizing database...');
    db.optimize();

    // Create backup
    const backupPath = './data/sessions_backup.db';
    console.log(`Creating backup at ${backupPath}...`);
    db.backup(backupPath);

    console.log('Maintenance completed');
}

// Example 10: Multiple Database Instances
function multipleInstancesExample() {
    console.log('\n=== Example 10: Multiple Instances ===\n');

    // Create separate database for testing
    const testDb = new SessionDatabase('./data/test_sessions.db', {
        verbose: false
    });

    testDb.createSession('test-session-1', { type: 'test' });
    testDb.saveMessage('test-session-1', 'system', 'text', 'Test message');

    console.log('Test database stats:', testDb.getStats());

    // Close test database
    testDb.close();
}

// Performance Benchmark
function performanceBenchmark() {
    console.log('\n=== Performance Benchmark ===\n');

    const db = getDatabase();

    // Benchmark: Individual inserts
    db.createSession('perf-individual', {});
    console.time('1000 individual inserts');
    for (let i = 0; i < 1000; i++) {
        db.saveMessage('perf-individual', 'user', 'text', `Message ${i}`);
    }
    console.timeEnd('1000 individual inserts');

    // Benchmark: Batch insert
    db.createSession('perf-batch', {});
    const batchMessages = [];
    for (let i = 0; i < 1000; i++) {
        batchMessages.push({
            sessionId: 'perf-batch',
            role: 'user',
            messageType: 'text',
            content: `Message ${i}`
        });
    }

    console.time('1000 batch inserts');
    db.saveMessagesBatch(batchMessages);
    console.timeEnd('1000 batch inserts');

    // Benchmark: Query performance
    console.time('Retrieve 1000 messages');
    const messages = db.getSessionMessages('perf-batch');
    console.timeEnd('Retrieve 1000 messages');

    console.log(`Retrieved ${messages.length} messages`);
}

// Run all examples
function runAllExamples() {
    try {
        basicUsageExample();
        batchOperationsExample();
        queueExample();
        transactionExample();
        audioMessageExample();
        sessionManagementExample();
        analyticsExample();
        cleanupExample();
        maintenanceExample();
        multipleInstancesExample();
        performanceBenchmark();

        console.log('\n=== All Examples Completed ===\n');
    } catch (error) {
        console.error('Error running examples:', error);
    }
}

// Run if executed directly
if (require.main === module) {
    runAllExamples();
}

module.exports = {
    basicUsageExample,
    batchOperationsExample,
    queueExample,
    transactionExample,
    audioMessageExample,
    sessionManagementExample,
    analyticsExample,
    cleanupExample,
    maintenanceExample,
    performanceBenchmark
};
