# Client Architecture

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Browser Client                           │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                    index.html                          │  │
│  │  ┌─────────────┐  ┌──────────────┐  ┌─────────────┐  │  │
│  │  │     UI      │  │   WebSocket   │  │   Audio     │  │  │
│  │  │  Component  │  │   Component   │  │  Component  │  │  │
│  │  └─────────────┘  └──────────────┘  └─────────────┘  │  │
│  │         │                 │                  │         │  │
│  │         └─────────────────┴──────────────────┘         │  │
│  │                           │                             │  │
│  │           RealtimeWebSocketClient Class                │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ WebSocket (ws://localhost:8080)
                              │ Query param: ?sessionId=xxx
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   Your WebSocket Server                      │
│  ┌───────────────────────────────────────────────────────┐  │
│  │    Session Manager    │   OpenAI API Client            │  │
│  │  - Load/Save Session  │   - Forward messages           │  │
│  │  - Maintain Context   │   - Receive responses          │  │
│  └───────────────────────────────────────────────────────┘  │
│                          │                                   │
│                   SQLite Database                            │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ WebSocket (wss://api.openai.com)
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                   OpenAI Realtime API                        │
│  - Speech Recognition (Whisper)                              │
│  - Conversation Management                                   │
│  - Response Generation (GPT-4)                               │
│  - Text-to-Speech                                            │
└─────────────────────────────────────────────────────────────┘
```

## Data Flow

### 1. Session Initiation Flow
```
User clicks "Start New Session"
        │
        ▼
Generate or retrieve sessionId
        │
        ▼
Save to localStorage
        │
        ▼
Connect WebSocket: ws://localhost:8080?sessionId=xxx
        │
        ▼
Server receives connection
        │
        ▼
Server loads session from database (if exists)
        │
        ▼
Client sends session.update message
        │
        ▼
Server forwards to OpenAI
        │
        ▼
OpenAI creates/updates session
        │
        ▼
Server forwards session.created back to client
        │
        ▼
Client enables voice controls
```

### 2. Voice Input Flow
```
User clicks "Start Recording"
        │
        ▼
Request microphone access
        │
        ▼
Create AudioContext + MediaStream
        │
        ▼
Process audio in 4096-sample chunks (~170ms)
        │
        ▼
Convert Float32Array → Int16Array (PCM16)
        │
        ▼
Encode to Base64
        │
        ▼
Send via WebSocket: {"type": "input_audio_buffer.append", "audio": "..."}
        │
        ▼
Server forwards to OpenAI
        │
        ▼
User clicks "Stop Recording"
        │
        ▼
Send: {"type": "input_audio_buffer.commit"}
        │
        ▼
Send: {"type": "response.create"}
        │
        ▼
OpenAI processes audio with VAD
        │
        ▼
OpenAI transcribes with Whisper
        │
        ▼
Client receives: {"type": "conversation.item.input_audio_transcription.completed", "transcript": "..."}
        │
        ▼
Display user message in UI
```

### 3. Voice Output Flow
```
OpenAI generates response
        │
        ▼
OpenAI streams text transcript
        │
        ▼
Client receives: {"type": "response.audio_transcript.delta", "delta": "..."}
        │
        ▼
Display/update assistant message in UI
        │
        ▼
OpenAI generates speech
        │
        ▼
OpenAI streams audio chunks
        │
        ▼
Client receives: {"type": "response.audio.delta", "delta": "<base64-audio>"}
        │
        ▼
Add to audio queue
        │
        ▼
Decode Base64 → Uint8Array → Int16Array
        │
        ▼
Convert Int16Array → Float32Array
        │
        ▼
Create AudioBuffer (24kHz)
        │
        ▼
Play through AudioContext
        │
        ▼
On complete, play next chunk in queue
        │
        ▼
Client receives: {"type": "response.audio.done"}
        │
        ▼
Display "Audio response completed"
```

### 4. Session Resumption Flow
```
User enters sessionId in "Resume Session"
        │
        ▼
Save to localStorage
        │
        ▼
Connect WebSocket: ws://localhost:8080?sessionId=<provided-id>
        │
        ▼
Server receives connection with sessionId
        │
        ▼
Server queries database for session
        │
        ▼
If found: Load conversation history
        │
        ▼
Server connects to OpenAI with context
        │
        ▼
User can continue previous conversation
        │
        ▼
Context is maintained across disconnect/reconnect
```

## Component Details

### UI Component
**Responsibilities:**
- Render connection status
- Display messages (user, assistant, system, error)
- Show session information
- Provide control buttons
- Update statistics
- Handle user interactions

**Key Elements:**
- Status badge (disconnected/connecting/connected)
- Session ID display
- Message container with auto-scroll
- Control buttons (start, resume, record, disconnect, clear)
- Statistics counters (messages, audio chunks)

### WebSocket Component
**Responsibilities:**
- Manage WebSocket connection lifecycle
- Send/receive JSON messages
- Handle connection events
- Parse and route messages
- Maintain connection state

**Key Methods:**
- `connect()` - Establish WebSocket connection
- `disconnect()` - Close WebSocket connection
- `sendMessage()` - Send JSON message
- `onWebSocketOpen()` - Handle connection open
- `onWebSocketMessage()` - Handle incoming message
- `onWebSocketError()` - Handle connection error
- `onWebSocketClose()` - Handle connection close

### Audio Component
**Responsibilities:**
- Capture microphone input
- Process audio in real-time
- Convert audio formats
- Stream audio to server
- Receive and play audio responses
- Manage audio queue

**Key Methods:**
- `startRecording()` - Initialize microphone capture
- `stopRecording()` - Stop capture and clean up
- `floatTo16BitPCM()` - Convert Float32 to PCM16
- `arrayBufferToBase64()` - Encode audio for transport
- `handleAudioDelta()` - Receive audio chunk
- `playAudioQueue()` - Play queued audio

### Session Component
**Responsibilities:**
- Generate unique session IDs
- Store session ID in localStorage
- Load session ID from localStorage
- Manage session state

**Key Methods:**
- `generateSessionId()` - Create unique ID
- `startNewSession()` - Start or resume session
- `resumeSession()` - Connect with specific session ID
- `loadSessionFromStorage()` - Load from localStorage

## State Management

### Client State
```javascript
{
    // Connection
    ws: WebSocket | null,
    sessionId: string | null,

    // Audio
    audioContext: AudioContext | null,
    mediaStream: MediaStream | null,
    audioWorkletNode: ScriptProcessorNode | null,
    isRecording: boolean,
    audioQueue: string[],
    isPlayingAudio: boolean,

    // Statistics
    messageCount: number,
    audioChunkCount: number
}
```

### Server State (Expected)
```javascript
{
    // Session
    sessionId: string,
    createdAt: timestamp,
    lastActiveAt: timestamp,

    // OpenAI
    openaiSessionId: string,
    openaiConnection: WebSocket,

    // Context
    conversationHistory: Message[],
    metadata: object
}
```

## Message Protocol

### Client → Server
```javascript
// Session update
{
    type: 'session.update',
    session: { ...config }
}

// Audio input
{
    type: 'input_audio_buffer.append',
    audio: '<base64-pcm16>'
}

// Commit audio
{
    type: 'input_audio_buffer.commit'
}

// Request response
{
    type: 'response.create'
}
```

### Server → Client
```javascript
// Session events
{
    type: 'session.created',
    session: { id: '...', ... }
}

// Transcription
{
    type: 'conversation.item.input_audio_transcription.completed',
    transcript: 'user speech text'
}

// Response transcript
{
    type: 'response.audio_transcript.delta',
    delta: 'partial text',
    response_id: 'resp_xxx'
}

// Response audio
{
    type: 'response.audio.delta',
    delta: '<base64-pcm16>'
}

// Completion
{
    type: 'response.done',
    response: { id: 'resp_xxx', ... }
}

// Errors
{
    type: 'error',
    error: { message: '...' }
}
```

## Audio Processing Pipeline

### Input (Microphone → Server)
```
Microphone
    │
    ▼ (analog audio)
Browser MediaStream API
    │
    ▼ (Float32Array, normalized -1.0 to 1.0)
AudioContext.createScriptProcessor()
    │
    ▼ (4096 samples per chunk)
floatTo16BitPCM()
    │
    ▼ (Int16Array, -32768 to 32767)
arrayBufferToBase64()
    │
    ▼ (Base64 string)
WebSocket.send()
    │
    ▼
Server
```

### Output (Server → Speakers)
```
Server
    │
    ▼ (Base64 string)
WebSocket.onmessage
    │
    ▼
atob() - Base64 decode
    │
    ▼ (binary string)
Uint8Array
    │
    ▼
Int16Array view
    │
    ▼ (Int16, -32768 to 32767)
Convert to Float32Array (÷ 32768)
    │
    ▼ (Float32, -1.0 to 1.0)
AudioContext.createBuffer()
    │
    ▼
AudioBufferSourceNode
    │
    ▼ (analog audio)
Speakers
```

## Error Handling

### Connection Errors
```
WebSocket Connection Failed
    │
    ▼
Check if server is running
    │
    ├─ Yes → Check firewall/network
    │
    └─ No → Display error, keep UI functional
```

### Audio Errors
```
Microphone Access Denied
    │
    ▼
Display permission error
    │
    ▼
Provide instructions to user
    │
    ▼
Disable recording controls
```

### Protocol Errors
```
Invalid Message Format
    │
    ▼
Log to console
    │
    ▼
Display error message
    │
    ▼
Continue processing other messages
```

## Security Considerations

### Current Implementation
- ❌ No authentication
- ❌ No encryption (ws://, not wss://)
- ❌ Predictable session IDs
- ❌ No rate limiting
- ❌ No input validation
- ✅ XSS prevention via textContent

### Production Requirements
- ✅ Use WSS (WebSocket Secure)
- ✅ Implement authentication tokens
- ✅ Use cryptographically secure session IDs
- ✅ Validate and sanitize all inputs
- ✅ Implement rate limiting
- ✅ Add CORS restrictions
- ✅ Implement session expiration
- ✅ Add audit logging

## Performance Characteristics

### Memory Usage
- **Base**: ~10-20 MB (AudioContext, buffers)
- **Per message**: ~1-2 KB (DOM elements)
- **Per audio chunk**: ~8 KB (4096 samples × 2 bytes)
- **Audio queue**: Variable (depends on streaming rate)

### Network Usage
- **Audio upload**: ~48 KB/s (24 kHz × 2 bytes × 1.33 base64 overhead)
- **Audio download**: ~48 KB/s (same format)
- **Protocol overhead**: ~1-5 KB/s (JSON messages)
- **Total**: ~100 KB/s during active voice interaction

### Latency Budget
- Microphone buffer: ~170 ms (4096 samples @ 24 kHz)
- Network RTT: ~10-300 ms (local to remote)
- Server processing: ~50-200 ms
- OpenAI processing: ~200-800 ms
- Audio decode/playback: ~50-100 ms
- **Total**: ~500-1600 ms (typical: ~800 ms)

## Browser Compatibility

### Required Features
| Feature | Chrome | Firefox | Safari | Edge |
|---------|--------|---------|--------|------|
| WebSocket | ✅ 16+ | ✅ 11+ | ✅ 6+ | ✅ 12+ |
| WebAudio | ✅ 35+ | ✅ 25+ | ✅ 14.1+ | ✅ 79+ |
| getUserMedia | ✅ 53+ | ✅ 36+ | ✅ 11+ | ✅ 79+ |
| localStorage | ✅ 4+ | ✅ 3.5+ | ✅ 4+ | ✅ 12+ |
| Base64 | ✅ All | ✅ All | ✅ All | ✅ All |
| ES6 Classes | ✅ 49+ | ✅ 45+ | ✅ 10.1+ | ✅ 79+ |

### Recommended Versions
- Chrome/Edge: 89+
- Firefox: 88+
- Safari: 14.1+

## Scalability

### Client-Side
- Single client: Handles 1 active session
- Memory: Grows linearly with message count
- CPU: Spikes during audio processing
- Network: Constant during voice interaction

### Server-Side (Expected)
- Concurrent sessions: Limited by WebSocket capacity
- Memory per session: ~1-5 MB
- Database queries: 1 per connect/disconnect
- OpenAI API: 1 connection per session

## Testing Strategy

### Unit Tests
- Session ID generation uniqueness
- Audio format conversion accuracy
- Base64 encoding/decoding
- Message parsing

### Integration Tests
- WebSocket connection lifecycle
- Session resumption
- Audio streaming
- Message handling

### E2E Tests
- Complete voice interaction flow
- Multi-turn conversations
- Session persistence
- Error recovery

### Performance Tests
- Audio latency measurement
- Memory leak detection
- Long-running session stability
- Concurrent session handling

## Future Enhancements

### Short Term
1. Migrate to AudioWorklet
2. Add text input option
3. Improve error messages
4. Add connection retry logic
5. Mobile-responsive layout

### Medium Term
1. Session list management
2. Conversation export
3. Audio visualization
4. Custom voice selection
5. Dark mode theme

### Long Term
1. Multi-language support
2. Offline mode with service workers
3. WebRTC for peer-to-peer
4. Advanced audio processing
5. Screen sharing integration
