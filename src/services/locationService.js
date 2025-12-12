const EventEmitter = require('events');

class LocationService extends EventEmitter {
  constructor() {
    super();
    this.latestLocation = null;
    console.log('🌟 LocationService initialized - no location data yet');
  }

  updateLocation(location) {
    this.latestLocation = location;
    this.emit('locationUpdate', location);
  }

  getLatestLocation() {
    // Only return location if it's fresh (within last 30 seconds)
    if (this.latestLocation && this.latestLocation.timestamp) {
      const age = Date.now() - this.latestLocation.timestamp;
      if (age > 30000) {
        console.log('⚠ Location data is stale (age: ' + Math.round(age/1000) + 's) - returning null');
        this.latestLocation = null; // Clear stale data
        return null;
      }
    }
    return this.latestLocation;
  }
  
  clearLocation() {
    console.log('🧹 Clearing location data');
    this.latestLocation = null;
  }
}

module.exports = new LocationService();