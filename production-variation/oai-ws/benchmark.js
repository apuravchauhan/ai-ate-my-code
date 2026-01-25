// Benchmark: 1.5K concurrent connections to OpenAI Realtime API
import 'dotenv/config';
import WebSocket from 'ws';

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const TARGET_CONNECTIONS = 1500;
const CONNECTION_INTERVAL_MS = 10;  // 10ms between each connection
const TEST_DURATION_MS = 60000;     // 1 minutes

if (!OPENAI_API_KEY) {
  console.error('Error: OPENAI_API_KEY not found');
  process.exit(1);
}

// Metrics tracking
const metrics = {
  connectionAttempts: 0,
  connectionsOpened: 0,
  sessionUpdatesReceived: 0,
  connectionsFailed: 0,
  connectionsAlive: 0,
  errors: [],
  responseTimes: [],
  startTime: null,
  peakConnections: 0,
  connectionsClosed: 0
};

const connections = [];

console.log('🚀 OpenAI Realtime API Load Benchmark');
console.log('=====================================');
console.log(`Target Connections: ${TARGET_CONNECTIONS}`);
console.log(`Connection Interval: ${CONNECTION_INTERVAL_MS}ms`);
console.log(`Test Duration: ${TEST_DURATION_MS / 1000}s (${TEST_DURATION_MS / 60000} minutes)`);
console.log(`Ramp-up Time: ${TARGET_CONNECTIONS * CONNECTION_INTERVAL_MS / 1000}s\n`);

metrics.startTime = Date.now();

// Create connections with staggered start
let connectionIndex = 0;
const rampUpInterval = setInterval(() => {
  if (connectionIndex >= TARGET_CONNECTIONS) {
    clearInterval(rampUpInterval);
    console.log(`\n✅ All ${TARGET_CONNECTIONS} connection attempts initiated\n`);
    return;
  }

  createConnection(connectionIndex);
  connectionIndex++;

  // Progress indicator every 100 connections
  if (connectionIndex % 100 === 0) {
    console.log(`📊 Initiated ${connectionIndex}/${TARGET_CONNECTIONS} connections...`);
  }
}, CONNECTION_INTERVAL_MS);

function createConnection(id) {
  metrics.connectionAttempts++;

  const connectionStart = Date.now();
  let sessionUpdateSent = false;
  let sessionUpdatedReceived = false;

  const ws = new WebSocket('wss://api.openai.com/v1/realtime?model=gpt-realtime', {
    headers: {
      'Authorization': `Bearer ${OPENAI_API_KEY}`
    }
  });

  const connectionState = {
    id,
    ws,
    opened: false,
    sessionUpdated: false,
    closed: false,
    openedAt: null,
    closedAt: null
  };

  connections.push(connectionState);

  ws.on('open', () => {
    connectionState.opened = true;
    connectionState.openedAt = Date.now();
    metrics.connectionsOpened++;
    metrics.connectionsAlive++;
    metrics.peakConnections = Math.max(metrics.peakConnections, metrics.connectionsAlive);

    const responseTime = Date.now() - connectionStart;
    metrics.responseTimes.push(responseTime);

    // Send session.update immediately after connection
    sessionUpdateSent = true;
    ws.send(JSON.stringify({
      type: 'session.update',
      session: {
        type: 'realtime',
        model: 'gpt-realtime',
        output_modalities: ['audio'],
        audio: {
          input: {
            format: { type: 'audio/pcm', rate: 24000 },
            turn_detection: { type: 'semantic_vad' }
          },
          output: {
            format: { type: 'audio/pcm', rate: 24000 },
            voice: 'marin'
          }
        },
        instructions: 'Benchmark test connection.'
      }
    }));
  });

  ws.on('message', (data) => {
    try {
      const event = JSON.parse(data.toString());

      if (event.type === 'session.updated' && !sessionUpdatedReceived) {
        sessionUpdatedReceived = true;
        connectionState.sessionUpdated = true;
        metrics.sessionUpdatesReceived++;
      }
    } catch (error) {
      metrics.errors.push({ id, type: 'parse_error', error: error.message });
    }
  });

  ws.on('error', (error) => {
    metrics.connectionsFailed++;
    metrics.errors.push({
      id,
      type: 'connection_error',
      error: error.message,
      code: error.code
    });
  });

  ws.on('close', () => {
    if (!connectionState.closed) {
      connectionState.closed = true;
      connectionState.closedAt = Date.now();
      metrics.connectionsAlive--;
      metrics.connectionsClosed++;
    }
  });
}

// Status reporting every 10 seconds
const statusInterval = setInterval(() => {
  const elapsed = Math.floor((Date.now() - metrics.startTime) / 1000);
  console.log(`\n⏱️  Time: ${elapsed}s`);
  console.log(`   Connections Opened: ${metrics.connectionsOpened}/${TARGET_CONNECTIONS}`);
  console.log(`   Currently Alive: ${metrics.connectionsAlive}`);
  console.log(`   Session Updates Received: ${metrics.sessionUpdatesReceived}`);
  console.log(`   Failed: ${metrics.connectionsFailed}`);
  console.log(`   Peak Connections: ${metrics.peakConnections}`);
}, 10000);

// End test after 2 minutes
setTimeout(() => {
  clearInterval(statusInterval);
  clearInterval(rampUpInterval);

  console.log('\n\n🏁 Test Completed - Closing all connections...\n');

  // Close all open connections
  connections.forEach(conn => {
    if (conn.ws && conn.ws.readyState === WebSocket.OPEN) {
      conn.ws.close();
    }
  });

  // Wait for all connections to close, then show final report
  setTimeout(() => {
    printFinalReport();
    process.exit(0);
  }, 2000);
}, TEST_DURATION_MS);

