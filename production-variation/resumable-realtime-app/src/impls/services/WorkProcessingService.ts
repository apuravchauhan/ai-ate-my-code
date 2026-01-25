import { parentPort } from 'worker_threads';
import { IConversationProcessingService } from '../../interfaces/IConversationProcessingService.js';
import { IWorkProcessingService } from '../../interfaces/IWorkProcessingService.js';
import { ILoggable } from '../../interfaces/ILoggable.js';
import { ConversationWorkData, LoadConversationWorkData } from '../../models/WorkTypes.js';
import { WorkType } from '../../models/WorkTypes.js';
import { ErrorCode } from '../../models/ErrorCodes.js';
import { Logger } from '../common/Logger.js';

interface ConversationTask {
  requestId: string;
  data: ConversationWorkData;
}

interface LoadConversationTask {
  requestId: string;
  data: LoadConversationWorkData;
}

export class WorkProcessingService implements IWorkProcessingService, ILoggable {
  private conversationQueue: ConversationTask[] = [];
  private loadConversationQueue: LoadConversationTask[] = [];
  private readonly MAX_QUEUE_SIZE = 1000;
  private readonly MAX_CONCURRENT = 5;
  private activeCount = 0;
  private isProcessing: boolean = true;

  constructor(private conversationProcessingService: IConversationProcessingService) {
    Logger.debug(this.getClassName(), 'WorkProcessingService initialized [max concurrent]', this.MAX_CONCURRENT);
  }

  getClassName(): string {
    return this.constructor.name;
  }

  enqueueConversationTask(requestId: string, data: ConversationWorkData): void {
    if (this.conversationQueue.length >= this.MAX_QUEUE_SIZE) {
      const error = new Error(ErrorCode.INTERNAL_QUEUE_OVERFLOW);
      Logger.error(this.getClassName(), 'Queue overflow', error);
      throw error;
    }

    this.conversationQueue.push({ requestId, data });
    Logger.debug(this.getClassName(), 'Conversation task enqueued [queue size] [active]', this.conversationQueue.length, this.activeCount);

    this.processTasks();
  }

  enqueueLoadConversationTask(requestId: string, data: LoadConversationWorkData): void {
    if (this.loadConversationQueue.length >= this.MAX_QUEUE_SIZE) {
      const error = new Error(ErrorCode.INTERNAL_QUEUE_OVERFLOW);
      Logger.error(this.getClassName(), 'Load queue overflow', error);
      throw error;
    }

    this.loadConversationQueue.push({ requestId, data });
    Logger.debug(this.getClassName(), 'Load conversation task enqueued [queue size] [active]', this.loadConversationQueue.length, this.activeCount);

    this.processTasks();
  }

  private processTasks(): void {
    if (!this.isProcessing) {
      return;
    }

    while (this.activeCount < this.MAX_CONCURRENT && this.conversationQueue.length > 0) {
      this.processNextTask();
    }

    while (this.activeCount < this.MAX_CONCURRENT && this.loadConversationQueue.length > 0) {
      this.processNextLoadTask();
    }
  }

  private processNextTask(): void {
    const task = this.conversationQueue.shift();
    if (!task) return;

    this.activeCount++;
    Logger.debug(this.getClassName(), 'Processing conversation task [requestId] [active]', task.requestId, this.activeCount);

    this.conversationProcessingService.processAndSave(task.data.sessionId, task.data.events)
      .then(() => {
        if (parentPort) {
          parentPort.postMessage({
            type: WorkType.CONVERSATION_RESPONSE,
            requestId: task.requestId
          });
        }
        Logger.debug(this.getClassName(), 'Conversation task completed [requestId]', task.requestId);
      })
      .catch((error: any) => {
        Logger.error(this.getClassName(), 'Conversation processing failed [requestId]', error);
        if (parentPort) {
          parentPort.postMessage({
            type: WorkType.CONVERSATION_RESPONSE,
            requestId: task.requestId,
            error: error.message
          });
        }
      })
      .finally(() => {
        this.activeCount--;
        Logger.debug(this.getClassName(), 'Task slot freed [active] [queue]', this.activeCount, this.conversationQueue.length);

        if (this.conversationQueue.length > 0) {
          this.processTasks();
        }
      });
  }

  private processNextLoadTask(): void {
    const task = this.loadConversationQueue.shift();
    if (!task) return;

    this.activeCount++;
    Logger.debug(this.getClassName(), 'Processing load conversation task [requestId] [active]', task.requestId, this.activeCount);

    this.conversationProcessingService.loadConversation(task.data.sessionId)
      .then((result: string) => {
        if (parentPort) {
          parentPort.postMessage({
            type: WorkType.LOAD_CONVERSATION_RESPONSE,
            requestId: task.requestId,
            result
          });
        }
        Logger.debug(this.getClassName(), 'Load conversation task completed [requestId]', task.requestId);
      })
      .catch((error: any) => {
        Logger.error(this.getClassName(), 'Load conversation processing failed [requestId]', error);
        if (parentPort) {
          parentPort.postMessage({
            type: WorkType.LOAD_CONVERSATION_RESPONSE,
            requestId: task.requestId,
            error: error.message
          });
        }
      })
      .finally(() => {
        this.activeCount--;
        Logger.debug(this.getClassName(), 'Load task slot freed [active] [queue]', this.activeCount, this.loadConversationQueue.length);

        if (this.loadConversationQueue.length > 0) {
          this.processTasks();
        }
      });
  }

  stop(): void {
    Logger.debug(this.getClassName(), 'Stopping WorkProcessingService [pending tasks]', this.conversationQueue.length + this.loadConversationQueue.length);
    this.isProcessing = false;
    this.conversationQueue = [];
    this.loadConversationQueue = [];
  }
}
