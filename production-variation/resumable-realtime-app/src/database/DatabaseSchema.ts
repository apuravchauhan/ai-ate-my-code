import { Generated } from 'kysely';

export interface ConversationsTable {
  id: Generated<number>;
  session_id: string;
  conv: string;
  timestamp: Generated<string>;
}

export interface DatabaseSchema {
  conversations: ConversationsTable;
}
