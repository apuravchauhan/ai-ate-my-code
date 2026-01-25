import { Migrator as KyselyMigrator, FileMigrationProvider } from 'kysely';
import { promises as fs } from 'fs';
import path from 'path';
import { DatabaseManager } from './DatabaseManager.js';
import { Logger } from '../../commons/Logger.js';
import { Config } from '../../commons/Config.js';
import { ConfigKeys } from '../../commons/ConfigKeys.js';

export class Migrator {
  private migrator: KyselyMigrator;

  constructor(dbManager: DatabaseManager) {
    const db = dbManager.getDb();
    const migrationsPath = path.join(Config.getRootPath(), Config.get(ConfigKeys.MIGRATIONS_PATH));

    this.migrator = new KyselyMigrator({
      db,
      provider: new FileMigrationProvider({
        fs,
        path,
        migrationFolder: migrationsPath,
      }),
    });
  }

  async migrateToLatest(): Promise<void> {
    try {
      const { error, results } = await this.migrator.migrateToLatest();

      results?.forEach((it) => {
        if (it.status === 'Success') {
          console.log(`✓ Migration "${it.migrationName}" executed successfully`);
        } else if (it.status === 'Error') {
          console.error(`✗ Failed to execute migration "${it.migrationName}"`);
        }
      });

      if (error) {
        Logger.error('Migrator', 'Failed to migrate', error as Error);
        throw error;
      }

      console.log('\n✓ All migrations completed successfully');
    } catch (error) {
      Logger.error('Migrator', 'Migration error', error as Error);
      throw error;
    }
  }
}
