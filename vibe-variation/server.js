const WebSocket = require('ws');
const http = require('http');
const url = require('url');
const path = require('path');
require('dotenv').config();

// Import database
const { getDatabase } = require('./database/db');

// Configuration
const PORT = process.env.PORT || 8080;
const HOST = process.env.HOST || 'localhost';
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_REALTIME_URL = process.env.OPENAI_REALTIME_URL || 'wss://api.openai.com/v1/realtime';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-realtime-preview-2024-12-17';

// Validate required configuration
if (!OPENAI_API_KEY) {
  console.error('ERROR: OPENAI_API_KEY is required. Please set it in your .env file.');
  process.exit(1);
}

// Logger utility
const Logger = {
  info: (message, meta = {}) => {
    console.log(`[INFO] ${new Date().toISOString()} - ${message}`,
      Object.keys(meta).length > 0 ? JSON.stringify(meta) : '');
  },
  error: (message, meta = {}) => {
    console.error(`[ERROR] ${new Date().toISOString()} - ${message}`,
      Object.keys(meta).length > 0 ? JSON.stringify(meta) : '');
  },
  warn: (message, meta = {}) => {
    console.warn(`[WARN] ${new Date().toISOString()} - ${message}`,
      Object.keys(meta).length > 0 ? JSON.stringify(meta) : '');
  },
  debug: (message, meta = {}) => {
    if (process.env.LOG_LEVEL === 'debug') {
      console.debug(`[DEBUG] ${new Date().toISOString()} - ${message}`,
        Object.keys(meta).length > 0 ? JSON.stringify(meta) : '');
    }
  }
};

// Session Manager - wraps database operations
class SessionManager {
  constructor() {
    // Initialize database connection
    const dbPath = path.join(__dirname, 'data', 'sessions.db');
    this.db = getDatabase(dbPath);
    Logger.info('Database initialized', { path: dbPath });
  }

  async getSession(sessionId) {
    return this.db.getSession(sessionId);
  }

  async createSession(sessionId, metadata = {}) {
    return this.db.createSession(sessionId, metadata);
  }

  async updateSession(sessionId, data) {
    return this.db.updateSessionActivity(sessionId);
  }

  async saveMessage(sessionId, role, messageType, content, audioDuration = null) {
    return this.db.saveMessage(sessionId, role, messageType, content, {
      durationMs: audioDuration
    });
  }

  async getSessionMessages(sessionId) {
    return this.db.getSessionMessages(sessionId);
  }

  async deleteSession(sessionId) {
    return this.db.deleteSession(sessionId);
  }

  shutdown() {
    this.db.close();
  }
}

// Connection Manager - handles WebSocket connections and proxying
class ConnectionManager {
  constructor(sessionManager) {
    this.sessionManager = sessionManager;
    this.connections = new Map(); // Map of sessionId -> { clientWs, openaiWs }
  }

  async handleConnection(clientWs, sessionId, request) {
    try {
      Logger.info('New client connection', { sessionId, ip: request.socket.remoteAddress });

      // Validate session
      let session = await this.sessionManager.getSession(sessionId);
      if (!session) {
        Logger.info('Creating new session', { sessionId });
        session = await this.sessionManager.createSession(sessionId, {
          ipAddress: request.socket.remoteAddress,
          userAgent: request.headers['user-agent']
        });
      }

      // Check if there's already an active connection for this session
      if (this.connections.has(sessionId)) {
        Logger.warn('Duplicate connection attempt, closing existing connection', { sessionId });
        await this.closeConnection(sessionId);
      }

      // Connect to OpenAI Realtime API
      const openaiWs = await this.connectToOpenAI(sessionId);

      // Load and restore previous conversation if session exists
      if (session && session.id) {
        await this.restoreConversation(openaiWs, sessionId);
      }

      // Store connection pair
      this.connections.set(sessionId, {
        clientWs,
        openaiWs,
        sessionId,
        connectedAt: new Date()
      });

      // Setup bidirectional message proxying
      this.setupMessageProxying(clientWs, openaiWs, sessionId);

      // Setup connection lifecycle handlers
      this.setupLifecycleHandlers(clientWs, openaiWs, sessionId);

      Logger.info('Connection established', { sessionId });

    } catch (error) {
      Logger.error('Failed to handle connection', { sessionId, error: error.message });
      clientWs.close(1011, `Connection failed: ${error.message}`);
    }
  }

  async connectToOpenAI(sessionId) {
    return new Promise((resolve, reject) => {
      try {
        // Construct OpenAI WebSocket URL with model parameter
        const openaiUrl = `${OPENAI_REALTIME_URL}?model=${encodeURIComponent(OPENAI_MODEL)}`;

        Logger.debug('Connecting to OpenAI', { sessionId, url: openaiUrl });

        const openaiWs = new WebSocket(openaiUrl, {
          headers: {
            'Authorization': `Bearer ${OPENAI_API_KEY}`,
            'OpenAI-Beta': 'realtime=v1'
          }
        });

        const connectionTimeout = setTimeout(() => {
          openaiWs.close();
          reject(new Error('OpenAI connection timeout'));
        }, 10000); // 10 second timeout

        openaiWs.on('open', () => {
          clearTimeout(connectionTimeout);
          Logger.info('Connected to OpenAI Realtime API', { sessionId });
          resolve(openaiWs);
        });

        openaiWs.on('error', (error) => {
          clearTimeout(connectionTimeout);
          Logger.error('OpenAI WebSocket error', { sessionId, error: error.message });
          reject(error);
        });

      } catch (error) {
        reject(error);
      }
    });
  }

