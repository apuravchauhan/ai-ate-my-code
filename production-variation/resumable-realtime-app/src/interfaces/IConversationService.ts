import type { ConversationEvent } from '../models/index.js';

export interface IConversationService {
  saveConversation(sessionId: string, events: ConversationEvent[]): Promise<void>;
  flushBuffer(sessionId: string): Promise<void>;
  loadConversation(sessionId: string): Promise<string>;
}
