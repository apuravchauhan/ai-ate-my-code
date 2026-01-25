import type { Activity, ActivityCount } from '../models/UserActivityModels.js';

export interface IActivityRepo {
  log(userId: string, activityName: string): Promise<Activity>;
  list(userId: string, startDate: string, endDate: string): Promise<Activity[]>;
  getActivityCounts(userId: string, startDate: string, endDate: string): Promise<ActivityCount[]>;
}
