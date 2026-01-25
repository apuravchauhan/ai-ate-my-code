/**
 * IConversationRepo.ts
 *
 * Repository interface for conversation item data persistence.
 * Defines low-level data access operations for conversation history.
 */

import { ConversationItem } from './models/SessionModels.js';

/**
 * IConversationRepo interface
 *
 * Defines the contract for conversation data access operations.
 * Implementations handle direct database interactions for conversation storage.
 */
export interface IConversationRepo {
  /**
   * Create a new conversation item for a session
   *
   * @param sessionId - Unique identifier for the session
   * @param itemType - Type of the conversation item (e.g., 'message', 'function_call')
   * @param itemData - Data payload for the conversation item
   * @returns Promise resolving to the created ConversationItem
   */
  create(
    sessionId: string,
    itemType: string,
    itemData: any
  ): Promise<ConversationItem>;

  /**
   * Find all conversation items for a session
   *
   * @param sessionId - Unique identifier for the session
   * @returns Promise resolving to array of ConversationItems, typically ordered by creation time
   */
  findBySessionId(sessionId: string): Promise<ConversationItem[]>;
}
