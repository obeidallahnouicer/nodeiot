const WebSocket = require('ws');
const { encrypt } = require('../src/services/crypto');

const url = process.env.TEST_WS_URL || 'ws://localhost:3000';
const ws = new WebSocket(url);

ws.on('open', async () => {
  console.log('connected to', url);
  const envelope = { type: 'location', timestamp: Date.now(), payload: { lat: 36.8, lng: 10.18, speed: 52, heading: 0, deviceId: 'test-device' } };
  try {
    const cipher = encrypt(envelope);
    console.log('sending encrypted:', cipher.slice(0, 40) + '...');
    ws.send(cipher);
  } catch (e) {
    console.error('encrypt failed', e);
    ws.send(JSON.stringify(envelope));
  }
  setTimeout(() => ws.close(), 2000);
});

ws.on('message', (m) => {
  console.log('msg:', m.toString().slice(0, 200));
});

ws.on('close', () => console.log('closed'));
ws.on('error', (e) => console.error('ws error', e));
