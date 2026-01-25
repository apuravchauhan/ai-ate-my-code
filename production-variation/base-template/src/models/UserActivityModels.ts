import { ActivityType } from './ActivityType.js';

export interface Activity {
  id: string;
  user_id: string;
  activity_name: ActivityType;
  created_at: string;
}

export interface ActivityCount {
  activity_name: ActivityType;
  count: number;
}

export interface ReportData {
  userId: string;
  startDate: string;
  endDate: string;
  activityCounts: ActivityCount[];
  totalActivities: number;
}
