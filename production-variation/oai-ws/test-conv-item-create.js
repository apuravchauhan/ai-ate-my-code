import 'dotenv/config';
import WebSocket from 'ws';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

if (!OPENAI_API_KEY) {
  console.error('Error: OPENAI_API_KEY not found');
  process.exit(1);
}

async function testConversationItemCreate() {
  console.log('Connecting to OpenAI Realtime API...');

  const ws = new WebSocket('wss://api.openai.com/v1/realtime?model=gpt-realtime', {
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`
    }
  });

  ws.on('open', async () => {
    console.log('Connected to OpenAI\n');
  });

  ws.on('message', (data) => {
    const event = JSON.parse(data.toString());
    console.log(`[Event] ${event.type}`);

    if (event.type === 'session.created') {
      console.log('  → Session ready, sending conversation.item.create...\n');

      const historyItem = {
        type: 'conversation.item.create',
        item: {
          type: 'message',
          role: 'user',
          content: [{
            type: 'input_text',
            text: 'Previous conversation history:\nuser:Hello\nagent:Hi there!\n\n[User has reconnected.]'
          }]
        }
      };

      ws.send(JSON.stringify(historyItem));
      console.log('[Sent] conversation.item.create\n');
    }

    if (event.type === 'conversation.item.added') {
      console.log('  → Received conversation.item.added');
      console.log('  → Item:', JSON.stringify(event.item, null, 2));

      setTimeout(() => {
        console.log('\nTest complete - conversation.item.create acknowledged');
        ws.close();
      }, 1000);
    }

    if (event.type === 'error') {
      console.error('Error:', event);
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });

  ws.on('close', () => {
    console.log('\nDisconnected from OpenAI');
    process.exit(0);
  });

  setTimeout(() => {
    console.log('\nTimeout - no conversation.item.added received');
    ws.close();
  }, 10000);
}

testConversationItemCreate();
