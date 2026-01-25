import Database from 'better-sqlite3';
import { Kysely, SqliteDialect } from 'kysely';
import { Logger } from '../../commons/Logger.js';
import { Config } from '../../commons/Config.js';
import { ConfigKeys } from '../../commons/ConfigKeys.js';
import { DatabaseSchema } from './DatabaseSchema.js';
import { ILoggable } from '../../commons/ILoggable.js';

export class DatabaseManager implements ILoggable {
  private db: Kysely<DatabaseSchema>;

  getClassName(): string {
    return this.constructor.name;
  }

  constructor(dbPath?: string) {
    const path = dbPath ?? Config.get(ConfigKeys.DB_PATH);
    Logger.debug(this.getClassName(), 'Initializing database [path]', path);
    const sqliteInstance = new Database(path);
    this.db = new Kysely<DatabaseSchema>({
      dialect: new SqliteDialect({
        database: sqliteInstance,
      }),
    });
    Logger.debug(this.getClassName(), 'Database initialized successfully');
  }

  getDb(): Kysely<DatabaseSchema> {
    return this.db;
  }

  cleanup(): void {
    this.db.destroy();
  }
}
