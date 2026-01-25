/**
 * Integration Example: WebSocket Server with Database Persistence
 *
 * Shows how to integrate the session database with a WebSocket server
 * for realtime audio session management
 */

const { getDatabase } = require('./db');

// Initialize database with optimized settings for realtime usage
const db = getDatabase('./data/sessions.db', {
    batchSize: 50,  // Auto-flush every 50 messages (good for realtime)
    timeout: 5000
});

/**
 * Example WebSocket connection handler
 */
function handleWebSocketConnection(ws, sessionId, metadata) {
    console.log(`New connection: ${sessionId}`);

    // Create or resume session
    let session = db.getSession(sessionId);

    if (!session) {
        // New session
        session = db.createSession(sessionId, {
            ...metadata,
            connectedAt: Date.now(),
            clientIp: metadata.clientIp,
            userAgent: metadata.userAgent
        });
        console.log(`Created new session: ${sessionId}`);
    } else {
        // Resume existing session
        db.updateSessionActivity(sessionId);
        db.updateSessionStatus(sessionId, 'active');

        // Optionally send conversation history to client
        const messages = db.getSessionMessages(sessionId, { limit: 50 });
        ws.send(JSON.stringify({
            type: 'history',
            messages: messages
        }));
        console.log(`Resumed session: ${sessionId}`);
    }

    // Handle incoming messages
    ws.on('message', (data) => {
        try {
            const message = JSON.parse(data);
            handleIncomingMessage(sessionId, message);
        } catch (error) {
            console.error('Error processing message:', error);
        }
    });

    // Handle disconnection
    ws.on('close', () => {
        handleDisconnection(sessionId);
    });

    // Handle errors
    ws.on('error', (error) => {
        console.error(`WebSocket error for session ${sessionId}:`, error);
        handleError(sessionId, error);
    });
}

/**
 * Handle incoming messages from client
 */
function handleIncomingMessage(sessionId, message) {
    switch (message.type) {
        case 'audio':
            handleAudioMessage(sessionId, message);
            break;

        case 'text':
            handleTextMessage(sessionId, message);
            break;

        case 'function_call':
            handleFunctionCall(sessionId, message);
            break;

        default:
            console.warn(`Unknown message type: ${message.type}`);
    }
}

/**
 * Handle audio message with high-throughput queuing
 */
function handleAudioMessage(sessionId, message) {
    // Queue audio message (auto-batched for performance)
    db.queueMessage(
        sessionId,
        'user',
        'audio',
        {
            transcript: message.transcript,
            format: message.format || 'pcm16',
            sampleRate: message.sampleRate || 24000,
            confidence: message.confidence
        },
        {
            audioData: message.audioData ? Buffer.from(message.audioData) : null,
            durationMs: message.durationMs,
            metadata: {
                timestamp: message.timestamp,
                language: message.language || 'en-US'
            }
        }
    );

    console.log(`Queued audio message for session ${sessionId}`);
}

/**
 * Handle text message
 */
function handleTextMessage(sessionId, message) {
    // Save text message immediately (or queue if high volume)
    db.saveMessage(
        sessionId,
        message.role || 'user',
        'text',
        message.content,
        {
            metadata: {
                timestamp: message.timestamp || Date.now()
            }
        }
    );

    console.log(`Saved text message for session ${sessionId}`);
}

/**
 * Handle function call message
 */
function handleFunctionCall(sessionId, message) {
    db.saveMessage(
        sessionId,
        'system',
        'function_call',
        {
            functionName: message.functionName,
            arguments: message.arguments,
            result: message.result
        },
        {
            durationMs: message.executionTime,
            metadata: {
                timestamp: message.timestamp || Date.now()
            }
        }
    );

    console.log(`Saved function call for session ${sessionId}`);
}

/**
 * Handle disconnection
 */
function handleDisconnection(sessionId) {
    console.log(`Disconnection: ${sessionId}`);

    // Flush any pending queued messages
    const flushed = db.flushBatch();
    if (flushed > 0) {
        console.log(`Flushed ${flushed} pending messages for session ${sessionId}`);
    }

    // Update session status
    db.updateSessionStatus(sessionId, 'inactive');

    // Update session metadata with final stats
    const messageCount = db.getMessageCount(sessionId);
    const stats = db.getSessionStats(sessionId);

    db.updateSessionMetadata(sessionId, {
        disconnectedAt: Date.now(),
        totalMessages: messageCount,
        totalDurationMs: stats.total_duration_ms || 0,
        audioMessages: stats.audio_messages || 0
    });

    console.log(`Session ${sessionId} closed. Total messages: ${messageCount}`);
}

/**
 * Handle errors
 */
