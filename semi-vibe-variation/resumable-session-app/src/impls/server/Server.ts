/**
 * Server.ts
 *
 * Core WebSocket server implementation for handling resumable OpenAI Realtime API sessions.
 * Manages client connections, orchestrates message flow, and handles session lifecycle.
 */

import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { randomUUID } from 'crypto';
import { ServiceFactory } from '../ServiceFactory.js';
import { Orchestrator } from '../orchestrator/Orchestrator.js';
import { ILoggable } from '../../commons/ILoggable.js';
import { Logger } from '../../commons/Logger.js';

// Extend WebSocket type to include isAlive property for ping/pong
interface WebSocketWithAlive extends WebSocket {
  isAlive?: boolean;
}

/**
 * Server class
 *
 * Main WebSocket server that handles client connections and manages
 * orchestrator instances for bidirectional communication with OpenAI Realtime API.
 * Implements connection pooling, keep-alive mechanism, and graceful shutdown.
 */
export class Server implements ILoggable {
  private wss: WebSocketServer | null = null;
  private orchestrators: Map<WebSocket, Orchestrator> = new Map();
  private serviceFactory: ServiceFactory;
  private pingInterval: NodeJS.Timeout | null = null;

  constructor(
    private readonly port: number,
    private readonly apiKey: string,
    dbPath?: string
  ) {
    this.serviceFactory = new ServiceFactory(dbPath);
    Logger.debug(this.getClassName(), 'Server instance created', { port, dbPath });
  }

  getClassName(): string {
    return this.constructor.name;
  }

  /**
   * Start the WebSocket server
   * Runs database migrations, initializes WebSocketServer, and sets up connection handlers
   */
  async start(): Promise<void> {
    Logger.debug(this.getClassName(), 'Starting server');

    try {
      // Run database migrations first
      Logger.debug(this.getClassName(), 'Running database migrations');
      await this.serviceFactory.getMigrator().migrateToLatest();
      Logger.debug(this.getClassName(), 'Database migrations completed');

      this.wss = new WebSocketServer({
        port: this.port,
        // Optimize for high-scale connections
        maxPayload: 100 * 1024 * 1024, // 100MB max payload
        perMessageDeflate: false, // Disable compression to save CPU
        clientTracking: true, // Track clients for cleanup
      });

      Logger.debug(this.getClassName(), 'WebSocketServer created', {
        port: this.port,
        maxPayload: '100MB',
        perMessageDeflate: false
      });

      // Set up connection handler
      this.wss.on('connection', (clientSocket: WebSocket, request: IncomingMessage) => {
        this.onConnection(clientSocket, request);
      });

      // Set up ping/pong for keep-alive (30 second interval to detect dead connections)
      this.setupKeepAlive();

      Logger.debug(this.getClassName(), `Server started successfully on port ${this.port}`);
      console.log(`\n✓ WebSocket server listening on ws://localhost:${this.port}`);
      console.log(`✓ Ready to accept connections\n`);
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to start server', error as Error);
      throw error;
    }
  }

  /**
   * Stop the WebSocket server and cleanup resources
   * Closes all active connections and orchestrators gracefully
   */
  stop(): void {
    Logger.debug(this.getClassName(), 'Stopping server');

    try {
      // Clear ping interval
      if (this.pingInterval) {
        clearInterval(this.pingInterval);
        this.pingInterval = null;
        Logger.debug(this.getClassName(), 'Ping interval cleared');
      }

      // Close all orchestrators
      Logger.debug(this.getClassName(), 'Closing orchestrators', {
        count: this.orchestrators.size
      });

      for (const [clientSocket, orchestrator] of this.orchestrators) {
        try {
          orchestrator.cleanup();
          clientSocket.close();
        } catch (error) {
          Logger.error(this.getClassName(), 'Error closing orchestrator', error as Error);
        }
      }

      // Clear orchestrators map
      this.orchestrators.clear();
      Logger.debug(this.getClassName(), 'Orchestrators cleared');

      // Close WebSocket server
      if (this.wss) {
        this.wss.close(() => {
          Logger.debug(this.getClassName(), 'WebSocket server closed');
        });
        this.wss = null;
      }

      // Cleanup service factory
      this.serviceFactory.cleanup();
      Logger.debug(this.getClassName(), 'Service factory cleaned up');

      Logger.debug(this.getClassName(), 'Server stopped successfully');
      console.log('\n✓ Server stopped\n');
    } catch (error) {
      Logger.error(this.getClassName(), 'Error during server stop', error as Error);
    }
  }

