# Testing Examples

## Quick Testing Scenarios

### Scenario 1: First-Time User Experience

**Steps:**
1. Open `index.html` in browser
2. Click "Start New Session"
3. Grant microphone permission
4. Click "Start Recording"
5. Say: "Hello, can you introduce yourself?"
6. Click "Stop Recording"
7. Wait for response

**Expected Behavior:**
- Session ID appears (e.g., `session_1704125678901_abc123`)
- Status shows "Connected"
- Your speech is transcribed and appears in chat
- AI responds with audio and text
- Message count increments
- Audio chunks counter increases

---

### Scenario 2: Session Resumption (Automatic)

**Steps:**
1. Complete Scenario 1
2. Note the session ID
3. Click "Disconnect"
4. Click "Start New Session" again

**Expected Behavior:**
- Same session ID is reused
- No new conversation context
- Previous messages not shown (client-side clear)
- Server should maintain context
- Ask "What did we just talk about?" to verify

---

### Scenario 3: Session Resumption (Manual)

**Steps:**
1. Complete Scenario 1
2. Copy the session ID to clipboard
3. Close the browser completely
4. Reopen `index.html`
5. Paste session ID in "Resume Session" field
6. Click "Resume Session"

**Expected Behavior:**
- Connects with the provided session ID
- Server loads previous context
- Can continue previous conversation
- AI remembers previous context

---

### Scenario 4: Multi-Turn Conversation

**Conversation Flow:**
```
User: "I'd like to plan a trip"
AI: [Responds about travel planning]

User: "I want to go to Paris"
AI: [Responds about Paris]

User: "What's the weather like there?"
AI: [Should understand "there" refers to Paris]

User: "What are the top attractions?"
AI: [Should maintain Paris context]
```

**Expected Behavior:**
- AI maintains context across turns
- References are resolved correctly
- Natural conversation flow

---

### Scenario 5: Session Sharing Between Tabs

**Steps:**
1. Open `index.html` in Tab 1
2. Start new session and note session ID
3. Open `index.html` in Tab 2
4. Resume session with same ID in Tab 2
5. Both tabs now share the same session

**Expected Behavior:**
- Both tabs show same session ID
- Speaking in Tab 1 should update context
- Speaking in Tab 2 should see previous context
- Server handles multiple connections to same session

---

## Testing Message Types

### System Messages
```
Events that trigger system messages:
- Connection established
- Session created/updated
- Speech started/stopped
- Recording started/stopped
- Audio response completed
- Response completed
```

### User Messages
```
Displayed when:
- Input audio transcription completes
- Shows what you actually said
- Icon: 👤 (blue background)
```

### Assistant Messages
```
Displayed when:
- Response transcript arrives
- Shows AI's text response
- Icon: 🤖 (green background)
```

### Error Messages
```
Displayed when:
- Connection fails
- WebSocket error occurs
- Audio processing error
- Invalid message format
- Icon: ❌ (red background)
```

---

## Testing Audio Quality

### Test 1: Clear Speech
**Say:** "The quick brown fox jumps over the lazy dog"
**Expected:** Perfect transcription

### Test 2: Background Noise
**Say:** "Hello" (with TV/music in background)
**Expected:** Should still transcribe with noise suppression

### Test 3: Long Utterance
**Say:** A 30-second continuous speech
**Expected:** Full transcription, no cutoff

### Test 4: Multiple Sentences
**Say:** "Hello. How are you today? I'm testing the system."
**Expected:** All sentences transcribed

### Test 5: Low Volume
**Say:** Something quietly
**Expected:** May transcribe poorly - test VAD threshold

---

## Testing Error Scenarios

### Test 1: Server Not Running
**Setup:** Ensure server is stopped
**Action:** Click "Start New Session"
**Expected:**
- Connection fails
- Error message displayed
- Status stays "Disconnected"

### Test 2: Microphone Denied
**Setup:** Deny microphone permission
**Action:** Click "Start Recording"
**Expected:**
- Error message about microphone access
- Recording doesn't start
- Button stays in "Start Recording" state

### Test 3: Server Disconnect Mid-Conversation
**Setup:** Start session and begin speaking
**Action:** Stop server while recording
**Expected:**
- WebSocket close event
- "Disconnected" status
- Error message
- Recording stops

### Test 4: Invalid Session ID
**Setup:** Enter non-existent session ID
**Action:** Click "Resume Session"
**Expected:**
- Connects but may get error from server
- Server should either create new or reject
- Error handling should be graceful

### Test 5: Browser Refresh During Recording
**Setup:** Start recording
**Action:** Refresh browser
**Expected:**
- Recording stops
- Session ID preserved in localStorage
- Can reconnect after refresh

---

## Performance Testing

### Test 1: Latency Measurement
**Method:**
1. Start recording
2. Say "Hello"
3. Stop recording
4. Measure time to first audio playback

**Target:** < 1 second total latency

### Test 2: Audio Chunk Processing
**Method:**
1. Start recording
2. Speak for 10 seconds
3. Stop recording
4. Observe audio chunks counter

**Expected:** ~60 chunks (170ms per chunk)

### Test 3: Continuous Operation
**Method:**
1. Start session
2. Perform 20 consecutive voice interactions
3. Monitor memory usage
4. Check for memory leaks

**Expected:** Stable memory usage, no leaks

### Test 4: Large Response Handling
**Method:**
1. Ask: "Tell me a long story"
2. Observe audio streaming
3. Check transcript rendering

**Expected:** Smooth streaming, no buffer issues

---

## Browser-Specific Testing

### Chrome/Edge
- ✅ Full WebAudio support
- ✅ Microphone access
- ✅ WebSocket
- Test echo cancellation effectiveness

