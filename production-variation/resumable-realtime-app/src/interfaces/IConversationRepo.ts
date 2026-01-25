import type { Conversation } from '../models/index.js';

export interface IConversationRepo {
  insert(sessionId: string, conv: string): Promise<Conversation>;
  readConversations(sessionId: string, minutesAgo: number): Promise<Conversation[]>;
}
