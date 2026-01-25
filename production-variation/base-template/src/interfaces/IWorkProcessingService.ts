import { ReportData } from '../models/UserActivityModels.js';

export interface IWorkProcessingService {
  enqueueReportTask(requestId: string, reportData: ReportData): void;
  stop(): void;
}
