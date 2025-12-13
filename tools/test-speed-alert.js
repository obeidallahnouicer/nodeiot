#!/usr/bin/env node

/**
 * Test script to simulate speed limit violations and verify alerts
 * 
 * This script:
 * 1. Connects to backend WebSocket (simulating mobile app)
 * 2. Sets a speed limit via REST API (simulating dashboard)
 * 3. Sends location data with varying speeds (some exceeding limit)
 * 4. Monitors for speed alert broadcasts
 * 5. Verifies alerts are received by both mobile and dashboard
 * 
 * Usage: node test-speed-alert.js [speed-limit] [duration-seconds]
 * Example: node test-speed-alert.js 80 60
 */

const WebSocket = require('ws');
const http = require('node:http');

// Configuration
const BACKEND_URL = process.env.BACKEND_WS_URL || 'ws://localhost:3000';
const BACKEND_HTTP = process.env.BACKEND_HTTP_URL || 'http://localhost:3000';
const SPEED_LIMIT = Number.parseInt(process.argv[2]) || 80; // Default 80 km/h
const TEST_DURATION = Number.parseInt(process.argv[3]) || 60; // Default 60 seconds
const UPDATE_INTERVAL = 2000; // Send location every 2 seconds

// Test data - Tunisia coordinates
const TEST_LOCATION = {
  lat: 36.8065,
  lng: 10.1815,
  name: 'Tunis Center'
};

// Statistics
const stats = {
  locationsSent: 0,
  alertsReceived: 0,
  speedViolations: 0,
  averageSpeed: 0,
  maxSpeed: 0,
  startTime: null,
  endTime: null
};

let ws = null;
let testInterval = null;
let currentSpeed = 50; // Start at 50 km/h
let speedDirection = 1; // 1 = increasing, -1 = decreasing

// Colors for console output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m'
};

function log(color, prefix, message) {
  const timestamp = new Date().toLocaleTimeString();
  console.log(`${colors[color]}[${timestamp}] ${prefix}${colors.reset} ${message}`);
}

function setSpeedLimit(limit) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({ speedLimit: limit });
    
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: '/set-speed-limit',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = http.request(options, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        if (res.statusCode === 200) {
          log('green', '✓', `Speed limit set to ${limit} km/h via REST API`);
          resolve(JSON.parse(data));
        } else {
          reject(new Error(`Failed to set speed limit: ${res.statusCode}`));
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.write(postData);
    req.end();
  });
}

function connectWebSocket() {
  return new Promise((resolve, reject) => {
    log('cyan', '🔌', `Connecting to ${BACKEND_URL}...`);
    
    ws = new WebSocket(BACKEND_URL);

    ws.on('open', () => {
      log('green', '✓', 'WebSocket connected successfully!');
      resolve();
    });

    ws.on('message', (data) => {
      try {
        const envelope = JSON.parse(data.toString());
        
        switch (envelope.type) {
          case 'speedLimit':
            log('blue', '🚦', `Speed limit received: ${envelope.payload.speedLimit} km/h`);
            break;
            
          case 'alert': {
            stats.alertsReceived++;
            const alert = envelope.payload;
            if (alert.type === 'speedLimit') {
              log('red', '⚠️', 
                `ALERT RECEIVED! Current: ${alert.currentSpeed?.toFixed(1)} km/h | ` +
                `Limit: ${alert.speedLimit} km/h | Message: ${alert.message}`
              );
            } else {
              log('yellow', '📢', `Alert received: ${JSON.stringify(alert).substring(0, 100)}`);
            }
            break;
          }
            
          case 'location':
            // Dashboard echo - ignore
            break;
            
          default:
            log('white', '📩', `Received: ${envelope.type}`);
        }
      } catch (e) {
        log('red', '❌', `Parse error: ${e.message}`);
      }
    });

    ws.on('close', () => {
      log('yellow', '⚠', 'WebSocket connection closed');
      cleanup();
    });

    ws.on('error', (err) => {
      log('red', '❌', `WebSocket error: ${err.message}`);
      reject(err);
    });
  });
}

