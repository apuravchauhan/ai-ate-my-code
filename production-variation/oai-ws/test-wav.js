// Test script based on docs: realtime-docs-managing-conv.txt:302-351
import 'dotenv/config';
import WebSocket from 'ws';
import fs from 'fs';
import decodeAudio from 'audio-decode';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!OPENAI_API_KEY) {
  console.error('Error: OPENAI_API_KEY not found');
  process.exit(1);
}

// Converts Float32Array of audio data to PCM16 ArrayBuffer (docs line 306-315)
function floatTo16BitPCM(float32Array) {
  const buffer = new ArrayBuffer(float32Array.length * 2);
  const view = new DataView(buffer);
  let offset = 0;
  for (let i = 0; i < float32Array.length; i++, offset += 2) {
    let s = Math.max(-1, Math.min(1, float32Array[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return buffer;
}

// Converts a Float32Array to base64-encoded PCM16 data (docs line 318-328)
function base64EncodeAudio(float32Array) {
  const arrayBuffer = floatTo16BitPCM(float32Array);
  let binary = '';
  let bytes = new Uint8Array(arrayBuffer);
  const chunkSize = 0x8000; // 32KB chunk size
  for (let i = 0; i < bytes.length; i += chunkSize) {
    let chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, chunk);
  }
  // Use Buffer.from for Node.js instead of btoa (browser)
  return Buffer.from(binary, 'binary').toString('base64');
}

async function testWithWavFile() {
  console.log('Connecting to OpenAI Realtime API...');

  // Connect to OpenAI (docs: realtime-docs-intro.txt:27-31)
  const ws = new WebSocket('wss://api.openai.com/v1/realtime?model=gpt-realtime', {
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`
    }
  });

  const conversationLog = [];
  let agentTranscript = '';

  ws.on('open', async () => {
    console.log('Connected to OpenAI\n');

    // Send session configuration (docs: realtime-docs-managing-conv.txt:44-83)
    ws.send(JSON.stringify({
      type: 'session.update',
      session: {
        type: 'realtime',
        model: 'gpt-realtime',
        output_modalities: ['audio'],  // API only supports ['text'] OR ['audio'], not both
        audio: {
          input: {
            format: {
              type: 'audio/pcm',
              rate: 24000
            },
            transcription: {
              model: 'whisper-1'
            },
            turn_detection: {
              type: 'semantic_vad'
            }
          },
          output: {
            format: {
              type: 'audio/pcm',
              rate: 24000  // Added: missing from docs but required by API
            },
            voice: 'marin'
          }
        },
        instructions: 'You are a helpful assistant. Be concise and friendly.'
      }
    }));

    // Wait for session to be ready
    await new Promise(resolve => setTimeout(resolve, 1000));

    console.log('Sending audio file...');

    // Read and process wav file (docs line 339-348)
    const filename = './docs/how-r-u.wav';
    const audioFile = fs.readFileSync(filename);
    const audioBuffer = await decodeAudio(audioFile);
    const channelData = audioBuffer.getChannelData(0);
    const base64Chunk = base64EncodeAudio(channelData);

    ws.send(JSON.stringify({
      type: 'input_audio_buffer.append',
      audio: base64Chunk
    }));

    // Commit and create response (docs line 350-351)
    ws.send(JSON.stringify({ type: 'input_audio_buffer.commit' }));
    ws.send(JSON.stringify({ type: 'response.create' }));

    console.log('Audio sent. Waiting for response...\n');
  });

  ws.on('message', (data) => {
    const event = JSON.parse(data.toString());

    // Log all event types
    console.log(`[Event] ${event.type}`);

    switch (event.type) {
      case 'session.created':
      case 'session.updated':
        console.log('  → Session ready\n');
        break;

      case 'input_audio_buffer.committed':
        console.log('  → Audio buffer committed\n');
        break;

      case 'conversation.item.created':
      case 'conversation.item.added':
        // Check for user transcript (docs line 288)
        if (event.item && event.item.role === 'user' && event.item.content) {
          const audioContent = event.item.content.find(c => c.type === 'input_audio' && c.transcript);
          if (audioContent && audioContent.transcript) {
            console.log(`\n📝 user: ${audioContent.transcript}\n`);
            conversationLog.push({ role: 'user', text: audioContent.transcript });
          }
        }
        break;

      case 'conversation.item.input_audio_transcription.completed':
        // User's audio transcription completed (from working test)
        console.log(`\n📝 user: ${event.transcript}\n`);
        conversationLog.push({ role: 'user', text: event.transcript });
        break;

      case 'response.output_audio_transcript.delta':
        // Agent's speech transcription streaming (docs line 275, 289)
        agentTranscript += event.delta;
        break;

      case 'response.output_audio_transcript.done':
        // Agent's complete transcription (docs line 289)
        console.log(`\n🤖 agent: ${event.transcript}\n`);
        conversationLog.push({ role: 'agent', text: event.transcript });
        agentTranscript = '';
        break;

      case 'response.done':
        console.log('✅ Response completed\n');

        // Wait for transcription to complete before showing final log
        setTimeout(() => {
          console.log('=== Final Conversation Log ===');
          conversationLog.forEach(entry => {
            console.log(`${entry.role}: ${entry.text}`);
          });
          console.log('==============================\n');

          // Close connection
          setTimeout(() => {
            ws.close();
          }, 500);
        }, 2000);
        break;

      case 'error':
        console.error('❌ OpenAI Error:', event);
        break;
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });

  ws.on('close', () => {
    console.log('Disconnected from OpenAI');
    process.exit(0);
  });
}

testWithWavFile();
