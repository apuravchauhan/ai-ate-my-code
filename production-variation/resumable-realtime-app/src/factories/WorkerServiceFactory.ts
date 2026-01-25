import { DatabaseManager } from '../database/DatabaseManager.js';
import { ConversationRepo } from '../impls/repositories/ConversationRepo.js';
import { ConversationProcessingOpenAI } from '../impls/services/ConversationProcessingOpenAI.js';
import { WorkProcessingService } from '../impls/services/WorkProcessingService.js';
import { IConversationRepo } from '../interfaces/IConversationRepo.js';
import { IConversationProcessingService } from '../interfaces/IConversationProcessingService.js';
import { IWorkProcessingService } from '../interfaces/IWorkProcessingService.js';
import { ILoggable } from '../interfaces/ILoggable.js';
import { Logger } from '../impls/common/Logger.js';

export class WorkerServiceFactory implements ILoggable {
  private databaseManager: DatabaseManager | null = null;
  private conversationRepo: IConversationRepo | null = null;
  private conversationProcessingService: IConversationProcessingService | null = null;
  private workProcessingService: IWorkProcessingService | null = null;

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

  getConversationRepo(): IConversationRepo {
    if (!this.conversationRepo) {
      const db = this.getDatabaseManager().getDb();
      this.conversationRepo = new ConversationRepo(db);
    }
    return this.conversationRepo;
  }

  getConversationProcessingService(): IConversationProcessingService {
    if (!this.conversationProcessingService) {
      const conversationRepo = this.getConversationRepo();
      this.conversationProcessingService = new ConversationProcessingOpenAI(conversationRepo);
    }
    return this.conversationProcessingService;
  }

  getWorkProcessingService(): IWorkProcessingService {
    if (!this.workProcessingService) {
      const conversationProcessingService = this.getConversationProcessingService();
      this.workProcessingService = new WorkProcessingService(conversationProcessingService);
    }
    return this.workProcessingService;
  }

  cleanup(): void {
    Logger.debug(this.getClassName(), 'Cleaning up worker services');

    if (this.workProcessingService) {
      this.workProcessingService.stop();
    }
    this.workProcessingService = null;

    if (this.databaseManager) {
      this.databaseManager.cleanup();
    }
    this.databaseManager = null;
    this.conversationRepo = null;
    this.conversationProcessingService = null;
  }
}
