import type { ConversationEvent } from '../models/index.js';

export interface IConversationProcessingService {
  processAndSave(sessionId: string, events: ConversationEvent[]): Promise<void>;
  loadConversation(sessionId: string): Promise<string>;
}
