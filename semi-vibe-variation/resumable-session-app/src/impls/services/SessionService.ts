import { ISessionService } from '../../interfaces/ISessionService.js';
import { ISessionRepo } from '../../interfaces/ISessionRepo.js';
import { ILoggable } from '../../commons/ILoggable.js';
import type { Session, SessionConfig } from '../../interfaces/models/SessionModels.js';
import { ErrorCode } from '../../commons/ErrorCodes.js';
import { Logger } from '../../commons/Logger.js';

export class SessionService implements ISessionService, ILoggable {
  constructor(private sessionRepo: ISessionRepo) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async loadSession(sessionId: string): Promise<Session | null> {
    Logger.debug(this.getClassName(), 'Loading session [sessionId]', sessionId);

    if (!sessionId) {
      throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
    }

    try {
      const session = await this.sessionRepo.findById(sessionId);
      if (session) {
        Logger.debug(this.getClassName(), 'Session loaded successfully [sessionId]', sessionId);
      } else {
        Logger.debug(this.getClassName(), 'Session not found [sessionId]', sessionId);
      }
      return session;
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to load session', error as Error);
      throw new Error(ErrorCode.INTERNAL_SESSION_ERROR, { cause: error });
    }
  }

  async saveSession(sessionId: string, sessionObject: SessionConfig): Promise<Session> {
    Logger.debug(this.getClassName(), 'Saving session [sessionId]', sessionId);

    if (!sessionId || !sessionObject) {
      throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
    }

    try {
      // Check if session exists
      const existingSession = await this.sessionRepo.findById(sessionId);

      let session: Session;
      if (existingSession) {
        // Update existing session
        Logger.debug(this.getClassName(), 'Updating existing session [sessionId]', sessionId);
        session = await this.sessionRepo.update(sessionId, sessionObject);
      } else {
        // Create new session
        Logger.debug(this.getClassName(), 'Creating new session [sessionId]', sessionId);
        session = await this.sessionRepo.create(sessionId, sessionObject);
      }

      Logger.debug(this.getClassName(), 'Session saved successfully [sessionId]', sessionId);
      return session;
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to save session', error as Error);
      throw new Error(ErrorCode.INTERNAL_SESSION_ERROR, { cause: error });
    }
  }
}
