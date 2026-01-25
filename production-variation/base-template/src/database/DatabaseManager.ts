import Database from 'better-sqlite3';
import { Kysely, SqliteDialect, sql } from 'kysely';
import { Logger } from '../impls/common/Logger.js';
import { Config } from '../impls/common/Config.js';
import { ConfigKeys } from '../models/ConfigKeys.js';
import { DatabaseSchema } from './DatabaseSchema.js';
import { ILoggable } from '../interfaces/ILoggable.js';

export class DatabaseManager implements ILoggable {
  private db: Kysely<DatabaseSchema>;
  private sqliteInstance: Database.Database;

  getClassName(): string {
    return this.constructor.name;
  }

  constructor(dbPath?: string) {
    const path = dbPath ?? Config.get(ConfigKeys.DB_PATH);
    Logger.debug(this.getClassName(), 'Initializing database [path]', path);
    this.sqliteInstance = new Database(path);
    this.db = new Kysely<DatabaseSchema>({
      dialect: new SqliteDialect({
        database: this.sqliteInstance,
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
