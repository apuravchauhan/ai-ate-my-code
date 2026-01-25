/**
 * ISessionService.ts
 *
 * Service interface for managing session lifecycle operations.
 * Handles loading and saving session data with configuration.
 */

import { Session, SessionConfig } from './models/SessionModels.js';

/**
 * ISessionService interface
 *
 * Defines the contract for session management operations.
 * Implementations handle the business logic for session persistence.
 */
export interface ISessionService {
  /**
   * Load an existing session by its ID
   *
   * @param sessionId - Unique identifier for the session
   * @returns Promise resolving to Session object or null if not found
   */
  loadSession(sessionId: string): Promise<Session | null>;

  /**
   * Save or update a session with the provided configuration
   *
   * @param sessionId - Unique identifier for the session
   * @param sessionObject - Session configuration to save
   * @returns Promise resolving to the saved Session object
   */
  saveSession(sessionId: string, sessionObject: SessionConfig): Promise<Session>;
}
