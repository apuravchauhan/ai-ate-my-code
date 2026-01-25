import { Kysely } from 'kysely';
import { DatabaseSchema } from '../database/DatabaseSchema.js';
import { IActivityRepo } from '../../interfaces/IActivityRepo.js';
import { ILoggable } from '../../commons/ILoggable.js';
import type { Activity } from '../../interfaces/models/UserActivityModels.js';
import { Logger } from '../../commons/Logger.js';

export class ActivityRepo implements IActivityRepo, ILoggable {
  constructor(private db: Kysely<DatabaseSchema>) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async log(userId: number, activityName: string): Promise<number> {
    Logger.debug(this.getClassName(), 'Logging activity [userId] [activityName]', userId, activityName);
    const result = await this.db
      .insertInto('activities')
      .values({ user_id: userId, activity_name: activityName })
      .executeTakeFirstOrThrow();
    return Number(result.insertId);
  }

  async list(userId: number): Promise<Activity[]> {
    Logger.debug(this.getClassName(), 'Listing activities for user [userId]', userId);
    return await this.db
      .selectFrom('activities')
      .selectAll()
      .where('user_id', '=', userId)
      .orderBy('id')
      .execute();
  }

}
