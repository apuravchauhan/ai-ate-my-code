export enum ConversationEventType {
  USER_TRANSCRIPT = 'conversation.item.input_audio_transcription.completed',
  AGENT_TRANSCRIPT = 'response.output_audio_transcript.done',
}

export interface ConversationEvent {
  type: ConversationEventType;
  transcript: string;
  timestamp: string;
}

export interface Conversation {
  id: number;
  session_id: string;
  conv: string;
  timestamp: string;
}
