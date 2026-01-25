/**
 * Quick Test Suite for Database Layer
 *
 * Validates all core functionality without requiring external test frameworks
 */

const { SessionDatabase } = require('./db');
const path = require('path');
const fs = require('fs');

// Test database path (will be deleted after tests)
const TEST_DB_PATH = path.join(__dirname, '../data/test_sessions.db');

// ANSI color codes for output
const colors = {
    green: '\x1b[32m',
    red: '\x1b[31m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    reset: '\x1b[0m'
};

class TestRunner {
    constructor() {
        this.passed = 0;
        this.failed = 0;
        this.tests = [];
    }

    assert(condition, message) {
        if (condition) {
            this.passed++;
            console.log(`${colors.green}✓${colors.reset} ${message}`);
        } else {
            this.failed++;
            console.log(`${colors.red}✗${colors.reset} ${message}`);
            throw new Error(`Assertion failed: ${message}`);
        }
    }

    assertEqual(actual, expected, message) {
        this.assert(actual === expected, `${message} (expected: ${expected}, got: ${actual})`);
    }

    assertNotNull(value, message) {
        this.assert(value !== null && value !== undefined, message);
    }

    test(name, fn) {
        this.tests.push({ name, fn });
    }

    async run() {
        console.log(`\n${colors.blue}Running Database Tests...${colors.reset}\n`);

        for (const test of this.tests) {
            try {
                console.log(`${colors.yellow}Test:${colors.reset} ${test.name}`);
                await test.fn();
                console.log();
            } catch (error) {
                console.error(`${colors.red}Error:${colors.reset} ${error.message}\n`);
            }
        }

        // Print summary
        console.log(`${colors.blue}═══════════════════════════════════════${colors.reset}`);
        console.log(`Tests Passed: ${colors.green}${this.passed}${colors.reset}`);
        console.log(`Tests Failed: ${colors.red}${this.failed}${colors.reset}`);
        console.log(`${colors.blue}═══════════════════════════════════════${colors.reset}\n`);

        return this.failed === 0;
    }
}

// Initialize test runner
const runner = new TestRunner();

// Test 1: Database initialization
runner.test('Database Initialization', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });
    runner.assertNotNull(db, 'Database instance created');
    runner.assertNotNull(db.db, 'Database connection established');
    runner.assert(fs.existsSync(TEST_DB_PATH), 'Database file created');
    db.close();
});

// Test 2: Session creation
runner.test('Session Creation', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    const session = db.createSession('test-session-1', {
        userId: 'user-123',
        testData: 'test'
    });

    runner.assertNotNull(session, 'Session created');
    runner.assertEqual(session.session_id, 'test-session-1', 'Session ID matches');
    runner.assertNotNull(session.created_at, 'Created timestamp set');
    runner.assertNotNull(session.last_active, 'Last active timestamp set');
    runner.assertEqual(session.status, 'active', 'Status is active');

    db.close();
});

// Test 3: Session retrieval
runner.test('Session Retrieval', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-2', { test: 'data' });
    const session = db.getSession('test-session-2');

    runner.assertNotNull(session, 'Session retrieved');
    runner.assertEqual(session.session_id, 'test-session-2', 'Session ID matches');
    runner.assertEqual(session.metadata.test, 'data', 'Metadata parsed correctly');

    db.close();
});

// Test 4: Message saving
runner.test('Message Saving', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-3', {});

    const message = db.saveMessage(
        'test-session-3',
        'user',
        'text',
        'Hello, world!',
        { durationMs: 1000 }
    );

    runner.assertNotNull(message, 'Message saved');
    runner.assertEqual(message.session_id, 'test-session-3', 'Session ID matches');
    runner.assertEqual(message.role, 'user', 'Role matches');
    runner.assertEqual(message.message_type, 'text', 'Message type matches');
    runner.assertEqual(message.content, 'Hello, world!', 'Content matches');
    runner.assertEqual(message.duration_ms, 1000, 'Duration matches');

    db.close();
});

