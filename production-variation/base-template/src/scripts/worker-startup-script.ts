import { parentPort } from 'worker_threads';
import { WorkerServiceFactory } from '../factories/WorkerServiceFactory.js';
import { Logger } from '../impls/common/Logger.js';
import { LogLevel } from '../models/LogLevel.js';
import { Config } from '../impls/common/Config.js';
import { ReportData } from '../models/UserActivityModels.js';
import { WorkType } from '../models/WorkTypeModels.js';
import { ErrorCode } from '../models/ErrorCodes.js';
import { ConfigKeys } from '../models/ConfigKeys.js';

if (!parentPort) {
  throw new Error(ErrorCode.INTERNAL_WORKER_THREAD_REQUIRED);
}

const serviceFactory = new WorkerServiceFactory();
const workProcessingService = serviceFactory.getWorkProcessingService();
const logLevel = Config.get(ConfigKeys.LOG_LEVEL);
Logger.setLevel(logLevel === 'ERROR' ? LogLevel.ERROR : LogLevel.DEBUG);

interface GenerateReportMessage {
  type: typeof WorkType.GENERATE_REPORT;
  requestId: string;
  data: ReportData;
}

interface ShutdownMessage {
  type: typeof WorkType.SHUTDOWN;
}

type WorkerMessage = GenerateReportMessage | ShutdownMessage;

parentPort.on('message', (msg: WorkerMessage) => {
  if (msg.type === WorkType.SHUTDOWN) {
    Logger.debug('WorkerStartup', 'Received shutdown request, stopping processor...');
    workProcessingService.stop();
    serviceFactory.cleanup();
    Logger.debug('WorkerStartup', 'Shutdown complete, exiting');
    process.exit(0);
  } else if (msg.type === WorkType.GENERATE_REPORT) {
    workProcessingService.enqueueReportTask(msg.requestId, msg.data);
  }
});

Logger.debug('WorkerStartup', 'Worker started and ready to process PDF generation tasks');
