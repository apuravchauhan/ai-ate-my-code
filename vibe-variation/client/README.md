# OpenAI Realtime WebSocket Test Client

A fully-featured HTML test client with voice interface for testing WebSocket server with OpenAI Realtime API integration.

## Features

### Core Functionality
- **WebSocket Connection Management**: Connect to WebSocket server with sessionId parameter
- **Auto-Resumable Sessions**: Automatically stores sessionId in localStorage for easy resumption
- **Real-time Status Monitoring**: Live connection status and session information display
- **Message Statistics**: Track message count and audio chunks processed

### Voice Interface
- **Microphone Input**: Capture audio using WebAudio API
- **Real-time Audio Streaming**: Convert audio to PCM16 format and stream to server
- **Audio Playback**: Play response audio from OpenAI Realtime API
- **Voice Activity Detection**: Server-side VAD with configurable thresholds

### Session Management
- **New Session**: Create new session with auto-generated ID
- **Resume Session**: Connect with existing sessionId to continue previous conversation
- **Session Persistence**: sessionId stored in localStorage for easy testing

### UI Features
- **Clean, Modern Design**: Gradient purple theme with responsive layout
- **Real-time Message Display**: Shows user, assistant, system, and error messages
- **Conversation History**: Full conversation flow with timestamps
- **Audio Indicators**: Visual feedback for recording and playback
- **Statistics Dashboard**: Message and audio chunk counters

## Usage

### 1. Open the Client
Simply open `index.html` in a modern web browser:
```bash
open client/index.html
# or
# Navigate to the file in your browser
```

### 2. Start a New Session
1. Click "Start New Session" button
2. The client will:
   - Generate a unique sessionId (or reuse stored one)
   - Connect to `ws://localhost:8080?sessionId=<id>`
   - Initialize OpenAI Realtime session
   - Enable voice controls

### 3. Resume an Existing Session
1. Enter the sessionId in the "Resume Session" input field
2. Click "Resume Session" button
3. The client will reconnect with the specified sessionId
4. Previous conversation context will be maintained by the server

### 4. Use Voice Interface
1. Once connected, click "Start Recording" button
2. Speak into your microphone
3. Click "Stop Recording" when done
4. The audio will be:
   - Transcribed by Whisper (shown in chat)
   - Processed by OpenAI Realtime API
   - Response audio will play automatically
   - Response transcript will appear in chat

### 5. Monitor Activity
- **Connection Status**: Shows Disconnected, Connecting, or Connected
- **Session ID**: Displays current sessionId
- **Message Count**: Total messages exchanged
- **Audio Chunks**: Number of audio chunks processed
- **Message Feed**: Real-time conversation flow with timestamps

## Technical Details

### Audio Processing

#### Input Audio
- **Format**: PCM16 (16-bit Linear PCM)
- **Sample Rate**: 24,000 Hz
- **Channels**: Mono (1 channel)
- **Encoding**: Base64-encoded for WebSocket transmission
- **Processing**: Real-time conversion from Float32 to Int16

#### Output Audio
- **Format**: PCM16 (received as base64)
- **Sample Rate**: 24,000 Hz
- **Playback**: Decoded and played through WebAudio API
- **Queuing**: Audio chunks queued and played sequentially

### WebSocket Protocol

#### Connection
```javascript
ws://localhost:8080?sessionId=<sessionId>
```

#### Message Format
All messages follow OpenAI Realtime API format:

**Session Update**
```json
{
  "type": "session.update",
  "session": {
    "modalities": ["text", "audio"],
    "instructions": "You are a helpful assistant...",
    "voice": "alloy",
    "input_audio_format": "pcm16",
    "output_audio_format": "pcm16",
    "turn_detection": {
      "type": "server_vad",
      "threshold": 0.5,
      "prefix_padding_ms": 300,
      "silence_duration_ms": 500
    }
  }
}
```

**Audio Input**
```json
{
  "type": "input_audio_buffer.append",
  "audio": "<base64-encoded-pcm16>"
}
```

