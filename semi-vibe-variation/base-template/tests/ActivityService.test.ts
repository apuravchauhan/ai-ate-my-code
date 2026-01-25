import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { ServiceFactory } from '../src/impls/ServiceFactory.js';
import { IUserService } from '../src/interfaces/IUserService.js';
import { IActivityService } from '../src/interfaces/IActivityService.js';
import fs from 'fs';
import { ActivityServiceTestCases } from './testcases/ActivityServiceTestCases.js';
import { ErrorCode } from '../src/commons/ErrorCodes.js';

describe('ActivityService Tests', () => {
  let serviceFactory: ServiceFactory;
  let userService: IUserService;
  let activityService: IActivityService;
  const testDbPath = 'test-activity.db';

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

    // Get services
    userService = serviceFactory.getUserService();
    activityService = serviceFactory.getActivityService();
  });

  afterEach(() => {
    // Close database connection
    serviceFactory.cleanup();

    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('ActivityService.log()', () => {
    test('should log activity for a valid user', async () => {
      const user = await userService.create('John', 'Doe');
      const activity = await activityService.log(user.id, 'Login');

      expect(activity, ActivityServiceTestCases.EXPECT_ACTIVITY_LOGGED_FOR_VALID_USER).toBeDefined();
      expect(activity.id, ActivityServiceTestCases.EXPECT_ACTIVITY_LOGGED_FOR_VALID_USER).toBe(1);
      expect(activity.user_id, ActivityServiceTestCases.EXPECT_ACTIVITY_LOGGED_FOR_VALID_USER).toBe(user.id);
      expect(activity.activity_name, ActivityServiceTestCases.EXPECT_ACTIVITY_LOGGED_FOR_VALID_USER).toBe('Login');
    });

    test('should throw error when userId is missing', async () => {
      await expect(async () => {
        await activityService.log(0, 'Login');
      }, ActivityServiceTestCases.EXPECT_ERROR_WHEN_USERID_MISSING).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });

    test('should throw error when activityName is missing', async () => {
      const user = await userService.create('John', 'Doe');
      await expect(async () => {
        await activityService.log(user.id, '');
      }, ActivityServiceTestCases.EXPECT_ERROR_WHEN_ACTIVITY_NAME_MISSING).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });
  });

  describe('ActivityService.list()', () => {
    test('should return empty array when user has no activities', async () => {
      const user = await userService.create('John', 'Doe');
      const activities = await activityService.list(user.id);

      expect(activities, ActivityServiceTestCases.EXPECT_EMPTY_ARRAY_WHEN_NO_ACTIVITIES).toEqual([]);
    });

    test('should return all activities for a specific user', async () => {
      const user1 = await userService.create('John', 'Doe');

      await activityService.log(user1.id, 'Login');
      await activityService.log(user1.id, 'View Profile');

      const user1Activities = await activityService.list(user1.id);

      expect(user1Activities, ActivityServiceTestCases.EXPECT_ACTIVITIES_FOR_SPECIFIC_USER).toHaveLength(2);
      expect(user1Activities[0].activity_name, ActivityServiceTestCases.EXPECT_ACTIVITIES_FOR_SPECIFIC_USER).toBe('Login');
      expect(user1Activities[1].activity_name, ActivityServiceTestCases.EXPECT_ACTIVITIES_FOR_SPECIFIC_USER).toBe('View Profile');
    });

  });
});