function generateSpeed() {
  // Simulate realistic speed variations
  // Speed oscillates around the limit, sometimes exceeding it
  const speedChange = Math.random() * 15 - 5; // -5 to +10 km/h change
  currentSpeed += speedChange * speedDirection;
  
  // Boundary checks
  if (currentSpeed > SPEED_LIMIT + 40) {
    speedDirection = -1; // Start decreasing
    currentSpeed = SPEED_LIMIT + 40;
  } else if (currentSpeed < 40) {
    speedDirection = 1; // Start increasing
    currentSpeed = 40;
  }
  
  // Randomly change direction
  if (Math.random() > 0.85) {
    speedDirection *= -1;
  }
  
  // Update stats
  stats.maxSpeed = Math.max(stats.maxSpeed, currentSpeed);
  
  return currentSpeed;
}

function sendLocation() {
  const speed = generateSpeed();
  const heading = Math.random() * 360;
  
  // Add slight random variation to coordinates (simulate movement)
  const latVariation = (Math.random() - 0.5) * 0.01; // ~1km variation
  const lngVariation = (Math.random() - 0.5) * 0.01;
  
  const envelope = {
    type: 'location',
    timestamp: Date.now(),
    payload: {
      lat: TEST_LOCATION.lat + latVariation,
      lng: TEST_LOCATION.lng + lngVariation,
      speed: speed,
      heading: heading,
      timestamp: Date.now(),
      deviceId: 'TEST-SPEED-MONITOR',
      accuracy: 5
    }
  };
  
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(envelope));
    
    stats.locationsSent++;
    stats.averageSpeed = (stats.averageSpeed * (stats.locationsSent - 1) + speed) / stats.locationsSent;
    
    const speedColor = speed > SPEED_LIMIT ? 'red' : 'green';
    const speedStatus = speed > SPEED_LIMIT ? '⚠️ OVER LIMIT' : '✓ Within limit';
    
    if (speed > SPEED_LIMIT) {
      stats.speedViolations++;
    }
    
    log(speedColor, '📍', 
      `Location sent #${stats.locationsSent}: ${TEST_LOCATION.name} | ` +
      `Speed: ${speed.toFixed(1)} km/h ${speedStatus} | ` +
      `Heading: ${heading.toFixed(0)}°`
    );
  } else {
    log('red', '❌', 'WebSocket not connected, cannot send location');
  }
}

function startSendingLocations() {
  log('cyan', '🚗', `Starting location simulation for ${TEST_DURATION} seconds...`);
  log('magenta', '📊', `Speed Limit: ${SPEED_LIMIT} km/h | Update Interval: ${UPDATE_INTERVAL}ms`);
  console.log('');
  
  stats.startTime = new Date();
  
  // Send initial location
  sendLocation();
  
  // Send location updates at regular intervals
  testInterval = setInterval(() => {
    const elapsed = Math.floor((Date.now() - stats.startTime.getTime()) / 1000);
    
    if (elapsed >= TEST_DURATION) {
      log('yellow', '⏱️', `Test duration reached (${TEST_DURATION}s)`);
      cleanup();
      return;
    }
    
    sendLocation();
  }, UPDATE_INTERVAL);
}

