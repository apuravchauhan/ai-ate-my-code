import type { WorkTypeDataMap } from '../models/index.js';

export interface IWorkerService {
  submitWork<T extends keyof WorkTypeDataMap>(workType: T, data: WorkTypeDataMap[T]): Promise<string>;
  loadConversation(sessionId: string): Promise<string>;
  cleanup(): Promise<void>;
}
