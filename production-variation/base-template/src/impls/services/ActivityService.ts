import { IActivityService } from '../../interfaces/IActivityService.js';
import { IActivityRepo } from '../../interfaces/IActivityRepo.js';
import { IWorkerService } from '../../interfaces/IWorkerService.js';
import { ILoggable } from '../../interfaces/ILoggable.js';
import type { Activity } from '../../models/UserActivityModels.js';
import { ErrorCode } from '../../models/ErrorCodes.js';
import { Logger } from '../common/Logger.js';
import { WorkType } from '../../models/WorkTypeModels.js';

export class ActivityService implements IActivityService, ILoggable {
  constructor(
    private activityRepo: IActivityRepo,
    private workerService: IWorkerService
  ) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async log(userId: string, activityName: string): Promise<Activity> {
    Logger.debug(this.getClassName(), 'Logging activity [userId] [activityName]', userId, activityName);

    if (!userId || !activityName) {
      throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
    }

    try {
      return await this.activityRepo.log(userId, activityName);
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to log activity', error as Error);
      throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
    }
  }

  async list(userId: string, startDate: string, endDate: string): Promise<Activity[]> {
    Logger.debug(this.getClassName(), 'Listing activities [userId] [startDate] [endDate]', userId, startDate, endDate);

    if (!userId || !startDate || !endDate) {
      throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
    }

    try {
      return await this.activityRepo.list(userId, startDate, endDate);
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to list activities', error as Error);
      throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
    }
  }

  async generateReport(userId: string, startDate: string, endDate: string): Promise<string> {
    Logger.debug(this.getClassName(), 'Generating report [userId] [startDate] [endDate]', userId, startDate, endDate);

    if (!userId || !startDate || !endDate) {
      throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
    }

    try {
      const activityCounts = await this.activityRepo.getActivityCounts(userId, startDate, endDate);
      const totalActivities = activityCounts.reduce((sum, ac) => sum + ac.count, 0);
      const filePath = await this.workerService.submitWork(WorkType.GENERATE_REPORT, {
        userId,
        startDate,
        endDate,
        activityCounts,
        totalActivities
      });

      return filePath;
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to generate report', error as Error);
      throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
    }
  }
}
