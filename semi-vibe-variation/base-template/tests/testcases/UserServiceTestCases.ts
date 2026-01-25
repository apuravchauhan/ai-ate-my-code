export enum UserServiceTestCases {
  EXPECT_USER_CREATED_WITH_VALID_DATA = 'User should be created with valid firstname and lastname',
  EXPECT_ERROR_WHEN_FIRSTNAME_MISSING = 'Should throw error when firstname is missing',
  EXPECT_EMPTY_ARRAY_WHEN_NO_USERS = 'Should return empty array when no users exist',
  EXPECT_ALL_USERS_RETURNED = 'Should return all users',
}
