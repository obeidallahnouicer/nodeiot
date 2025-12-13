const EventEmitter = require('node:events');

class AlertService extends EventEmitter {
  constructor() {
    super();
    this.alerts = [];
  }

  addAlert(alert) {
    // Ensure alert has required fields
    const completeAlert = {
      id: alert.id || `ALERT-${Date.now()}`,
      timestamp: alert.timestamp || Date.now(),
      speed: alert.speed || alert.currentSpeed || 0,
      speedLimit: alert.speedLimit || 0,
      lat: alert.lat || 0,
      lng: alert.lng || 0,
      deviceId: alert.deviceId || 'UNKNOWN',
      acknowledged: alert.acknowledged || false,
      type: alert.type || 'speedLimit',
      message: alert.message || 'Speed alert',
      ...alert
    };
    
    this.alerts.unshift(completeAlert); // Add to beginning
    
    // Keep only last 100 alerts
    if (this.alerts.length > 100) {
      this.alerts = this.alerts.slice(0, 100);
    }
    
    this.emit('newAlert', completeAlert);
    console.log(`📢 Alert added: ${completeAlert.id} - Speed: ${completeAlert.speed} km/h (Limit: ${completeAlert.speedLimit} km/h)`);
  }

  getAllAlerts() {
    return this.alerts;
  }
  
  acknowledgeAlert(alertId) {
    const alert = this.alerts.find(a => a.id === alertId);
    if (alert) {
      alert.acknowledged = true;
      return true;
    }
    return false;
  }
}

module.exports = new AlertService();