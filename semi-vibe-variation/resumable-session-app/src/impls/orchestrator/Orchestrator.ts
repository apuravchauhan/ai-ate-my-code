/**
 * Orchestrator.ts
 *
 * Main orchestration layer that coordinates between client WebSocket connections
 * and OpenAI Realtime API connections. Handles bidirectional message flow,
 * session management, and conversation history persistence.
 */

import WebSocket from 'ws';
import { IOrchestrator } from '../../interfaces/IOrchestrator.js';
import { ISessionService } from '../../interfaces/ISessionService.js';
import { IConversationService } from '../../interfaces/IConversationService.js';
import { IVoiceConnection, IVoiceConnectionCallbacks } from '../../interfaces/IVoiceConnection.js';
import { Session } from '../../interfaces/models/SessionModels.js';
import { ILoggable } from '../../commons/ILoggable.js';
import { Logger } from '../../commons/Logger.js';
import { VoiceConnectionOpenAI } from '../connections/VoiceConnectionOpenAI.js';

/**
 * Orchestrator class
 *
 * Coordinates message flow between client WebSocket and OpenAI Realtime API.
 * Manages session resumption by restoring configuration and conversation history.
 * Persists conversation items for future session resumption.
 */
export class Orchestrator implements IOrchestrator, IVoiceConnectionCallbacks, ILoggable {
  private voiceConnection: IVoiceConnection | null = null;
  private currentSession: Session | null = null;
  private readonly sessionId: string;

  constructor(
    private readonly clientSocket: WebSocket,
    private readonly sessionService: ISessionService,
    private readonly conversationService: IConversationService,
    sessionId: string,
    existingSession: Session | null,
    private readonly apiKey: string
  ) {
    this.sessionId = sessionId;
    this.currentSession = existingSession;
    Logger.debug(this.getClassName(), 'Orchestrator instance created', {
      hasExistingSession: !!existingSession,
      sessionId: this.sessionId
    });
  }

  getClassName(): string {
    return this.constructor.name;
  }

  /**
   * Initialize the orchestrator by creating and connecting the voice connection
   * @returns Promise that resolves when connection to OpenAI is established
   */
  async initialize(): Promise<void> {
    Logger.debug(this.getClassName(), 'Initializing orchestrator');

    try {
      // Create VoiceConnectionOpenAI instance with this orchestrator as callbacks
      this.voiceConnection = new VoiceConnectionOpenAI(this.apiKey, this);

      // Connect to OpenAI WITHOUT sending session config
      // Let the client configure the session via session.update
      // Wait for connection to be established before proceeding
      await this.voiceConnection.connect();

      Logger.debug(this.getClassName(), 'Orchestrator initialized successfully');
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to initialize orchestrator', error as Error);
      throw error;
    }
  }

  /**
   * Called when VoiceConnection establishes connection to OpenAI
   * Handles session restoration if an existing session is present
   */
  async onConnect(): Promise<void> {
    Logger.debug(this.getClassName(), 'Voice connection established');

    try {
      // If existing session, restore conversation history after a delay
      // Delay allows client to send their session.update first
      if (this.currentSession) {
        Logger.debug(this.getClassName(), 'Scheduling session restoration', {
          sessionId: this.currentSession.id
        });

        // Wait 1 second for client to configure session
        setTimeout(async () => {
          try {
            // Load conversation history as text summary
            const conversationItems = await this.conversationService.loadSessionConversation(
              this.currentSession!.id
            );

            Logger.debug(this.getClassName(), 'Loaded conversation history', {
              itemCount: conversationItems.length
            });

            // If there's conversation history, send it as a single system message
            if (conversationItems.length > 0) {
              const conversationSummary = this.buildConversationSummary(conversationItems);

              if (conversationSummary) {
                const summaryMessage = {
                  type: 'conversation.item.create',
                  item: {
                    type: 'message',
                    role: 'system',
                    content: [{
                      type: 'input_text',
                      text: `Previous conversation context:\n${conversationSummary}\n\nContinue the conversation naturally with this context.`
                    }]
                  }
                };

                if (this.voiceConnection) {
                  this.voiceConnection.send(summaryMessage);
                  Logger.debug(this.getClassName(), 'Restored conversation history as system message', {
                    itemCount: conversationItems.length,
                    summaryLength: conversationSummary.length
                  });
                }
              }
            }

            Logger.debug(this.getClassName(), 'Session restoration complete');
          } catch (error) {
            Logger.error(this.getClassName(), 'Error during delayed session restoration', error as Error);
            // Don't call onError - allow connection to continue
          }
        }, 1000); // Wait 1 second
      }
    } catch (error) {
      Logger.error(this.getClassName(), 'Error during session restoration setup', error as Error);
      this.onError(error as Error);
    }
  }

