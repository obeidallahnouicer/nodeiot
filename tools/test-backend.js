#!/usr/bin/env node

/**
 * Quick test to verify backend is receiving WebSocket messages
 */

const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:3000');

ws.on('open', () => {
  console.log('✓ Connected to backend');
  
  // Send a test location
  const envelope = {
    type: 'location',
    timestamp: Date.now(),
    payload: {
      lat: 36.8065,
      lng: 10.1815,
      speed: 50,
      heading: 90,
      timestamp: Date.now()
    }
  };
  
  ws.send(JSON.stringify(envelope));
  console.log('✓ Sent test location');
  
  setTimeout(() => {
    console.log('✓ Test complete');
    ws.close();
  }, 2000);
});

ws.on('message', (data) => {
  const msg = JSON.parse(data.toString());
  console.log('📩 Received:', msg.type);
});

ws.on('error', (err) => {
  console.error('❌ Error:', err.message);
});
