import { Kysely } from 'kysely';
import { DatabaseSchema } from '../database/DatabaseSchema.js';
import { ISessionRepo } from '../../interfaces/ISessionRepo.js';
import { ILoggable } from '../../commons/ILoggable.js';
import type { Session, SessionConfig } from '../../interfaces/models/SessionModels.js';
import { Logger } from '../../commons/Logger.js';

export class SessionRepo implements ISessionRepo, ILoggable {
  constructor(private db: Kysely<DatabaseSchema>) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async findById(sessionId: string): Promise<Session | null> {
    Logger.debug(this.getClassName(), 'Finding session by ID [sessionId]', sessionId);
    const result = await this.db
      .selectFrom('sessions')
      .selectAll()
      .where('id', '=', sessionId)
      .executeTakeFirst();

    if (!result) {
      return null;
    }

    return {
      id: result.id,
      openai_session_id: result.openai_session_id ?? undefined,
      config: JSON.parse(result.config),
      created_at: new Date(result.created_at),
      updated_at: new Date(result.updated_at),
    };
  }

  async create(sessionId: string, config: SessionConfig): Promise<Session> {
    Logger.debug(this.getClassName(), 'Creating session [sessionId]', sessionId);
    const now = Date.now();
    await this.db
      .insertInto('sessions')
      .values({
        id: sessionId,
        openai_session_id: null,
        config: JSON.stringify(config),
        created_at: now,
        updated_at: now,
      })
      .execute();

    return {
      id: sessionId,
      config,
      created_at: new Date(now),
      updated_at: new Date(now),
    };
  }

  async update(sessionId: string, config: SessionConfig): Promise<Session> {
    Logger.debug(this.getClassName(), 'Updating session [sessionId]', sessionId);
    const now = Date.now();
    await this.db
      .updateTable('sessions')
      .set({
        config: JSON.stringify(config),
        updated_at: now,
      })
      .where('id', '=', sessionId)
      .execute();

    const result = await this.db
      .selectFrom('sessions')
      .selectAll()
      .where('id', '=', sessionId)
      .executeTakeFirstOrThrow();

    return {
      id: result.id,
      openai_session_id: result.openai_session_id ?? undefined,
      config: JSON.parse(result.config),
      created_at: new Date(result.created_at),
      updated_at: new Date(result.updated_at),
    };
  }
}
