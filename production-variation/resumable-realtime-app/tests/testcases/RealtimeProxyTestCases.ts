export enum RealtimeProxyTestCases {
  SEND_AUDIO_RECEIVE_RESPONSE = 'Should send audio and receive response from OpenAI',
  SAVE_CONV_LOG = 'Should save conversation log in DB for session',
  BUFFER_FLUSH_ON_DISCONNECT = 'Should flush conversation buffer on disconnect',
  INVALID_SESSION_REJECTED = 'Should reject connection without session ID',
  LOAD_EXISTING_CONV = 'Should load existing conversation on reconnect and inject history',
}
