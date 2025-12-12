#!/usr/bin/env node

/**
 * Real-time WebSocket Monitor
 * Connects to backend and logs all WebSocket messages
 */

const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:3000');

console.log('🔌 Connecting to backend WebSocket...\n');

ws.on('open', () => {
  console.log('✅ Connected to backend!');
  console.log('📡 Monitoring all WebSocket messages...\n');
  console.log('=' + '='.repeat(70));
});

ws.on('message', (data) => {
  try {
    const msg = JSON.parse(data.toString());
    const time = new Date().toLocaleTimeString();
    
    console.log(`\n[${time}] 📩 Message Received:`);
    console.log(`  Type: ${msg.type}`);
    console.log(`  Payload:`, JSON.stringify(msg.payload, null, 2));
    console.log('=' + '='.repeat(70));
  } catch (e) {
    console.error('❌ Parse error:', e.message);
  }
});

ws.on('close', () => {
  console.log('\n⚠️  WebSocket closed');
  process.exit(0);
});

ws.on('error', (err) => {
  console.error('❌ Error:', err.message);
  process.exit(1);
});

// Handle Ctrl+C
process.on('SIGINT', () => {
  console.log('\n\n👋 Stopping monitor...');
  ws.close();
});

console.log('💡 Tip: Send a destination from the dashboard and watch for broadcasts!');
console.log('💡 Press Ctrl+C to stop\n');
