import { ReportGeneratorService } from '../impls/services/ReportGeneratorService.js';
import { WorkProcessingService } from '../impls/services/WorkProcessingService.js';
import { IReportGeneratorService } from '../interfaces/IReportGeneratorService.js';
import { IWorkProcessingService } from '../interfaces/IWorkProcessingService.js';

export class WorkerServiceFactory {
  private reportGeneratorService: IReportGeneratorService | null = null;
  private workProcessingService: IWorkProcessingService | null = null;

  constructor() {}

  getReportGeneratorService(): IReportGeneratorService {
    if (!this.reportGeneratorService) {
      this.reportGeneratorService = new ReportGeneratorService();
    }
    return this.reportGeneratorService;
  }

  getWorkProcessingService(): IWorkProcessingService {
    if (!this.workProcessingService) {
      const reportService = this.getReportGeneratorService();
      this.workProcessingService = new WorkProcessingService(reportService);
    }
    return this.workProcessingService;
  }

  cleanup(): void {
    this.reportGeneratorService = null;
    this.workProcessingService = null;
  }
}
