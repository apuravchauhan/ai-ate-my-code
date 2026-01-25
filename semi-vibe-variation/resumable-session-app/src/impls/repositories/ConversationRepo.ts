import { Kysely } from 'kysely';
import { DatabaseSchema } from '../database/DatabaseSchema.js';
import { IConversationRepo } from '../../interfaces/IConversationRepo.js';
import { ILoggable } from '../../commons/ILoggable.js';
import type { ConversationItem } from '../../interfaces/models/SessionModels.js';
import { Logger } from '../../commons/Logger.js';

export class ConversationRepo implements IConversationRepo, ILoggable {
  constructor(private db: Kysely<DatabaseSchema>) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async create(
    sessionId: string,
    itemType: string,
    itemData: any
  ): Promise<ConversationItem> {
    Logger.debug(this.getClassName(), 'Creating conversation item [sessionId] [itemType]', sessionId, itemType);
    const now = Date.now();
    const result = await this.db
      .insertInto('conversation_items')
      .values({
        session_id: sessionId,
        item_type: itemType,
        item_data: JSON.stringify(itemData),
        created_at: now,
      })
      .executeTakeFirstOrThrow();

    return {
      id: Number(result.insertId),
      session_id: sessionId,
      item_type: itemType,
      item_data: itemData,
      created_at: new Date(now),
    };
  }

  async findBySessionId(sessionId: string): Promise<ConversationItem[]> {
    Logger.debug(this.getClassName(), 'Finding conversation items by session ID [sessionId]', sessionId);
    const results = await this.db
      .selectFrom('conversation_items')
      .selectAll()
      .where('session_id', '=', sessionId)
      .orderBy('id', 'asc')
      .execute();

    return results.map((row) => ({
      id: row.id,
      session_id: row.session_id,
      item_type: row.item_type,
      item_data: JSON.parse(row.item_data),
      created_at: new Date(row.created_at),
    }));
  }
}
