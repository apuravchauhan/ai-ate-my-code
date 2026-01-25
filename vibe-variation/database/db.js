/**
 * Database Persistence Layer for Session Management
 *
 * Production-ready SQLite database operations using better-sqlite3
 * Optimized for high-throughput realtime audio session handling
 *
 * Features:
 * - Synchronous operations for predictable performance
 * - Connection pooling and reuse
 * - Prepared statement caching
 * - Batch operations for high-throughput writes
 * - Transaction support for data integrity
 * - Comprehensive error handling
 */

const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

class SessionDatabase {
    constructor(dbPath = null, options = {}) {
        // Use provided path or default to './data/sessions.db'
        this.dbPath = dbPath || path.join(process.cwd(), 'data', 'sessions.db');

        // Ensure data directory exists
        const dbDir = path.dirname(this.dbPath);
        if (!fs.existsSync(dbDir)) {
            fs.mkdirSync(dbDir, { recursive: true });
        }

        // Database configuration options
        const dbOptions = {
            fileMustExist: false,
            timeout: options.timeout || 5000,  // 5 second timeout
            readonly: options.readonly || false
        };

        // Only add verbose if explicitly provided as a function
        if (options.verbose && typeof options.verbose === 'function') {
            dbOptions.verbose = options.verbose;
        }

        this.options = dbOptions;

        // Initialize database connection
        this.db = null;
        this.statements = {};  // Prepared statement cache
        this.batchQueue = [];  // Queue for batch operations
        this.batchSize = options.batchSize || 100;
        this.batchTimeout = null;

        this._initialize();
    }

    /**
     * Initialize database connection and schema
     * @private
     */
    _initialize() {
        try {
            // Open database connection
            this.db = new Database(this.dbPath, this.options);

            // Apply schema
            this._applySchema();

            // Prepare commonly used statements for better performance
            this._prepareStatements();

            console.log(`Database initialized at: ${this.dbPath}`);
        } catch (error) {
            console.error('Failed to initialize database:', error);
            throw error;
        }
    }

    /**
     * Apply database schema from schema.sql
     * @private
     */
    _applySchema() {
        const schemaPath = path.join(__dirname, 'schema.sql');

        if (!fs.existsSync(schemaPath)) {
            throw new Error(`Schema file not found: ${schemaPath}`);
        }

        const schema = fs.readFileSync(schemaPath, 'utf8');

        // Execute schema (split by semicolon for multiple statements)
        this.db.exec(schema);
    }

    /**
     * Prepare commonly used SQL statements for performance
     * @private
     */
    _prepareStatements() {
        // Session operations
        this.statements.insertSession = this.db.prepare(`
            INSERT INTO sessions (session_id, created_at, last_active, metadata, status)
            VALUES (@sessionId, @createdAt, @lastActive, @metadata, @status)
        `);

        this.statements.getSession = this.db.prepare(`
            SELECT * FROM sessions WHERE session_id = ?
        `);

        this.statements.updateSessionActivity = this.db.prepare(`
            UPDATE sessions
            SET last_active = ?
            WHERE session_id = ?
        `);

        this.statements.updateSessionStatus = this.db.prepare(`
            UPDATE sessions
            SET status = ?, last_active = ?
            WHERE session_id = ?
        `);

        this.statements.updateSessionMetadata = this.db.prepare(`
            UPDATE sessions
            SET metadata = ?, last_active = ?
            WHERE session_id = ?
        `);

        // Message operations
        this.statements.insertMessage = this.db.prepare(`
            INSERT INTO messages (session_id, timestamp, role, message_type, content, audio_data, duration_ms, metadata)
            VALUES (@sessionId, @timestamp, @role, @messageType, @content, @audioData, @durationMs, @metadata)
        `);

        this.statements.getSessionMessages = this.db.prepare(`
            SELECT id, session_id, timestamp, role, message_type, content, duration_ms, metadata
            FROM messages
            WHERE session_id = ?
            ORDER BY timestamp ASC
        `);

        this.statements.getSessionMessagesWithAudio = this.db.prepare(`
            SELECT * FROM messages
            WHERE session_id = ?
            ORDER BY timestamp ASC
        `);

        this.statements.getMessageById = this.db.prepare(`
            SELECT * FROM messages WHERE id = ?
        `);

        this.statements.getRecentMessages = this.db.prepare(`
            SELECT id, session_id, timestamp, role, message_type, content, duration_ms, metadata
            FROM messages
            WHERE session_id = ?
            ORDER BY timestamp DESC
            LIMIT ?
        `);

        // Statistics
        this.statements.getSessionStats = this.db.prepare(`
            SELECT * FROM session_stats WHERE session_id = ?
        `);

        this.statements.countMessages = this.db.prepare(`
            SELECT COUNT(*) as count FROM messages WHERE session_id = ?
        `);
    }

