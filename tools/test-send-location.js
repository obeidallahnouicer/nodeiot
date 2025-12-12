#!/usr/bin/env node

/**
 * Test script to simulate mobile app sending location data
 * Usage: node test-send-location.js
 */

const WebSocket = require('ws');

const BACKEND_URL = 'ws://localhost:3000';

// Tunisia test coordinates
const TEST_LOCATIONS = [
  { lat: 36.8065, lng: 10.1815, name: 'Tunis Center' },
  { lat: 36.8531, lng: 10.3231, name: 'Carthage' },
  { lat: 35.8256, lng: 10.6411, name: 'Sousse' },
  { lat: 34.7406, lng: 10.7603, name: 'Sfax' },
];

let currentIndex = 0;
let ws = null;

function connect() {
  console.log(`\n🔌 Connecting to ${BACKEND_URL}...`);
  
  ws = new WebSocket(BACKEND_URL);

  ws.on('open', () => {
    console.log('✓ Connected to backend!\n');
    startSendingLocations();
  });

  ws.on('message', (data) => {
    try {
      const envelope = JSON.parse(data.toString());
      console.log('📩 Received from backend:', envelope.type);
      
      if (envelope.type === 'destination') {
        console.log(`   🎯 New destination: ${envelope.payload.lat}, ${envelope.payload.lng}`);
      }
    } catch (e) {
      console.error('Parse error:', e.message);
    }
  });

  ws.on('close', () => {
    console.log('⚠ Connection closed');
    process.exit(0);
  });

  ws.on('error', (err) => {
    console.error('❌ WebSocket error:', err.message);
    process.exit(1);
  });
}

function startSendingLocations() {
  console.log('🚗 Starting to send test location data...\n');
  
  setInterval(() => {
    const loc = TEST_LOCATIONS[currentIndex];
    const speed = Math.random() * 80 + 20; // 20-100 km/h
    const heading = Math.random() * 360;
    
    const envelope = {
      type: 'location',
      timestamp: Date.now(),
      payload: {
        lat: loc.lat,
        lng: loc.lng,
        speed: speed,
        heading: heading,
        timestamp: Date.now(),
        deviceId: 'TEST-DEVICE'
      }
    };
    
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(envelope));
      console.log(`📍 Sent location #${currentIndex + 1}: ${loc.name} (${loc.lat}, ${loc.lng}) | Speed: ${speed.toFixed(1)} km/h`);
    }
    
    // Cycle through locations
    currentIndex = (currentIndex + 1) % TEST_LOCATIONS.length;
  }, 3000); // Send every 3 seconds
}

// Start
console.log('🧪 Mobile Location Test Script');
console.log('==============================');
connect();

// Handle Ctrl+C
process.on('SIGINT', () => {
  console.log('\n\n👋 Stopping test script...');
  if (ws) ws.close();
  process.exit(0);
});
