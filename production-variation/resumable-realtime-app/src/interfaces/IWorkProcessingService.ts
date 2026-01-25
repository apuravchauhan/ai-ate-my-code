import type { ConversationWorkData, LoadConversationWorkData } from '../models/index.js';

export interface IWorkProcessingService {
  enqueueConversationTask(requestId: string, data: ConversationWorkData): void;
  enqueueLoadConversationTask(requestId: string, data: LoadConversationWorkData): void;
  stop(): void;
}