**Commit Audio**
```json
{
  "type": "input_audio_buffer.commit"
}
```

**Request Response**
```json
{
  "type": "response.create"
}
```

### Event Handling

The client handles the following OpenAI Realtime events:

#### Session Events
- `session.created` - Session initialized
- `session.updated` - Session configuration updated

#### Conversation Events
- `conversation.item.created` - New conversation item
- `conversation.item.input_audio_transcription.completed` - User audio transcribed

#### Response Events
- `response.audio_transcript.delta` - Streaming transcript chunks
- `response.audio_transcript.done` - Complete transcript
- `response.audio.delta` - Audio data chunks
- `response.audio.done` - Audio response complete
- `response.done` - Full response complete

#### Input Events
- `input_audio_buffer.speech_started` - Speech detected
- `input_audio_buffer.speech_stopped` - Speech ended

#### Error Events
- `error` - Error occurred

## Browser Requirements

### Supported Browsers
- Chrome/Edge 89+
- Firefox 88+
- Safari 14.1+

### Required APIs
- WebSocket API
- WebAudio API
- MediaDevices API (getUserMedia)
- localStorage API

### Permissions Required
- Microphone access (prompted on first recording attempt)

## Testing Features

### Session Resumption Testing
1. Start a new session and have a conversation
2. Note the sessionId (stored automatically)
3. Close/disconnect the client
4. Open the client again
5. Click "Start New Session" - it will auto-resume
6. Or manually enter the sessionId and click "Resume Session"
7. Previous conversation context should be maintained

### Multi-Client Testing
1. Open multiple browser tabs/windows
2. Use the same sessionId in all clients
3. Speak in one client
4. Observe responses in all connected clients

### Audio Quality Testing
1. Connect with "Start New Session"
2. Record audio with "Start Recording"
3. Observe:
   - Audio chunk count increases
   - Transcription appears in user messages
   - Response audio plays automatically
   - Response transcript appears in assistant messages

## Troubleshooting

### Connection Issues
- Ensure WebSocket server is running on `localhost:8080`
- Check browser console for WebSocket errors
- Verify sessionId format is correct

### Audio Issues
- Grant microphone permissions when prompted
- Check browser console for audio errors
- Ensure sample rate is 24,000 Hz
- Verify audio format is PCM16

### Session Issues
- Clear localStorage to reset session: `localStorage.clear()`
- Check server logs for session-related errors
- Ensure sessionId exists in database when resuming

## Configuration

### Server URL
To change the WebSocket server URL, modify line 771:
```javascript
this.ws = new WebSocket(`ws://localhost:8080?sessionId=${this.sessionId}`);
```

### Audio Settings
To adjust audio quality, modify the `startRecording` method:
```javascript
this.mediaStream = await navigator.mediaDevices.getUserMedia({
    audio: {
        channelCount: 1,
        sampleRate: 24000,  // Change sample rate
        echoCancellation: true,
        noiseSuppression: true
    }
});
```

### Session Configuration
To modify OpenAI session settings, edit the `session.update` message in `onWebSocketOpen`:
```javascript
this.sendMessage({
    type: 'session.update',
    session: {
        voice: 'alloy',  // Change voice: alloy, echo, fable, onyx, nova, shimmer
        instructions: 'Custom instructions here',
        turn_detection: {
            threshold: 0.5,  // Adjust VAD sensitivity
            silence_duration_ms: 500  // Adjust silence detection
        }
    }
});
```

## File Structure

```
client/
├── index.html          # Complete test client (single file)
└── README.md          # This documentation
```

## Next Steps

1. Start your WebSocket server
2. Open `index.html` in a browser
3. Click "Start New Session"
4. Grant microphone permissions
5. Start recording and test the voice interface
6. Test session resumption by disconnecting and reconnecting

## Notes

- sessionId is automatically saved to localStorage
- Audio is processed in real-time with minimal latency
- All messages follow OpenAI Realtime API format
- Server should handle session persistence and context management
- Client is designed for testing and debugging purposes
