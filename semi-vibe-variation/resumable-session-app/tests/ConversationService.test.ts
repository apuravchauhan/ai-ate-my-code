import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { ServiceFactory } from '../src/impls/ServiceFactory.js';
import { ISessionService } from '../src/interfaces/ISessionService.js';
import { IConversationService } from '../src/interfaces/IConversationService.js';
import fs from 'fs';
import { ConversationServiceTestCases } from './testcases/ConversationServiceTestCases.js';
import { ErrorCode } from '../src/commons/ErrorCodes.js';
import { SessionConfig } from '../src/interfaces/models/SessionModels.js';

describe('ConversationService Tests', () => {
  let serviceFactory: ServiceFactory;
  let sessionService: ISessionService;
  let conversationService: IConversationService;
  const testDbPath = 'test-conversation.db';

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
    sessionService = serviceFactory.getSessionService();
    conversationService = serviceFactory.getConversationService();
  });

  afterEach(() => {
    // Close database connection
    serviceFactory.cleanup();

    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('ConversationService.saveConversationItem()', () => {
    test('should save conversation when no session config exists', async () => {
      const sessionId = 'session-no-config';

      // Create a session with minimal/empty config first (req.txt test case #3)
      await sessionService.saveSession(sessionId, {});

      const itemType = 'message';
      const itemData = {
        role: 'user',
        content: [{ type: 'text', text: 'Hello, how are you?' }],
      };

      const conversationItem = await conversationService.saveConversationItem(
        sessionId,
        itemType,
        itemData
      );

      expect(conversationItem, ConversationServiceTestCases.EXPECT_CONVERSATION_SAVED_WITHOUT_SESSION).toBeDefined();
      expect(conversationItem.id, ConversationServiceTestCases.EXPECT_CONVERSATION_SAVED_WITHOUT_SESSION).toBe(1);
      expect(conversationItem.session_id, ConversationServiceTestCases.EXPECT_CONVERSATION_SAVED_WITHOUT_SESSION).toBe(sessionId);
      expect(conversationItem.item_type, ConversationServiceTestCases.EXPECT_CONVERSATION_SAVED_WITHOUT_SESSION).toBe(itemType);
      expect(conversationItem.item_data, ConversationServiceTestCases.EXPECT_CONVERSATION_SAVED_WITHOUT_SESSION).toEqual(itemData);
      expect(conversationItem.created_at, ConversationServiceTestCases.EXPECT_CONVERSATION_SAVED_WITHOUT_SESSION).toBeDefined();
    });

    test('should save conversation when session exists', async () => {
      const sessionId = 'session-with-config';
      const config: SessionConfig = {
        modalities: ['text'],
        instructions: 'You are a helpful assistant',
        temperature: 0.7,
      };

      // Create session first
      await sessionService.saveSession(sessionId, config);

      const itemType = 'message';
      const itemData = {
        role: 'assistant',
        content: [{ type: 'text', text: 'I am doing well, thank you!' }],
      };

      const conversationItem = await conversationService.saveConversationItem(
        sessionId,
        itemType,
        itemData
      );

      expect(conversationItem, ConversationServiceTestCases.EXPECT_CONVERSATION_SAVED_WITH_SESSION).toBeDefined();
      expect(conversationItem.session_id, ConversationServiceTestCases.EXPECT_CONVERSATION_SAVED_WITH_SESSION).toBe(sessionId);
      expect(conversationItem.item_type, ConversationServiceTestCases.EXPECT_CONVERSATION_SAVED_WITH_SESSION).toBe(itemType);
      expect(conversationItem.item_data, ConversationServiceTestCases.EXPECT_CONVERSATION_SAVED_WITH_SESSION).toEqual(itemData);
    });

    test('should throw error when sessionId is missing or empty', async () => {
      const itemType = 'message';
      const itemData = { role: 'user', content: 'Hello' };

      await expect(async () => {
        await conversationService.saveConversationItem('', itemType, itemData);
      }, ConversationServiceTestCases.EXPECT_ERROR_WHEN_SESSIONID_MISSING).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });

    test('should throw error when itemType is missing or empty', async () => {
      const sessionId = 'test-session';
      const itemData = { role: 'user', content: 'Hello' };

      await expect(async () => {
        await conversationService.saveConversationItem(sessionId, '', itemData);
      }, ConversationServiceTestCases.EXPECT_ERROR_WHEN_ITEM_TYPE_MISSING).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });

    test('should throw error when itemData is invalid', async () => {
      const sessionId = 'test-session';
      const itemType = 'message';

      await expect(async () => {
        await conversationService.saveConversationItem(sessionId, itemType, null as any);
      }, ConversationServiceTestCases.EXPECT_ERROR_WHEN_ITEM_DATA_INVALID).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });
  });

  describe('ConversationService.loadSessionConversation()', () => {
    test('should load all conversation items for a session', async () => {
      const sessionId = 'session-with-conversation';
      const config: SessionConfig = {
        modalities: ['text', 'audio'],
        instructions: 'Test conversation loading',
      };

      // Create session
      await sessionService.saveSession(sessionId, config);

      // Save multiple conversation items
      const item1Data = {
        role: 'user',
        content: [{ type: 'text', text: 'First message' }],
      };
      const item2Data = {
        role: 'assistant',
        content: [{ type: 'text', text: 'First response' }],
      };
      const item3Data = {
        role: 'user',
        content: [{ type: 'text', text: 'Second message' }],
      };

      await conversationService.saveConversationItem(sessionId, 'message', item1Data);
      await conversationService.saveConversationItem(sessionId, 'message', item2Data);
      await conversationService.saveConversationItem(sessionId, 'message', item3Data);

      // Load conversation
      const conversation = await conversationService.loadSessionConversation(sessionId);

      expect(conversation, ConversationServiceTestCases.EXPECT_CONVERSATIONS_LOADED_FOR_SESSION).toHaveLength(3);
      expect(conversation[0].item_data, ConversationServiceTestCases.EXPECT_CONVERSATIONS_LOADED_FOR_SESSION).toEqual(item1Data);
      expect(conversation[1].item_data, ConversationServiceTestCases.EXPECT_CONVERSATIONS_LOADED_FOR_SESSION).toEqual(item2Data);
      expect(conversation[2].item_data, ConversationServiceTestCases.EXPECT_CONVERSATIONS_LOADED_FOR_SESSION).toEqual(item3Data);
      expect(conversation[0].item_type, ConversationServiceTestCases.EXPECT_CONVERSATIONS_LOADED_FOR_SESSION).toBe('message');

      // Verify order (should be chronological)
      expect(conversation[0].created_at.getTime(), ConversationServiceTestCases.EXPECT_CONVERSATIONS_LOADED_FOR_SESSION).toBeLessThanOrEqual(conversation[1].created_at.getTime());
      expect(conversation[1].created_at.getTime(), ConversationServiceTestCases.EXPECT_CONVERSATIONS_LOADED_FOR_SESSION).toBeLessThanOrEqual(conversation[2].created_at.getTime());
    });

    test('should return empty array for non-existent session', async () => {
      const nonExistentSessionId = 'non-existent-session';

      const conversation = await conversationService.loadSessionConversation(nonExistentSessionId);

      expect(conversation, ConversationServiceTestCases.EXPECT_EMPTY_ARRAY_FOR_NONEXISTENT_SESSION).toEqual([]);
    });

    test('should throw error when sessionId is missing or empty', async () => {
      await expect(async () => {
        await conversationService.loadSessionConversation('');
      }, ConversationServiceTestCases.EXPECT_ERROR_WHEN_SESSIONID_MISSING).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });
  });

  describe('ConversationService Integration Tests', () => {
    test('should handle multiple sessions independently', async () => {
      const session1Id = 'session-1';
      const session2Id = 'session-2';

      // Create two sessions
      await sessionService.saveSession(session1Id, { modalities: ['text'] });
      await sessionService.saveSession(session2Id, { modalities: ['audio'] });

      // Add conversations to each session
      await conversationService.saveConversationItem(session1Id, 'message', { text: 'Session 1 message' });
      await conversationService.saveConversationItem(session2Id, 'message', { text: 'Session 2 message' });

      // Load conversations
      const conv1 = await conversationService.loadSessionConversation(session1Id);
      const conv2 = await conversationService.loadSessionConversation(session2Id);

      expect(conv1).toHaveLength(1);
      expect(conv2).toHaveLength(1);
      expect(conv1[0].item_data.text).toBe('Session 1 message');
      expect(conv2[0].item_data.text).toBe('Session 2 message');
    });
  });
});
