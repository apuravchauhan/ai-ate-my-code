import { ServiceFactory } from '../factories/ServiceFactory.js';
import { Logger } from '../impls/common/Logger.js';

const CLASS_NAME = 'MigrateScript';

async function main(): Promise<void> {
  Logger.debug(CLASS_NAME, 'Running migrations');

  const serviceFactory = new ServiceFactory();

  try {
    const migrator = serviceFactory.getMigrator();
    await migrator.migrateToLatest();
    Logger.debug(CLASS_NAME, 'Migrations completed');
  } finally {
    await serviceFactory.cleanup();
  }
}

main().catch((error) => {
  Logger.error(CLASS_NAME, 'Migration failed [error]', error);
  process.exit(1);
});
