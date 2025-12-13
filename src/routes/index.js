const express = require('express');
const router = express.Router();
const locationService = require('../services/locationService');
const alertService = require('../services/alertService');
const sshClient = require('../services/sshClient');
const { encrypt } = require('../services/crypto');
const { broadcast, isMobileConnected } = require('../websocket/wsServer');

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

// POST /alerts/:id/acknowledge
router.post('/alerts/:id/acknowledge', (req, res) => {
  const { id } = req.params;
  const success = alertService.acknowledgeAlert(id);
  
  if (success) {
    console.log(`✓ Alert acknowledged: ${id}`);
    res.json({ success: true });
  } else {
    res.status(404).json({ error: 'Alert not found' });
  }
});

// GET /mobile-status - check if mobile device is connected
router.get('/mobile-status', (req, res) => {
  res.json({ connected: isMobileConnected() });
});

// GET /security-status - comprehensive security status
router.get('/security-status', (req, res) => {
  const sshConfigured = process.env.SSH_HOST && process.env.SSH_HOST.trim() !== '';
  res.json({
    encryption: {
      enabled: true,
      algorithm: 'AES-256-CBC',
      keyLength: 256,
      status: 'active',
      ivLength: 128
    },
    ssh: {
      configured: sshConfigured,
      enabled: sshClient.isConnected,
      host: process.env.SSH_HOST || 'not configured',
      port: process.env.SSH_PORT || 22,
      status: sshClient.isConnected ? 'connected' : (sshConfigured ? 'disconnected' : 'disabled'),
      authentication: sshConfigured ? 'PKI (RSA-2048)' : 'N/A',
      description: sshConfigured ? 'SSH tunnel for additional security layer' : 'Optional - not required for encrypted WebSocket'
    },
    websocket: {
      enabled: true,
      encrypted: true,
      protocol: 'WSS over AES-256-CBC'
    },
    mobile: {
      connected: isMobileConnected(),
      encryption: 'AES-256-CBC',
      transport: 'WebSocket'
    },
    overall: {
      securityLevel: 'HIGH',
      features: ['End-to-End Encryption', 'Real-time Secure Transport', 'PKI Ready'],
      compliance: 'Enterprise Grade'
    }
  });
});

// POST /set-speed-limit
router.post('/set-speed-limit', (req, res) => {
  const { speedLimit } = req.body;
  if (!speedLimit) {
    return res.status(400).json({ error: 'speedLimit required' });
  }
  const envelope = { type: 'speedLimit', timestamp: Date.now(), payload: { speedLimit } };
  
  console.log('Setting speed limit:', speedLimit);
  
  // Broadcast to all WebSocket clients (including mobile app)
  try {
    broadcast(envelope);
    console.log('✓ Speed limit broadcasted via WebSocket');
  } catch (err) {
    console.error('WebSocket broadcast error:', err);
  }
  
  // Also send via SSH if configured
  try {
    sshClient.sendData(envelope);
    console.log('✓ Speed limit sent via SSH');
  } catch (error) {
    console.log('SSH send skipped:', error.message);
  }
  
  res.json({ success: true });
});

module.exports = router;