    /**
     * Create a new session
     * @param {string} sessionId - Unique session identifier
     * @param {Object} metadata - Optional metadata object
     * @returns {Object} Created session record
     */
    createSession(sessionId, metadata = {}) {
        try {
            const now = Date.now();

            this.statements.insertSession.run({
                sessionId: sessionId,
                createdAt: now,
                lastActive: now,
                metadata: JSON.stringify(metadata),
                status: 'active'
            });

            return this.getSession(sessionId);
        } catch (error) {
            if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
                throw new Error(`Session already exists: ${sessionId}`);
            }
            throw error;
        }
    }

    /**
     * Retrieve a session by session_id
     * @param {string} sessionId - Session identifier
     * @returns {Object|null} Session record or null if not found
     */
    getSession(sessionId) {
        try {
            const session = this.statements.getSession.get(sessionId);

            if (session && session.metadata) {
                session.metadata = JSON.parse(session.metadata);
            }

            return session || null;
        } catch (error) {
            console.error(`Error retrieving session ${sessionId}:`, error);
            throw error;
        }
    }

    /**
     * Update session's last_active timestamp
     * @param {string} sessionId - Session identifier
     * @returns {boolean} True if updated successfully
     */
    updateSessionActivity(sessionId) {
        try {
            const now = Date.now();
            const info = this.statements.updateSessionActivity.run(now, sessionId);
            return info.changes > 0;
        } catch (error) {
            console.error(`Error updating session activity ${sessionId}:`, error);
            throw error;
        }
    }

    /**
     * Update session status
     * @param {string} sessionId - Session identifier
     * @param {string} status - New status ('active', 'inactive', 'closed')
     * @returns {boolean} True if updated successfully
     */
    updateSessionStatus(sessionId, status) {
        try {
            const now = Date.now();
            const info = this.statements.updateSessionStatus.run(status, now, sessionId);
            return info.changes > 0;
        } catch (error) {
            console.error(`Error updating session status ${sessionId}:`, error);
            throw error;
        }
    }

    /**
     * Update session metadata
     * @param {string} sessionId - Session identifier
     * @param {Object} metadata - Metadata object to store
     * @returns {boolean} True if updated successfully
     */
    updateSessionMetadata(sessionId, metadata) {
        try {
            const now = Date.now();
            const info = this.statements.updateSessionMetadata.run(
                JSON.stringify(metadata),
                now,
                sessionId
            );
            return info.changes > 0;
        } catch (error) {
            console.error(`Error updating session metadata ${sessionId}:`, error);
            throw error;
        }
    }

    /**
     * Save a message to the database
     * @param {string} sessionId - Session identifier
     * @param {string} role - Message role ('user', 'assistant', 'system')
     * @param {string} messageType - Type of message ('text', 'audio', 'function_call', etc.)
     * @param {*} content - Message content (will be JSON stringified if object)
     * @param {Object} options - Additional options (audioData, durationMs, metadata)
     * @returns {Object} Inserted message record
     */
    saveMessage(sessionId, role, messageType, content, options = {}) {
        try {
            // Prepare content
            const contentStr = typeof content === 'string'
                ? content
                : JSON.stringify(content);

            // Prepare metadata
            const metadata = JSON.stringify(options.metadata || {});

            const info = this.statements.insertMessage.run({
                sessionId: sessionId,
                timestamp: options.timestamp || Date.now(),
                role: role,
                messageType: messageType,
                content: contentStr,
                audioData: options.audioData || null,
                durationMs: options.durationMs || null,
                metadata: metadata
            });

            // Return the inserted message
            return this.statements.getMessageById.get(info.lastInsertRowid);
        } catch (error) {
            console.error(`Error saving message for session ${sessionId}:`, error);
            throw error;
        }
    }

    /**
     * Save multiple messages in a single transaction (batch insert)
     * @param {Array} messages - Array of message objects with structure:
     *   {sessionId, role, messageType, content, options}
     * @returns {number} Number of messages inserted
     */
    saveMessagesBatch(messages) {
        const insertMany = this.db.transaction((msgs) => {
            let count = 0;
            for (const msg of msgs) {
                const contentStr = typeof msg.content === 'string'
                    ? msg.content
                    : JSON.stringify(msg.content);

                const opts = msg.options || {};
                const metadata = JSON.stringify(opts.metadata || {});

                this.statements.insertMessage.run({
                    sessionId: msg.sessionId,
                    timestamp: opts.timestamp || Date.now(),
                    role: msg.role,
                    messageType: msg.messageType,
                    content: contentStr,
                    audioData: opts.audioData || null,
                    durationMs: opts.durationMs || null,
                    metadata: metadata
                });
                count++;
            }
            return count;
        });

        return insertMany(messages);
    }

    /**
     * Add message to batch queue for high-throughput scenarios
     * Messages are automatically flushed when batch size is reached
     * @param {string} sessionId - Session identifier
     * @param {string} role - Message role
     * @param {string} messageType - Type of message
     * @param {*} content - Message content
     * @param {Object} options - Additional options
     */
    queueMessage(sessionId, role, messageType, content, options = {}) {
        this.batchQueue.push({
            sessionId,
            role,
            messageType,
            content,
            options
        });

        // Auto-flush if batch size reached
        if (this.batchQueue.length >= this.batchSize) {
            this.flushBatch();
        } else {
            // Set timeout to flush if no new messages arrive
            if (this.batchTimeout) {
                clearTimeout(this.batchTimeout);
            }
            this.batchTimeout = setTimeout(() => this.flushBatch(), 1000);
        }
    }

    /**
     * Flush the batch queue and save all queued messages
     * @returns {number} Number of messages flushed
     */
    flushBatch() {
        if (this.batchQueue.length === 0) {
            return 0;
        }

        try {
            const count = this.saveMessagesBatch(this.batchQueue);
            this.batchQueue = [];

            if (this.batchTimeout) {
                clearTimeout(this.batchTimeout);
                this.batchTimeout = null;
            }

            return count;
        } catch (error) {
            console.error('Error flushing batch:', error);
            throw error;
        }
    }

    /**
     * Retrieve all messages for a session
     * @param {string} sessionId - Session identifier
     * @param {Object} options - Query options (includeAudio, limit)
     * @returns {Array} Array of message records
     */
    getSessionMessages(sessionId, options = {}) {
        try {
            let messages;

            if (options.limit) {
                messages = this.statements.getRecentMessages.all(sessionId, options.limit);
                messages.reverse(); // Return in chronological order
            } else if (options.includeAudio) {
                messages = this.statements.getSessionMessagesWithAudio.all(sessionId);
            } else {
                messages = this.statements.getSessionMessages.all(sessionId);
            }

            // Parse JSON content and metadata
            return messages.map(msg => {
                if (msg.content) {
                    try {
                        msg.content = JSON.parse(msg.content);
                    } catch (e) {
                        // Keep as string if not valid JSON
                    }
                }
                if (msg.metadata) {
                    try {
                        msg.metadata = JSON.parse(msg.metadata);
                    } catch (e) {
                        msg.metadata = {};
                    }
                }
                return msg;
            });
        } catch (error) {
            console.error(`Error retrieving messages for session ${sessionId}:`, error);
            throw error;
        }
    }

    /**
     * Get session statistics
     * @param {string} sessionId - Session identifier
     * @returns {Object|null} Session statistics
     */
    getSessionStats(sessionId) {
        try {
            return this.statements.getSessionStats.get(sessionId);
        } catch (error) {
            console.error(`Error retrieving stats for session ${sessionId}:`, error);
            throw error;
        }
    }

    /**
     * Get count of messages in a session
     * @param {string} sessionId - Session identifier
     * @returns {number} Message count
     */
    getMessageCount(sessionId) {
        try {
            const result = this.statements.countMessages.get(sessionId);
            return result ? result.count : 0;
        } catch (error) {
            console.error(`Error counting messages for session ${sessionId}:`, error);
            throw error;
        }
    }

    /**
     * Delete a session and all its messages (CASCADE)
     * @param {string} sessionId - Session identifier
     * @returns {boolean} True if deleted successfully
     */
    deleteSession(sessionId) {
        try {
            const stmt = this.db.prepare('DELETE FROM sessions WHERE session_id = ?');
            const info = stmt.run(sessionId);
            return info.changes > 0;
        } catch (error) {
            console.error(`Error deleting session ${sessionId}:`, error);
            throw error;
        }
    }

    /**
     * Clean up old inactive sessions
     * @param {number} olderThanDays - Delete sessions older than this many days
     * @returns {number} Number of sessions deleted
     */
    cleanupOldSessions(olderThanDays = 30) {
        try {
            const cutoffTime = Date.now() - (olderThanDays * 24 * 60 * 60 * 1000);
            const stmt = this.db.prepare(`
                DELETE FROM sessions
                WHERE last_active < ? AND status != 'active'
            `);
            const info = stmt.run(cutoffTime);
            return info.changes;
        } catch (error) {
            console.error('Error cleaning up old sessions:', error);
            throw error;
        }
    }

    /**
     * Execute a custom query (use with caution)
     * @param {string} sql - SQL query
     * @param {Array} params - Query parameters
     * @returns {Array} Query results
     */
    query(sql, params = []) {
        try {
            const stmt = this.db.prepare(sql);
            return stmt.all(...params);
        } catch (error) {
            console.error('Error executing query:', error);
            throw error;
        }
    }

    /**
     * Execute a transaction
     * @param {Function} fn - Function to execute in transaction
     * @returns {*} Result of the transaction function
     */
    transaction(fn) {
        const txn = this.db.transaction(fn);
        return txn();
    }

    /**
     * Optimize database (vacuum and analyze)
     * Should be run periodically for maintenance
     */
    optimize() {
        try {
            this.db.pragma('analysis_limit=1000');
            this.db.pragma('optimize');
            console.log('Database optimized successfully');
        } catch (error) {
            console.error('Error optimizing database:', error);
            throw error;
        }
    }

    /**
     * Create a backup of the database
     * @param {string} backupPath - Path for backup file
     */
    backup(backupPath) {
        try {
            this.db.backup(backupPath);
            console.log(`Database backed up to: ${backupPath}`);
        } catch (error) {
            console.error('Error creating backup:', error);
            throw error;
        }
    }

    /**
     * Get database statistics
     * @returns {Object} Database statistics
     */
    getStats() {
        try {
            const sessionCount = this.db.prepare('SELECT COUNT(*) as count FROM sessions').get();
            const messageCount = this.db.prepare('SELECT COUNT(*) as count FROM messages').get();
            const dbSize = fs.statSync(this.dbPath).size;

            return {
                sessions: sessionCount.count,
                messages: messageCount.count,
                databaseSizeBytes: dbSize,
                databaseSizeMB: (dbSize / 1024 / 1024).toFixed(2),
                databasePath: this.dbPath
            };
        } catch (error) {
            console.error('Error retrieving database stats:', error);
            throw error;
        }
    }

    /**
     * Close database connection
     * Flushes any pending batch operations before closing
     */
    close() {
        try {
            // Flush any pending batch operations
            if (this.batchQueue.length > 0) {
                this.flushBatch();
            }

            // Clear batch timeout
            if (this.batchTimeout) {
                clearTimeout(this.batchTimeout);
            }

            // Close database
            if (this.db) {
                this.db.close();
                console.log('Database connection closed');
            }
        } catch (error) {
            console.error('Error closing database:', error);
            throw error;
        }
    }
}

// Singleton instance for shared connection
let dbInstance = null;

/**
 * Get or create the singleton database instance
 * @param {string} dbPath - Optional custom database path
 * @param {Object} options - Optional database options
 * @returns {SessionDatabase} Database instance
 */
function getDatabase(dbPath = null, options = {}) {
    if (!dbInstance) {
        dbInstance = new SessionDatabase(dbPath, options);
    }
    return dbInstance;
}

/**
 * Close the singleton database instance
 */
function closeDatabase() {
    if (dbInstance) {
        dbInstance.close();
        dbInstance = null;
    }
}

// Graceful shutdown handling
process.on('SIGINT', () => {
    console.log('Received SIGINT, closing database...');
    closeDatabase();
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('Received SIGTERM, closing database...');
    closeDatabase();
    process.exit(0);
});

// Export both class and singleton functions
module.exports = {
    SessionDatabase,
    getDatabase,
    closeDatabase
};
