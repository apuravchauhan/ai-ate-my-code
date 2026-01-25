/**
 * ISessionRepo.ts
 *
 * Repository interface for session data persistence.
 * Defines low-level data access operations for sessions.
 */

import { Session, SessionConfig } from './models/SessionModels.js';

/**
 * ISessionRepo interface
 *
 * Defines the contract for session data access operations.
 * Implementations handle direct database interactions for session storage.
 */
export interface ISessionRepo {
  /**
   * Find a session by its unique identifier
   *
   * @param sessionId - Unique identifier for the session
   * @returns Promise resolving to Session object or null if not found
   */
  findById(sessionId: string): Promise<Session | null>;

  /**
   * Create a new session with the provided configuration
   *
   * @param sessionId - Unique identifier for the new session
   * @param config - Session configuration to store
   * @returns Promise resolving to the created Session object
   */
  create(sessionId: string, config: SessionConfig): Promise<Session>;

  /**
   * Update an existing session with new configuration
   *
   * @param sessionId - Unique identifier for the session to update
   * @param config - Updated session configuration
   * @returns Promise resolving to the updated Session object
   */
  update(sessionId: string, config: SessionConfig): Promise<Session>;
}
