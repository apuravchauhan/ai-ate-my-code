import { IActivityService } from '../../interfaces/IActivityService.js';
import { IActivityRepo } from '../../interfaces/IActivityRepo.js';
import { ILoggable } from '../../commons/ILoggable.js';
import type { Activity } from '../../interfaces/models/UserActivityModels.js';
import { ErrorCode } from '../../commons/ErrorCodes.js';
import { Logger } from '../../commons/Logger.js';

export class ActivityService implements IActivityService, ILoggable {
  constructor(private activityRepo: IActivityRepo) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async log(userId: number, activityName: string): Promise<{ id: number; user_id: number; activity_name: string }> {
    Logger.debug(this.getClassName(), 'Logging activity [userId] [activityName]', userId, activityName);

    if (!userId || !activityName) {
      throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
    }

    try {
      const activityId = await this.activityRepo.log(userId, activityName);
      Logger.debug(this.getClassName(), 'Activity logged successfully [id]', activityId);
      return { id: activityId, user_id: userId, activity_name: activityName };
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to log activity', error as Error);
      throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
    }
  }

  async list(userId: number): Promise<Activity[]> {
    Logger.debug(this.getClassName(), 'Listing activities for user [userId]', userId);

    if (!userId) {
      throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
    }

    try {
      return await this.activityRepo.list(userId);
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to list activities', error as Error);
      throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
    }
  }
}
