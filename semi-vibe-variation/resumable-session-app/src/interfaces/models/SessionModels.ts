/**
 * SessionModels.ts
 *
 * Core data models for session and conversation management.
 * Defines the shape of session configuration and conversation items
 * used throughout the resumable-session-app.
 */

/**
 * SessionConfig interface
 *
 * Matches OpenAI Realtime API session configuration options.
 * All fields are optional to allow partial configuration updates.
 */
export interface SessionConfig {
  modalities?: string[];
  instructions?: string;
  voice?: string;
  input_audio_format?: string;
  output_audio_format?: string;
  turn_detection?: {
    type?: string;
    threshold?: number;
    prefix_padding_ms?: number;
    silence_duration_ms?: number;
  } | null;
  tools?: Array<{
    type: string;
    name: string;
    description?: string;
    parameters?: any;
  }>;
  temperature?: number;
  max_response_output_tokens?: number | 'inf';
}

/**
 * Session interface
 *
 * Represents a resumable session with its configuration and metadata.
 */
export interface Session {
  id: string;
  openai_session_id?: string;
  config: SessionConfig;
  created_at: Date;
  updated_at: Date;
}

/**
 * ConversationItem interface
 *
 * Represents a single item in a conversation history.
 * Items can be messages, function calls, or other event types.
 */
export interface ConversationItem {
  id: number;
  session_id: string;
  item_type: string;
  item_data: any;
  created_at: Date;
}
