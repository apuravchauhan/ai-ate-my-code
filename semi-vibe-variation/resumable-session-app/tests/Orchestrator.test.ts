import { describe, test, expect, beforeEach, afterEach, vi } from 'vitest';
import { Orchestrator } from '../src/impls/orchestrator/Orchestrator.js';
import { ServiceFactory } from '../src/impls/ServiceFactory.js';
import { ISessionService } from '../src/interfaces/ISessionService.js';
import { IConversationService } from '../src/interfaces/IConversationService.js';
import { SessionConfig } from '../src/interfaces/models/SessionModels.js';
import { OrchestratorTestCases } from './testcases/OrchestratorTestCases.js';
import fs from 'fs';
import WebSocket from 'ws';

// Mock WebSocket
class MockWebSocket {
  readyState = WebSocket.OPEN;
  sentMessages: any[] = [];

  send(data: string) {
    this.sentMessages.push(JSON.parse(data));
  }

  close() {
    this.readyState = WebSocket.CLOSED;
  }
}

// Mock VoiceConnectionOpenAI
vi.mock('../src/impls/connections/VoiceConnectionOpenAI.js', () => {
  return {
    VoiceConnectionOpenAI: class MockVoiceConnection {
      private callbacks: any;
      public sentMessages: any[] = [];
      public isConnected = false;

      constructor(apiKey: string, callbacks: any) {
        this.callbacks = callbacks;
      }

      async connect(sessionConfig?: SessionConfig): Promise<void> {
        this.isConnected = true;
        // Simulate connection established
        setTimeout(() => {
          if (this.callbacks && this.callbacks.onConnect) {
            this.callbacks.onConnect();
          }
        }, 10);
      }

      send(message: any): void {
        if (!this.isConnected) {
          throw new Error('WebSocket is not connected');
        }
        this.sentMessages.push(message);
      }

      close(): void {
        this.isConnected = false;
      }

      // Helper method to simulate receiving message from OpenAI
      simulateMessage(message: any): void {
        if (this.callbacks && this.callbacks.onMessage) {
          this.callbacks.onMessage(message);
        }
      }

      // Helper method to simulate error
      simulateError(error: Error): void {
        if (this.callbacks && this.callbacks.onError) {
          this.callbacks.onError(error);
        }
      }
    }
  };
});

