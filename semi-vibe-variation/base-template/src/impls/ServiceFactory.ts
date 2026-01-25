import { DatabaseManager } from './database/DatabaseManager.js';
import { Migrator } from './database/Migrator.js';
import { UserRepo } from './repositories/UserRepo.js';
import { ActivityRepo } from './repositories/ActivityRepo.js';
import { UserService } from './services/UserService.js';
import { ActivityService } from './services/ActivityService.js';
import { IUserRepo } from '../interfaces/IUserRepo.js';
import { IActivityRepo } from '../interfaces/IActivityRepo.js';
import { IUserService } from '../interfaces/IUserService.js';
import { IActivityService } from '../interfaces/IActivityService.js';

export class ServiceFactory {
  private databaseManager: DatabaseManager | null = null;
  private userRepo: IUserRepo | null = null;
  private activityRepo: IActivityRepo | null = null;
  private userService: IUserService | null = null;
  private activityService: IActivityService | null = null;
  private migrator: Migrator | null = null;

  constructor(private dbPath?: string) {}

  getDatabaseManager(): DatabaseManager {
    if (!this.databaseManager) {
      this.databaseManager = new DatabaseManager(this.dbPath);
    }
    return this.databaseManager;
  }

  getUserRepo(): IUserRepo {
    if (!this.userRepo) {
      const db = this.getDatabaseManager().getDb();
      this.userRepo = new UserRepo(db);
    }
    return this.userRepo;
  }

  getActivityRepo(): IActivityRepo {
    if (!this.activityRepo) {
      const db = this.getDatabaseManager().getDb();
      this.activityRepo = new ActivityRepo(db);
    }
    return this.activityRepo;
  }

  getUserService(): IUserService {
    if (!this.userService) {
      const userRepo = this.getUserRepo();
      this.userService = new UserService(userRepo);
    }
    return this.userService;
  }

  getActivityService(): IActivityService {
    if (!this.activityService) {
      const activityRepo = this.getActivityRepo();
      this.activityService = new ActivityService(activityRepo);
    }
    return this.activityService;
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
    this.userRepo = null;
    this.activityRepo = null;
    this.userService = null;
    this.activityService = null;
    this.migrator = null;
  }
}
