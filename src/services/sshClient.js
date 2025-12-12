const { Client } = require('ssh2');
const fs = require('node:fs');
const path = require('node:path');
const { encrypt, decrypt } = require('./crypto');

class SSHClient {
  conn = null;
  isConnected = false;
  reconnectInterval = 5000; // 5 seconds

  constructor() {
    if (process.env.SSH_HOST) {
      console.log('🔐 SSH client initializing...');
      this.initConnection();
    } else {
      console.log('⚠️  SSH disabled - set SSH_HOST to enable');
    }
  }

  initConnection() {
    this.conn = new Client();
    this.conn.on('ready', () => {
      console.log('✅ SSH connection established successfully');
      this.isConnected = true;
      // Here you might set up channels or listeners for receiving data
      // For simplicity, assuming the mobile app sends data via a channel or exec
    });

    this.conn.on('error', (err) => {
      console.error('❌ SSH connection error:', err.message);
      this.isConnected = false;
      // Don't reconnect on error for localhost testing (avoids spam)
      if (process.env.SSH_HOST !== 'localhost' && process.env.SSH_HOST !== '127.0.0.1') {
        this.reconnect();
      }
    });

    this.conn.on('end', () => {
      console.log('⚠️  SSH connection ended');
      this.isConnected = false;
    });

    this.conn.on('close', () => {
      console.log('⚠️  SSH connection closed');
      this.isConnected = false;
    });

    this.connect();
  }

  connect() {
    const privateKeyPath = process.env.SSH_PRIVATE_KEY_PATH;
    if (!privateKeyPath) {
      console.error('❌ SSH_PRIVATE_KEY_PATH not set in environment');
      return;
    }
    
    try {
      const privateKey = fs.readFileSync(path.resolve(privateKeyPath));
      const sshConfig = {
        host: process.env.SSH_HOST,
        port: process.env.SSH_PORT ? Number(process.env.SSH_PORT) : 22,
        username: process.env.SSH_USERNAME || 'root',
        privateKey: privateKey,
        readyTimeout: 10000, // 10 seconds timeout
      };
      
      console.log(`🔌 Connecting to SSH: ${sshConfig.username}@${sshConfig.host}:${sshConfig.port}`);
      this.conn.connect(sshConfig);
    } catch (error) {
      console.error('❌ SSH connection failed:', error.message);
      this.isConnected = false;
    }
  }

  reconnect() {
    if (!this.isConnected) {
      console.log('Attempting to reconnect SSH...');
      setTimeout(() => {
        this.initConnection();
      }, this.reconnectInterval);
    }
  }

  sendData(data) {
    if (!this.isConnected) {
      console.log('⚠️  SSH not connected, skipping SSH send');
      return;
    }

    // If data is already a string, assume it's encrypted ciphertext (hex) and send as-is.
    let payloadToSend;
    if (typeof data === 'string') {
      payloadToSend = data;
    } else {
      payloadToSend = encrypt(data);
    }

    // Send the (encrypted) payload over SSH. Implementation may vary; using exec for demo.
    this.conn.exec(`echo '${payloadToSend}'`, (err, stream) => {
      if (err) {
        console.error('❌ SSH exec error:', err.message);
        return;
      }
      stream.on('close', () => {
        console.log('✅ Data sent via SSH tunnel (encrypted)');
      });
      stream.on('data', (data) => {
        console.log('📥 SSH response:', data.toString());
      });
    });
  }

  // For receiving, you might need to set up a listener, e.g., via a reverse tunnel or polling.
  // This is simplified; in practice, the mobile might push data via SSH.
  receiveData(callback) {
    // Placeholder: perhaps poll or listen on a channel.
    // For this example, assume data is received via some mechanism.
  }
}

module.exports = new SSHClient();