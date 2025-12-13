# Speed Alert Test Script

A comprehensive testing tool to verify the speed limit alert system works correctly across the mobile app, backend, and dashboard.

## Overview

This script simulates a complete speed alert workflow:

1. **Sets Speed Limit** - Sends a speed limit configuration via REST API (simulating dashboard admin)
2. **Connects as Mobile** - Establishes WebSocket connection pretending to be mobile app
3. **Sends Location Data** - Transmits GPS location updates with varying speeds
4. **Monitors Alerts** - Listens for speed violation alerts broadcast by backend
5. **Reports Results** - Provides comprehensive statistics and test validation

## Features

✅ **Realistic Speed Simulation**
- Speeds oscillate around the limit
- Some violations, some compliant
- Natural acceleration/deceleration patterns

✅ **Real-time Monitoring**
- Color-coded console output
- Live speed violation detection
- Alert reception tracking

✅ **Comprehensive Statistics**
- Locations sent
- Speed violations detected
- Alerts received
- Average & max speeds
- Alert effectiveness percentage

✅ **Test Validation**
- Automatic pass/fail determination
- Alert rate analysis
- Troubleshooting recommendations

## Prerequisites

Before running this test:

1. **Backend must be running**
   ```bash
   cd NODE_IOT
   npm start
   ```

2. **Optional: Dashboard running** (to see alerts in UI)
   ```bash
   cd sentinel-hub
   npm run dev
   ```

3. **Optional: Mobile app** (to see alerts on device)
   ```bash
   cd flutterIOT
   flutter run
   ```

## Usage

### Basic Test (default settings)

```bash
cd NODE_IOT/tools
node test-speed-alert.js
```

**Default configuration:**
- Speed Limit: 80 km/h
- Test Duration: 60 seconds
- Update Interval: 2 seconds

### Custom Speed Limit

```bash
node test-speed-alert.js 120
```

Sets speed limit to 120 km/h for the test.

### Custom Duration

```bash
node test-speed-alert.js 80 120
```

Tests with 80 km/h limit for 120 seconds.

### Environment Variables

Override backend URL:

```bash
BACKEND_WS_URL=ws://192.168.1.100:3000 node test-speed-alert.js
```

## Example Output

```
═══════════════════════════════════════════════════════════
       Speed Alert System Test Script       
═══════════════════════════════════════════════════════════

This script will:
  1. Set a speed limit via REST API
  2. Connect to WebSocket (simulating mobile app)
  3. Send location updates with varying speeds
  4. Monitor for speed violation alerts
  5. Verify alerts are broadcast correctly

Speed Limit: 80 km/h
Test Duration: 60 seconds
Update Interval: 2000ms

═══════════════════════════════════════════════════════════

[10:15:23] 🚦 Setting speed limit...
[10:15:23] ✓ Speed limit set to 80 km/h via REST API
[10:15:24] 🔌 Connecting to ws://localhost:3000...
[10:15:24] ✓ WebSocket connected successfully!
[10:15:25] 🚗 Starting location simulation for 60 seconds...
[10:15:25] 📊 Speed Limit: 80 km/h | Update Interval: 2000ms

[10:15:25] 📍 Location sent #1: Tunis Center | Speed: 65.3 km/h ✓ Within limit | Heading: 145°
[10:15:27] 📍 Location sent #2: Tunis Center | Speed: 78.9 km/h ✓ Within limit | Heading: 212°
[10:15:29] 📍 Location sent #3: Tunis Center | Speed: 92.4 km/h ⚠️ OVER LIMIT | Heading: 95°
[10:15:29] ⚠️ ALERT RECEIVED! Current: 92.4 km/h | Limit: 80 km/h | Message: Speed limit exceeded: 92.4 km/h (limit: 80 km/h)
[10:15:31] 📍 Location sent #4: Tunis Center | Speed: 105.2 km/h ⚠️ OVER LIMIT | Heading: 287°
[10:15:31] ⚠️ ALERT RECEIVED! Current: 105.2 km/h | Limit: 80 km/h | Message: Speed limit exceeded: 105.2 km/h (limit: 80 km/h)
...

═══════════════════════════════════════════════════════════
                    TEST SUMMARY                            
═══════════════════════════════════════════════════════════

⏱️  Test Duration:        60 seconds
📍 Locations Sent:        30
⚠️  Speed Violations:     12 (40.0%)
📢 Alerts Received:      11

🚦 Speed Limit:          80.0 km/h
📊 Average Speed:        83.5 km/h
🏎️  Max Speed:            118.7 km/h

✓ Alert Effectiveness:   91.7% (11/12 violations alerted)

✓✓✓ TEST PASSED ✓✓✓
Speed alert system is working correctly!

═══════════════════════════════════════════════════════════
```