  /**
   * Setup keep-alive ping/pong mechanism to detect dead connections
   * Pings clients every 30 seconds and terminates unresponsive connections
   */
  private setupKeepAlive(): void {
    if (!this.wss) {
      Logger.warn(this.getClassName(), 'Cannot setup keep-alive, WSS not initialized');
      return;
    }

    // Ping all clients every 30 seconds
    this.pingInterval = setInterval(() => {
      if (!this.wss) return;

      this.wss.clients.forEach((ws) => {
        const client = ws as WebSocketWithAlive;

        if (client.isAlive === false) {
          Logger.debug(this.getClassName(), 'Terminating unresponsive client');
          return client.terminate();
        }

        client.isAlive = false;
        client.ping();
      });
    }, 30000); // 30 seconds

    Logger.debug(this.getClassName(), 'Keep-alive mechanism configured', {
      interval: '30 seconds'
    });
  }

  /**
   * Handle new WebSocket connection
   * Extracts sessionId, creates orchestrator, and sets up event handlers
   *
   * @param clientSocket - Client WebSocket connection
   * @param request - HTTP request that initiated the connection
   */
  private async onConnection(clientSocket: WebSocket, request: IncomingMessage): Promise<void> {
    const sessionId = this.extractSessionId(request);
    Logger.debug(this.getClassName(), 'New connection established', { sessionId });

    try {
      // Mark client as alive for keep-alive mechanism
      (clientSocket as WebSocketWithAlive).isAlive = true;

      // Create orchestrator for this connection
      const orchestrator = await this.createOrchestrator(clientSocket, sessionId);

      // Store orchestrator in map
      this.orchestrators.set(clientSocket, orchestrator);
      Logger.debug(this.getClassName(), 'Orchestrator stored', {
        sessionId,
        totalConnections: this.orchestrators.size
      });

      // Set up client event handlers
      clientSocket.on('message', (data: Buffer) => {
        this.onMessage(clientSocket, data);
      });

      clientSocket.on('close', () => {
        this.onClose(clientSocket);
      });

      clientSocket.on('error', (error: Error) => {
        this.onError(clientSocket, error);
      });

      clientSocket.on('pong', () => {
        (clientSocket as WebSocketWithAlive).isAlive = true;
      });

      Logger.debug(this.getClassName(), 'Client event handlers configured', { sessionId });
    } catch (error) {
      Logger.error(this.getClassName(), 'Error during connection setup', error as Error);

      // Send error to client and close connection
      try {
        if (clientSocket.readyState === WebSocket.OPEN) {
          clientSocket.send(JSON.stringify({
            type: 'error',
            error: {
              message: 'Failed to initialize connection',
              type: 'initialization_error'
            }
          }));
          clientSocket.close();
        }
      } catch (sendError) {
        Logger.error(this.getClassName(), 'Error sending error message', sendError as Error);
      }
    }
  }

  /**
   * Handle incoming message from client
   * Retrieves orchestrator and forwards message for processing
   *
   * @param clientSocket - Client WebSocket connection
   * @param data - Raw message data buffer
   */
  private onMessage(clientSocket: WebSocket, data: Buffer): void {
    try {
      // Get orchestrator from map
      const orchestrator = this.orchestrators.get(clientSocket);

      if (!orchestrator) {
        Logger.error(this.getClassName(), 'Orchestrator not found for client', new Error('Orchestrator not found'));
        clientSocket.close(1011, 'Internal server error');
        return;
      }

      // Parse JSON from data
      const messageStr = data.toString();
      const message = JSON.parse(messageStr);

      Logger.debug(this.getClassName(), 'Received message from client', {
        type: message.type
      });

      // Forward to orchestrator
      orchestrator.receiveMessage(message);
    } catch (error) {
      Logger.error(this.getClassName(), 'Error handling client message', error as Error);

      try {
        if (clientSocket.readyState === WebSocket.OPEN) {
          clientSocket.send(JSON.stringify({
            type: 'error',
            error: {
              message: 'Failed to process message',
              type: 'message_processing_error'
            }
          }));
        }
      } catch (sendError) {
        Logger.error(this.getClassName(), 'Error sending error message', sendError as Error);
      }
    }
  }

