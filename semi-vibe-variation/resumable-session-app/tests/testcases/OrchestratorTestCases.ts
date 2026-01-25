export enum OrchestratorTestCases {
  EXPECT_SESSION_SAVED_ON_SESSION_CREATED = 'Should save session config when session.created is received from OpenAI',
  EXPECT_SESSION_SAVED_ON_SESSION_UPDATED = 'Should save session config when session.updated is received from OpenAI',
  EXPECT_SESSION_RETRIEVED_AND_RESTORED = 'Should retrieve previously saved session config and restore conversation history',
  EXPECT_CONVERSATION_SAVED_WITHOUT_EXISTING_SESSION = 'Should correctly append conversation to new session when no session config exists',
  EXPECT_CONVERSATION_SAVED_WITH_EXISTING_SESSION = 'Should correctly append conversation when session config already exists',
  EXPECT_MULTIPLE_CONVERSATIONS_SAVED_SEQUENTIALLY = 'Should save multiple conversation items sequentially for a session',
  EXPECT_MESSAGE_FORWARDED_TO_CLIENT = 'Should forward messages from OpenAI to client',
  EXPECT_MESSAGE_FORWARDED_TO_OPENAI = 'Should forward messages from client to OpenAI',
  EXPECT_ERROR_FORWARDED_TO_CLIENT = 'Should forward errors to client when OpenAI connection fails',
  EXPECT_CLEANUP_CLOSES_CONNECTIONS = 'Should close voice connection on cleanup',
}
