const WebSocket = require('ws');
const locationService = require('../services/locationService');
const alertService = require('../services/alertService');
const { decrypt } = require('../services/crypto');

let wss;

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

    // Send initial data using unified envelope: { type, timestamp, payload }
    try {
      const latest = locationService.getLatestLocation();
      ws.send(JSON.stringify({ type: 'location', timestamp: Date.now(), payload: latest }));
    } catch (e) {
      console.debug('ws initial location send skipped:', e?.message || e);
    }

    try {
      const alerts = alertService.getAllAlerts();
      ws.send(JSON.stringify({ type: 'alert', timestamp: Date.now(), payload: alerts }));
    } catch (e) {
      console.debug('ws initial alerts send skipped:', e?.message || e);
    }

    ws.on('message', (message) => {
      // Accept either a JSON envelope or an encrypted hex ciphertext string
      try {
        const data = parseMessage(message);
        if (data && data.type) {
          console.log('WS received envelope type=', data.type);
          // Process incoming envelope from client
          if (data.type === 'location') {
            // Expect payload { lat, lng, speed, heading, timestamp }
            const locationPayload = {
              lat: data.payload.lat,
              lng: data.payload.lng,
              speed: data.payload.speed || 0,
              heading: data.payload.heading || 0,
              timestamp: data.payload.timestamp || Date.now(),
              deviceId: data.payload.deviceId || 'MOBILE-001'
            };
            locationService.updateLocation(locationPayload);
            // Broadcast to dashboard with full envelope
            const envelope = { type: 'location', timestamp: Date.now(), payload: locationPayload };
            broadcast(envelope);
            console.log('✓ Location broadcasted to', wss.clients.size, 'clients:', locationPayload.lat.toFixed(4), locationPayload.lng.toFixed(4), 'Speed:', locationPayload.speed);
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
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  }
}

module.exports = { initWebSocket, broadcast };