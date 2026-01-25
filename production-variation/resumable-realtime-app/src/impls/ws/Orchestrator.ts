import { WebSocket } from 'ws';
import { IWSCallbackHandler, ILoggable, IConversationService } from '../../interfaces/index.js';
import { ConversationEvent, ConversationEventType } from '../../models/index.js';
import { Logger } from '../common/Logger.js';
import { VoiceConnectionOpenAI } from '../voice/VoiceConnectionOpenAI.js';

export class Orchestrator implements IWSCallbackHandler, ILoggable {
  private voiceConnection: VoiceConnectionOpenAI;
  private convBuffer: ConversationEvent[] = [];
  private readonly BUFFER_SIZE = 5;
  private isDestroyed: boolean = false;

  constructor(
    private clientWs: WebSocket,
    private conversationService: IConversationService,
    private sessionId: string,
    private convHistory: string = ''
  ) {
    this.voiceConnection = new VoiceConnectionOpenAI(this);
    this.voiceConnection.connect().catch((err) => {
      Logger.error(this.getClassName(), 'Failed to connect to OpenAI [error]', err);
    });
  }

  getClassName(): string {
    return this.constructor.name;
  }

  receiveMessage(message: string): void {
    Logger.debug(this.getClassName(), 'Received message from client [sessionId]', this.sessionId);
    this.voiceConnection.send(message);
  }

  onConnect(): void {
    Logger.debug(this.getClassName(), 'OpenAI connection established [sessionId]', this.sessionId);
  }

  onMessage(message: string): void {
    if (this.convHistory && message.indexOf('"session.created"') !== -1) {
      this.injectConversationHistory();
    }

    this.extractConversationEvent(message);
    this.sendToClient(message);
  }

  private injectConversationHistory(): void {
    if (!this.convHistory) return;

    Logger.debug(this.getClassName(), 'Injecting conversation history [sessionId]', this.sessionId);

    const historyItem = {
      type: 'conversation.item.create',
      item: {
        type: 'message',
        role: 'user',
        content: [{
          type: 'input_text',
          text: `Previous conversation history:\n${this.convHistory}\n\n[User has reconnected.]`
        }]
      }
    };

    this.voiceConnection.send(JSON.stringify(historyItem));
    this.convHistory = '';
  }

  private extractConversationEvent(message: string): void {
    if (message.indexOf('"response.output_audio_transcript.done"') !== -1) {
      this.addToBuffer({
        type: ConversationEventType.AGENT_TRANSCRIPT,
        transcript: message,
        timestamp: new Date().toISOString()
      });
    } else if (message.indexOf('"conversation.item.input_audio_transcription.completed"') !== -1) {
      this.addToBuffer({
        type: ConversationEventType.USER_TRANSCRIPT,
        transcript: message,
        timestamp: new Date().toISOString()
      });
    }
  }

  private addToBuffer(event: ConversationEvent): void {
    this.convBuffer.push(event);
    Logger.debug(this.getClassName(), 'Added event to buffer [bufferSize] [sessionId]', this.convBuffer.length, this.sessionId);

    if (this.convBuffer.length >= this.BUFFER_SIZE) {
      this.flushBuffer();
    }
  }

  private async flushBuffer(): Promise<void> {
    if (this.convBuffer.length === 0) return;

    const eventsToSave = [...this.convBuffer];
    this.convBuffer = [];

    try {
      await this.conversationService.saveConversation(this.sessionId, eventsToSave);
      Logger.debug(this.getClassName(), 'Flushed buffer [eventCount] [sessionId]', eventsToSave.length, this.sessionId);
    } catch (err) {
      Logger.error(this.getClassName(), 'Failed to save conversation [error]', err as Error);
    }
  }

  private sendToClient(message: string): void {
    if (this.clientWs.readyState === WebSocket.OPEN) {
      this.clientWs.send(message);
    }
  }

  onDisconnect(): void {
    Logger.debug(this.getClassName(), 'OpenAI connection closed [sessionId]', this.sessionId);
  }

  onError(error: Error): void {
    Logger.error(this.getClassName(), 'OpenAI connection error [sessionId] [error]', error, this.sessionId);
  }

  send(message: string): void {
    this.sendToClient(message);
  }

  async destroy(): Promise<void> {
    if (this.isDestroyed) return;
    this.isDestroyed = true;

    await this.flushBuffer();
    this.voiceConnection.disconnect();

    Logger.debug(this.getClassName(), 'Orchestrator destroyed [sessionId]', this.sessionId);
  }
}
