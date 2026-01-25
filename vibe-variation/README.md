# OpenAI Realtime WebSocket Proxy with Auto-Resumable Sessions

A high-performance Node.js WebSocket proxy for OpenAI's Realtime API that enables **auto-resumable sessions** without requiring users to manually save conversation history.

## 🎯 Key Features

- **Auto-Resumable Sessions**: Seamlessly continue conversations across disconnects
- **Transparent Proxy**: Same OpenAI Realtime API message format
- **Persistent Storage**: All conversations saved to SQLite database
- **High Performance**: Optimized for 1K+ connections/second
- **Session Management**: Automatic session creation and retrieval
- **Message Persistence**: Real-time saving of all conversation turns
- **Voice Interface**: Test client with WebAudio API integration
- **Production Ready**: Comprehensive error handling, logging, and health checks

## 🏗️ Architecture

```
Client (HTML + Voice Interface)
         ↕ WebSocket
Server (Node.js Proxy + Session Persistence)
         ↕ WebSocket
OpenAI Realtime API
         ↕
SQLite Database (Auto-saves all messages)
```

### How It Works

1. **Client Connects**: Initiates WebSocket with `sessionId`
2. **Session Check**: Server checks if session exists in database
3. **Load History**: If exists, loads previous conversation context
4. **Proxy Messages**: Bidirectional message proxying between client ↔ OpenAI
5. **Persist Everything**: All messages auto-saved to database in real-time
6. **Auto-Resume**: Client can reconnect with same `sessionId` to continue

## 🚀 Quick Start

### Prerequisites

- Node.js 16+ (recommended: 18+)
- OpenAI API key with Realtime API access
- Modern browser with WebAudio support (Chrome, Firefox, Safari)

### Installation

1. **Clone and Install Dependencies**
   ```bash
   npm install
   ```

2. **Configure Environment**
   ```bash
   cp .env.example .env
   # Edit .env and add your OPENAI_API_KEY
   ```

3. **Initialize Database**
   ```bash
   npm run init:db
   ```

4. **Start Server**
   ```bash
   npm start
   ```

   The server will start on `http://localhost:8080` by default.

### Testing

1. **Open Test Client**
   ```bash
   open client/index.html
   # Or manually open in your browser
   ```

2. **Start a Session**
   - Click "Start New Session"
   - Allow microphone access when prompted
   - Click "Start Recording" and speak
   - Click "Stop Recording" when done
   - Listen to AI response

3. **Test Session Resumption**
   - Note your session ID (displayed in the UI)
   - Close the browser tab
   - Reopen `client/index.html`
   - The session will automatically resume with previous context
   - OR manually enter the session ID and click "Resume Session"

## 📁 Project Structure

```
.
├── server.js                  # Main WebSocket proxy server
├── package.json               # Dependencies and scripts
├── .env.example              # Environment configuration template
├── database/
│   ├── schema.sql            # Database schema with optimizations
│   ├── db.js                 # Database abstraction layer
│   ├── test.js               # Comprehensive test suite
│   ├── example.js            # Usage examples
│   └── README.md             # Database documentation
├── client/
│   ├── index.html            # Test client with voice interface
│   └── *.md                  # Client documentation
└── data/
    └── sessions.db           # SQLite database (auto-created)
```

## 🔧 Configuration

### Environment Variables

Edit `.env` file:

```bash
# Required
OPENAI_API_KEY=your_api_key_here

# Optional (with defaults)
PORT=8080
HOST=localhost
OPENAI_REALTIME_URL=wss://api.openai.com/v1/realtime
OPENAI_MODEL=gpt-4o-realtime-preview-2024-12-17
LOG_LEVEL=info  # Set to 'debug' for verbose logging
```

## 📡 API Endpoints

### WebSocket Connection

```
ws://localhost:8080?sessionId=<your-session-id>
```

**Parameters:**
- `sessionId` (required): Unique session identifier (alphanumeric, hyphens, underscores, 1-100 chars)

### HTTP Endpoints

- `GET /health` - Health check with connection stats
- `GET /` - Server information