function printSummary() {
  stats.endTime = new Date();
  const durationSeconds = Math.floor((stats.endTime - stats.startTime) / 1000);
  
  console.log('\n');
  console.log(colors.bright + '═══════════════════════════════════════════════════════════' + colors.reset);
  console.log(colors.bright + '                    TEST SUMMARY                            ' + colors.reset);
  console.log(colors.bright + '═══════════════════════════════════════════════════════════' + colors.reset);
  console.log('');
  
  console.log(colors.cyan + '⏱️  Test Duration:' + colors.reset + `        ${durationSeconds} seconds`);
  console.log(colors.blue + '📍 Locations Sent:' + colors.reset + `        ${stats.locationsSent}`);
  console.log(colors.red + '⚠️  Speed Violations:' + colors.reset + `     ${stats.speedViolations} (${((stats.speedViolations/stats.locationsSent)*100).toFixed(1)}%)`);
  console.log(colors.yellow + '📢 Alerts Received:' + colors.reset + `      ${stats.alertsReceived}`);
  console.log('');
  console.log(colors.magenta + '🚦 Speed Limit:' + colors.reset + `          ${SPEED_LIMIT.toFixed(1)} km/h`);
  console.log(colors.green + '📊 Average Speed:' + colors.reset + `        ${stats.averageSpeed.toFixed(1)} km/h`);
  console.log(colors.red + '🏎️  Max Speed:' + colors.reset + `            ${stats.maxSpeed.toFixed(1)} km/h`);
  console.log('');
  
  // Alert effectiveness
  const alertRate = stats.speedViolations > 0 ? 
    ((stats.alertsReceived / stats.speedViolations) * 100).toFixed(1) : '0.0';
  let alertRateColor = 'red';
  if (alertRate > 90) {
    alertRateColor = 'green';
  } else if (alertRate > 50) {
    alertRateColor = 'yellow';
  }
  
  console.log(colors[alertRateColor] + '✓ Alert Effectiveness:' + colors.reset + `   ${alertRate}% (${stats.alertsReceived}/${stats.speedViolations} violations alerted)`);
  console.log('');
  
  // Test result
  const testPassed = stats.alertsReceived > 0 && alertRate > 50;
  if (testPassed) {
    console.log(colors.green + colors.bright + '✓✓✓ TEST PASSED ✓✓✓' + colors.reset);
    console.log(colors.green + 'Speed alert system is working correctly!' + colors.reset);
  } else {
    console.log(colors.red + colors.bright + '✗✗✗ TEST FAILED ✗✗✗' + colors.reset);
    if (stats.alertsReceived === 0) {
      console.log(colors.red + 'No alerts received! Check if alert system is enabled.' + colors.reset);
    } else {
      console.log(colors.yellow + 'Alert rate is low. Some violations may not be triggering alerts.' + colors.reset);
    }
  }
  
  console.log('');
  console.log(colors.bright + '═══════════════════════════════════════════════════════════' + colors.reset);
  console.log('');
  
  // Recommendations
  if (!testPassed) {
    console.log(colors.yellow + '💡 Troubleshooting Tips:' + colors.reset);
    console.log('   1. Check if mobile app speed alert feature is enabled');
    console.log('   2. Verify WebSocket connection is stable');
    console.log('   3. Check mobile app logs for alert throttling');
    console.log('   4. Ensure speed limit was set correctly');
    console.log('   5. Check dashboard is listening for alert messages');
    console.log('');
  }
}

function cleanup() {
  if (testInterval) {
    clearInterval(testInterval);
    testInterval = null;
  }
  
  if (stats.startTime) {
    setTimeout(() => {
      printSummary();
      
      if (ws) {
        ws.close();
      }
      
      setTimeout(() => {
        process.exit(0);
      }, 1000);
    }, 2000); // Wait 2 seconds for any final messages
  } else {
    if (ws) {
      ws.close();
    }
    process.exit(1);
  }
}

// Main execution
async function main() {
  console.log('');
  console.log(colors.bright + '═══════════════════════════════════════════════════════════' + colors.reset);
  console.log(colors.bright + colors.cyan + '       Speed Alert System Test Script       ' + colors.reset);
  console.log(colors.bright + '═══════════════════════════════════════════════════════════' + colors.reset);
  console.log('');
  console.log(colors.white + 'This script will:' + colors.reset);
  console.log('  1. Set a speed limit via REST API');
  console.log('  2. Connect to WebSocket (simulating mobile app)');
  console.log('  3. Send location updates with varying speeds');
  console.log('  4. Monitor for speed violation alerts');
  console.log('  5. Verify alerts are broadcast correctly');
  console.log('');
  console.log(colors.magenta + `Speed Limit: ${SPEED_LIMIT} km/h` + colors.reset);
  console.log(colors.magenta + `Test Duration: ${TEST_DURATION} seconds` + colors.reset);
  console.log(colors.magenta + `Update Interval: ${UPDATE_INTERVAL}ms` + colors.reset);
  console.log('');
  console.log(colors.bright + '═══════════════════════════════════════════════════════════' + colors.reset);
  console.log('');

  try {
    // Step 1: Set speed limit via REST API
    log('cyan', '🚦', 'Setting speed limit...');
    await setSpeedLimit(SPEED_LIMIT);
    
    // Wait a bit for the speed limit to propagate
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Step 2: Connect WebSocket
    await connectWebSocket();
    
    // Wait for WebSocket to stabilize
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    // Step 3: Start sending location data
    startSendingLocations();
    
  } catch (error) {
    log('red', '❌', `Test failed: ${error.message}`);
    cleanup();
  }
}

// Handle Ctrl+C gracefully
process.on('SIGINT', () => {
  console.log('\n');
  log('yellow', '👋', 'Test interrupted by user');
  cleanup();
});

process.on('SIGTERM', () => {
  console.log('\n');
  log('yellow', '👋', 'Test terminated');
  cleanup();
});

// Start the test
try {
  await main();
} catch (error) {
  log('red', '❌', `Fatal error: ${error.message}`);
  process.exit(1);
}
