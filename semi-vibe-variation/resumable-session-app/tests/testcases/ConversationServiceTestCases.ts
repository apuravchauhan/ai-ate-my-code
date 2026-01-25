export enum ConversationServiceTestCases {
  EXPECT_CONVERSATION_SAVED_WITHOUT_SESSION = 'Conversation should be saved when no session config exists',
  EXPECT_CONVERSATION_SAVED_WITH_SESSION = 'Conversation should be saved when session exists',
  EXPECT_CONVERSATIONS_LOADED_FOR_SESSION = 'Should load all conversation items for a session',
  EXPECT_EMPTY_ARRAY_FOR_NONEXISTENT_SESSION = 'Should return empty array for non-existent session',
  EXPECT_ERROR_WHEN_SESSIONID_MISSING = 'Should throw error when sessionId is missing or empty',
  EXPECT_ERROR_WHEN_ITEM_TYPE_MISSING = 'Should throw error when itemType is missing or empty',
  EXPECT_ERROR_WHEN_ITEM_DATA_INVALID = 'Should throw error when itemData is invalid',
}