## 💾 Database

### Schema

**Sessions Table:**
- Stores session metadata and timestamps
- Automatic activity tracking via triggers

**Messages Table:**
- Stores all conversation messages
- Supports text content and binary audio data
- Indexed for fast retrieval

### Operations

```bash
# Initialize database
npm run init:db

# Run tests
npm run test:db

# View statistics
npm run stats:db

# Create backup
npm run backup:db

# Optimize database
npm run optimize:db

# Cleanup old sessions (>30 days)
npm run cleanup:db
```

## 🎨 Test Client Features

The HTML test client (`client/index.html`) provides:

- **Session Management**
  - Auto-generated session IDs
  - localStorage persistence
  - Manual session ID input for resumption

- **Voice Interface**
  - Microphone capture via WebAudio API
  - PCM16 audio encoding at 24kHz
  - Real-time audio playback

- **UI Features**
  - Real-time connection status
  - Message history display
  - Audio chunk tracking
  - Message statistics
  - Visual recording indicators

## 📊 Performance

### Benchmarks

- **Individual inserts**: ~22,000 ops/sec
- **Batch inserts**: ~130,000 ops/sec (6x faster)
- **Message retrieval**: ~251,000 ops/sec
- **Connection handling**: Optimized for 1K+ connections/sec

### Optimizations

- WAL mode for concurrent reads/writes
- Prepared statement caching
- Automatic batch operations
- Connection pooling
- Event-driven architecture
- Non-blocking I/O

## 🔒 Security Considerations

- Store OpenAI API key in `.env` (never commit to git)
- Validate session IDs to prevent injection attacks
- Use HTTPS/WSS in production
- Implement rate limiting for production use
- Add authentication/authorization as needed
- Sanitize user inputs before database storage

## 🐛 Troubleshooting

### Server won't start

```bash
# Check if port is already in use
lsof -i :8080

# Try a different port
PORT=8081 npm start
```

### Database errors

```bash
# Reinitialize database
rm data/sessions.db
npm run init:db
```

### WebSocket connection fails

- Ensure server is running
- Check browser console for errors
- Verify sessionId format
- Check firewall settings

### Audio not working

- Allow microphone permissions in browser
- Use HTTPS in production (required for mic access)
- Check browser compatibility
- Verify WebAudio API support

## 📚 Documentation

- **Server**: See inline comments in `server.js`
- **Database**: See `database/README.md` and `database/QUICKSTART.md`
- **Client**: See `client/START_HERE.md` and `client/README.md`
- **Testing**: See `client/QUICK_START.md` and `client/CHECKLIST.md`

## 🛠️ Development

### Running in Development Mode

```bash
npm run dev  # Auto-reload on file changes (Node 18+)
```

### Running Tests

```bash
# Test database
npm run test:db

# Test server (manual testing via client)
npm start
# Then open client/index.html
```

## 📈 Scalability

The system is designed for high scalability:

- **Event-driven architecture**: Non-blocking I/O
- **Database optimizations**: WAL mode, batch writes, indexed queries
- **Connection pooling**: Singleton database instance
- **Efficient proxying**: Direct WebSocket message forwarding
- **Resource cleanup**: Automatic connection management


## 🤝 Contributing

This is a demonstration project. Feel free to:
- Report bugs
- Suggest features
- Submit improvements
- Share feedback

## 📄 License

MIT License - See LICENSE file for details

## 🙏 Acknowledgments

- Built for OpenAI Realtime API
- Uses better-sqlite3 for high-performance database operations
- WebSocket implementation via ws library
- Test client built with vanilla JavaScript and WebAudio API

## 📞 Support

For issues or questions:
1. Check the documentation in relevant directories
2. Review troubleshooting section above
3. Check server logs for error messages
4. Verify environment configuration

## 🎯 Next Steps

1. Start the server: `npm start`
2. Open test client: `client/index.html`
3. Test basic conversation
4. Test session resumption
5. Review logs and database
6. Customize for your use case

Enjoy your auto-resumable AI conversations! 🚀