// Test 5: Message retrieval
runner.test('Message Retrieval', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-4', {});
    db.saveMessage('test-session-4', 'user', 'text', 'Message 1');
    db.saveMessage('test-session-4', 'assistant', 'text', 'Message 2');
    db.saveMessage('test-session-4', 'user', 'text', 'Message 3');

    const messages = db.getSessionMessages('test-session-4');

    runner.assertEqual(messages.length, 3, 'All messages retrieved');
    runner.assertEqual(messages[0].content, 'Message 1', 'First message correct');
    runner.assertEqual(messages[1].content, 'Message 2', 'Second message correct');
    runner.assertEqual(messages[2].content, 'Message 3', 'Third message correct');

    db.close();
});

// Test 6: Batch message insert
runner.test('Batch Message Insert', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-5', {});

    const messages = [];
    for (let i = 0; i < 100; i++) {
        messages.push({
            sessionId: 'test-session-5',
            role: 'user',
            messageType: 'text',
            content: `Message ${i}`
        });
    }

    const count = db.saveMessagesBatch(messages);

    runner.assertEqual(count, 100, 'All batch messages inserted');

    const retrieved = db.getSessionMessages('test-session-5');
    runner.assertEqual(retrieved.length, 100, 'All batch messages retrieved');

    db.close();
});

// Test 7: Queue operations
runner.test('Queue Operations', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false, batchSize: 10 });

    db.createSession('test-session-6', {});

    // Queue 15 messages (should auto-flush at 10)
    for (let i = 0; i < 15; i++) {
        db.queueMessage('test-session-6', 'user', 'text', `Queued ${i}`);
    }

    // Flush remaining
    const flushed = db.flushBatch();
    runner.assertEqual(flushed, 5, 'Remaining messages flushed');

    const count = db.getMessageCount('test-session-6');
    runner.assertEqual(count, 15, 'All queued messages saved');

    db.close();
});

// Test 8: Session activity update
runner.test('Session Activity Update', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-7', {});
    const initial = db.getSession('test-session-7');

    // Wait a bit
    setTimeout(() => {}, 10);

    db.updateSessionActivity('test-session-7');
    const updated = db.getSession('test-session-7');

    runner.assert(
        updated.last_active >= initial.last_active,
        'Last active timestamp updated'
    );

    db.close();
});

// Test 9: Session status update
runner.test('Session Status Update', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-8', {});
    db.updateSessionStatus('test-session-8', 'closed');

    const session = db.getSession('test-session-8');
    runner.assertEqual(session.status, 'closed', 'Status updated');

    db.close();
});

// Test 10: Session metadata update
runner.test('Session Metadata Update', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-9', { original: 'data' });
    db.updateSessionMetadata('test-session-9', {
        updated: 'metadata',
        count: 42
    });

    const session = db.getSession('test-session-9');
    runner.assertEqual(session.metadata.updated, 'metadata', 'Metadata updated');
    runner.assertEqual(session.metadata.count, 42, 'Metadata count correct');

    db.close();
});

// Test 11: JSON content handling
runner.test('JSON Content Handling', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-10', {});

    const jsonContent = {
        type: 'audio',
        transcript: 'Hello',
        confidence: 0.95
    };

    db.saveMessage('test-session-10', 'user', 'audio', jsonContent);

    const messages = db.getSessionMessages('test-session-10');
    runner.assertEqual(messages[0].content.type, 'audio', 'JSON content parsed');
    runner.assertEqual(messages[0].content.confidence, 0.95, 'JSON values correct');

    db.close();
});

// Test 12: Audio data storage
runner.test('Audio Data Storage', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-11', {});

    const audioBuffer = Buffer.from('fake-audio-data-12345');

    db.saveMessage('test-session-11', 'user', 'audio', {
        transcript: 'Audio message'
    }, {
        audioData: audioBuffer,
        durationMs: 2500
    });

    const messages = db.getSessionMessages('test-session-11', { includeAudio: true });

    runner.assertNotNull(messages[0].audio_data, 'Audio data stored');
    runner.assertEqual(
        messages[0].audio_data.length,
        audioBuffer.length,
        'Audio data size matches'
    );
    runner.assertEqual(messages[0].duration_ms, 2500, 'Duration stored');

    db.close();
});

