# Quick Start Guide

## Prerequisites
- WebSocket server running on `localhost:8080`
- Modern web browser (Chrome, Firefox, Safari, or Edge)
- Microphone access

## Steps to Test

### 1. Start Your WebSocket Server
Make sure your Node.js WebSocket server is running:
```bash
# From your server directory
node server.js
# or
npm start
```

The server should be listening on `ws://localhost:8080`

### 2. Open the Test Client
Open the `index.html` file in your browser:
```bash
# Option 1: Open directly
open client/index.html

# Option 2: Use a simple HTTP server (recommended to avoid CORS issues)
cd client
python3 -m http.server 8000
# Then open: http://localhost:8000
```

### 3. Test New Session
1. Click **"Start New Session"** button
2. A unique sessionId will be generated (e.g., `session_1704125678901_abc123def`)
3. Connection status will show **"Connected"**
4. Session ID will be displayed
5. The **"Start Recording"** button will be enabled

### 4. Test Voice Interaction
1. Click **"Start Recording"** (will turn red)
2. Grant microphone permissions when prompted
3. Speak clearly into your microphone
4. Click **"Stop Recording"**
5. Wait for:
   - Your speech transcription to appear
   - AI response audio to play
   - AI response transcript to appear

### 5. Test Session Resumption
**Method 1: Automatic Resume**
1. Have a conversation (send a few messages)
2. Click **"Disconnect"**
3. Click **"Start New Session"** again
4. The same sessionId will be reused automatically
5. Conversation context should be maintained

**Method 2: Manual Resume**
1. Copy the sessionId from the display
2. Close the browser or disconnect
3. Reopen the client
4. Paste the sessionId in the **"Resume Session"** input field
5. Click **"Resume Session"**
6. Previous conversation should continue

## What You Should See

### When Connected
- Status badge shows **"Connected"** (green)
- Session ID displays your unique session identifier
- Message count and audio chunks counters update in real-time
- All buttons are enabled

### During Recording
- "Start Recording" button turns red with pulsing indicator
- "Recording started" message appears in chat
- Audio chunks counter increases

### After Speaking
1. **User Message**: Your transcribed speech appears with 👤 icon
2. **System Messages**: Shows processing status (⚙️ icons)
3. **Assistant Response**: AI's response appears with 🤖 icon
4. **Audio Playback**: Response audio plays automatically

## Expected Message Flow

```
System: Created new session: session_xxx
System: Connecting to ws://localhost:8080?sessionId=session_xxx
System: Connected to WebSocket server
System: Session updated: ses_xxx
System: Recording started
System: Speech detected
System: Speech stopped
System: Recording stopped
User: [Your transcribed speech]
System: Message created: msg_xxx
Assistant: [AI response transcript]
System: Audio response completed
System: Response completed: resp_xxx
```

## Troubleshooting

### Cannot Connect
- **Check**: Is server running on localhost:8080?
- **Check**: Browser console for WebSocket errors
- **Try**: Restart the server

### No Audio Recording
- **Check**: Did you grant microphone permissions?
- **Check**: Browser console for media errors
- **Try**: Reload page and grant permissions again

### No Audio Playback
- **Check**: Browser audio is not muted
- **Check**: Server is sending audio data
- **Try**: Check browser console for audio decoding errors

### Session Not Resuming
- **Check**: Server has the session in database
- **Check**: SessionId is correctly entered
- **Try**: Start a fresh session and test immediately

## Testing Scenarios

### Scenario 1: Basic Voice Interaction
1. Start session
2. Record: "Hello, can you hear me?"
3. Wait for response
4. Verify transcription and audio playback

### Scenario 2: Multi-turn Conversation
1. Start session
2. Ask: "What's the weather like?"
3. Wait for response
4. Follow-up: "What about tomorrow?"
5. Verify context is maintained

### Scenario 3: Session Persistence
1. Start session
2. Ask: "Remember my name is John"
3. Disconnect
4. Resume session with same ID
5. Ask: "What's my name?"
6. Verify it remembers "John"

### Scenario 4: Session Handoff
1. Open client in Browser Tab 1
2. Start session and note sessionId
3. Open client in Browser Tab 2
4. Resume with same sessionId
5. Close Tab 1
6. Continue conversation in Tab 2

## Performance Metrics to Monitor

- **Connection Time**: Should be < 1 second
- **Audio Latency**: Should be < 500ms from stop recording to response start
- **Transcription Accuracy**: Should correctly transcribe clear speech
- **Audio Quality**: Response should be clear and natural
- **Session Resume**: Should reconnect instantly and maintain context

## Demo Script

Use this script for a complete demonstration:

```
1. "Hello, I'm testing the realtime API"
   → Verify connection and first response

2. "My favorite color is blue"
   → Establish some context

3. [Disconnect and reconnect with same sessionId]

4. "What's my favorite color?"
   → Should respond "blue" - verifying session resumption

5. "Tell me a short joke"
   → Test general conversation

6. "Thank you, goodbye"
   → Clean session end
```

## Browser Developer Tools

Keep browser console open to see:
- WebSocket connection events
- Message exchanges (logged)
- Audio processing details
- Any errors or warnings

## Next Steps

After successful basic testing:
1. Test with multiple concurrent sessions
2. Test session expiration (if implemented)
3. Test error scenarios (disconnect server mid-conversation)
4. Test audio quality with different microphones
5. Test in different browsers
6. Monitor server logs for session management
