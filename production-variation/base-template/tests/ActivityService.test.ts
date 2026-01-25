import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { ServiceFactory } from '../src/factories/ServiceFactory.js';
import { IActivityService } from '../src/interfaces/IActivityService.js';
import fs from 'fs';
import { ErrorCode } from '../src/models/ErrorCodes.js';
import { ActivityType } from '../src/models/ActivityType.js';
import { ActivityServiceTestCases } from './testcases/ActivityServiceTestCases.js';

describe('ActivityService Tests', () => {
  let serviceFactory: ServiceFactory;
  let activityService: IActivityService;
  const testDbPath = 'test-activity.db';

  beforeEach(async () => {
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
    serviceFactory = new ServiceFactory(testDbPath);

    const migrator = serviceFactory.getMigrator();
    await migrator.migrateToLatest();

    activityService = serviceFactory.getActivityService();
  });

  afterEach(async () => {
    await serviceFactory.cleanup();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('ActivityService.log()', () => {
    test(ActivityServiceTestCases.EXPECT_ACTIVITY_LOGGED_FOR_VALID_USER, async () => {
      const userId = 'test-user-123';
      const activity = await activityService.log(userId, ActivityType.LOGIN);

      expect(activity).toBeDefined();
      expect(activity.user_id).toBe(userId);
      expect(activity.activity_name).toBe(ActivityType.LOGIN);
    });

    test(ActivityServiceTestCases.EXPECT_ERROR_WHEN_USERID_MISSING, async () => {
      await expect(() =>
        activityService.log('', ActivityType.LOGIN)
      ).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });
  });

  describe('ActivityService.list()', () => {
    test('should return empty array when user has no activities', async () => {
      const activities = await activityService.list('user-with-no-activities', '2020-01-01', '2030-12-31');
      expect(activities).toEqual([]);
    });

    test(ActivityServiceTestCases.EXPECT_ACTIVITIES_FOR_SPECIFIC_USER, async () => {
      const userId = 'test-user-456';
      await activityService.log(userId, ActivityType.LOGIN);
      await activityService.log(userId, ActivityType.LOGOUT);

      const activities = await activityService.list(userId, '2020-01-01', '2030-12-31');

      expect(activities).toHaveLength(2);
      expect(activities[0].activity_name).toBe(ActivityType.LOGIN);
      expect(activities[1].activity_name).toBe(ActivityType.LOGOUT);
    });
  });
});
