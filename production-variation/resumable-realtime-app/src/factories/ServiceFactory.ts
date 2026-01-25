import { DatabaseManager } from '../database/DatabaseManager.js';
import { Migrator } from '../database/Migrator.js';
import { ConversationRepo } from '../impls/repositories/ConversationRepo.js';
import { ConversationService } from '../impls/services/ConversationService.js';
import { WorkerService } from '../impls/services/WorkerService.js';
import { WebSocketServer } from '../impls/ws/WebSocketServer.js';
import { IConversationRepo } from '../interfaces/IConversationRepo.js';
import { IConversationService } from '../interfaces/IConversationService.js';
import { IWorkerService } from '../interfaces/IWorkerService.js';
import { ILoggable } from '../interfaces/ILoggable.js';
import { Config } from '../impls/common/Config.js';
import { ConfigKeys } from '../models/index.js';
import { Logger } from '../impls/common/Logger.js';

export class ServiceFactory implements ILoggable {
  private databaseManager: DatabaseManager | null = null;
  private conversationRepo: IConversationRepo | null = null;
  private conversationService: IConversationService | null = null;
  private workerService: IWorkerService | null = null;
  private webSocketServer: WebSocketServer | null = null;
  private migrator: Migrator | null = null;

  constructor(private dbPath?: string) {}

  getClassName(): string {
    return this.constructor.name;
  }

  getDatabaseManager(): DatabaseManager {
    if (!this.databaseManager) {
      this.databaseManager = new DatabaseManager(this.dbPath);
    }
    return this.databaseManager;
  }

  getMigrator(): Migrator {
    if (!this.migrator) {
      const dbManager = this.getDatabaseManager();
      this.migrator = new Migrator(dbManager);
    }
    return this.migrator;
  }

  getConversationRepo(): IConversationRepo {
    if (!this.conversationRepo) {
      const db = this.getDatabaseManager().getDb();
      this.conversationRepo = new ConversationRepo(db);
    }
    return this.conversationRepo;
  }

  getWorkerService(): IWorkerService {
    if (!this.workerService) {
      this.workerService = new WorkerService();
    }
    return this.workerService;
  }

  getConversationService(): IConversationService {
    if (!this.conversationService) {
      const workerService = this.getWorkerService();
      this.conversationService = new ConversationService(workerService);
    }
    return this.conversationService;
  }

  getWebSocketServer(): WebSocketServer {
    if (!this.webSocketServer) {
      const port = parseInt(Config.get(ConfigKeys.WS_PORT), 10);
      const conversationService = this.getConversationService();
      this.webSocketServer = new WebSocketServer(port, conversationService);
    }
    return this.webSocketServer;
  }

  async cleanup(): Promise<void> {
    Logger.debug(this.getClassName(), 'Cleaning up services');

    if (this.webSocketServer) {
      await this.webSocketServer.cleanup();
    }
    this.webSocketServer = null;

    if (this.workerService) {
      await this.workerService.cleanup();
    }
    this.workerService = null;

    if (this.databaseManager) {
      this.databaseManager.cleanup();
    }
    this.databaseManager = null;
    this.conversationRepo = null;
    this.conversationService = null;
    this.migrator = null;
  }
}
