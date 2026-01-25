import { ServiceFactory } from '../factories/ServiceFactory.js';
import { Logger } from '../impls/common/Logger.js';

const CLASS_NAME = 'ServerScript';

async function main(): Promise<void> {
  Logger.debug(CLASS_NAME, 'Starting server');

  const serviceFactory = new ServiceFactory();

  const migrator = serviceFactory.getMigrator();
  await migrator.migrateToLatest();

  const webSocketServer = serviceFactory.getWebSocketServer();
  webSocketServer.start();

  const shutdown = async (signal: string): Promise<void> => {
    Logger.debug(CLASS_NAME, 'Received shutdown signal [signal]', signal);
    await serviceFactory.cleanup();
    process.exit(0);
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((error) => {
  Logger.error(CLASS_NAME, 'Server failed to start [error]', error);
  process.exit(1);
});
