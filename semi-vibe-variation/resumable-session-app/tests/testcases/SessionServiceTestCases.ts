export enum SessionServiceTestCases {
  EXPECT_SESSION_CREATED_WITH_VALID_CONFIG = 'Session should be created with valid sessionId and config',
  EXPECT_SESSION_UPDATED_WITH_NEW_CONFIG = 'Session should be updated with new config for existing sessionId',
  EXPECT_SESSION_RETRIEVED_BY_ID = 'Should retrieve previously saved session config',
  EXPECT_NULL_FOR_NONEXISTENT_SESSION = 'Should return null for non-existent session',
  EXPECT_ERROR_WHEN_SESSIONID_MISSING = 'Should throw error when sessionId is missing or empty',
  EXPECT_ERROR_WHEN_CONFIG_INVALID = 'Should throw error when session config is invalid',
}
