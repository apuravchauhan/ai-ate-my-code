import type { Activity } from '../models/UserActivityModels.js';

export interface IActivityService {
  log(userId: string, activityName: string): Promise<Activity>;
  list(userId: string, startDate: string, endDate: string): Promise<Activity[]>;
  generateReport(userId: string, startDate: string, endDate: string): Promise<string>;
}
