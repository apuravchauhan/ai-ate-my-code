import { DatabaseManager } from '../database/DatabaseManager.js';
import { Migrator } from '../database/Migrator.js';
import { ActivityRepo } from '../impls/repositories/ActivityRepo.js';
import { ActivityService } from '../impls/services/ActivityService.js';
import { WorkerService } from '../impls/services/WorkerService.js';
import { IActivityRepo } from '../interfaces/IActivityRepo.js';
import { IActivityService } from '../interfaces/IActivityService.js';
import { IWorkerService } from '../interfaces/IWorkerService.js';

export class ServiceFactory {
  private databaseManager: DatabaseManager | null = null;
  private activityRepo: IActivityRepo | null = null;
  private activityService: IActivityService | null = null;
  private workerService: IWorkerService | null = null;
  private migrator: Migrator | null = null;

  constructor(private dbPath?: string) {}

  getDatabaseManager(): DatabaseManager {
    if (!this.databaseManager) {
      this.databaseManager = new DatabaseManager(this.dbPath);
    }
    return this.databaseManager;
  }

  getActivityRepo(): IActivityRepo {
    if (!this.activityRepo) {
      const db = this.getDatabaseManager().getDb();
      this.activityRepo = new ActivityRepo(db);
    }
    return this.activityRepo;
  }

  getActivityService(): IActivityService {
    if (!this.activityService) {
      const activityRepo = this.getActivityRepo();
      const workService = this.getWorkerService();
      this.activityService = new ActivityService(activityRepo, workService);
    }
    return this.activityService;
  }

  getWorkerService(): IWorkerService {
    if (!this.workerService) {
      this.workerService = new WorkerService();
    }
    return this.workerService;
  }

  getMigrator(): Migrator {
    if (!this.migrator) {
      const dbManager = this.getDatabaseManager();
      this.migrator = new Migrator(dbManager);
    }
    return this.migrator;
  }

  async cleanup(): Promise<void> {
    if (this.workerService) {
      await this.workerService.cleanup();
    }
    this.workerService = null;

    if (this.databaseManager) {
      this.databaseManager.cleanup();
    }
    this.databaseManager = null;
    this.activityRepo = null;
    this.activityService = null;
    this.migrator = null;
  }
}
