/**
 * VoiceConnectionOpenAI.ts
 *
 * WebSocket client implementation for connecting to OpenAI Realtime API.
 * Manages the connection lifecycle, message transmission, and event callbacks.
 */

import WebSocket from 'ws';
import { IVoiceConnection, IVoiceConnectionCallbacks } from '../../interfaces/IVoiceConnection.js';
import { SessionConfig } from '../../interfaces/models/SessionModels.js';
import { ILoggable } from '../../commons/ILoggable.js';
import { Logger } from '../../commons/Logger.js';

/**
 * VoiceConnectionOpenAI class
 *
 * Implements WebSocket connection to OpenAI Realtime API.
 * Handles connection establishment, message sending, and event dispatching.
 */
export class VoiceConnectionOpenAI implements IVoiceConnection, ILoggable {
  private ws: WebSocket | null = null;
  private readonly url: string = 'wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-12-17';
  private pendingSessionConfig?: SessionConfig;
  private connectionPromise: Promise<void> | null = null;
  private connectionResolve: (() => void) | null = null;
  private connectionReject: ((error: Error) => void) | null = null;

  constructor(
    private readonly apiKey: string,
    private readonly callbacks: IVoiceConnectionCallbacks
  ) {
    Logger.debug(this.getClassName(), 'VoiceConnectionOpenAI instance created');
  }

  getClassName(): string {
    return this.constructor.name;
  }

  /**
   * Establish WebSocket connection to OpenAI Realtime API
   *
   * @param sessionConfig - Optional session configuration to send after connection
   * @returns Promise that resolves when connection is established
   */
  connect(sessionConfig?: SessionConfig): Promise<void> {
    Logger.debug(this.getClassName(), 'Connecting to OpenAI Realtime API', this.url);

    if (this.ws) {
      Logger.warn(this.getClassName(), 'WebSocket already exists, closing previous connection');
      this.ws.close();
    }

    this.pendingSessionConfig = sessionConfig;

    // Create promise that resolves when connection is established
    this.connectionPromise = new Promise((resolve, reject) => {
      this.connectionResolve = resolve;
      this.connectionReject = reject;
    });

    this.ws = new WebSocket(this.url, {
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'OpenAI-Beta': 'realtime=v1'
      }
    });

    this.ws.on('open', () => this.handleOpen());
    this.ws.on('message', (data) => this.handleMessage(data));
    this.ws.on('close', (code, reason) => this.handleClose(code, reason));
    this.ws.on('error', (error) => this.handleError(error));

    return this.connectionPromise;
  }

  /**
   * Send a message through the WebSocket connection
   *
   * @param message - Message data to send
   */
  send(message: any): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      const error = new Error('WebSocket is not connected');
      Logger.error(this.getClassName(), 'Cannot send message, WebSocket not open', error);
      throw error;
    }

    const messageStr = JSON.stringify(message);
    Logger.debug(this.getClassName(), 'Sending message', message);
    this.ws.send(messageStr);
  }

  /**
   * Close the WebSocket connection gracefully
   */
  close(): void {
    if (!this.ws) {
      Logger.debug(this.getClassName(), 'No WebSocket to close');
      return;
    }

    Logger.debug(this.getClassName(), 'Closing WebSocket connection');
    this.ws.close();
    this.ws = null;
  }

  /**
   * Handle WebSocket open event
   */
  private handleOpen(): void {
    Logger.debug(this.getClassName(), 'WebSocket connection opened');

    if (this.pendingSessionConfig) {
      Logger.debug(this.getClassName(), 'Sending session.update with config', this.pendingSessionConfig);
      const sessionUpdateMessage = {
        type: 'session.update',
        session: this.pendingSessionConfig
      };
      this.send(sessionUpdateMessage);
      this.pendingSessionConfig = undefined;
    }

    // Resolve connection promise
    if (this.connectionResolve) {
      this.connectionResolve();
      this.connectionResolve = null;
      this.connectionReject = null;
    }

    this.callbacks.onConnect();
  }

  /**
   * Handle WebSocket message event
   *
   * @param data - Raw message data from WebSocket
   */
  private handleMessage(data: WebSocket.Data): void {
    const messageStr = data.toString();
    Logger.debug(this.getClassName(), 'Received message', messageStr);

    const parsedData = JSON.parse(messageStr);
    this.callbacks.onMessage(parsedData);
  }

  /**
   * Handle WebSocket close event
   *
   * @param code - WebSocket close code
   * @param reason - Close reason buffer
   */
  private handleClose(code: number, reason: Buffer): void {
    const reasonStr = reason.toString();
    Logger.debug(this.getClassName(), 'WebSocket connection closed', { code, reason: reasonStr });

    this.ws = null;
    this.callbacks.onClose(code, reasonStr);
  }

  /**
   * Handle WebSocket error event
   *
   * @param error - Error object
   */
  private handleError(error: Error): void {
    Logger.error(this.getClassName(), 'WebSocket error occurred', error);

    // Reject connection promise if still pending
    if (this.connectionReject) {
      this.connectionReject(error);
      this.connectionResolve = null;
      this.connectionReject = null;
    }

    this.callbacks.onError(error);
  }
}
