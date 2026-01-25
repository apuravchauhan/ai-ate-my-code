import { parentPort } from 'worker_threads';
import { WorkerServiceFactory } from '../factories/WorkerServiceFactory.js';
import { Logger } from '../impls/common/Logger.js';
import { LogLevel } from '../models/LogLevel.js';
import { Config } from '../impls/common/Config.js';
import { ConversationWorkData, LoadConversationWorkData } from '../models/WorkTypes.js';
import { WorkType } from '../models/WorkTypes.js';
import { ErrorCode } from '../models/ErrorCodes.js';
import { ConfigKeys } from '../models/ConfigKeys.js';

if (!parentPort) {
  throw new Error(ErrorCode.INTERNAL_WORKER_THREAD_REQUIRED);
}

const serviceFactory = new WorkerServiceFactory();
const workProcessingService = serviceFactory.getWorkProcessingService();
const logLevel = Config.get(ConfigKeys.LOG_LEVEL);
Logger.setLevel(logLevel === 'ERROR' ? LogLevel.ERROR : LogLevel.DEBUG);

interface SaveConversationMessage {
  type: typeof WorkType.SAVE_CONVERSATION;
  requestId: string;
  data: ConversationWorkData;
}

interface LoadConversationMessage {
  type: typeof WorkType.LOAD_CONVERSATION;
  requestId: string;
  data: LoadConversationWorkData;
}

interface ShutdownMessage {
  type: typeof WorkType.SHUTDOWN;
}

type WorkerMessage = SaveConversationMessage | LoadConversationMessage | ShutdownMessage;

parentPort.on('message', (msg: WorkerMessage) => {
  if (msg.type === WorkType.SHUTDOWN) {
    Logger.debug('WorkerStartup', 'Received shutdown request, stopping processor...');
    workProcessingService.stop();
    serviceFactory.cleanup();
    Logger.debug('WorkerStartup', 'Shutdown complete, exiting');
    process.exit(0);
  } else if (msg.type === WorkType.SAVE_CONVERSATION) {
    workProcessingService.enqueueConversationTask(msg.requestId, msg.data);
  } else if (msg.type === WorkType.LOAD_CONVERSATION) {
    workProcessingService.enqueueLoadConversationTask(msg.requestId, msg.data);
  }
});

Logger.debug('WorkerStartup', 'Worker started and ready to process conversation tasks');
