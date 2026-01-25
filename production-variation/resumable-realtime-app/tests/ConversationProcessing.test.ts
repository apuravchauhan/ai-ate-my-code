import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { ServiceFactory } from '../src/factories/ServiceFactory.js';
import { WorkerServiceFactory } from '../src/factories/WorkerServiceFactory.js';
import { ConversationEventType } from '../src/models/index.js';
import fs from 'fs';

describe('ConversationProcessing', () => {
  let workerServiceFactory: WorkerServiceFactory;
  const testDbPath = './test-conv-processing.db';

  beforeEach(async () => {
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }

    process.env.DB_PATH = testDbPath;

    const mainFactory = new ServiceFactory(testDbPath);
    const migrator = mainFactory.getMigrator();
    await migrator.migrateToLatest();
    await mainFactory.cleanup();

    workerServiceFactory = new WorkerServiceFactory(testDbPath);
  });

  afterEach(() => {
    workerServiceFactory.cleanup();
    if (fs.existsSync(testDbPath)) {
      fs.unlinkSync(testDbPath);
    }
  });

  test('Should format and save conversation events with raw payloads', async () => {
    const processingService = workerServiceFactory.getConversationProcessingService();
    const conversationRepo = workerServiceFactory.getConversationRepo();

    const sessionId = 'format-test-session';
    const userPayload = JSON.stringify({
      type: 'conversation.item.input_audio_transcription.completed',
      transcript: 'Hello'
    });
    const agentPayload = JSON.stringify({
      type: 'response.output_audio_transcript.done',
      transcript: 'Hi there!'
    });

    const events = [
      { type: ConversationEventType.USER_TRANSCRIPT, transcript: userPayload, timestamp: new Date().toISOString() },
      { type: ConversationEventType.AGENT_TRANSCRIPT, transcript: agentPayload, timestamp: new Date().toISOString() },
    ];

    await processingService.processAndSave(sessionId, events);

    const conversations = await conversationRepo.readConversations(sessionId, 30);
    expect(conversations.length).toBe(1);
    expect(conversations[0].conv).toBe('user:Hello\nagent:Hi there!');
  });

  test('Should load conversation history', async () => {
    const processingService = workerServiceFactory.getConversationProcessingService();
    const conversationRepo = workerServiceFactory.getConversationRepo();

    const sessionId = 'load-test-session';

    await conversationRepo.insert(sessionId, 'user:Hello\nagent:Hi');
    await conversationRepo.insert(sessionId, 'user:How are you?\nagent:I am good');

    const history = await processingService.loadConversation(sessionId);

    expect(history).toBe('user:Hello\nagent:Hi\nuser:How are you?\nagent:I am good');
  });
});
