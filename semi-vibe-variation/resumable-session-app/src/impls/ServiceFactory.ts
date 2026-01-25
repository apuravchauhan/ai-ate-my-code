import { DatabaseManager } from './database/DatabaseManager.js';
import { Migrator } from './database/Migrator.js';
import { SessionRepo } from './repositories/SessionRepo.js';
import { ConversationRepo } from './repositories/ConversationRepo.js';
import { SessionService } from './services/SessionService.js';
import { ConversationService } from './services/ConversationService.js';
import { ISessionRepo } from '../interfaces/ISessionRepo.js';
import { IConversationRepo } from '../interfaces/IConversationRepo.js';
import { ISessionService } from '../interfaces/ISessionService.js';
import { IConversationService } from '../interfaces/IConversationService.js';

export class ServiceFactory {
  private databaseManager: DatabaseManager | null = null;
  private sessionRepo: ISessionRepo | null = null;
  private conversationRepo: IConversationRepo | null = null;
  private sessionService: ISessionService | null = null;
  private conversationService: IConversationService | null = null;
  private migrator: Migrator | null = null;

  constructor(private dbPath?: string) {}

  getDatabaseManager(): DatabaseManager {
    if (!this.databaseManager) {
      this.databaseManager = new DatabaseManager(this.dbPath);
    }
    return this.databaseManager;
  }

  getSessionRepo(): ISessionRepo {
    if (!this.sessionRepo) {
      const db = this.getDatabaseManager().getDb();
      this.sessionRepo = new SessionRepo(db);
    }
    return this.sessionRepo;
  }

  getConversationRepo(): IConversationRepo {
    if (!this.conversationRepo) {
      const db = this.getDatabaseManager().getDb();
      this.conversationRepo = new ConversationRepo(db);
    }
    return this.conversationRepo;
  }

  getSessionService(): ISessionService {
    if (!this.sessionService) {
      const sessionRepo = this.getSessionRepo();
      this.sessionService = new SessionService(sessionRepo);
    }
    return this.sessionService;
  }

  getConversationService(): IConversationService {
    if (!this.conversationService) {
      const conversationRepo = this.getConversationRepo();
      this.conversationService = new ConversationService(conversationRepo);
    }
    return this.conversationService;
  }

  getMigrator(): Migrator {
    if (!this.migrator) {
      const dbManager = this.getDatabaseManager();
      this.migrator = new Migrator(dbManager);
    }
    return this.migrator;
  }

  /**
   * Cleanup resources - call this on server shutdown or in test teardown
   */
  cleanup(): void {
    if (this.databaseManager) {
      this.databaseManager.cleanup();
    }
    this.databaseManager = null;
    this.sessionRepo = null;
    this.conversationRepo = null;
    this.sessionService = null;
    this.conversationService = null;
    this.migrator = null;
  }
}