  /**
   * Handle client WebSocket closure
   * Cleans up orchestrator and removes from map
   *
   * @param clientSocket - Client WebSocket connection
   */
  private onClose(clientSocket: WebSocket): void {
    Logger.debug(this.getClassName(), 'Client connection closed');

    try {
      // Get and cleanup orchestrator
      const orchestrator = this.orchestrators.get(clientSocket);

      if (orchestrator) {
        orchestrator.cleanup();
        Logger.debug(this.getClassName(), 'Orchestrator cleaned up');
      }

      // Remove from map
      this.orchestrators.delete(clientSocket);
      Logger.debug(this.getClassName(), 'Orchestrator removed from map', {
        remainingConnections: this.orchestrators.size
      });
    } catch (error) {
      Logger.error(this.getClassName(), 'Error during connection close', error as Error);
    }
  }

  /**
   * Handle client WebSocket error
   * Logs error and cleans up orchestrator if exists
   *
   * @param clientSocket - Client WebSocket connection
   * @param error - Error object
   */
  private onError(clientSocket: WebSocket, error: Error): void {
    Logger.error(this.getClassName(), 'Client WebSocket error', error);

    try {
      // Get and cleanup orchestrator if exists
      const orchestrator = this.orchestrators.get(clientSocket);

      if (orchestrator) {
        orchestrator.cleanup();
        this.orchestrators.delete(clientSocket);
        Logger.debug(this.getClassName(), 'Orchestrator cleaned up after error');
      }
    } catch (cleanupError) {
      Logger.error(this.getClassName(), 'Error during error cleanup', cleanupError as Error);
    }
  }

  /**
   * Extract sessionId from request query parameters
   * Generates new UUID if sessionId not provided
   *
   * @param request - HTTP request object
   * @returns Session ID string
   */
  private extractSessionId(request: IncomingMessage): string {
    try {
      // Parse URL and get query parameters
      const url = new URL(request.url || '', `http://${request.headers.host}`);
      const params = new URLSearchParams(url.search);

      // Get sessionId from query params
      const sessionId = params.get('sessionId');

      if (sessionId) {
        Logger.debug(this.getClassName(), 'SessionId extracted from query', { sessionId });
        return sessionId;
      }

      // Generate new UUID if not provided
      const newSessionId = randomUUID();
      Logger.debug(this.getClassName(), 'Generated new sessionId', { sessionId: newSessionId });
      return newSessionId;
    } catch (error) {
      Logger.error(this.getClassName(), 'Error extracting sessionId', error as Error);
      // Generate new UUID on error
      const newSessionId = randomUUID();
      Logger.debug(this.getClassName(), 'Generated new sessionId after error', { sessionId: newSessionId });
      return newSessionId;
    }
  }

  /**
   * Create and initialize an Orchestrator for a client connection
   * Loads existing session if available and creates all necessary dependencies
   *
   * @param clientSocket - Client WebSocket connection
   * @param sessionId - Session identifier
   * @returns Initialized Orchestrator instance
   */
  private async createOrchestrator(
    clientSocket: WebSocket,
    sessionId: string
  ): Promise<Orchestrator> {
    Logger.debug(this.getClassName(), 'Creating orchestrator', { sessionId });

    try {
      // Get sessionService from factory
      const sessionService = this.serviceFactory.getSessionService();

      // Load existing session if available
      const existingSession = await sessionService.loadSession(sessionId);

      if (existingSession) {
        Logger.debug(this.getClassName(), 'Loaded existing session', {
          sessionId,
          hasConfig: !!existingSession.config
        });
      } else {
        Logger.debug(this.getClassName(), 'No existing session found, will create new', {
          sessionId
        });
      }

      // Get conversationService from factory
      const conversationService = this.serviceFactory.getConversationService();

      // Create new Orchestrator with all dependencies
      const orchestrator = new Orchestrator(
        clientSocket,
        sessionService,
        conversationService,
        sessionId,
        existingSession,
        this.apiKey
      );

      // Initialize orchestrator (connects to OpenAI) and wait for connection to be ready
      await orchestrator.initialize();

      Logger.debug(this.getClassName(), 'Orchestrator created and initialized', { sessionId });

      return orchestrator;
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to create orchestrator', error as Error);
      throw error;
    }
  }
}
