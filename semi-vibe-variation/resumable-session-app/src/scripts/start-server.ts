import { Server } from '../impls/server/Server.js';
import { Config } from '../commons/Config.js';
import { ConfigKeys } from '../commons/ConfigKeys.js';
import { Logger } from '../commons/Logger.js';
import { LogLevel } from '../commons/LogLevel.js';

async function main() {
  try {
    // Set log level from config (default to DEBUG)
    const logLevelStr = process.env[ConfigKeys.LOG_LEVEL] || 'DEBUG';
    const logLevel = LogLevel[logLevelStr as keyof typeof LogLevel] ?? LogLevel.DEBUG;
    Logger.setLevel(logLevel);
    Logger.debug('start-server', 'Log level set', logLevelStr);

    // Get configuration
    const apiKey = Config.get(ConfigKeys.OPENAI_API_KEY);
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY is required but not set in environment');
    }

    const serverPort = parseInt(Config.get(ConfigKeys.SERVER_PORT), 10);
    if (isNaN(serverPort)) {
      throw new Error('SERVER_PORT must be a valid number');
    }

    const dbPath = Config.get(ConfigKeys.DB_PATH);

    Logger.debug('start-server', 'Configuration loaded', {
      serverPort,
      dbPath,
      hasApiKey: !!apiKey
    });

    // Create and start server
    Logger.debug('start-server', 'Creating server instance');
    const server = new Server(serverPort, apiKey, dbPath);

    Logger.debug('start-server', 'Starting server');
    await server.start();

    // Setup graceful shutdown handlers
    const shutdown = () => {
      Logger.debug('start-server', 'Shutdown signal received');
      console.log('\nShutting down gracefully...');

      try {
        server.stop();
        Logger.debug('start-server', 'Server stopped successfully');
        process.exit(0);
      } catch (error) {
        Logger.error('start-server', 'Error during shutdown', error as Error);
        process.exit(1);
      }
    };

    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);

    Logger.debug('start-server', 'Server startup complete');
    console.log('Server is running. Press Ctrl+C to stop.\n');
  } catch (error) {
    Logger.error('start-server', 'Failed to start server', error as Error);
    console.error('\nFailed to start server:', (error as Error).message);
    process.exit(1);
  }
}

main();
