import { Generated } from 'kysely';

export interface SessionsTable {
  id: string;
  openai_session_id: string | null;
  config: string;
  created_at: number;
  updated_at: number;
}

export interface ConversationItemsTable {
  id: Generated<number>;
  session_id: string;
  item_type: string;
  item_data: string;
  created_at: number;
}

export interface DatabaseSchema {
  sessions: SessionsTable;
  conversation_items: ConversationItemsTable;
}
