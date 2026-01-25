import { Kysely, sql } from 'kysely';
import { ulid } from 'ulid';
import { DatabaseSchema } from '../../database/DatabaseSchema.js';
import { IActivityRepo } from '../../interfaces/IActivityRepo.js';
import { ILoggable } from '../../interfaces/ILoggable.js';
import type { Activity, ActivityCount } from '../../models/UserActivityModels.js';
import { Logger } from '../common/Logger.js';
import { ActivityType } from '../../models/ActivityType.js';

export class ActivityRepo implements IActivityRepo, ILoggable {
  constructor(private db: Kysely<DatabaseSchema>) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async log(userId: string, activityName: string): Promise<Activity> {
    Logger.debug(this.getClassName(), 'Logging activity [userId] [activityName]', userId, activityName);
    const id = ulid();
    const result = await this.db
      .insertInto('activities')
      .values({ id, user_id: userId, activity_name: activityName })
      .returningAll()
      .executeTakeFirstOrThrow();
    return result as Activity;
  }

  async list(userId: string, startDate: string, endDate: string): Promise<Activity[]> {
    Logger.debug(this.getClassName(), 'Listing activities [userId] [startDate] [endDate]', userId, startDate, endDate);
    const results = await this.db
      .selectFrom('activities')
      .selectAll()
      .where('user_id', '=', userId)
      .where('created_at', '>=', startDate)
      .where('created_at', '<=', endDate)
      .orderBy('created_at')
      .execute();

    return results as Activity[];
  }

  async getActivityCounts(userId: string, startDate: string, endDate: string): Promise<ActivityCount[]> {
    Logger.debug(this.getClassName(), 'Getting activity counts [userId] [startDate] [endDate]', userId, startDate, endDate);

    const results = await this.db
      .selectFrom('activities')
      .select([
        'activity_name',
        sql<number>`COUNT(*)`.as('count')
      ])
      .where('user_id', '=', userId)
      .where('created_at', '>=', startDate)
      .where('created_at', '<=', endDate)
      .groupBy('activity_name')
      .execute();

    return results.map(row => ({
      activity_name: row.activity_name as ActivityType,
      count: Number(row.count)
    }));
  }

}
