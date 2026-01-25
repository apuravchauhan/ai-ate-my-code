import { Kysely } from 'kysely';
import { DatabaseSchema } from '../database/DatabaseSchema.js';
import { IUserRepo } from '../../interfaces/IUserRepo.js';
import { ILoggable } from '../../commons/ILoggable.js';
import type { User } from '../../interfaces/models/UserActivityModels.js';
import { Logger } from '../../commons/Logger.js';

export class UserRepo implements IUserRepo, ILoggable {
  constructor(private db: Kysely<DatabaseSchema>) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async create(firstname: string, lastname: string): Promise<User> {
    Logger.debug(this.getClassName(), 'Creating user [firstname] [lastname]', firstname, lastname);
    const result = await this.db
      .insertInto('users')
      .values({ firstname, lastname })
      .returningAll()
      .executeTakeFirstOrThrow();
    return result;
  }

  async list(): Promise<User[]> {
    Logger.debug(this.getClassName(), 'Listing all users');
    return await this.db
      .selectFrom('users')
      .selectAll()
      .orderBy('id')
      .execute();
  }
}