  /**
   * Build a text summary of conversation history
   * Aggregates transcript deltas and formats conversation
   *
   * @param conversationItems - Saved conversation items
   * @returns Formatted conversation summary
   */
  private buildConversationSummary(conversationItems: any[]): string | null {
    const conversationParts: Array<{ timestamp: number; role: string; text: string }> = [];
    const transcriptDeltas = new Map<string, { timestamp: number; text: string }>();

    for (const item of conversationItems) {
      try {
        const data = item.item_data;

        // Handle conversation.text items (user messages with full text)
        if (item.item_type === 'conversation.text' && data.role && data.text) {
          conversationParts.push({
            timestamp: new Date(item.created_at).getTime(),
            role: data.role === 'user' ? 'User' : 'Assistant',
            text: data.text
          });
        }
        // Handle transcript.delta items (assistant responses in chunks)
        else if (item.item_type === 'transcript.delta' && data.response_id && data.text) {
          const responseId = data.response_id;
          const current = transcriptDeltas.get(responseId) || {
            timestamp: new Date(item.created_at).getTime(),
            text: ''
          };
          current.text += data.text;
          transcriptDeltas.set(responseId, current);
        }
      } catch (error) {
        Logger.warn(this.getClassName(), 'Error parsing conversation item', error as Error);
      }
    }

    // Add aggregated assistant transcript responses
    transcriptDeltas.forEach(transcript => {
      conversationParts.push({
        timestamp: transcript.timestamp,
        role: 'Assistant',
        text: transcript.text
      });
    });

    // Sort by timestamp and format
    const conversationLines = conversationParts
      .sort((a, b) => a.timestamp - b.timestamp)
      .slice(-20) // Last 20 messages to avoid token limits
      .map(part => `${part.role}: ${part.text}`);

    return conversationLines.length > 0 ? conversationLines.join('\n') : null;
  }

  /**
   * Called when VoiceConnection receives a message from OpenAI
   * Forwards message to client and persists conversation items
   *
   * @param message - Message data received from OpenAI
   */
  async onMessage(message: any): Promise<void> {
    Logger.debug(this.getClassName(), 'Received message from OpenAI', { type: message.type });

    try {
      // Forward message to client
      this.forwardToClient(message);

      // Handle session updates to keep track of session config changes
      if (message.type === 'session.created' || message.type === 'session.updated') {
        await this.handleSessionUpdate(message);
      }

      // Check if this message should be saved as conversation history
      if (this.shouldSaveMessage(message)) {
        await this.saveConversation(message);
      }
    } catch (error) {
      Logger.error(this.getClassName(), 'Error handling message from OpenAI', error as Error);
    }
  }

  /**
   * Called when VoiceConnection is closed
   * Closes the client socket as well
   *
   * @param code - WebSocket close code
   * @param reason - Human-readable close reason
   */
  onClose(code: number, reason: string): void {
    Logger.debug(this.getClassName(), 'Voice connection closed', { code, reason });

    try {
      if (this.clientSocket.readyState === WebSocket.OPEN) {
        this.clientSocket.close(code, reason);
        Logger.debug(this.getClassName(), 'Client socket closed');
      }
    } catch (error) {
      Logger.error(this.getClassName(), 'Error closing client socket', error as Error);
    }
  }

  /**
   * Called when VoiceConnection encounters an error
   * Sends error information to client
   *
   * @param error - Error object describing the failure
   */
  onError(error: Error): void {
    Logger.error(this.getClassName(), 'Voice connection error', error);

    try {
      const errorMessage = {
        type: 'error',
        error: {
          message: error.message,
          type: 'connection_error'
        }
      };

      this.forwardToClient(errorMessage);
    } catch (err) {
      Logger.error(this.getClassName(), 'Error sending error message to client', err as Error);
    }
  }

  /**
   * Receive and process a message from the client WebSocket
   * Forwards the message to OpenAI via VoiceConnection
   *
   * @param message - Message data to process
   */
  receiveMessage(message: any): void {
    Logger.debug(this.getClassName(), 'Received message from client', { type: message.type });

    try {
      if (!this.voiceConnection) {
        throw new Error('Voice connection not initialized');
      }

      // Forward message to OpenAI
      this.voiceConnection.send(message);
    } catch (error) {
      Logger.error(this.getClassName(), 'Error forwarding message to OpenAI', error as Error);
      this.onError(error as Error);
    }
  }

  /**
   * Clean up resources and close connections
   */
  cleanup(): void {
    Logger.debug(this.getClassName(), 'Cleaning up orchestrator');

    try {
      if (this.voiceConnection) {
        this.voiceConnection.close();
        this.voiceConnection = null;
        Logger.debug(this.getClassName(), 'Voice connection cleaned up');
      }
    } catch (error) {
      Logger.error(this.getClassName(), 'Error during cleanup', error as Error);
    }
  }

  /**
   * Determine if a message should be saved to conversation history
   * Saves conversation items and audio transcript deltas (for assistant responses)
   *
   * @param message - Message to check
   * @returns true if message should be persisted
   */
  private shouldSaveMessage(message: any): boolean {
    if (!message.type) {
      return false;
    }

    const saveableTypes = [
      'conversation.item.created',           // User and assistant conversation items
      'response.audio_transcript.delta',     // Assistant audio transcriptions
      'response.audio_transcript.done'       // Completed transcriptions
    ];

    return saveableTypes.includes(message.type);
  }

