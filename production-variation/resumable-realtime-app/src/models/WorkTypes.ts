import { ConversationEvent } from './ConversationEvent.js';

export enum WorkType {
  SAVE_CONVERSATION = 'SAVE_CONVERSATION',
  LOAD_CONVERSATION = 'LOAD_CONVERSATION',
  LOAD_CONVERSATION_RESPONSE = 'LOAD_CONVERSATION_RESPONSE',
  CONVERSATION_RESPONSE = 'CONVERSATION_RESPONSE',
  SHUTDOWN = 'SHUTDOWN',
}

export interface ConversationWorkData {
  sessionId: string;
  events: ConversationEvent[];
}

export interface LoadConversationWorkData {
  sessionId: string;
}

export interface WorkTypeDataMap {
  [WorkType.SAVE_CONVERSATION]: ConversationWorkData;
  [WorkType.LOAD_CONVERSATION]: LoadConversationWorkData;
}