## Understanding the Results

### Test Passes When:
- ✅ At least one alert is received
- ✅ Alert effectiveness > 50%
- ✅ Alerts match speed violations

### Test Fails When:
- ❌ No alerts received
- ❌ Alert effectiveness < 50%
- ❌ Backend not responding

### Alert Throttling

The mobile app throttles speed alerts to **one per 5 seconds** to avoid alert spam. This is normal behavior and the test accounts for it.

**Expected:** Not every violation triggers an alert immediately.  
**Typical Rate:** 80-95% effectiveness

## What Gets Tested

### Backend ✓
- REST API `/set-speed-limit` endpoint
- WebSocket connection handling
- Message broadcasting to all clients
- Alert generation and distribution

### Mobile App (if running) ✓
- Speed limit reception
- Real-time speed monitoring
- Alert generation on violations
- Alert broadcasting to backend

### Dashboard (if running) ✓
- Speed limit control
- Live alert reception
- Alert table updates
- Real-time notifications

## Troubleshooting

### "WebSocket error: ECONNREFUSED"
**Problem:** Backend is not running  
**Solution:**
```bash
cd NODE_IOT
npm start
```

### "No alerts received"
**Problem:** Alert system may be disabled or not working  
**Checks:**
1. Verify speed limit was set successfully
2. Check backend logs for alert processing
3. Ensure mobile app alert logic is active
4. Check WebSocket connection stability

### "Alert rate is low"
**Problem:** Alert throttling or connection issues  
**Normal Behavior:** 80-95% rate is expected due to 5-second throttling  
**Concerning:** < 50% rate indicates a problem

### "Speed never exceeds limit"
**Problem:** RNG produced only low speeds (very rare)  
**Solution:** Run test again or increase test duration

## Integration with CI/CD

Add to your test suite:

```json
{
  "scripts": {
    "test:speed-alerts": "node tools/test-speed-alert.js 80 30",
    "test:speed-alerts:long": "node tools/test-speed-alert.js 100 120"
  }
}
```

Run as part of integration tests:

```bash
npm run test:speed-alerts
```

## Technical Details

### Message Format

**Speed Limit Set (Dashboard → Backend → Mobile):**
```json
{
  "type": "speedLimit",
  "timestamp": 1702389600000,
  "payload": {
    "speedLimit": 80
  }
}
```

**Location Update (Mobile → Backend → Dashboard):**
```json
{
  "type": "location",
  "timestamp": 1702389600000,
  "payload": {
    "lat": 36.8065,
    "lng": 10.1815,
    "speed": 95.5,
    "heading": 180.0,
    "timestamp": 1702389600000,
    "deviceId": "TEST-SPEED-MONITOR",
    "accuracy": 5
  }
}
```

**Alert (Mobile → Backend → Dashboard):**
```json
{
  "type": "alert",
  "timestamp": 1702389600000,
  "payload": {
    "type": "speedLimit",
    "currentSpeed": 95.5,
    "speedLimit": 80,
    "timestamp": 1702389600000,
    "message": "Speed limit exceeded: 95.5 km/h (limit: 80 km/h)"
  }
}
```

### Test Location

Default test coordinates: **Tunis Center, Tunisia**
- Latitude: 36.8065
- Longitude: 10.1815

Small random variations applied to simulate vehicle movement.

## Related Files

- Backend: `NODE_IOT/src/routes/index.js` - `/set-speed-limit` endpoint
- Backend: `NODE_IOT/src/websocket/wsServer.js` - WebSocket handling
- Mobile: `flutterIOT/lib/widgets/map.dart` - Speed monitoring logic
- Dashboard: `sentinel-hub/src/components/SpeedLimitControl.tsx` - UI control
- Dashboard: `sentinel-hub/src/components/AlertsTable.tsx` - Alert display

## See Also

- [MESSAGE_FORMAT.md](../../MESSAGE_FORMAT.md) - Complete message specification
- [NEW_FEATURES.md](../../NEW_FEATURES.md) - Speed alert system documentation
- [TESTING_GUIDE.md](../../TESTING_GUIDE.md) - General testing guide
- `test-send-location.js` - Basic location sending test
- `monitor-ws.js` - WebSocket monitoring tool