  /**
   * Forward a message to the client WebSocket if connection is open
   *
   * @param message - Message to send to client
   */
  private forwardToClient(message: any): void {
    try {
      if (this.clientSocket.readyState === WebSocket.OPEN) {
        this.clientSocket.send(JSON.stringify(message));
        Logger.debug(this.getClassName(), 'Forwarded message to client', { type: message.type });
      } else {
        Logger.warn(this.getClassName(), 'Cannot forward to client, socket not open', {
          readyState: this.clientSocket.readyState
        });
      }
    } catch (error) {
      Logger.error(this.getClassName(), 'Error forwarding message to client', error as Error);
      throw error;
    }
  }

  /**
   * Save a conversation message to persistent storage (text only)
   * Extracts text content from conversation items and audio transcripts
   *
   * @param message - Message to persist
   */
  private async saveConversation(message: any): Promise<void> {
    if (!this.sessionId) {
      Logger.warn(this.getClassName(), 'Cannot save conversation, no sessionId available');
      return;
    }

    try {
      // Handle conversation.item.created (user messages with input_audio transcription)
      if (message.type === 'conversation.item.created') {
        const item = message.item;

        Logger.debug(this.getClassName(), 'Processing conversation item for save', {
          role: item.role,
          contentTypes: item.content?.map((c: any) => c.type),
          hasTranscript: item.content?.some((c: any) => c.transcript)
        });

        // Extract text content from the item
        const textContent = this.extractTextFromItem(item);

        // Skip items with no text content (audio-only messages without transcripts)
        if (!textContent) {
          Logger.warn(this.getClassName(), 'Skipping conversation item - no text content available', {
            role: item.role,
            contentTypes: item.content?.map((c: any) => c.type),
            reason: 'Waiting for transcript or text content'
          });
          return;
        }

        // Save simple text-based conversation data
        const simplifiedItem = {
          role: item.role || 'unknown',
          text: textContent
        };

        await this.conversationService.saveConversationItem(
          this.sessionId,
          'conversation.text',
          simplifiedItem
        );

        Logger.debug(this.getClassName(), 'Saved conversation text', {
          sessionId: this.sessionId,
          role: simplifiedItem.role,
          textLength: textContent.length
        });
      }
      // Handle response.audio_transcript.delta (assistant responses as they come in)
      else if (message.type === 'response.audio_transcript.delta') {
        if (message.delta && message.response_id) {
          // Save transcript delta with response_id for later aggregation
          const transcriptData = {
            role: 'assistant',
            text: message.delta,
            response_id: message.response_id,
            item_id: message.item_id
          };

          await this.conversationService.saveConversationItem(
            this.sessionId,
            'transcript.delta',
            transcriptData
          );

          Logger.debug(this.getClassName(), 'Saved transcript delta', {
            sessionId: this.sessionId,
            response_id: message.response_id,
            deltaLength: message.delta.length
          });
        }
      }
    } catch (error) {
      Logger.error(this.getClassName(), 'Error saving conversation item', error as Error);
    }
  }

  /**
   * Extract text content from a conversation item
   * Handles text content and audio transcripts
   *
   * @param item - Conversation item
   * @returns Extracted text or null if no text available
   */
  private extractTextFromItem(item: any): string | null {
    if (!item.content || !Array.isArray(item.content)) {
      return null;
    }

    const textParts: string[] = [];

    for (const contentItem of item.content) {
      // Extract text from text content
      if (contentItem.type === 'text' && contentItem.text) {
        textParts.push(contentItem.text);
      }
      // Extract transcript from audio content
      else if (contentItem.type === 'input_audio' && contentItem.transcript) {
        textParts.push(contentItem.transcript);
      }
      else if (contentItem.type === 'audio' && contentItem.transcript) {
        textParts.push(contentItem.transcript);
      }
    }

    return textParts.length > 0 ? textParts.join(' ') : null;
  }

  /**
   * Handle session update messages from OpenAI
   * Updates the session configuration in persistent storage
   * Creates new session record for new sessions
   *
   * @param message - Session update message
   */
  private async handleSessionUpdate(message: any): Promise<void> {
    if (!this.sessionId) {
      Logger.warn(this.getClassName(), 'Cannot update session, no sessionId available');
      return;
    }

    try {
      const sessionConfig = message.session;

      if (sessionConfig) {
        await this.sessionService.saveSession(this.sessionId, sessionConfig);

        // Update currentSession with the new config if we didn't have one before
        if (!this.currentSession) {
          this.currentSession = {
            id: this.sessionId,
            config: sessionConfig,
            created_at: new Date(),
            updated_at: new Date()
          };
          Logger.debug(this.getClassName(), 'Created new session record', {
            sessionId: this.sessionId
          });
        }

        Logger.debug(this.getClassName(), 'Updated session configuration', {
          sessionId: this.sessionId
        });
      }
    } catch (error) {
      Logger.error(this.getClassName(), 'Error updating session configuration', error as Error);
    }
  }

}
