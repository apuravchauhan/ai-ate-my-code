import { Logger } from '../common/Logger.js';
import { ILoggable } from '../../interfaces/ILoggable.js';
import { IConversationService } from '../../interfaces/IConversationService.js';
import { IWorkerService } from '../../interfaces/IWorkerService.js';
import { ConversationEvent, WorkType } from '../../models/index.js';

export class ConversationService implements IConversationService, ILoggable {
  constructor(private workerService: IWorkerService) {}

  getClassName(): string {
    return this.constructor.name;
  }

  async saveConversation(sessionId: string, events: ConversationEvent[]): Promise<void> {
    Logger.debug(this.getClassName(), 'Saving conversation [sessionId] [eventCount]', sessionId, events.length);

    await this.workerService.submitWork(WorkType.SAVE_CONVERSATION, {
      sessionId,
      events
    });
  }

  async flushBuffer(sessionId: string): Promise<void> {
    Logger.debug(this.getClassName(), 'Buffer flush requested [sessionId]', sessionId);
  }

  async loadConversation(sessionId: string): Promise<string> {
    Logger.debug(this.getClassName(), 'Loading conversation [sessionId]', sessionId);
    return this.workerService.loadConversation(sessionId);
  }
}