### Firefox
- ✅ Full support
- ✅ May have different audio quality
- Test with Firefox-specific audio settings

### Safari
- ⚠️ May require user gesture for audio context
- ⚠️ Different audio latency characteristics
- Test on macOS and iOS

---

## Debug Testing

### Console Output to Check
```javascript
// Enable verbose logging by adding to console:
client.ws.addEventListener('message', (event) => {
    console.log('WS Message:', JSON.parse(event.data));
});

// Check audio processing:
console.log('Audio Context State:', client.audioContext.state);
console.log('Recording State:', client.isRecording);
console.log('Audio Queue Length:', client.audioQueue.length);
```

### Network Tab Monitoring
1. Open browser DevTools → Network tab
2. Filter by "WS" (WebSocket)
3. Click on WebSocket connection
4. View Messages tab
5. Monitor message flow

**What to check:**
- Session.update sent on connect
- Input_audio_buffer.append during recording
- Response.audio.delta during playback
- No excessive message rate

---

## Automated Testing (Future)

### Puppeteer Test Example
```javascript
const puppeteer = require('puppeteer');

(async () => {
    const browser = await puppeteer.launch();
    const page = await browser.newPage();

    // Grant microphone permission
    const context = browser.defaultBrowserContext();
    await context.overridePermissions('file://', ['microphone']);

    // Open client
    await page.goto('file:///path/to/index.html');

    // Click start session
    await page.click('#startBtn');

    // Wait for connection
    await page.waitForSelector('.status-connected');

    // Check session ID is displayed
    const sessionId = await page.$eval('#currentSessionId', el => el.textContent);
    console.log('Session ID:', sessionId);

    await browser.close();
})();
```

---

## Load Testing

### Single Client Stress Test
**Method:**
1. Open single client
2. Rapidly start/stop recording 50 times
3. Monitor memory and connection stability

### Multiple Clients Test
**Method:**
1. Open 10 browser tabs
2. Start session in each
3. Speak in different tabs
4. Monitor server resource usage

**Server-side metrics to track:**
- CPU usage
- Memory usage
- Active WebSocket connections
- Database query performance
- OpenAI API rate limits

---

## Session Persistence Testing

### Test Matrix

| Action | Session ID | Expected Behavior |
|--------|-----------|-------------------|
| New session (first time) | Auto-generated | New session, stored in localStorage |
| New session (subsequent) | Reuse stored | Resume previous session |
| Resume with valid ID | User-provided | Connect to existing session |
| Resume with invalid ID | User-provided | Error or create new session |
| Clear localStorage + new session | Auto-generated | Fresh session, no history |
| Multiple tabs, same ID | Same for all | Shared session context |

---

## Regression Testing Checklist

After code changes, verify:

- [ ] WebSocket connection works
- [ ] Session ID generation is unique
- [ ] localStorage persistence works
- [ ] Microphone access granted
- [ ] Audio recording captures correctly
- [ ] Audio encoding (Float32→PCM16→Base64) works
- [ ] Audio streaming to server works
- [ ] Audio playback from server works
- [ ] Audio decoding (Base64→PCM16→Float32) works
- [ ] Transcription appears in chat
- [ ] AI responses appear in chat
- [ ] System messages appear correctly
- [ ] Error messages appear correctly
- [ ] UI updates in real-time
- [ ] Button states change correctly
- [ ] Session resumption works (auto)
- [ ] Session resumption works (manual)
- [ ] Disconnect works cleanly
- [ ] Clear messages works
- [ ] Statistics update correctly
- [ ] Timestamps are accurate
- [ ] No console errors

---

## Known Issues & Limitations

### Current Limitations
1. **ScriptProcessorNode Deprecated**: Still works but may be removed in future browsers
2. **No Text Input**: Voice-only interface
3. **No Message History**: Messages cleared on disconnect
4. **No Authentication**: SessionId is only security
5. **No Rate Limiting**: Client can send unlimited audio
6. **No Offline Support**: Requires active internet
7. **No Mobile Optimization**: Desktop-focused layout

### Browser Quirks
- **Safari**: May require user interaction before AudioContext starts
- **Firefox**: Different audio latency characteristics
- **Chrome**: Aggressive tab throttling may affect background tabs

---

## Troubleshooting Guide

### Problem: No audio recording
**Solutions:**
1. Check microphone permissions in browser settings
2. Verify microphone is not in use by another app
3. Try different browser
4. Check browser console for errors

### Problem: No audio playback
**Solutions:**
1. Check browser audio is not muted
2. Verify AudioContext state is "running"
3. Check server is sending audio data
4. Verify audio decoding is successful

### Problem: Poor transcription quality
**Solutions:**
1. Speak closer to microphone
2. Reduce background noise
3. Check microphone quality
4. Verify sample rate is 24kHz

### Problem: High latency
**Solutions:**
1. Check network latency to server
2. Verify server is not overloaded
3. Check OpenAI API latency
4. Consider reducing audio buffer size

### Problem: Session not resuming
**Solutions:**
1. Verify sessionId is correct
2. Check server has session in database
3. Verify server session expiration settings
4. Try clearing localStorage and starting fresh

---

## Best Practices for Testing

1. **Always test with browser console open** - See errors immediately
2. **Use incognito/private mode** - Test without cached state
3. **Test on multiple browsers** - Ensure compatibility
4. **Test with different microphones** - Verify audio quality
5. **Test with slow network** - Use browser throttling
6. **Test error scenarios** - Don't just test happy path
7. **Monitor server logs** - Correlate client and server behavior
8. **Document issues** - Keep track of bugs and edge cases
9. **Test incrementally** - One feature at a time
10. **Automate when possible** - Reduce manual testing burden
