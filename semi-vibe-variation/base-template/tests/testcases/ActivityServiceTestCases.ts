export enum ActivityServiceTestCases {
  EXPECT_ACTIVITY_LOGGED_FOR_VALID_USER = 'Activity should be logged for a valid user',
  EXPECT_ERROR_WHEN_USERID_MISSING = 'Should throw error when userId is missing',
  EXPECT_ERROR_WHEN_ACTIVITY_NAME_MISSING = 'Should throw error when activityName is missing',
  EXPECT_EMPTY_ARRAY_WHEN_NO_ACTIVITIES = 'Should return empty array when user has no activities',
  EXPECT_ACTIVITIES_FOR_SPECIFIC_USER = 'Should return all activities for a specific user',
}
