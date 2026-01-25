/**
 * IVoiceConnection.ts
 *
 * Interface for managing WebSocket connections to OpenAI Realtime API.
 * Defines the contract for voice connection lifecycle and callbacks.
 */

import { SessionConfig } from './models/SessionModels.js';

/**
 * IVoiceConnectionCallbacks interface
 *
 * Defines callback methods for handling WebSocket connection events.
 * Implementations receive notifications about connection state changes and messages.
 */
export interface IVoiceConnectionCallbacks {
  /**
   * Called when the WebSocket connection is established
   */
  onConnect(): void;

  /**
   * Called when a message is received from the WebSocket
   *
   * @param message - The message data received
   */
  onMessage(message: any): void;

  /**
   * Called when the WebSocket connection is closed
   *
   * @param code - WebSocket close code
   * @param reason - Human-readable close reason
   */
  onClose(code: number, reason: string): void;

  /**
   * Called when an error occurs on the WebSocket connection
   *
   * @param error - Error object describing the failure
   */
  onError(error: Error): void;
}

/**
 * IVoiceConnection interface
 *
 * Defines the contract for managing a WebSocket connection to OpenAI Realtime API.
 * Implementations handle connection lifecycle and message transmission.
 */
export interface IVoiceConnection {
  /**
   * Establish a WebSocket connection to OpenAI Realtime API
   *
   * @param sessionConfig - Optional session configuration to send upon connection
   * @returns Promise that resolves when connection is established
   */
  connect(sessionConfig?: SessionConfig): Promise<void>;

  /**
   * Send a message through the WebSocket connection
   *
   * @param message - Message data to send
   */
  send(message: any): void;

  /**
   * Close the WebSocket connection
   */
  close(): void;
}
