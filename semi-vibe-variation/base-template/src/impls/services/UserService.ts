import { IUserService } from '../../interfaces/IUserService.js';
import { IUserRepo } from '../../interfaces/IUserRepo.js';
import { ILoggable } from '../../commons/ILoggable.js';
import type { User } from '../../interfaces/models/UserActivityModels.js';
import { ErrorCode } from '../../commons/ErrorCodes.js';
import { Logger } from '../../commons/Logger.js';

export class UserService implements IUserService, ILoggable {
  constructor(private userRepo: IUserRepo) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async create(firstname: string, lastname: string): Promise<User> {
    Logger.debug(this.getClassName(), 'Creating user [firstname] [lastname]', firstname, lastname);

    if (!firstname || !lastname) {
      throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
    }

    try {
      const user = await this.userRepo.create(firstname, lastname);
      Logger.debug(this.getClassName(), 'User created successfully [id]', user.id);
      return user;
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to create user', error as Error);
      throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
    }
  }

  async list(): Promise<User[]> {
    Logger.debug(this.getClassName(), 'Listing all users');
    try {
      return await this.userRepo.list();
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to list users', error as Error);
      throw new Error(ErrorCode.INTERNAL_DATABASE_ERROR, { cause: error });
    }
  }
}
