import { IConversationProcessingService, IConversationRepo, ILoggable } from '../../interfaces/index.js';
import { ConversationEvent, ConversationEventType } from '../../models/index.js';
import { Logger } from '../common/Logger.js';

export class ConversationProcessingOpenAI implements IConversationProcessingService, ILoggable {
  constructor(private conversationRepo: IConversationRepo) {}

  getClassName(): string {
    return this.constructor.name;
  }

  async processAndSave(sessionId: string, events: ConversationEvent[]): Promise<void> {
    Logger.debug(this.getClassName(), 'Processing conversation [sessionId] [eventCount]', sessionId, events.length);

    const convString = this.formatConversation(events);

    if (convString.length > 0) {
      await this.conversationRepo.insert(sessionId, convString);
      Logger.debug(this.getClassName(), 'Saved conversation [sessionId]', sessionId);
    }
  }

  async loadConversation(sessionId: string): Promise<string> {
    Logger.debug(this.getClassName(), 'Loading conversation [sessionId]', sessionId);

    const conversations = await this.conversationRepo.readConversations(sessionId, 30);
    const convString = conversations.map(c => c.conv).join('\n');

    Logger.debug(this.getClassName(), 'Loaded conversation [sessionId] [length]', sessionId, convString.length);
    return convString;
  }

  private formatConversation(events: ConversationEvent[]): string {
    return events
      .map(event => {
        const role = event.type === ConversationEventType.USER_TRANSCRIPT ? 'user' : 'agent';
        const transcript = this.extractTranscript(event.transcript, event.type);
        return `${role}:${transcript}`;
      })
      .filter(line => line.split(':')[1])
      .join('\n');
  }

  private extractTranscript(rawPayload: string, eventType: ConversationEventType): string {
    try {
      const parsed = JSON.parse(rawPayload);
      if (eventType === ConversationEventType.USER_TRANSCRIPT) {
        return parsed.transcript || '';
      } else {
        return parsed.transcript || '';
      }
    } catch (err) {
      Logger.error(this.getClassName(), 'Failed to parse transcript payload [error]', err as Error);
      return '';
    }
  }
}