  async restoreConversation(openaiWs, sessionId) {
    try {
      // Load previous messages from database
      const messages = await this.sessionManager.getSessionMessages(sessionId);

      if (!messages || messages.length === 0) {
        Logger.info('No previous messages to restore', { sessionId });
        return;
      }

      Logger.info('Restoring conversation', { sessionId, messageCount: messages.length });

      // Build conversation summary by reconstructing messages
      const conversationParts = [];
      const assistantTranscripts = new Map(); // response_id -> text

      messages.forEach(msg => {
        // Handle user text messages (stored as plain strings)
        if (msg.role === 'user' && msg.message_type === 'text' && typeof msg.content === 'string') {
          conversationParts.push({
            timestamp: msg.timestamp,
            role: 'User',
            text: msg.content
          });
        }

        // Collect assistant audio transcript deltas
        if (msg.content && typeof msg.content === 'object' &&
            msg.content.type === 'response.audio_transcript.delta' &&
            msg.content.response_id) {
          const responseId = msg.content.response_id;
          const currentText = assistantTranscripts.get(responseId) || { timestamp: msg.timestamp, text: '' };
          currentText.text += msg.content.delta || '';
          assistantTranscripts.set(responseId, currentText);
        }
      });

      // Add completed assistant responses
      assistantTranscripts.forEach(transcript => {
        conversationParts.push({
          timestamp: transcript.timestamp,
          role: 'Assistant',
          text: transcript.text
        });
      });

      // Sort by timestamp and format
      const conversationSummary = conversationParts
        .sort((a, b) => a.timestamp - b.timestamp)
        .slice(-20) // Last 20 messages
        .filter(part => part.text.trim().length > 0)
        .map(part => `${part.role}: ${part.text.trim()}`)
        .join('\n');

      if (!conversationSummary) {
        Logger.info('No meaningful conversation history to restore', { sessionId });
        return;
      }

      // Send a system message with conversation context
      // Wait a bit for client to configure session first
      setTimeout(() => {
        if (openaiWs.readyState === WebSocket.OPEN) {
          const contextMessage = {
            type: 'conversation.item.create',
            item: {
              type: 'message',
              role: 'system',
              content: [
                {
                  type: 'input_text',
                  text: `Previous conversation context:\n${conversationSummary}\n\nContinue the conversation naturally with this context.`
                }
              ]
            }
          };

          openaiWs.send(JSON.stringify(contextMessage));
          Logger.info('Conversation context sent to OpenAI', { sessionId, summaryLength: conversationSummary.length });
        }
      }, 1000); // Wait 1 second for client to configure session

    } catch (error) {
      Logger.error('Failed to restore conversation', { sessionId, error: error.message });
      // Don't throw - allow connection to continue even if restore fails
    }
  }

