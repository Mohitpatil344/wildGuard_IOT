// ============================================
// BACKEND - src/app.js (No Socket.IO)
// ============================================
require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();

// In-memory storage (replace with your AWS DB later)
let alerts = [];
let devices = [];
let stats = {
  totalAlerts: 0,
  activeThreats: 0,
  falseAlarms: 0,
  responseTime: 5.2
};

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================
// ENDPOINTS
// ============================================

// Health check
app.get('/', (req, res) => {
  res.json({
    message: 'WildGuard IoT API',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString()
  });
});

// ============================================
// IOT DEVICE ENDPOINTS
// ============================================

// 1. Receive alert from IoT device
app.post('/api/iot/alert', (req, res) => {
  try {
    const {
      type,
      severity,
      location,
      coordinates,
      sensors,
      deviceId,
      sensorData,
      imageUrl
    } = req.body;

    // Validate required fields
    if (!type || !severity || !deviceId) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: type, severity, deviceId'
      });
    }

    // Create new alert
    const newAlert = {
      id: Date.now(),
      type,
      severity,
      location: location || `Zone A - Sector ${Math.floor(Math.random() * 5) + 1}`,
      coordinates: coordinates || { lat: 19.0760, lng: 72.8777 },
      sensors: sensors || [type === 'motion' ? 'PIR' : type === 'vibration' ? 'KY-024' : 'Sound'],
      deviceId,
      sensorData: sensorData || {},
      imageUrl: imageUrl || null,
      status: 'active',
      timestamp: new Date().toISOString(),
      notificationSent: false
    };

    // Add to alerts array
    alerts.unshift(newAlert);
    
    // Keep only last 100 alerts in memory
    if (alerts.length > 100) {
      alerts = alerts.slice(0, 100);
    }

    // Update stats
    stats.totalAlerts++;
    if (severity === 'high' || severity === 'critical') {
      stats.activeThreats++;
    }

    console.log(`✅ New alert received: ${type} - ${severity} from device ${deviceId}`);

    res.status(201).json({
      success: true,
      message: 'Alert received successfully',
      data: newAlert
    });

  } catch (error) {
    console.error('Error processing alert:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing alert',
      error: error.message
    });
  }
});

// 2. Device heartbeat/status update
app.post('/api/iot/heartbeat', (req, res) => {
  try {
    const { deviceId, batteryLevel, gsmSignalStrength, sensorStatus } = req.body;

    if (!deviceId) {
      return res.status(400).json({
        success: false,
        message: 'deviceId is required'
      });
    }

    // Find or create device
    let device = devices.find(d => d.deviceId === deviceId);
    
    if (!device) {
      device = {
        deviceId,
        name: `Device ${deviceId}`,
        status: 'online',
        lastHeartbeat: new Date().toISOString(),
        batteryLevel: batteryLevel || 100,
        gsmSignalStrength: gsmSignalStrength || 0,
        sensors: sensorStatus || []
      };
      devices.push(device);
    } else {
      device.lastHeartbeat = new Date().toISOString();
      device.status = 'online';
      if (batteryLevel !== undefined) device.batteryLevel = batteryLevel;
      if (gsmSignalStrength !== undefined) device.gsmSignalStrength = gsmSignalStrength;
      if (sensorStatus) device.sensors = sensorStatus;
    }

    res.json({
      success: true,
      message: 'Heartbeat received',
      data: device
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating device status',
      error: error.message
    });
  }
});

// 3. Register new IoT device
app.post('/api/iot/register', (req, res) => {
  try {
    const { deviceId, name, zone, sector, location, coordinates } = req.body;

    if (!deviceId) {
      return res.status(400).json({
        success: false,
        message: 'deviceId is required'
      });
    }

    // Check if device already exists
    const existingDevice = devices.find(d => d.deviceId === deviceId);
    if (existingDevice) {
      return res.status(409).json({
        success: false,
        message: 'Device already registered'
      });
    }

    const newDevice = {
      deviceId,
      name: name || `Device ${deviceId}`,
      zone: zone || 'Zone A',
      sector: sector || 'Sector 1',
      location: location || 'Unknown',
      coordinates: coordinates || { lat: 19.0760, lng: 72.8777 },
      status: 'online',
      lastHeartbeat: new Date().toISOString(),
      batteryLevel: 100,
      sensors: [],
      createdAt: new Date().toISOString()
    };

    devices.push(newDevice);

    res.status(201).json({
      success: true,
      message: 'Device registered successfully',
      data: newDevice
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error registering device',
      error: error.message
    });
  }
});

// ============================================
// ALERT MANAGEMENT ENDPOINTS
// ============================================

// 4. Get all alerts with filters
app.get('/api/alerts', (req, res) => {
  try {
    const {
      type,
      severity,
      status,
      deviceId,
      limit = 50,
      page = 1
    } = req.query;

    let filteredAlerts = [...alerts];

    // Apply filters
    if (type) {
      filteredAlerts = filteredAlerts.filter(a => a.type === type);
    }
    if (severity) {
      filteredAlerts = filteredAlerts.filter(a => a.severity === severity);
    }
    if (status) {
      filteredAlerts = filteredAlerts.filter(a => a.status === status);
    }
    if (deviceId) {
      filteredAlerts = filteredAlerts.filter(a => a.deviceId === deviceId);
    }

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedAlerts = filteredAlerts.slice(startIndex, endIndex);

    res.json({
      success: true,
      data: paginatedAlerts,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: filteredAlerts.length,
        pages: Math.ceil(filteredAlerts.length / limit)
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching alerts',
      error: error.message
    });
  }
});