function printFinalReport() {
  console.log('\n════════════════════════════════════════════════════════');
  console.log('                  BENCHMARK RESULTS                     ');
  console.log('════════════════════════════════════════════════════════\n');

  // Connection Stats
  console.log('📊 CONNECTION STATISTICS');
  console.log('─────────────────────────');
  console.log(`Total Attempts:           ${metrics.connectionAttempts}`);
  console.log(`Successful Opens:         ${metrics.connectionsOpened} (${(metrics.connectionsOpened / metrics.connectionAttempts * 100).toFixed(2)}%)`);
  console.log(`Failed Connections:       ${metrics.connectionsFailed} (${(metrics.connectionsFailed / metrics.connectionAttempts * 100).toFixed(2)}%)`);
  console.log(`Peak Concurrent:          ${metrics.peakConnections}`);
  console.log(`Connections Closed:       ${metrics.connectionsClosed}`);
  console.log(`Still Open:               ${metrics.connectionsAlive}\n`);

  // Session Update Stats
  console.log('📝 SESSION UPDATE STATISTICS');
  console.log('─────────────────────────────');
  console.log(`Session Updates Sent:     ${metrics.connectionsOpened}`);
  console.log(`Session Updates Received: ${metrics.sessionUpdatesReceived} (${(metrics.sessionUpdatesReceived / metrics.connectionsOpened * 100).toFixed(2)}%)\n`);

  // Response Time Stats
  if (metrics.responseTimes.length > 0) {
    const sorted = metrics.responseTimes.sort((a, b) => a - b);
    const avg = sorted.reduce((a, b) => a + b, 0) / sorted.length;
    const p50 = sorted[Math.floor(sorted.length * 0.5)];
    const p95 = sorted[Math.floor(sorted.length * 0.95)];
    const p99 = sorted[Math.floor(sorted.length * 0.99)];
    const min = sorted[0];
    const max = sorted[sorted.length - 1];

    console.log('⚡ CONNECTION RESPONSE TIMES (ms)');
    console.log('──────────────────────────────────');
    console.log(`Min:                      ${min}ms`);
    console.log(`Average:                  ${avg.toFixed(2)}ms`);
    console.log(`Median (P50):             ${p50}ms`);
    console.log(`P95:                      ${p95}ms`);
    console.log(`P99:                      ${p99}ms`);
    console.log(`Max:                      ${max}ms\n`);
  }

  // Connection Lifetime Stats
  const lifetimes = connections
    .filter(c => c.opened && c.closed && c.openedAt && c.closedAt)
    .map(c => c.closedAt - c.openedAt);

  if (lifetimes.length > 0) {
    const avgLifetime = lifetimes.reduce((a, b) => a + b, 0) / lifetimes.length;
    console.log('⏱️  CONNECTION LIFETIME');
    console.log('────────────────────────');
    console.log(`Average Duration:         ${(avgLifetime / 1000).toFixed(2)}s`);
    console.log(`Connections Alive 2min:   ${connections.filter(c => c.opened && !c.closed).length}\n`);
  }

  // Error Analysis
  if (metrics.errors.length > 0) {
    console.log('❌ ERROR SUMMARY');
    console.log('─────────────────');
    console.log(`Total Errors:             ${metrics.errors.length}\n`);

    // Group errors by type
    const errorsByType = {};
    metrics.errors.forEach(err => {
      const key = err.type || 'unknown';
      errorsByType[key] = (errorsByType[key] || 0) + 1;
    });

    console.log('Errors by Type:');
    Object.entries(errorsByType).forEach(([type, count]) => {
      console.log(`  ${type}: ${count}`);
    });

    // Show first 5 unique error messages
    const uniqueErrors = [...new Set(metrics.errors.map(e => e.error))].slice(0, 5);
    if (uniqueErrors.length > 0) {
      console.log('\nSample Error Messages:');
      uniqueErrors.forEach((msg, i) => {
        console.log(`  ${i + 1}. ${msg}`);
      });
    }
    console.log('');
  }

  // Final Verdict
  console.log('🎯 LOAD TEST VERDICT');
  console.log('─────────────────────');
  const successRate = (metrics.connectionsOpened / metrics.connectionAttempts * 100).toFixed(2);
  const sessionUpdateRate = (metrics.sessionUpdatesReceived / metrics.connectionsOpened * 100).toFixed(2);

  if (successRate >= 99 && sessionUpdateRate >= 99) {
    console.log('✅ EXCELLENT - OpenAI API handled load perfectly');
  } else if (successRate >= 95 && sessionUpdateRate >= 95) {
    console.log('✅ GOOD - OpenAI API handled load well with minor issues');
  } else if (successRate >= 90 && sessionUpdateRate >= 90) {
    console.log('⚠️  ACCEPTABLE - OpenAI API handled most connections');
  } else if (successRate >= 80) {
    console.log('⚠️  DEGRADED - OpenAI API struggled under load');
  } else {
    console.log('❌ POOR - OpenAI API could not handle the load');
  }

  console.log(`\nConnection Success Rate:  ${successRate}%`);
  console.log(`Session Update Rate:      ${sessionUpdateRate}%`);
  console.log(`Peak Concurrent:          ${metrics.peakConnections} connections`);

  console.log('\n════════════════════════════════════════════════════════\n');
}
