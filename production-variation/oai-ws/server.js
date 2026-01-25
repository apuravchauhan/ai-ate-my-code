import 'dotenv/config';
import WebSocket, { WebSocketServer } from 'ws';
import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PORT = process.env.PORT || 3000;
const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!OPENAI_API_KEY) {
  console.error('Error: OPENAI_API_KEY not found in environment variables');
  process.exit(1);
}

// Create HTTP server to serve the HTML client
const server = http.createServer((req, res) => {
  if (req.url === '/' || req.url === '/index.html') {
    fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
      if (err) {
        res.writeHead(500);
        res.end('Error loading index.html');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(data);
    });
  } else {
    res.writeHead(404);
    res.end('Not found');
  }
});

// Create WebSocket server for client connections
const wss = new WebSocketServer({ server });

// Conversation log storage
const conversationLog = [];

wss.on('connection', (clientWs) => {
  console.log('Client connected');

  // Connect to OpenAI Realtime API (from docs: realtime-docs-intro.txt:27-31)
  const openaiWs = new WebSocket('wss://api.openai.com/v1/realtime?model=gpt-realtime', {
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`
    }
  });

  let userTranscript = '';
  let agentTranscript = '';
  let isUserSpeaking = false;

  openaiWs.on('open', () => {
    console.log('Connected to OpenAI Realtime API');

    // Send session configuration (from docs: realtime-docs-managing-conv.txt:44-83)
    openaiWs.send(JSON.stringify({
      type: 'session.update',
      session: {
        type: 'realtime',
        model: 'gpt-realtime',
        output_modalities: ['audio'],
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
              rate: 24000
            },
            voice: 'marin'
          }
        },
        instructions: 'You are a helpful assistant. Be concise and friendly.'
      }
    }));
  });

  openaiWs.on('message', (data) => {
    // OpenAI sends text frames (JSON), data is Buffer or string
    const message = typeof data === 'string' ? data : data.toString('utf-8');
    const event = JSON.parse(message);

    // Log event type for debugging
    console.log(`OpenAI Event: ${event.type}`);

    // Handle different event types (from docs: realtime-docs-managing-conv.txt:286-289)
    switch (event.type) {
      case 'session.created':
      case 'session.updated':
        console.log('Session ready');
        break;

      case 'input_audio_buffer.speech_started':
        // User started speaking (docs line 273)
        console.log('User started speaking');
        isUserSpeaking = true;
        userTranscript = '';
        break;

      case 'input_audio_buffer.speech_stopped':
        // User stopped speaking (docs line 274)
        console.log('User stopped speaking');
        isUserSpeaking = false;
        break;

      case 'conversation.item.created':
        // Item created in conversation (may contain user transcript)
        // Fallthrough to handle both created and added events
      case 'conversation.item.added':
        // Item added to conversation (docs line 230, 288)
        if (event.item && event.item.role === 'user' && event.item.content) {
          const audioContent = event.item.content.find(c => c.type === 'input_audio' && c.transcript);
          if (audioContent && audioContent.transcript) {
            userTranscript = audioContent.transcript;
            console.log(`user: ${userTranscript}`);
            conversationLog.push({ role: 'user', text: userTranscript });

            // Send log update to client
            clientWs.send(JSON.stringify({
              type: 'conversation.log',
              role: 'user',
              text: userTranscript
            }));
          }
        }
        break;

      case 'conversation.item.input_audio_transcription.completed':
        // User's audio transcription completed
        userTranscript = event.transcript;
        console.log(`user: ${userTranscript}`);
        conversationLog.push({ role: 'user', text: userTranscript });

        // Send log update to client
        clientWs.send(JSON.stringify({
          type: 'conversation.log',
          role: 'user',
          text: userTranscript
        }));
        break;

      case 'response.output_audio_transcript.delta':
        // Agent's speech transcription streaming (docs line 275, 289)
        agentTranscript += event.delta;
        break;

      case 'response.output_audio_transcript.done':
        // Agent's complete transcription (docs line 289)
        agentTranscript = event.transcript;
        console.log(`agent: ${agentTranscript}`);
        conversationLog.push({ role: 'agent', text: agentTranscript });

        // Send log update to client
        clientWs.send(JSON.stringify({
          type: 'conversation.log',
          role: 'agent',
          text: agentTranscript
        }));

        agentTranscript = '';
        break;

      case 'response.done':
        // Response completed (docs line 201, 276)
        console.log('Response completed');
        break;

      case 'error':
        console.error('OpenAI Error:', event);
        break;
    }

    // Forward all events to client (already converted to string above)
    clientWs.send(message);
  });

  openaiWs.on('error', (error) => {
    console.error('OpenAI WebSocket error:', error);
    clientWs.send(JSON.stringify({ type: 'error', message: error.message }));
  });

  openaiWs.on('close', () => {
    console.log('Disconnected from OpenAI');
    clientWs.close();
  });

  // Forward client messages to OpenAI
  clientWs.on('message', (data) => {
    if (openaiWs.readyState === WebSocket.OPEN) {
      // Convert Buffer to string if needed
      const message = typeof data === 'string' ? data : data.toString('utf-8');
      openaiWs.send(message);
    }
  });

  clientWs.on('close', () => {
    console.log('Client disconnected');
    if (openaiWs.readyState === WebSocket.OPEN) {
      openaiWs.close();
    }

    // Print final conversation log
    console.log('\n=== Final Conversation Log ===');
    conversationLog.forEach(entry => {
      console.log(`${entry.role}: ${entry.text}`);
    });
    console.log('==============================\n');
  });

  clientWs.on('error', (error) => {
    console.error('Client WebSocket error:', error);
  });
});

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`WebSocket server ready for connections`);
});
