import type { Activity } from './models/UserActivityModels.js';

export interface IActivityRepo {
  log(userId: number, activityName: string): Promise<number>;
  list(userId: number): Promise<Activity[]>;
}
