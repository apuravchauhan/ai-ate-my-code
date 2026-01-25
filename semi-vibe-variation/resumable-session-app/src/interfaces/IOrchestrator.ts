/**
 * IOrchestrator.ts
 *
 * Interface for the main orchestration layer that coordinates between
 * client WebSocket connections and OpenAI Realtime API connections.
 * Handles bidirectional message flow and session management.
 */

/**
 * IOrchestrator interface
 *
 * Defines the contract for the orchestration layer that manages the flow
 * of messages between client connections and the OpenAI Realtime API.
 * Implementations coordinate session resumption, message routing, and cleanup.
 */
export interface IOrchestrator {
  /**
   * Initialize the orchestrator and establish connections
   * @returns Promise that resolves when initialization is complete
   */
  initialize(): Promise<void>;

  /**
   * Called when a connection (client or voice) is established
   */
  onConnect(): void;

  /**
   * Called when a message is received from a connection
   *
   * @param message - The message data received
   */
  onMessage(message: any): void;

  /**
   * Called when a connection is closed
   *
   * @param code - WebSocket close code
   * @param reason - Human-readable close reason
   */
  onClose(code: number, reason: string): void;

  /**
   * Called when an error occurs on a connection
   *
   * @param error - Error object describing the failure
   */
  onError(error: Error): void;

  /**
   * Receive and process a message (typically from client WebSocket)
   *
   * @param message - Message data to process
   */
  receiveMessage(message: any): void;

  /**
   * Clean up resources and close connections
   */
  cleanup(): void;
}