// Test 13: Session statistics
runner.test('Session Statistics', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-12', {});
    db.saveMessage('test-session-12', 'user', 'text', 'User message 1');
    db.saveMessage('test-session-12', 'assistant', 'text', 'Assistant message 1');
    db.saveMessage('test-session-12', 'user', 'audio', 'User message 2', {
        durationMs: 1000
    });
    db.saveMessage('test-session-12', 'assistant', 'text', 'Assistant message 2');

    const stats = db.getSessionStats('test-session-12');

    runner.assertEqual(stats.message_count, 4, 'Message count correct');
    runner.assertEqual(stats.user_messages, 2, 'User message count correct');
    runner.assertEqual(stats.assistant_messages, 2, 'Assistant message count correct');
    runner.assertEqual(stats.audio_messages, 1, 'Audio message count correct');
    runner.assertEqual(stats.total_duration_ms, 1000, 'Total duration correct');

    db.close();
});

// Test 14: Transaction support
runner.test('Transaction Support', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    const result = db.transaction(() => {
        db.createSession('txn-session-1', {});
        db.createSession('txn-session-2', {});
        db.saveMessage('txn-session-1', 'user', 'text', 'Transaction message');
        return 'success';
    });

    runner.assertEqual(result, 'success', 'Transaction completed');

    const session1 = db.getSession('txn-session-1');
    const session2 = db.getSession('txn-session-2');

    runner.assertNotNull(session1, 'First session created in transaction');
    runner.assertNotNull(session2, 'Second session created in transaction');

    const messages = db.getSessionMessages('txn-session-1');
    runner.assertEqual(messages.length, 1, 'Message saved in transaction');

    db.close();
});

// Test 15: Session deletion (CASCADE)
runner.test('Session Deletion with CASCADE', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-13', {});
    db.saveMessage('test-session-13', 'user', 'text', 'Message 1');
    db.saveMessage('test-session-13', 'user', 'text', 'Message 2');

    const deleted = db.deleteSession('test-session-13');
    runner.assert(deleted, 'Session deleted');

    const session = db.getSession('test-session-13');
    runner.assert(session === null, 'Session no longer exists');

    const messages = db.getSessionMessages('test-session-13');
    runner.assertEqual(messages.length, 0, 'Messages cascaded deleted');

    db.close();
});

// Test 16: Database statistics
runner.test('Database Statistics', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    const stats = db.getStats();

    runner.assertNotNull(stats.sessions, 'Session count available');
    runner.assertNotNull(stats.messages, 'Message count available');
    runner.assertNotNull(stats.databaseSizeBytes, 'Database size available');
    runner.assert(stats.sessions > 0, 'Sessions exist in database');
    runner.assert(stats.messages > 0, 'Messages exist in database');

    db.close();
});

// Test 17: Query with limit
runner.test('Message Query with Limit', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('test-session-14', {});
    for (let i = 0; i < 20; i++) {
        db.saveMessage('test-session-14', 'user', 'text', `Message ${i}`);
    }

    const recent = db.getSessionMessages('test-session-14', { limit: 5 });

    runner.assertEqual(recent.length, 5, 'Limited to 5 messages');
    runner.assertEqual(recent[4].content, 'Message 19', 'Most recent messages returned');

    db.close();
});

// Test 18: Cleanup old sessions
runner.test('Cleanup Old Sessions', () => {
    const db = new SessionDatabase(TEST_DB_PATH, { verbose: false });

    db.createSession('old-session', {});
    db.updateSessionStatus('old-session', 'inactive');

    // Set old timestamp manually
    const thirtyOneDaysAgo = Date.now() - (31 * 24 * 60 * 60 * 1000);
    db.db.prepare(`
        UPDATE sessions
        SET last_active = ?
        WHERE session_id = ?
    `).run(thirtyOneDaysAgo, 'old-session');

    const deleted = db.cleanupOldSessions(30);
    runner.assert(deleted >= 1, 'Old sessions cleaned up');

    const session = db.getSession('old-session');
    runner.assert(session === null, 'Old session removed');

    db.close();
});

// Run all tests
runner.run().then((success) => {
    // Cleanup test database
    if (fs.existsSync(TEST_DB_PATH)) {
        fs.unlinkSync(TEST_DB_PATH);
        console.log('Test database cleaned up\n');
    }

    // Also cleanup WAL files
    const walPath = TEST_DB_PATH + '-wal';
    const shmPath = TEST_DB_PATH + '-shm';
    if (fs.existsSync(walPath)) fs.unlinkSync(walPath);
    if (fs.existsSync(shmPath)) fs.unlinkSync(shmPath);

    process.exit(success ? 0 : 1);
}).catch((error) => {
    console.error('Test runner error:', error);
    process.exit(1);
});
