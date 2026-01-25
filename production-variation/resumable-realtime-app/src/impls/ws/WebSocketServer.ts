import { WebSocketServer as WSServer, WebSocket } from 'ws';
import { createServer, IncomingMessage, Server } from 'http';
import { parse } from 'url';
import { ILoggable } from '../../interfaces/index.js';
import { Logger } from '../common/Logger.js';
import { Orchestrator } from './Orchestrator.js';
import { IConversationService } from '../../interfaces/index.js';

export class WebSocketServer implements ILoggable {
  private server: Server;
  private wss: WSServer;
  private connections: Map<string, { ws: WebSocket; orchestrator: Orchestrator }> = new Map();

  constructor(
    private port: number,
    private conversationService: IConversationService
  ) {
    this.server = createServer();
    this.wss = new WSServer({ noServer: true });
    this.server.on('upgrade', (request, socket, head) => {
      this.handleUpgrade(request, socket, head);
    });
  }

  getClassName(): string {
    return this.constructor.name;
  }

  start(): void {
    this.server.listen(this.port, () => {
      Logger.debug(this.getClassName(), 'WebSocket server started [port]', this.port);
    });
  }

  private async handleUpgrade(request: IncomingMessage, socket: any, head: Buffer): Promise<void> {
    const { query } = parse(request.url || '', true);
    const sessionId = query.sessionId as string;

    if (!sessionId) {
      Logger.warn(this.getClassName(), 'Connection rejected: missing sessionId');
      socket.write('HTTP/1.1 400 Bad Request\r\n\r\n');
      socket.destroy();
      return;
    }

    let convHistory = '';
    try {
      convHistory = await this.conversationService.loadConversation(sessionId);
      Logger.debug(this.getClassName(), 'Loaded conversation history [sessionId] [length]', sessionId, convHistory.length);
    } catch (err) {
      Logger.error(this.getClassName(), 'Failed to load conversation history [sessionId]', err as Error, sessionId);
    }

    this.wss.handleUpgrade(request, socket, head, (ws) => {
      this.handleConnection(ws, sessionId, convHistory);
    });
  }

  private handleConnection(ws: WebSocket, sessionId: string, convHistory: string): void {
    Logger.debug(this.getClassName(), 'Client connected [sessionId]', sessionId);

    const orchestrator = new Orchestrator(ws, this.conversationService, sessionId, convHistory);
    this.connections.set(sessionId, { ws, orchestrator });

    ws.on('message', (data) => {
      orchestrator.receiveMessage(data.toString());
    });

    ws.on('close', () => {
      this.handleDisconnect(sessionId);
    });

    ws.on('error', (err) => {
      this.handleError(sessionId, err);
    });
  }

  private handleDisconnect(sessionId: string): void {
    Logger.debug(this.getClassName(), 'Client disconnected [sessionId]', sessionId);

    const connection = this.connections.get(sessionId);
    if (connection) {
      connection.orchestrator.destroy();
      this.connections.delete(sessionId);
    }
  }

  private handleError(sessionId: string, error: Error): void {
    Logger.error(this.getClassName(), 'WebSocket error [sessionId]', error, sessionId);
  }

  async cleanup(): Promise<void> {
    Logger.debug(this.getClassName(), 'Cleaning up WebSocket server');

    for (const [, connection] of this.connections) {
      connection.orchestrator.destroy();
      connection.ws.close();
    }
    this.connections.clear();

    return new Promise((resolve, reject) => {
      this.wss.close((err) => {
        if (err) {
          Logger.error(this.getClassName(), 'Error closing WSS', err);
        }
        this.server.close((serverErr) => {
          if (serverErr) {
            Logger.error(this.getClassName(), 'Error closing HTTP server', serverErr);
            reject(serverErr);
            return;
          }
          Logger.debug(this.getClassName(), 'WebSocket server cleanup complete');
          resolve();
        });
      });
    });
  }
}
