import { LogLevel } from '../../models/LogLevel.js';
import { Config } from './Config.js';
import { ConfigKeys } from '../../models/ConfigKeys.js';

export class Logger {
  private constructor() { }

  static level: LogLevel = LogLevel[Config.get(ConfigKeys.LOG_LEVEL) as keyof typeof LogLevel];

  public static setLevel(level: LogLevel): void {
    Logger.level = level;
  }

  private static shouldLog(level: LogLevel): boolean {
    return level >= Logger.level;
  }

  private static format(className: string, message: string, ...args: any[]): string {
    const now = new Date();
    const timestamp = now.toISOString().replace('T', ' ').replace('Z', '');
    const argsStr = args.length > 0 ? ` - ${JSON.stringify(args)}` : '';
    return `[${timestamp}][${className}] - ${message}${argsStr}`;
  }

  static debug(className: string, message: string, ...args: any[]): void {
    if (Logger.shouldLog(LogLevel.DEBUG)) {
      console.log(Logger.format(className, message, ...args));
    }
  }

  static warn(className: string, message: string, ...args: any[]): void {
    if (Logger.shouldLog(LogLevel.WARN)) {
      console.warn(Logger.format(className, message, ...args));
    }
  }

  static error(className: string, message: string, error: Error, ...args: any[]): void {
    if (Logger.shouldLog(LogLevel.ERROR)) {
      console.error(Logger.format(className, message, ...args));
      if (error && error.stack) {
        console.error(error.stack);
      }
    }
  }
}
