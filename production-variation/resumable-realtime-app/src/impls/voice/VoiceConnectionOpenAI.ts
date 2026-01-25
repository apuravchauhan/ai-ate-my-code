import WebSocket from 'ws';
import { IVoiceConnection, IWSCallbackHandler, ILoggable } from '../../interfaces/index.js';
import { Logger } from '../common/Logger.js';
import { Config } from '../common/Config.js';
import { ConfigKeys } from '../../models/index.js';

export class VoiceConnectionOpenAI implements IVoiceConnection, ILoggable {
  private ws: WebSocket | null = null;
  private connected: boolean = false;

  constructor(private callbackHandler: IWSCallbackHandler) {}

  getClassName(): string {
    return this.constructor.name;
  }

  async connect(): Promise<void> {
    const apiKey = Config.get(ConfigKeys.OPENAI_API_KEY);
    const url = 'wss://api.openai.com/v1/realtime?model=gpt-realtime';

    Logger.debug(this.getClassName(), 'Connecting to OpenAI Realtime API');

    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(url, {
        headers: {
          'Authorization': `Bearer ${apiKey}`
        }
      });

      this.ws.on('open', () => {
        this.connected = true;
        Logger.debug(this.getClassName(), 'Connected to OpenAI Realtime API');
        this.sendSessionConfig();
        this.callbackHandler.onConnect();
        resolve();
      });

      this.ws.on('message', (data: WebSocket.Data) => {
        const message = typeof data === 'string' ? data : data.toString('utf-8');
        this.callbackHandler.onMessage(message);
      });

      this.ws.on('close', () => {
        this.connected = false;
        Logger.debug(this.getClassName(), 'Disconnected from OpenAI Realtime API');
        this.callbackHandler.onDisconnect();
      });

      this.ws.on('error', (err: Error) => {
        Logger.error(this.getClassName(), 'WebSocket error', err);
        this.callbackHandler.onError(err);
        reject(err);
      });
    });
  }

  private sendSessionConfig(): void {
    const config = {
      type: 'session.update',
      session: {
        type: 'realtime',
        model: 'gpt-realtime',
        output_modalities: ['audio'],
        audio: {
          input: {
            format: {
              type: 'audio/pcm',
              rate: 24000
            },
            transcription: {
              model: 'whisper-1'
            },
            turn_detection: {
              type: 'semantic_vad'
            }
          },
          output: {
            format: {
              type: 'audio/pcm',
              rate: 24000
            },
            voice: 'marin'
          }
        },
        instructions: 'You are a helpful assistant. Be concise and friendly.'
      }
    };
    Logger.debug(this.getClassName(), 'Sending session configuration');
    this.send(JSON.stringify(config));
  }

  send(message: string): void {
    if (this.ws && this.connected) {
      this.ws.send(message);
    }
  }

  disconnect(): void {
    if (this.ws) {
      Logger.debug(this.getClassName(), 'Disconnecting from OpenAI Realtime API');
      this.ws.close();
      this.ws = null;
      this.connected = false;
    }
  }

  isConnected(): boolean {
    return this.connected;
  }
}
