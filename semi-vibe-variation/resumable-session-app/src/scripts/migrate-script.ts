import { ServiceFactory } from '../impls/ServiceFactory.js';
import { Logger } from '../commons/Logger.js';
import { Config } from '../commons/Config.js';
import { ConfigKeys } from '../commons/ConfigKeys.js';

async function main() {
  const dbPath = Config.get(ConfigKeys.DB_PATH);
  const serviceFactory = new ServiceFactory(dbPath);

  try {
    Logger.debug('migrate-script', 'Starting database migration');
    const migrator = serviceFactory.getMigrator();
    await migrator.migrateToLatest();
    Logger.debug('migrate-script', 'Migration completed successfully');
  } catch (error) {
    Logger.error('migrate-script', 'Migration failed', error as Error);
    process.exit(1);
  } finally {
    serviceFactory.cleanup();
  }
}

main();