describe('Orchestrator Tests', () => {
  let serviceFactory: ServiceFactory;
  let sessionService: ISessionService;
  let conversationService: IConversationService;
  let mockClientSocket: MockWebSocket;
  const testDbPath = 'test-orchestrator.db';
  const testApiKey = 'test-api-key';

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

    // Create mock client socket
    mockClientSocket = new MockWebSocket();
  });

  afterEach(() => {
    // Close database connection
    serviceFactory.cleanup();

    // Clean up test database
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  describe('Session Creation and Persistence', () => {
    test('should save session config when session.created is received', async () => {
      const sessionId = 'test-session-new-1';
      const sessionConfig: SessionConfig = {
        modalities: ['text', 'audio'],
        instructions: 'You are a helpful assistant',
        voice: 'alloy',
        input_audio_format: 'pcm16',
        output_audio_format: 'pcm16',
        temperature: 0.8,
      };

      // Create orchestrator for NEW session (existingSession = null)
      const orchestrator = new Orchestrator(
        mockClientSocket as any,
        sessionService,
        conversationService,
        sessionId,
        null, // No existing session
        testApiKey
      );

      await orchestrator.initialize();

      // Simulate session.created message from OpenAI
      const sessionCreatedMessage = {
        type: 'session.created',
        session: sessionConfig
      };

      await orchestrator.onMessage(sessionCreatedMessage);

      // Wait a bit for async operations
      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify session was saved to database
      const savedSession = await sessionService.loadSession(sessionId);
      expect(savedSession, OrchestratorTestCases.EXPECT_SESSION_SAVED_ON_SESSION_CREATED).not.toBeNull();
      expect(savedSession!.id, OrchestratorTestCases.EXPECT_SESSION_SAVED_ON_SESSION_CREATED).toBe(sessionId);
      expect(savedSession!.config, OrchestratorTestCases.EXPECT_SESSION_SAVED_ON_SESSION_CREATED).toEqual(sessionConfig);

      // Cleanup
      orchestrator.cleanup();
    });

    test('should save session config when session.updated is received', async () => {
      const sessionId = 'test-session-update-1';
      const initialConfig: SessionConfig = {
        modalities: ['text'],
        instructions: 'Initial',
        temperature: 0.5,
      };

      const updatedConfig: SessionConfig = {
        modalities: ['text', 'audio'],
        instructions: 'Updated instructions',
        voice: 'echo',
        temperature: 0.9,
      };

      // Create orchestrator for NEW session
      const orchestrator = new Orchestrator(
        mockClientSocket as any,
        sessionService,
        conversationService,
        sessionId,
        null,
        testApiKey
      );

      await orchestrator.initialize();

      // First send session.created
      await orchestrator.onMessage({
        type: 'session.created',
        session: initialConfig
      });

      await new Promise(resolve => setTimeout(resolve, 50));

      // Then send session.updated
      await orchestrator.onMessage({
        type: 'session.updated',
        session: updatedConfig
      });

      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify updated session was saved
      const savedSession = await sessionService.loadSession(sessionId);
      expect(savedSession, OrchestratorTestCases.EXPECT_SESSION_SAVED_ON_SESSION_UPDATED).not.toBeNull();
      expect(savedSession!.config, OrchestratorTestCases.EXPECT_SESSION_SAVED_ON_SESSION_UPDATED).toEqual(updatedConfig);
      expect(savedSession!.config.instructions, OrchestratorTestCases.EXPECT_SESSION_SAVED_ON_SESSION_UPDATED).toBe('Updated instructions');

      // Cleanup
      orchestrator.cleanup();
    });
  });

  describe('Session Retrieval and Restoration', () => {
    test('should retrieve previously saved session config', async () => {
      const sessionId = 'test-session-retrieve-1';
      const sessionConfig: SessionConfig = {
        modalities: ['text', 'audio'],
        instructions: 'Existing session',
        voice: 'shimmer',
        temperature: 0.7,
        turn_detection: {
          type: 'server_vad',
          threshold: 0.5,
          prefix_padding_ms: 300,
          silence_duration_ms: 200,
        },
      };

      // First, save a session
      await sessionService.saveSession(sessionId, sessionConfig);

      // Create orchestrator with existing session
      const existingSession = await sessionService.loadSession(sessionId);
      const orchestrator = new Orchestrator(
        mockClientSocket as any,
        sessionService,
        conversationService,
        sessionId,
        existingSession,
        testApiKey
      );

      await orchestrator.initialize();

      // Verify the session was loaded correctly
      expect(existingSession, OrchestratorTestCases.EXPECT_SESSION_RETRIEVED_AND_RESTORED).not.toBeNull();
      expect(existingSession!.config, OrchestratorTestCases.EXPECT_SESSION_RETRIEVED_AND_RESTORED).toEqual(sessionConfig);

      // Cleanup
      orchestrator.cleanup();
    });
  });

  describe('Conversation Persistence', () => {
    test('should append conversation to new session when no session config exists', async () => {
      const sessionId = 'test-conv-new-1';

      // Create orchestrator for NEW session
      const orchestrator = new Orchestrator(
        mockClientSocket as any,
        sessionService,
        conversationService,
        sessionId,
        null, // No existing session
        testApiKey
      );

      await orchestrator.initialize();

      // First, create the session
      await orchestrator.onMessage({
        type: 'session.created',
        session: {
          modalities: ['text'],
          instructions: 'Test',
        }
      });

      await new Promise(resolve => setTimeout(resolve, 50));

      // Now send conversation.item.created
      const conversationItem = {
        type: 'conversation.item.created',
        item: {
          id: 'item_123',
          type: 'message',
          role: 'user',
          content: [{ type: 'text', text: 'Hello' }]
        }
      };

      await orchestrator.onMessage(conversationItem);

      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify conversation was saved
      const conversations = await conversationService.loadSessionConversation(sessionId);
      expect(conversations.length, OrchestratorTestCases.EXPECT_CONVERSATION_SAVED_WITHOUT_EXISTING_SESSION).toBeGreaterThan(0);
      expect(conversations[0].item_type, OrchestratorTestCases.EXPECT_CONVERSATION_SAVED_WITHOUT_EXISTING_SESSION).toBe('conversation.text');

      // Cleanup
      orchestrator.cleanup();
    });

    test('should append conversation when session config already exists', async () => {
      const sessionId = 'test-conv-existing-1';
      const sessionConfig: SessionConfig = {
        modalities: ['text', 'audio'],
        instructions: 'Existing',
        temperature: 0.7,
      };

      // First, save a session
      await sessionService.saveSession(sessionId, sessionConfig);

      // Create orchestrator with existing session
      const existingSession = await sessionService.loadSession(sessionId);
      const orchestrator = new Orchestrator(
        mockClientSocket as any,
        sessionService,
        conversationService,
        sessionId,
        existingSession,
        testApiKey
      );

      await orchestrator.initialize();

      // Send conversation.item.created
      const conversationItem = {
        type: 'conversation.item.created',
        item: {
          id: 'item_456',
          type: 'message',
          role: 'user',
          content: [{ type: 'text', text: 'Hello from existing session' }]
        }
      };

      await orchestrator.onMessage(conversationItem);

      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify conversation was saved
      const conversations = await conversationService.loadSessionConversation(sessionId);
      expect(conversations.length, OrchestratorTestCases.EXPECT_CONVERSATION_SAVED_WITH_EXISTING_SESSION).toBeGreaterThan(0);
      expect(conversations[0].item_type, OrchestratorTestCases.EXPECT_CONVERSATION_SAVED_WITH_EXISTING_SESSION).toBe('conversation.text');

      // Cleanup
      orchestrator.cleanup();
    });

    test('should save multiple conversation items sequentially', async () => {
      const sessionId = 'test-conv-multiple-1';

      // Create orchestrator for NEW session
      const orchestrator = new Orchestrator(
        mockClientSocket as any,
        sessionService,
        conversationService,
        sessionId,
        null,
        testApiKey
      );

      await orchestrator.initialize();

      // Create session first
      await orchestrator.onMessage({
        type: 'session.created',
        session: { modalities: ['text'], instructions: 'Test' }
      });

      await new Promise(resolve => setTimeout(resolve, 50));

      // Send multiple conversation items
      const items = [
        {
          type: 'conversation.item.created',
          item: { id: 'item_1', type: 'message', role: 'user', content: [{ type: 'text', text: 'First' }] }
        },
        {
          type: 'conversation.item.created',
          item: { id: 'item_2', type: 'message', role: 'assistant', content: [{ type: 'text', text: 'Second' }] }
        },
        {
          type: 'response.done',
          response: { id: 'resp_1', status: 'completed' }
        }
      ];

      for (const item of items) {
        await orchestrator.onMessage(item);
        await new Promise(resolve => setTimeout(resolve, 50));
      }

      // Verify conversation items were saved (response.done is not saved)
      const conversations = await conversationService.loadSessionConversation(sessionId);
      expect(conversations.length, OrchestratorTestCases.EXPECT_MULTIPLE_CONVERSATIONS_SAVED_SEQUENTIALLY).toBe(2);

      // Cleanup
      orchestrator.cleanup();
    });
  });

  describe('Message Forwarding', () => {
    test('should forward messages from OpenAI to client', async () => {
      const sessionId = 'test-forward-1';

      const orchestrator = new Orchestrator(
        mockClientSocket as any,
        sessionService,
        conversationService,
        sessionId,
        null,
        testApiKey
      );

      await orchestrator.initialize();

      // Send a message from OpenAI
      const testMessage = {
        type: 'response.audio.delta',
        delta: 'base64audiodata'
      };

      await orchestrator.onMessage(testMessage);

      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify message was forwarded to client
      expect(mockClientSocket.sentMessages.length, OrchestratorTestCases.EXPECT_MESSAGE_FORWARDED_TO_CLIENT).toBeGreaterThan(0);
      expect(mockClientSocket.sentMessages[0].type, OrchestratorTestCases.EXPECT_MESSAGE_FORWARDED_TO_CLIENT).toBe('response.audio.delta');

      // Cleanup
      orchestrator.cleanup();
    });

    test('should forward messages from client to OpenAI', async () => {
      const sessionId = 'test-forward-client-1';

      const orchestrator = new Orchestrator(
        mockClientSocket as any,
        sessionService,
        conversationService,
        sessionId,
        null,
        testApiKey
      );

      await orchestrator.initialize();

      // Get the mocked voice connection
      const voiceConnection = (orchestrator as any).voiceConnection;

      // Send a message from client
      const clientMessage = {
        type: 'input_audio_buffer.append',
        audio: 'base64audiodata'
      };

      orchestrator.receiveMessage(clientMessage);

      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify message was forwarded to OpenAI
      expect(voiceConnection.sentMessages.length, OrchestratorTestCases.EXPECT_MESSAGE_FORWARDED_TO_OPENAI).toBeGreaterThan(0);
      expect(voiceConnection.sentMessages[0].type, OrchestratorTestCases.EXPECT_MESSAGE_FORWARDED_TO_OPENAI).toBe('input_audio_buffer.append');

      // Cleanup
      orchestrator.cleanup();
    });
  });

  describe('Error Handling', () => {
    test('should forward errors to client when OpenAI connection fails', async () => {
      const sessionId = 'test-error-1';

      const orchestrator = new Orchestrator(
        mockClientSocket as any,
        sessionService,
        conversationService,
        sessionId,
        null,
        testApiKey
      );

      await orchestrator.initialize();

      // Simulate an error
      const testError = new Error('Connection failed');
      orchestrator.onError(testError);

      await new Promise(resolve => setTimeout(resolve, 50));

      // Verify error was forwarded to client
      const errorMessages = mockClientSocket.sentMessages.filter(m => m.type === 'error');
      expect(errorMessages.length, OrchestratorTestCases.EXPECT_ERROR_FORWARDED_TO_CLIENT).toBeGreaterThan(0);
      expect(errorMessages[0].error.message, OrchestratorTestCases.EXPECT_ERROR_FORWARDED_TO_CLIENT).toBe('Connection failed');

      // Cleanup
      orchestrator.cleanup();
    });
  });

  describe('Cleanup', () => {
    test('should close voice connection on cleanup', async () => {
      const sessionId = 'test-cleanup-1';

      const orchestrator = new Orchestrator(
        mockClientSocket as any,
        sessionService,
        conversationService,
        sessionId,
        null,
        testApiKey
      );

      await orchestrator.initialize();

      // Get the mocked voice connection
      const voiceConnection = (orchestrator as any).voiceConnection;
      expect(voiceConnection.isConnected, OrchestratorTestCases.EXPECT_CLEANUP_CLOSES_CONNECTIONS).toBe(true);

      // Cleanup
      orchestrator.cleanup();

      // Verify connection was closed
      expect(voiceConnection.isConnected, OrchestratorTestCases.EXPECT_CLEANUP_CLOSES_CONNECTIONS).toBe(false);
    });
  });
});
