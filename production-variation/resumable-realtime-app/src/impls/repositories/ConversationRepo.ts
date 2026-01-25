import { Kysely, sql } from 'kysely';
import { IConversationRepo, ILoggable } from '../../interfaces/index.js';
import { Conversation, ErrorCode } from '../../models/index.js';
import { DatabaseSchema } from '../../database/DatabaseSchema.js';
import { Logger } from '../common/Logger.js';

export class ConversationRepo implements IConversationRepo, ILoggable {
  constructor(private db: Kysely<DatabaseSchema>) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async insert(sessionId: string, conv: string): Promise<Conversation> {
    Logger.debug(this.getClassName(), 'Inserting conversation [sessionId]', sessionId);

    try {
      const result = await this.db
        .insertInto('conversations')
        .values({
          session_id: sessionId,
          conv: conv
        })
        .returningAll()
        .executeTakeFirstOrThrow();

      return result as Conversation;
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to insert conversation [error]', error as Error);
      throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
    }
  }

  async readConversations(sessionId: string, minutesAgo: number): Promise<Conversation[]> {
    Logger.debug(this.getClassName(), 'Reading conversations [sessionId] [minutesAgo]', sessionId, minutesAgo);

    try {
      const results = await this.db
        .selectFrom('conversations')
        .selectAll()
        .where('session_id', '=', sessionId)
        .where('timestamp', '>=', sql<string>`datetime('now', '-' || ${minutesAgo} || ' minutes')`)
        .orderBy('timestamp', 'asc')
        .execute();

      return results as Conversation[];
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to read conversations [error]', error as Error);
      throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
    }
  }
}
