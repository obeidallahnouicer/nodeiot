const express = require('express');
const router = express.Router();
const locationService = require('../services/locationService');
const alertService = require('../services/alertService');
const sshClient = require('../services/sshClient');
const { encrypt } = require('../services/crypto');
const { broadcast } = require('../websocket/wsServer');

// POST /send-destination
router.post('/send-destination', (req, res) => {
  const { lat, lng } = req.body;
  if (!lat || !lng) {
    return res.status(400).json({ error: 'lat and lng required' });
  }
  
  // Validate coordinates
  if (typeof lat !== 'number' || typeof lng !== 'number') {
    return res.status(400).json({ error: 'lat and lng must be numbers' });
  }
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ error: 'Invalid coordinates' });
  }
  
  // Unified envelope
  const envelope = { type: 'destination', timestamp: Date.now(), payload: { lat, lng } };
  
  console.log('Sending destination to mobile:', envelope);
  
  // Broadcast to all WebSocket clients (including mobile app)
  try {
    broadcast(envelope);
    console.log('Destination broadcasted via WebSocket');
  } catch (err) {
    console.error('WebSocket broadcast error:', err);
  }
  
  // Also send via SSH if configured (encrypted)
  try {
    sshClient.sendData(envelope);
    console.log('Destination sent via SSH');
  } catch (error) {
    console.log('SSH send skipped:', error.message);
  }
  
  res.json({ success: true });
});

// GET /location
router.get('/location', (req, res) => {
  res.json(locationService.getLatestLocation());
});

// GET /alerts
router.get('/alerts', (req, res) => {
  res.json(alertService.getAllAlerts());
});

// POST /set-speed-limit
router.post('/set-speed-limit', (req, res) => {
  const { speedLimit } = req.body;
  if (!speedLimit) {
    return res.status(400).json({ error: 'speedLimit required' });
  }
  const envelope = { type: 'speedLimit', timestamp: Date.now(), payload: { speedLimit } };
  try {
    sshClient.sendData(envelope);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;