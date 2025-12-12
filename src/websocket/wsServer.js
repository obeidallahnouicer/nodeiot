const WebSocket = require('ws');
const locationService = require('../services/locationService');
const alertService = require('../services/alertService');
const { decrypt } = require('../services/crypto');

let wss;
let mobileClient = null; // Track the mobile device connection
let lastMobileHeartbeat = null;

/**
 * Parse incoming WebSocket message (JSON or encrypted hex)
 * @param {string|Buffer} message - The raw message
 * @returns {object|null} Parsed envelope object or null
 */
function parseMessage(message) {
  const str = Buffer.isBuffer(message) ? message.toString() : message;
  if (typeof str !== 'string') return null;

  // Try JSON parse first
  try {
    return JSON.parse(str);
  } catch {
    // Try decrypt as hex ciphertext
    try {
      return decrypt(str);
    } catch (err) {
      console.debug('WS: failed to parse/decrypt message', err.message || err);
      return null;
    }
  }
}

function initWebSocket(server) {
  wss = new WebSocket.Server({ server });

  wss.on('connection', (ws) => {
    console.log('New WebSocket connection');
    ws.isMobile = false; // Flag to identify mobile client

    // Send initial data using unified envelope: { type, timestamp, payload } - 🔐 ENCRYPTED
    const { encrypt } = require('../services/crypto');
    try {
      const latest = locationService.getLatestLocation();
      const envelope = { type: 'location', timestamp: Date.now(), payload: latest };
      try {
        const encrypted = encrypt(envelope);
        ws.send(encrypted);
        console.log('🔐 Sent ENCRYPTED initial location');
      } catch (error_) {
        console.log('⚠️ Encryption failed for initial location:', error_.message);
        ws.send(JSON.stringify(envelope));
      }
    } catch (e) {
      console.debug('ws initial location send skipped:', e?.message || e);
    }

    try {
      const alerts = alertService.getAllAlerts();
      const envelope = { type: 'alert', timestamp: Date.now(), payload: alerts };
      try {
        const encrypted = encrypt(envelope);
        ws.send(encrypted);
        console.log('🔐 Sent ENCRYPTED initial alerts');
      } catch (error_) {
        console.log('⚠️ Encryption failed for initial alerts:', error_.message);
        ws.send(JSON.stringify(envelope));
      }
    } catch (e) {
      console.debug('ws initial alerts send skipped:', e?.message || e);
    }

    ws.on('message', (message) => {
      // Accept either a JSON envelope or an encrypted hex ciphertext string
      try {
        const data = parseMessage(message);
        if (data && data.type) {
          console.log('📨 WS received envelope type=', data.type, 'payload:', JSON.stringify(data.payload).substring(0, 100));
          // Process incoming envelope from client
          if (data.type === 'location') {
            // Mark this connection as the mobile device
            if (!ws.isMobile) {
              ws.isMobile = true;
              mobileClient = ws;
              console.log('✓✓✓ Mobile device identified and tracked!');
            }
            lastMobileHeartbeat = Date.now();
            
            // Expect payload { lat, lng, speed, heading, timestamp }
            const locationPayload = {
              lat: data.payload.lat,
              lng: data.payload.lng,
              speed: data.payload.speed || 0,
              heading: data.payload.heading || 0,
              timestamp: data.payload.timestamp || Date.now(),
              deviceId: data.payload.deviceId || 'MOBILE-001',
              accuracy: data.payload.accuracy || 0
            };
            console.log('📍 Location received:', locationPayload.lat.toFixed(4), locationPayload.lng.toFixed(4), 'Speed:', locationPayload.speed.toFixed(1), 'km/h');
            locationService.updateLocation(locationPayload);
            
            // Broadcast to all clients (dashboards) with mobile connection status
            const envelope = { 
              type: 'location', 
              timestamp: Date.now(), 
              payload: locationPayload,
              mobileConnected: true
            };
            broadcast(envelope);
            console.log('📡 BROADCASTING location to', wss.clients.size, 'clients:', locationPayload.lat.toFixed(4), locationPayload.lng.toFixed(4), 'Speed:', locationPayload.speed.toFixed(1), 'km/h');
          } else if (data.type === 'alert') {
            alertService.addAlert(data.payload);
            broadcast({ type: 'alert', timestamp: Date.now(), payload: data.payload });
          }
        } else {
          console.debug('WS received unknown message format');
        }
      } catch (err) {
        console.error('Error handling ws message:', err.message || err);
      }
    });

    ws.on('close', () => {
      console.log('WebSocket connection closed');
      if (ws.isMobile) {
        console.log('⚠ Mobile device disconnected');
        mobileClient = null;
        // Broadcast mobile disconnected status to all dashboards
        broadcast({ type: 'mobileStatus', timestamp: Date.now(), payload: { connected: false } });
      }
    });
  });

  // Listen to service events and broadcast
    locationService.on('locationUpdate', (location) => {
      broadcast({ type: 'location', timestamp: Date.now(), payload: location });
    });

    alertService.on('newAlert', (alert) => {
      broadcast({ type: 'alert', timestamp: Date.now(), payload: alert });
    });
}

function broadcast(data) {
  if (!wss) return;
  let dashboardCount = 0;
  let mobileCount = 0;
  
  // 🔐 Encrypt message for peak security
  const { encrypt } = require('../services/crypto');
  let message;
  try {
    message = encrypt(data);
    console.log(`🔐 ENCRYPTED broadcast of ${data.type} (${message.length} bytes)`);
  } catch (error_) {
    console.log('⚠️ Encryption failed, using plain JSON:', error_.message);
    message = JSON.stringify(data);
  }
  
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
      if (client.isMobile) {
        mobileCount++;
      } else {
        dashboardCount++;
      }
    }
  }
  
  if (data.type === 'destination' || data.type === 'speedLimit') {
    console.log(`� Secure broadcast ${data.type} to ${dashboardCount} dashboard(s) + ${mobileCount} mobile(s)`);
  }
}

function isMobileConnected() {
  // Check if mobile client exists, is connected, and sent data recently (within 10 seconds)
  if (!mobileClient || mobileClient.readyState !== WebSocket.OPEN) {
    return false;
  }
  if (lastMobileHeartbeat && (Date.now() - lastMobileHeartbeat) > 10000) {
    return false; // No data in 10 seconds = disconnected
  }
  return true;
}

module.exports = { initWebSocket, broadcast, isMobileConnected };