  setupMessageProxying(clientWs, openaiWs, sessionId) {
    // Client -> OpenAI
    clientWs.on('message', (data, isBinary) => {
      try {
        if (openaiWs.readyState === WebSocket.OPEN) {
          openaiWs.send(data, { binary: isBinary });

          // Log and persist message
          if (!isBinary) {
            try {
              const message = JSON.parse(data.toString());
              Logger.debug('Client -> OpenAI', {
                sessionId,
                type: message.type,
                eventId: message.event_id
              });

              // Save message to database (async, non-blocking)
              this.sessionManager.saveMessage(
                sessionId,
                'user',
                message.type || 'unknown',
                message
              ).catch(err => Logger.error('Failed to save client message', { sessionId, error: err.message }));

            } catch (e) {
              Logger.debug('Client -> OpenAI (non-JSON)', { sessionId });
            }
          }
        } else {
          Logger.warn('Cannot send to OpenAI, connection not open', {
            sessionId,
            state: openaiWs.readyState
          });
        }
      } catch (error) {
        Logger.error('Error proxying client message to OpenAI', {
          sessionId,
          error: error.message
        });
      }
    });

    // OpenAI -> Client
    openaiWs.on('message', (data, isBinary) => {
      try {
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.send(data, { binary: isBinary });

          // Log and persist message
          if (!isBinary) {
            try {
              const message = JSON.parse(data.toString());
              Logger.debug('OpenAI -> Client', {
                sessionId,
                type: message.type,
                eventId: message.event_id
              });

              // Save message to database (async, non-blocking)
              this.sessionManager.saveMessage(
                sessionId,
                'assistant',
                message.type || 'unknown',
                message
              ).catch(err => Logger.error('Failed to save assistant message', { sessionId, error: err.message }));

            } catch (e) {
              Logger.debug('OpenAI -> Client (non-JSON)', { sessionId });
            }
          }
        } else {
          Logger.warn('Cannot send to client, connection not open', {
            sessionId,
            state: clientWs.readyState
          });
        }
      } catch (error) {
        Logger.error('Error proxying OpenAI message to client', {
          sessionId,
          error: error.message
        });
      }
    });
  }

  setupLifecycleHandlers(clientWs, openaiWs, sessionId) {
    // Client connection closed
    clientWs.on('close', (code, reason) => {
      Logger.info('Client disconnected', {
        sessionId,
        code,
        reason: reason.toString()
      });
      this.closeConnection(sessionId);
    });

    // Client connection error
    clientWs.on('error', (error) => {
      Logger.error('Client WebSocket error', {
        sessionId,
        error: error.message
      });
      this.closeConnection(sessionId);
    });

    // OpenAI connection closed
    openaiWs.on('close', (code, reason) => {
      Logger.info('OpenAI disconnected', {
        sessionId,
        code,
        reason: reason.toString()
      });
      this.closeConnection(sessionId);
    });

    // OpenAI connection error
    openaiWs.on('error', (error) => {
      Logger.error('OpenAI WebSocket error', {
        sessionId,
        error: error.message
      });
      this.closeConnection(sessionId);
    });
  }

  async closeConnection(sessionId) {
    const connection = this.connections.get(sessionId);
    if (!connection) {
      return;
    }

    try {
      // Close client connection
      if (connection.clientWs && connection.clientWs.readyState === WebSocket.OPEN) {
        connection.clientWs.close(1000, 'Connection closed');
      }

      // Close OpenAI connection
      if (connection.openaiWs && connection.openaiWs.readyState === WebSocket.OPEN) {
        connection.openaiWs.close(1000, 'Connection closed');
      }

      // Update session
      await this.sessionManager.updateSession(sessionId, {
        disconnectedAt: new Date()
      });

      // Remove from connections map
      this.connections.delete(sessionId);

      Logger.info('Connection closed and cleaned up', { sessionId });

    } catch (error) {
      Logger.error('Error closing connection', { sessionId, error: error.message });
    }
  }

  getActiveConnectionCount() {
    return this.connections.size;
  }

  getAllConnections() {
    return Array.from(this.connections.keys());
  }
}

// Server initialization
async function startServer() {
  try {
    // Initialize session manager
    const sessionManager = new SessionManager();

    // Initialize connection manager
    const connectionManager = new ConnectionManager(sessionManager);

    // Create HTTP server for health checks
    const server = http.createServer((req, res) => {
      if (req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'healthy',
          activeConnections: connectionManager.getActiveConnectionCount(),
          uptime: process.uptime(),
          timestamp: new Date().toISOString()
        }));
      } else if (req.url === '/') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('OpenAI Realtime API Proxy Server\n\nConnect via WebSocket with ?sessionId=<your-session-id>');
      } else {
        res.writeHead(404);
        res.end('Not found');
      }
    });

    // Create WebSocket server
    const wss = new WebSocket.Server({ server });

    // Handle new WebSocket connections
    wss.on('connection', async (ws, request) => {
      try {
        // Parse URL and extract sessionId
        const { query } = url.parse(request.url, true);
        const sessionId = query.sessionId;

        // Validate sessionId
        if (!sessionId) {
          Logger.warn('Connection rejected: missing sessionId', {
            ip: request.socket.remoteAddress
          });
          ws.close(1008, 'sessionId query parameter is required');
          return;
        }

        // Validate sessionId format (alphanumeric, hyphens, underscores, 1-100 chars)
        if (!/^[a-zA-Z0-9_-]{1,100}$/.test(sessionId)) {
          Logger.warn('Connection rejected: invalid sessionId format', {
            sessionId,
            ip: request.socket.remoteAddress
          });
          ws.close(1008, 'Invalid sessionId format');
          return;
        }

        // Handle the connection
        await connectionManager.handleConnection(ws, sessionId, request);

      } catch (error) {
        Logger.error('Error handling WebSocket connection', { error: error.message });
        ws.close(1011, 'Internal server error');
      }
    });

    // Handle WebSocket server errors
    wss.on('error', (error) => {
      Logger.error('WebSocket server error', { error: error.message });
    });

    // Start HTTP server
    server.listen(PORT, HOST, () => {
      Logger.info('Server started', {
        host: HOST,
        port: PORT,
        openaiModel: OPENAI_MODEL
      });
      Logger.info('WebSocket endpoint: ws://' + HOST + ':' + PORT + '?sessionId=<your-session-id>');
      Logger.info('Health check endpoint: http://' + HOST + ':' + PORT + '/health');
    });

    // Graceful shutdown
    const shutdown = () => {
      Logger.info('Shutdown signal received, closing server...');
      server.close(() => {
        Logger.info('HTTP server closed');
        sessionManager.shutdown();
        Logger.info('Database closed');
        process.exit(0);
      });
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);

  } catch (error) {
    Logger.error('Failed to start server', { error: error.message });
    process.exit(1);
  }
}

// Start the server
startServer();
