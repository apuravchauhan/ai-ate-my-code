import type { ReportData } from '../models/UserActivityModels.js';

export interface IReportGeneratorService {
  generatePDF(reportData: ReportData): Promise<string>;
}
