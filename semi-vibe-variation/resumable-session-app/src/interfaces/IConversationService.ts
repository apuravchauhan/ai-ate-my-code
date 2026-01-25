/**
 * IConversationService.ts
 *
 * Service interface for managing conversation history operations.
 * Handles saving and loading conversation items for sessions.
 */

import { ConversationItem } from './models/SessionModels.js';

/**
 * IConversationService interface
 *
 * Defines the contract for conversation management operations.
 * Implementations handle the business logic for conversation persistence.
 */
export interface IConversationService {
  /**
   * Save a conversation item to the session history
   *
   * @param sessionId - Unique identifier for the session
   * @param itemType - Type of the conversation item (e.g., 'message', 'function_call')
   * @param itemData - Data payload for the conversation item
   * @returns Promise resolving to the saved ConversationItem
   */
  saveConversationItem(
    sessionId: string,
    itemType: string,
    itemData: any
  ): Promise<ConversationItem>;

  /**
   * Load all conversation items for a session
   *
   * @param sessionId - Unique identifier for the session
   * @returns Promise resolving to array of ConversationItems, ordered by creation time
   */
  loadSessionConversation(sessionId: string): Promise<ConversationItem[]>;
}
