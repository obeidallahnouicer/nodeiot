Integration notes — NODE_IOT

This file documents the runtime environment and message format expected by the backend and how it integrates with the Flutter mobile app and React admin dashboard.

Environment variables (required)

- ENCRYPTION_KEY: AES-256 key in hex (32 bytes -> 64 hex chars)
- ENCRYPTION_IV: AES IV in hex (16 bytes -> 32 hex chars)
- SSH_HOST: hostname of the mobile SSH endpoint (optional for demo)
- SSH_PORT: SSH port (optional)
- SSH_USERNAME: SSH username
- SSH_PRIVATE_KEY_PATH: filesystem path to private key used for SSH auth
- PORT: optional express port (default 3000)

Message envelope (unified across all layers)

All messages exchanged between mobile, backend, and dashboard use the following JSON envelope:

{
  "type": "location" | "alert" | "destination" | "speedLimit" | "handshake",
  "timestamp": <unix_ms>,
  "payload": { ... }
}

- The backend WebSocket server broadcasts messages in this envelope.
- REST endpoints accept payloads and the server wraps them into the envelope before forwarding to the mobile device via SSH.

Encryption

- AES-256-CBC is used by the backend (Node.js) implementation.
- The backend expects ENCRYPTION_KEY and ENCRYPTION_IV as hex strings. The React frontend supplies compatible helpers in `sentinel-hub/src/services/crypto.ts`.
- The SSH bridge (`src/services/sshClient.js`) will encrypt objects before sending them via SSH. If the code receives a string to send, it assumes the string is already encrypted (hex) and will forward it as-is.

Running locally (basic)

1. Set the required env vars (example):

export ENCRYPTION_KEY="<64 hex chars>"
export ENCRYPTION_IV="<32 hex chars>"
export SSH_PRIVATE_KEY_PATH="/path/to/private_key.pem"
export SSH_HOST="localhost"
export SSH_PORT=22
export SSH_USERNAME="user"

2. Install and run the server:

cd NODE_IOT
npm install
node src/server.js

Notes

- The project aims for end-to-end compatibility; ensure the same key/iv hex pairs are used in both backend and frontend (Vite env) when running end-to-end.
- This integration file is intentionally brief; see the code files in `src/services` for concrete implementation details.
