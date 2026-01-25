import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { ServiceFactory } from '../src/impls/ServiceFactory.js';
import { ISessionService } from '../src/interfaces/ISessionService.js';
import fs from 'fs';
import { SessionServiceTestCases } from './testcases/SessionServiceTestCases.js';
import { ErrorCode } from '../src/commons/ErrorCodes.js';
import { SessionConfig } from '../src/interfaces/models/SessionModels.js';

describe('SessionService Tests', () => {
  let serviceFactory: ServiceFactory;
  let sessionService: ISessionService;
  const testDbPath = 'test-session.db';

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

    // Get session service
    sessionService = serviceFactory.getSessionService();
  });

  afterEach(() => {
    // Close database connection
    serviceFactory.cleanup();

    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('SessionService.saveSession()', () => {
    test('should create a new session with valid sessionId and config', async () => {
      const sessionId = 'test-session-123';
      const config: SessionConfig = {
        modalities: ['text', 'audio'],
        instructions: 'You are a helpful assistant',
        voice: 'alloy',
        input_audio_format: 'pcm16',
        output_audio_format: 'pcm16',
        temperature: 0.8,
        max_response_output_tokens: 'inf',
      };

      const session = await sessionService.saveSession(sessionId, config);

      expect(session, SessionServiceTestCases.EXPECT_SESSION_CREATED_WITH_VALID_CONFIG).toBeDefined();
      expect(session.id, SessionServiceTestCases.EXPECT_SESSION_CREATED_WITH_VALID_CONFIG).toBe(sessionId);
      expect(session.config, SessionServiceTestCases.EXPECT_SESSION_CREATED_WITH_VALID_CONFIG).toEqual(config);
      expect(session.created_at, SessionServiceTestCases.EXPECT_SESSION_CREATED_WITH_VALID_CONFIG).toBeDefined();
      expect(session.updated_at, SessionServiceTestCases.EXPECT_SESSION_CREATED_WITH_VALID_CONFIG).toBeDefined();
    });

    test('should update existing session with new config', async () => {
      const sessionId = 'test-session-456';
      const initialConfig: SessionConfig = {
        modalities: ['text'],
        instructions: 'Initial instructions',
        temperature: 0.5,
      };

      const updatedConfig: SessionConfig = {
        modalities: ['text', 'audio'],
        instructions: 'Updated instructions',
        voice: 'echo',
        temperature: 0.9,
      };

      // Create initial session
      const initialSession = await sessionService.saveSession(sessionId, initialConfig);
      expect(initialSession.config.instructions, SessionServiceTestCases.EXPECT_SESSION_UPDATED_WITH_NEW_CONFIG).toBe('Initial instructions');

      // Update session
      const updatedSession = await sessionService.saveSession(sessionId, updatedConfig);

      expect(updatedSession.id, SessionServiceTestCases.EXPECT_SESSION_UPDATED_WITH_NEW_CONFIG).toBe(sessionId);
      expect(updatedSession.config, SessionServiceTestCases.EXPECT_SESSION_UPDATED_WITH_NEW_CONFIG).toEqual(updatedConfig);
      expect(updatedSession.config.instructions, SessionServiceTestCases.EXPECT_SESSION_UPDATED_WITH_NEW_CONFIG).toBe('Updated instructions');
      expect(updatedSession.config.voice, SessionServiceTestCases.EXPECT_SESSION_UPDATED_WITH_NEW_CONFIG).toBe('echo');
      expect(updatedSession.updated_at.getTime(), SessionServiceTestCases.EXPECT_SESSION_UPDATED_WITH_NEW_CONFIG).toBeGreaterThanOrEqual(initialSession.updated_at.getTime());
    });

    test('should throw error when sessionId is missing or empty', async () => {
      const config: SessionConfig = {
        modalities: ['text'],
        instructions: 'Test instructions',
      };

      await expect(async () => {
        await sessionService.saveSession('', config);
      }, SessionServiceTestCases.EXPECT_ERROR_WHEN_SESSIONID_MISSING).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });

    test('should throw error when session config is invalid', async () => {
      const sessionId = 'test-session-789';

      await expect(async () => {
        await sessionService.saveSession(sessionId, null as any);
      }, SessionServiceTestCases.EXPECT_ERROR_WHEN_CONFIG_INVALID).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });
  });

  describe('SessionService.loadSession()', () => {
    test('should retrieve previously saved session config', async () => {
      const sessionId = 'test-session-load-1';
      const config: SessionConfig = {
        modalities: ['text', 'audio'],
        instructions: 'Test retrieval',
        voice: 'shimmer',
        temperature: 0.7,
        turn_detection: {
          type: 'server_vad',
          threshold: 0.5,
          prefix_padding_ms: 300,
          silence_duration_ms: 200,
        },
      };

      // Save session
      await sessionService.saveSession(sessionId, config);

      // Load session
      const loadedSession = await sessionService.loadSession(sessionId);

      expect(loadedSession, SessionServiceTestCases.EXPECT_SESSION_RETRIEVED_BY_ID).not.toBeNull();
      expect(loadedSession!.id, SessionServiceTestCases.EXPECT_SESSION_RETRIEVED_BY_ID).toBe(sessionId);
      expect(loadedSession!.config, SessionServiceTestCases.EXPECT_SESSION_RETRIEVED_BY_ID).toEqual(config);
      expect(loadedSession!.config.voice, SessionServiceTestCases.EXPECT_SESSION_RETRIEVED_BY_ID).toBe('shimmer');
      expect(loadedSession!.config.turn_detection?.type, SessionServiceTestCases.EXPECT_SESSION_RETRIEVED_BY_ID).toBe('server_vad');
    });

    test('should return null for non-existent session', async () => {
      const nonExistentSessionId = 'non-existent-session';

      const session = await sessionService.loadSession(nonExistentSessionId);

      expect(session, SessionServiceTestCases.EXPECT_NULL_FOR_NONEXISTENT_SESSION).toBeNull();
    });

    test('should throw error when sessionId is missing or empty', async () => {
      await expect(async () => {
        await sessionService.loadSession('');
      }, SessionServiceTestCases.EXPECT_ERROR_WHEN_SESSIONID_MISSING).rejects.toThrow(ErrorCode.EXTERNAL_INVALID_INPUT);
    });
  });
});
