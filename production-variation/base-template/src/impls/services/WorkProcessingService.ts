import { parentPort } from 'worker_threads';
import { IReportGeneratorService } from '../../interfaces/IReportGeneratorService.js';
import { IWorkProcessingService } from '../../interfaces/IWorkProcessingService.js';
import { ReportData } from '../../models/UserActivityModels.js';
import { Logger } from '../common/Logger.js';
import { ILoggable } from '../../interfaces/ILoggable.js';
import { WorkType } from '../../models/WorkTypeModels.js';
import { ErrorCode } from '../../models/ErrorCodes.js';

interface ReportTask {
  requestId: string;
  reportData: ReportData;
}

export class WorkProcessingService implements IWorkProcessingService, ILoggable {
  private reportQueue: ReportTask[] = [];
  private readonly MAX_QUEUE_SIZE = 1000;
  private readonly MAX_CONCURRENT = 5;
  private activeCount = 0;
  private isProcessing: boolean = true;

  constructor(private reportGeneratorService: IReportGeneratorService) {
    Logger.debug(this.getClassName(), 'WorkProcessingService initialized [max concurrent]', this.MAX_CONCURRENT);
  }

  getClassName(): string {
    return this.constructor.name;
  }

  enqueueReportTask(requestId: string, reportData: ReportData): void {
    if (this.reportQueue.length >= this.MAX_QUEUE_SIZE) {
      const error = new Error(ErrorCode.INTERNAL_QUEUE_OVERFLOW);
      Logger.error(this.getClassName(), 'Queue overflow', error);
      throw error;
    }

    this.reportQueue.push({ requestId, reportData });
    Logger.debug(this.getClassName(), 'Report task enqueued [queue size] [active]', this.reportQueue.length, this.activeCount);

    this.processTasks();
  }

  private processTasks(): void {
    if (!this.isProcessing) {
      return;
    }

    while (this.activeCount < this.MAX_CONCURRENT && this.reportQueue.length > 0) {
      this.processNextReport();
    }
  }

  private processNextReport(): void {
    const task = this.reportQueue.shift();
    if (!task) return;

    this.activeCount++;
    Logger.debug(this.getClassName(), 'Processing report task [requestId] [active]', task.requestId, this.activeCount);

    this.reportGeneratorService.generatePDF(task.reportData)
      .then((filePath) => {
        if (parentPort) {
          parentPort.postMessage({
            type: WorkType.REPORT_RESPONSE,
            requestId: task.requestId,
            filePath
          });
        }
        Logger.debug(this.getClassName(), 'Report task completed [requestId] [filePath]', task.requestId, filePath);
      })
      .catch((error: any) => {
        Logger.error(this.getClassName(), 'Report generation failed [requestId]', error);
        if (parentPort) {
          parentPort.postMessage({
            type: WorkType.REPORT_RESPONSE,
            requestId: task.requestId,
            error: error.message
          });
        }
      })
      .finally(() => {
        this.activeCount--;
        Logger.debug(this.getClassName(), 'Task slot freed [active] [queue]', this.activeCount, this.reportQueue.length);

        if (this.reportQueue.length > 0) {
          this.processTasks();
        }
      });
  }

  stop(): void {
    Logger.debug(this.getClassName(), 'Stopping WorkProcessingService [pending tasks]', this.reportQueue.length);
    this.isProcessing = false;
    this.reportQueue = [];
  }
}
