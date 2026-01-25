# Resumable Session App

WebSocket server that proxies OpenAI Realtime API connections with automatic session resumption.

## Features
- Auto-resumable sessions without manual history management
- SQLite-based persistence
- Production-grade architecture with DI, repositories, and services

## Quick Start

```bash
# Install dependencies
npm install

# Setup environment
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY

# Run database migrations
npm run migrate

# Start server
npm run dev

# Run tests
npm test
```

## Architecture
- **Server**: WebSocket server handling client connections
- **Orchestrator**: Coordinates client socket and OpenAI connection
- **VoiceConnection**: Manages OpenAI Realtime API WebSocket
- **Services**: Business logic for sessions and conversations
- **Repositories**: Data access layer

## Client Connection
```javascript
const ws = new WebSocket('ws://localhost:8080?sessionId=your-session-id');
```

## Testing
Open `client/test-client.html` in browser to test with voice interface.
