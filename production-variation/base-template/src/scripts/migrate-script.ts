import { ServiceFactory } from '../factories/ServiceFactory.js';

async function main() {
  const serviceFactory = new ServiceFactory();
  try {
    const migrator = serviceFactory.getMigrator();
    await migrator.migrateToLatest();
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await serviceFactory.cleanup();
  }
}

main();
