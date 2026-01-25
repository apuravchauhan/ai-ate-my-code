import { ReportData } from './UserActivityModels.js';

export enum WorkType {
  GENERATE_REPORT = 'GENERATE_REPORT',
  REPORT_RESPONSE = 'REPORT_RESPONSE',
  SHUTDOWN = 'SHUTDOWN'
}

export interface WorkTypeDataMap {
  [WorkType.GENERATE_REPORT]: ReportData;
}
