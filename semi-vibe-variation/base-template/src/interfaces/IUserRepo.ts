import type { User } from './models/UserActivityModels.js';

export interface IUserRepo {
  create(firstname: string, lastname: string): Promise<User>;
  list(): Promise<User[]>;
}