function handleError(sessionId, error) {
    // Log error to database
    db.saveMessage(
        sessionId,
        'system',
        'error',
        {
            error: error.message,
            stack: error.stack,
            timestamp: Date.now()
        }
    );

    // Update session with error state
    db.updateSessionMetadata(sessionId, {
        lastError: error.message,
        errorTimestamp: Date.now()
    });
}

/**
 * Periodic maintenance tasks
 */
function scheduleMaintenance() {
    // Cleanup old sessions daily
    setInterval(() => {
        console.log('Running daily cleanup...');
        const deleted = db.cleanupOldSessions(30);
        console.log(`Cleaned up ${deleted} old sessions`);
    }, 24 * 60 * 60 * 1000); // Daily

    // Optimize database weekly
    setInterval(() => {
        console.log('Running weekly optimization...');
        db.optimize();
        console.log('Database optimized');
    }, 7 * 24 * 60 * 60 * 1000); // Weekly

    // Log stats hourly
    setInterval(() => {
        const stats = db.getStats();
        console.log('Database stats:', {
            sessions: stats.sessions,
            messages: stats.messages,
            sizeMB: stats.databaseSizeMB
        });
    }, 60 * 60 * 1000); // Hourly
}

/**
 * Graceful shutdown
 */
function setupGracefulShutdown() {
    const shutdown = () => {
        console.log('Shutting down...');

        // Flush any pending messages
        const flushed = db.flushBatch();
        console.log(`Flushed ${flushed} pending messages`);

        // Close database
        db.close();

        console.log('Shutdown complete');
        process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}

/**
 * API Endpoints for session management
 */
const sessionAPI = {
    /**
     * Get session details
     */
    getSession: (sessionId) => {
        const session = db.getSession(sessionId);
        if (!session) {
            return { error: 'Session not found' };
        }

        const stats = db.getSessionStats(sessionId);
        return {
            ...session,
            stats: stats
        };
    },

    /**
     * Get session messages
     */
    getMessages: (sessionId, options = {}) => {
        const messages = db.getSessionMessages(sessionId, options);
        return messages;
    },

    /**
     * Get recent sessions
     */
    getRecentSessions: (limit = 10) => {
        return db.query(`
            SELECT * FROM session_stats
            ORDER BY last_active DESC
            LIMIT ?
        `, [limit]);
    },

    /**
     * Search sessions by metadata
     */
    searchSessions: (userId) => {
        return db.query(`
            SELECT * FROM sessions
            WHERE metadata LIKE ?
            ORDER BY last_active DESC
        `, [`%"userId":"${userId}"%`]);
    },

    /**
     * Get analytics
     */
    getAnalytics: () => {
        const dbStats = db.getStats();

        const activeSessionCount = db.query(`
            SELECT COUNT(*) as count FROM sessions WHERE status = 'active'
        `)[0].count;

        const todayMessages = db.query(`
            SELECT COUNT(*) as count FROM messages
            WHERE timestamp > ?
        `, [Date.now() - 24 * 60 * 60 * 1000])[0].count;

        return {
            totalSessions: dbStats.sessions,
            totalMessages: dbStats.messages,
            activeSessions: activeSessionCount,
            todayMessages: todayMessages,
            databaseSize: dbStats.databaseSizeMB
        };
    }
};

/**
 * Example usage
 */
if (require.main === module) {
    console.log('Session Database Integration Example\n');

    // Setup maintenance and shutdown
    scheduleMaintenance();
    setupGracefulShutdown();

    // Simulate a session
    const testSessionId = 'test-session-' + Date.now();

    console.log('Simulating WebSocket connection...\n');

    // Simulate connection
    const ws = {
        send: (data) => console.log('Sent to client:', data),
        on: () => {}
    };

    handleWebSocketConnection(ws, testSessionId, {
        userId: 'user-123',
        clientIp: '192.168.1.1',
        userAgent: 'Mozilla/5.0'
    });

    // Simulate some messages
    handleTextMessage(testSessionId, {
        role: 'user',
        content: 'Hello, how are you?'
    });

    handleAudioMessage(testSessionId, {
        transcript: 'This is an audio message',
        format: 'pcm16',
        sampleRate: 24000,
        durationMs: 2500,
        confidence: 0.95
    });

    handleTextMessage(testSessionId, {
        role: 'assistant',
        content: 'I am doing well, thank you!'
    });

    // Simulate disconnection after a delay
    setTimeout(() => {
        handleDisconnection(testSessionId);

        // Show session details
        console.log('\nSession Details:');
        console.log(sessionAPI.getSession(testSessionId));

        // Show analytics
        console.log('\nAnalytics:');
        console.log(sessionAPI.getAnalytics());

        // Cleanup and exit
        db.close();
    }, 1000);
}

module.exports = {
    handleWebSocketConnection,
    handleIncomingMessage,
    handleDisconnection,
    sessionAPI,
    scheduleMaintenance,
    setupGracefulShutdown
};
