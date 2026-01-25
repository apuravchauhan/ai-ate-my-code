import { IConversationService } from '../../interfaces/IConversationService.js';
import { IConversationRepo } from '../../interfaces/IConversationRepo.js';
import { ILoggable } from '../../commons/ILoggable.js';
import type { ConversationItem } from '../../interfaces/models/SessionModels.js';
import { ErrorCode } from '../../commons/ErrorCodes.js';
import { Logger } from '../../commons/Logger.js';

export class ConversationService implements IConversationService, ILoggable {
  constructor(private conversationRepo: IConversationRepo) { }

  getClassName(): string {
    return this.constructor.name;
  }

  async saveConversationItem(
    sessionId: string,
    itemType: string,
    itemData: any
  ): Promise<ConversationItem> {
    Logger.debug(this.getClassName(), 'Saving conversation item [sessionId] [itemType]', sessionId, itemType);

    if (!sessionId || !itemType || itemData === undefined || itemData === null) {
      throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
    }

    try {
      const conversationItem = await this.conversationRepo.create(sessionId, itemType, itemData);
      Logger.debug(this.getClassName(), 'Conversation item saved successfully [id]', conversationItem.id);
      return conversationItem;
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to save conversation item', error as Error);
      throw new Error(ErrorCode.INTERNAL_CONVERSATION_ERROR, { cause: error });
    }
  }

  async loadSessionConversation(sessionId: string): Promise<ConversationItem[]> {
    Logger.debug(this.getClassName(), 'Loading session conversation [sessionId]', sessionId);

    if (!sessionId) {
      throw new Error(ErrorCode.EXTERNAL_INVALID_INPUT);
    }

    try {
      const conversationItems = await this.conversationRepo.findBySessionId(sessionId);
      Logger.debug(this.getClassName(), 'Session conversation loaded successfully [count]', conversationItems.length);
      return conversationItems;
    } catch (error) {
      Logger.error(this.getClassName(), 'Failed to load session conversation', error as Error);
      throw new Error(ErrorCode.INTERNAL_CONVERSATION_ERROR, { cause: error });
    }
  }
}