// 5. Get single alert by ID
app.get('/api/alerts/:id', (req, res) => {
  try {
    const alert = alerts.find(a => a.id === parseInt(req.params.id));

    if (!alert) {
      return res.status(404).json({
        success: false,
        message: 'Alert not found'
      });
    }

    res.json({
      success: true,
      data: alert
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching alert',
      error: error.message
    });
  }
});

// 6. Update alert status
app.patch('/api/alerts/:id', (req, res) => {
  try {
    const { status, notes, responseTime } = req.body;
    const alertIndex = alerts.findIndex(a => a.id === parseInt(req.params.id));

    if (alertIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Alert not found'
      });
    }

    // Update alert
    if (status) alerts[alertIndex].status = status;
    if (notes) alerts[alertIndex].notes = notes;
    if (responseTime) alerts[alertIndex].responseTime = responseTime;
    alerts[alertIndex].updatedAt = new Date().toISOString();

    // Update stats
    if (status === 'resolved' || status === 'false_alarm') {
      stats.activeThreats = Math.max(0, stats.activeThreats - 1);
      if (status === 'false_alarm') stats.falseAlarms++;
    }

    res.json({
      success: true,
      message: 'Alert updated successfully',
      data: alerts[alertIndex]
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error updating alert',
      error: error.message
    });
  }
});

// 7. Delete alert
app.delete('/api/alerts/:id', (req, res) => {
  try {
    const alertIndex = alerts.findIndex(a => a.id === parseInt(req.params.id));

    if (alertIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Alert not found'
      });
    }

    alerts.splice(alertIndex, 1);

    res.json({
      success: true,
      message: 'Alert deleted successfully'
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting alert',
      error: error.message
    });
  }
});

// ============================================
// STATISTICS & ANALYTICS ENDPOINTS
// ============================================

// 8. Get dashboard statistics
app.get('/api/stats/dashboard', (req, res) => {
  try {
    const { timeRange = '24h' } = req.query;

    // Calculate time-based filtering
    const now = new Date();
    let hoursBack = 24;
    
    if (timeRange === '7d') hoursBack = 168;
    else if (timeRange === '30d') hoursBack = 720;

    const cutoffTime = new Date(now.getTime() - (hoursBack * 60 * 60 * 1000));
    
    // Filter alerts by time range
    const recentAlerts = alerts.filter(a => 
      new Date(a.timestamp) >= cutoffTime
    );

    // Calculate stats
    const totalAlerts = recentAlerts.length;
    const activeThreats = recentAlerts.filter(a => a.status === 'active').length;
    const falseAlarms = recentAlerts.filter(a => a.status === 'false_alarm').length;
    const resolvedAlerts = recentAlerts.filter(a => a.status === 'resolved');
    
    const avgResponseTime = resolvedAlerts.length > 0
      ? (resolvedAlerts.reduce((sum, a) => sum + (a.responseTime || 5), 0) / resolvedAlerts.length).toFixed(2)
      : 5.2;

    // Hourly data
    const hourlyData = [];
    for (let i = 0; i < 24; i += 4) {
      const hourAlerts = recentAlerts.filter(a => {
        const alertHour = new Date(a.timestamp).getHours();
        return alertHour >= i && alertHour < i + 4;
      });
      hourlyData.push({
        time: `${i.toString().padStart(2, '0')}:00`,
        alerts: hourAlerts.length
      });
    }

    // Threat type distribution
    const threatTypes = {
      motion: recentAlerts.filter(a => a.type === 'motion').length,
      vibration: recentAlerts.filter(a => a.type === 'vibration').length,
      sound: recentAlerts.filter(a => a.type === 'sound').length
    };

    const threatTypeData = [
      { name: 'Motion Detection', value: threatTypes.motion, color: '#3b82f6' },
      { name: 'Vibration (Tree Cutting)', value: threatTypes.vibration, color: '#ef4444' },
      { name: 'Sound (Gunshot/Chainsaw)', value: threatTypes.sound, color: '#f59e0b' }
    ];

    // Zone-wise data
    const zones = {};
    recentAlerts.forEach(alert => {
      const zone = alert.location.split(' - ')[0] || 'Unknown';
      zones[zone] = (zones[zone] || 0) + 1;
    });

    const zoneData = Object.keys(zones).map(zone => ({
      zone,
      alerts: zones[zone]
    }));

    res.json({
      success: true,
      data: {
        stats: {
          totalAlerts,
          activeThreats,
          falseAlarms,
          responseTime: parseFloat(avgResponseTime)
        },
        hourlyData,
        threatTypeData,
        zoneData,
        deviceStats: {
          total: devices.length,
          online: devices.filter(d => d.status === 'online').length,
          offline: devices.filter(d => d.status === 'offline').length
        }
      }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching stats',
      error: error.message
    });
  }
});

// 9. Get all devices
app.get('/api/devices', (req, res) => {
  try {
    res.json({
      success: true,
      data: devices,
      total: devices.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching devices',
      error: error.message
    });
  }
});

// 10. Get device by ID
app.get('/api/devices/:deviceId', (req, res) => {
  try {
    const device = devices.find(d => d.deviceId === req.params.deviceId);

    if (!device) {
      return res.status(404).json({
        success: false,
        message: 'Device not found'
      });
    }

    res.json({
      success: true,
      data: device
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching device',
      error: error.message
    });
  }
});

// ============================================
// START SERVER
// ============================================

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 WildGuard Backend running on port ${PORT}`);
  console.log(`📡 API: http://localhost:${PORT}`);
});

module.exports = app;