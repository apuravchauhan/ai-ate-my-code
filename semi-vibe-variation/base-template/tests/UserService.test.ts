import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { ServiceFactory } from '../src/impls/ServiceFactory.js';
import { IUserService } from '../src/interfaces/IUserService.js';
import fs from 'fs';
import { UserServiceTestCases } from './testcases/UserServiceTestCases.js';
import { ErrorCode } from '../src/commons/ErrorCodes.js';

describe('UserService Tests', () => {
  let serviceFactory: ServiceFactory;
  let userService: IUserService;
  const testDbPath = 'test-user.db';

  beforeEach(async () => {
    // Remove test database if it exists
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }

    // Create service factory with test database
    serviceFactory = new ServiceFactory(testDbPath);

    // Run migrations
    const migrator = serviceFactory.getMigrator();
    await migrator.migrateToLatest();

    // Get user service
    userService = serviceFactory.getUserService();
  });

  afterEach(() => {
    // Close database connection
    serviceFactory.cleanup();

    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('UserService.create()', () => {
    test('should create a new user with firstname and lastname', async () => {
      const user = await userService.create('Apurav', 'Chauhan');

      expect(user, UserServiceTestCases.EXPECT_USER_CREATED_WITH_VALID_DATA).toBeDefined();
      expect(user.id, UserServiceTestCases.EXPECT_USER_CREATED_WITH_VALID_DATA).toBe(1);
      expect(user.firstname, UserServiceTestCases.EXPECT_USER_CREATED_WITH_VALID_DATA).toBe('Apurav');
      expect(user.lastname, UserServiceTestCases.EXPECT_USER_CREATED_WITH_VALID_DATA).toBe('Chauhan');
      expect(user.created_at, UserServiceTestCases.EXPECT_USER_CREATED_WITH_VALID_DATA).toBeDefined();
    });

    test('should throw error when firstname is missing', async () => {
      await expect(async () => {
        await userService.create('', 'Doe');
      }, UserServiceTestCases.EXPECT_ERROR_WHEN_FIRSTNAME_MISSING).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });

  });

  describe('UserService.list()', () => {
    test('should return empty array when no users exist', async () => {
      const users = await userService.list();

      expect(users, UserServiceTestCases.EXPECT_EMPTY_ARRAY_WHEN_NO_USERS).toEqual([]);
    });

    test('should return all users', async () => {
      await userService.create('John', 'Doe');
      await userService.create('Jane', 'Smith');
      await userService.create('Bob', 'Johnson');

      const users = await userService.list();

      expect(users, UserServiceTestCases.EXPECT_ALL_USERS_RETURNED).toHaveLength(3);
      expect(users[0].firstname, UserServiceTestCases.EXPECT_ALL_USERS_RETURNED).toBe('John');
      expect(users[1].firstname, UserServiceTestCases.EXPECT_ALL_USERS_RETURNED).toBe('Jane');
      expect(users[2].firstname, UserServiceTestCases.EXPECT_ALL_USERS_RETURNED).toBe('Bob');
    });
  });
});
