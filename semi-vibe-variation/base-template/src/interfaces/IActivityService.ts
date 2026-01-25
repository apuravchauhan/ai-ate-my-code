import type { Activity } from './models/UserActivityModels.js';

export interface IActivityService {
  log(userId: number, activityName: string): Promise<{ id: number; user_id: number; activity_name: string }>;
  list(userId: number): Promise<Activity[]>;
}
