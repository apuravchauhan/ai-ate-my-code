import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { ServiceFactory } from '../src/factories/ServiceFactory.js';
import WebSocket from 'ws';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { RealtimeProxyTestCases } from './testcases/RealtimeProxyTestCases.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

describe('RealtimeProxy', () => {
  let serviceFactory: ServiceFactory;
  const testDbPath = './test-conversations.db';
  const TEST_PORT = 3001;

  beforeEach(async () => {
    // Clean up previous test DB
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }

    // Set test port in env
    process.env.WS_PORT = String(TEST_PORT);
    process.env.DB_PATH = testDbPath;

    serviceFactory = new ServiceFactory(testDbPath);
    const migrator = serviceFactory.getMigrator();
    await migrator.migrateToLatest();
  });

  afterEach(async () => {
    await serviceFactory.cleanup();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test(RealtimeProxyTestCases.INVALID_SESSION_REJECTED, async () => {
    const webSocketServer = serviceFactory.getWebSocketServer();
    webSocketServer.start();

    // Wait for server to start
    await new Promise(resolve => setTimeout(resolve, 100));

    // Try connecting without session ID
    const ws = new WebSocket(`ws://localhost:${TEST_PORT}`);

    await new Promise<void>((resolve, reject) => {
      ws.on('error', () => {
        // Expected - connection should fail
        resolve();
      });
      ws.on('open', () => {
        ws.close();
        reject(new Error('Connection should have been rejected'));
      });
      // Timeout after 2 seconds
      setTimeout(() => resolve(), 2000);
    });
  });

  test(RealtimeProxyTestCases.SAVE_CONV_LOG, async () => {
    // This test verifies the conversation repo works correctly
    const conversationRepo = serviceFactory.getConversationRepo();

    // Insert a test conversation
    const sessionId = 'test-session-123';
    const convText = 'user:hello\nagent:hi there';

    const result = await conversationRepo.insert(sessionId, convText);

    expect(result.session_id).toBe(sessionId);
    expect(result.conv).toBe(convText);
    expect(result.id).toBeDefined();

    // Read back the conversation
    const conversations = await conversationRepo.readConversations(sessionId, 30);
    expect(conversations.length).toBe(1);
    expect(conversations[0].conv).toBe(convText);
  });

  test(RealtimeProxyTestCases.SEND_AUDIO_RECEIVE_RESPONSE, { timeout: 60000 }, async () => {
    const webSocketServer = serviceFactory.getWebSocketServer();
    webSocketServer.start();

    await new Promise(resolve => setTimeout(resolve, 100));

    const sessionId = 'test-audio-session';
    const ws = new WebSocket(`ws://localhost:${TEST_PORT}?sessionId=${sessionId}`);

    const messages: string[] = [];

    await new Promise<void>((resolve, reject) => {
      ws.on('open', async () => {
        const audioPath = path.resolve(__dirname, '../../oai-ws/docs/how-r-u.wav');
        if (fs.existsSync(audioPath)) {
          const audioBuffer = fs.readFileSync(audioPath);
          const base64Audio = audioBuffer.toString('base64');

          ws.send(JSON.stringify({
            type: 'input_audio_buffer.append',
            audio: base64Audio
          }));

          ws.send(JSON.stringify({ type: 'input_audio_buffer.commit' }));
          ws.send(JSON.stringify({ type: 'response.create' }));
        }
      });

      ws.on('message', (data) => {
        messages.push(data.toString());
        const parsed = JSON.parse(data.toString());
        if (parsed.type === 'response.output_audio_transcript.done') {
          resolve();
        }
      });

      ws.on('error', reject);

      setTimeout(() => {
        ws.close();
        resolve();
      }, 30000);
    });

    ws.close();

    expect(messages.length).toBeGreaterThan(0);
  });

  test(RealtimeProxyTestCases.LOAD_EXISTING_CONV, { timeout: 60000 }, async () => {
    const conversationRepo = serviceFactory.getConversationRepo();
    const sessionId = 'reconnect-test-session';
    const historyText = 'user:Hello\nagent:Hi there!';

    await conversationRepo.insert(sessionId, historyText);

    const webSocketServer = serviceFactory.getWebSocketServer();
    webSocketServer.start();

    await new Promise(resolve => setTimeout(resolve, 100));

    const ws = new WebSocket(`ws://localhost:${TEST_PORT}?sessionId=${sessionId}`);

    let sessionCreatedReceived = false;
    let conversationItemAddedReceived = false;
    let injectedHistoryText = '';

    await new Promise<void>((resolve, reject) => {
      ws.on('open', () => {
        // Connection established, waiting for events
      });

      ws.on('message', (data) => {
        const event = JSON.parse(data.toString());

        if (event.type === 'session.created') {
          sessionCreatedReceived = true;
        }

        if (event.type === 'conversation.item.added') {
          conversationItemAddedReceived = true;
          if (event.item?.content?.[0]?.text) {
            injectedHistoryText = event.item.content[0].text;
          }
          resolve();
        }

        if (event.type === 'error') {
          reject(new Error(event.error?.message || 'OpenAI error'));
        }
      });

      ws.on('error', reject);

      setTimeout(() => {
        ws.close();
        resolve();
      }, 30000);
    });

    ws.close();

    expect(sessionCreatedReceived).toBe(true);
    expect(conversationItemAddedReceived).toBe(true);
    expect(injectedHistoryText).toContain(historyText);
    expect(injectedHistoryText).toContain('[User has reconnected.]');
  });
});
