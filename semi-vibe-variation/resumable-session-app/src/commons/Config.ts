import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { ErrorCode } from './ErrorCodes.js';
import { ConfigKeys } from './ConfigKeys.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export class Config {
  private static readonly rootPath = path.resolve(__dirname, '../');

  private constructor() { }

  static {
    const nodeEnv = process.env.NODE_ENV || 'development';
    const envFile = nodeEnv === 'test' ? '.env.test' : '.env';
    // .env files are at project root (one level up from rootPath)
    const envPath = path.resolve(Config.rootPath, '../', envFile);
    dotenv.config({ path: envPath });
  }

  public static getRootPath(): string {
    return Config.rootPath;
  }

  public static get(key: ConfigKeys): string {
    const value = process.env[key];
    if (!value) {
      throw new Error(`${ErrorCode.INTERNAL_ENV_KEY_NOT_FOUND}: Configuration key '${key}' not found`);
    }
    return value;
  }
}
