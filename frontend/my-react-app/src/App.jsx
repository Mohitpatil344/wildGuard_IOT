import React, { useState, useEffect } from 'react';
import { AlertTriangle, Activity, Bell, MapPin, Clock, TrendingUp, Filter, Download, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { LineChart, Line, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

// BACKEND CONNECTION CONFIGURATION
const BACKEND_URL = 'http://localhost:5000'; // Change to your AWS backend URL after deployment

const App = () => {
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState({
    totalAlerts: 0,
    activeThreats: 0,
    falseAlarms: 0,
    responseTime: 0
  });
  const [hourlyData, setHourlyData] = useState([]);
  const [threatTypeData, setThreatTypeData] = useState([]);
  const [zoneData, setZoneData] = useState([]);
  const [filterType, setFilterType] = useState('all');
  const [timeRange, setTimeRange] = useState('24h');
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdate, setLastUpdate] = useState(new Date());
  const [connectionStatus, setConnectionStatus] = useState('checking');
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Check backend connection
  const checkConnection = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/`, { method: 'GET' });
      if (response.ok) {
        setConnectionStatus('connected');
        return true;
      } else {
        setConnectionStatus('error');
        return false;
      }
    } catch (error) {
      console.error('Connection check failed:', error);
      setConnectionStatus('disconnected');
      return false;
    }
  };

  // Fetch alerts from backend
  const fetchAlerts = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/alerts?limit=20&type=${filterType === 'all' ? '' : filterType}`);
      const data = await response.json();
      
      if (data.success) {
        setAlerts(data.data);
        setLastUpdate(new Date());
        setConnectionStatus('connected');
      }
    } catch (error) {
      console.error('Error fetching alerts:', error);
      setConnectionStatus('error');
    }
  };

  // Fetch dashboard statistics
  const fetchStats = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/stats/dashboard?timeRange=${timeRange}`);
      const data = await response.json();
      
      if (data.success) {
        setStats(data.data.stats);
        setHourlyData(data.data.hourlyData);
        setThreatTypeData(data.data.threatTypeData);
        setZoneData(data.data.zoneData);
        setConnectionStatus('connected');
      }
      setLoading(false);
    } catch (error) {
      console.error('Error fetching stats:', error);
      setConnectionStatus('error');
      setLoading(false);
    }
  };

  // Update alert status
  const updateAlertStatus = async (alertId, status) => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/alerts/${alertId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status, responseTime: 3.5 })
      });
      
      const data = await response.json();
      
      if (data.success) {
        setAlerts(prev => prev.map(a => a.id === alertId ? data.data : a));
        fetchStats();
      }
    } catch (error) {
      console.error('Error updating alert:', error);
    }
  };

  // Initial data fetch
  useEffect(() => {
    const init = async () => {
      await checkConnection();
      await fetchAlerts();
      await fetchStats();
    };
    init();
  }, []);

  // Auto-refresh with connection check
  useEffect(() => {
    if (!autoRefresh) return;

    const interval = setInterval(async () => {
      const isConnected = await checkConnection();
      if (isConnected) {
        await fetchAlerts();
        await fetchStats();
      }
    }, 30000); // 30 seconds

    return () => clearInterval(interval);
  }, [autoRefresh, filterType, timeRange]);

  // Refetch data when filters change
  useEffect(() => {
    fetchAlerts();
  }, [filterType]);

  useEffect(() => {
    fetchStats();
  }, [timeRange]);

  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000 / 60);
    
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff}m ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
    return date.toLocaleString();
  };

  const getSeverityColor = (severity) => {
    const colors = {
      low: 'bg-blue-100 text-blue-800 border-blue-300',
      medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      high: 'bg-orange-100 text-orange-800 border-orange-300',
      critical: 'bg-red-100 text-red-800 border-red-300'
    };
    return colors[severity] || colors.low;
  };

  const getStatusColor = (status) => {
    const colors = {
      active: 'bg-red-500',
      investigating: 'bg-yellow-500',
      resolved: 'bg-green-500',
      false_alarm: 'bg-gray-500'
    };
    return colors[status] || colors.active;
  };

  const exportData = () => {
    const exportObj = {
      exportDate: new Date().toISOString(),
      timeRange,
      stats,
      alerts,
      hourlyData,
      threatTypeData,
      zoneData
    };
    
    const dataStr = JSON.stringify(exportObj, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `wildguard-report-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await checkConnection();
    await fetchAlerts();
    await fetchStats();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const getConnectionIcon = () => {
    if (connectionStatus === 'connected') {
      return <Wifi className="w-5 h-5 text-green-400" />;
    } else if (connectionStatus === 'checking') {
      return <Activity className="w-5 h-5 text-yellow-400 animate-spin" />;
    } else {
      return <WifiOff className="w-5 h-5 text-red-400" />;
    }
  };

  const getConnectionText = () => {
    const statusMap = {
      connected: 'Connected',
      disconnected: 'Disconnected',
      error: 'Error',
      checking: 'Checking...'
    };
    return statusMap[connectionStatus] || 'Unknown';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 flex items-center justify-center">
        <div className="text-center">
          <Activity className="w-16 h-16 text-green-600 animate-spin mx-auto mb-4" />
          <p className="text-xl text-gray-700 font-semibold">Loading WildGuard System...</p>
          <p className="text-sm text-gray-500 mt-2">Connecting to backend at {BACKEND_URL}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-600 via-green-600 to-teal-600 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute inset-0 bg-black opacity-10"></div>
        <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white to-transparent opacity-10 animate-pulse"></div>
        <div className="max-w-7xl mx-auto px-6 py-8 relative z-10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="bg-white bg-opacity-20 p-3 rounded-2xl backdrop-blur-sm shadow-lg transform hover:scale-110 transition-transform duration-300">
                <Activity className="w-10 h-10" />
              </div>
              <div>
                <h1 className="text-4xl font-bold tracking-tight mb-1">WildGuard System</h1>
                <p className="text-green-50 text-sm font-medium">IoT-Based Anti-Poaching Monitoring Dashboard</p>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right bg-white bg-opacity-10 px-4 py-2 rounded-xl backdrop-blur-sm border border-white border-opacity-20">
                <div className="text-xs text-green-100 mb-1">Backend Status</div>
                <div className="flex items-center gap-2 justify-end">
                  {getConnectionIcon()}
                  <div className="text-sm font-bold">{getConnectionText()}</div>
                </div>
              </div>
              <div className="text-right bg-white bg-opacity-10 px-4 py-2 rounded-xl backdrop-blur-sm border border-white border-opacity-20">
                <div className="text-xs text-green-100 mb-1">Auto Refresh</div>
                <button 
                  onClick={() => setAutoRefresh(!autoRefresh)}
                  className="flex items-center gap-2"
                >
                  <div className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-green-400 animate-pulse' : 'bg-gray-400'}`}></div>
                  <div className="text-sm font-bold">{autoRefresh ? 'ON (30s)' : 'OFF'}</div>
                </button>
              </div>
              <div className="text-right bg-white bg-opacity-10 px-4 py-2 rounded-xl backdrop-blur-sm border border-white border-opacity-20">
                <div className="text-xs text-green-100 mb-1">Last Updated</div>
                <div className="text-sm font-bold">{lastUpdate.toLocaleTimeString()}</div>
              </div>
              <div className="relative cursor-pointer hover:scale-110 transition-transform duration-300">
                <div className="bg-white bg-opacity-20 p-3 rounded-full backdrop-blur-sm">
                  <Bell className="w-6 h-6" />
                </div>
                {stats.activeThreats > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-6 h-6 flex items-center justify-center font-bold shadow-lg animate-pulse">
                    {stats.activeThreats}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Connection Warning Banner */}
        {connectionStatus !== 'connected' && (
          <div className="bg-red-100 border-l-4 border-red-500 text-red-700 p-4 rounded-lg shadow-md flex items-center justify-between">
            <div className="flex items-center gap-3">
              <AlertTriangle className="w-6 h-6" />
              <div>
                <p className="font-semibold">Backend Connection Issue</p>
                <p className="text-sm">Unable to connect to backend at {BACKEND_URL}. Please check if the server is running.</p>
              </div>
            </div>
            <button 
              onClick={handleRefresh}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-medium text-sm"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-blue-500 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm font-medium">Total Alerts ({timeRange})</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.totalAlerts}</p>
              </div>
              <TrendingUp className="w-10 h-10 text-blue-500 opacity-70" />
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-red-500 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm font-medium">Active Threats</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.activeThreats}</p>
              </div>
              <AlertTriangle className="w-10 h-10 text-red-500 opacity-70" />
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-gray-500 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm font-medium">False Alarms</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.falseAlarms}</p>
              </div>
              <Filter className="w-10 h-10 text-gray-500 opacity-70" />
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-md p-6 border-l-4 border-green-500 hover:shadow-lg transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-500 text-sm font-medium">Avg Response Time</p>
                <p className="text-3xl font-bold text-gray-800 mt-1">{stats.responseTime}s</p>
              </div>
              <Clock className="w-10 h-10 text-green-500 opacity-70" />
            </div>
          </div>
        </div>

        {/* Time Range Selector */}
        <div className="flex justify-end">
          <select 
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white shadow-sm hover:border-gray-400 transition"
          >
            <option value="24h">Last 24 Hours</option>
            <option value="7d">Last 7 Days</option>
            <option value="30d">Last 30 Days</option>
          </select>
        </div>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-green-600" />
              Hourly Alert Trend
            </h3>
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={hourlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="time" stroke="#6b7280" fontSize={12} />
                <YAxis stroke="#6b7280" fontSize={12} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                />
                <Legend />
                <Line type="monotone" dataKey="alerts" stroke="#10b981" strokeWidth={3} dot={{ fill: '#10b981', r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-600" />
              Threat Distribution
            </h3>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie
                  data={threatTypeData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => percent > 0 ? `${name.split(' ')[0]}: ${(percent * 100).toFixed(0)}%` : ''}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {threatTypeData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
            <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-blue-600" />
              Zone-wise Alerts
            </h3>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={zoneData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="zone" stroke="#6b7280" fontSize={12} />
                <YAxis stroke="#6b7280" fontSize={12} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                />
                <Legend />
                <Bar dataKey="alerts" fill="#3b82f6" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Quick Actions</h3>
            <div className="space-y-3">
              <button 
                onClick={handleRefresh}
                disabled={isRefreshing}
                className={`w-full px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-medium flex items-center justify-center gap-2 shadow-sm ${isRefreshing ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
                {isRefreshing ? 'Refreshing...' : 'Refresh Data'}
              </button>
              <button 
                onClick={() => setAutoRefresh(!autoRefresh)}
                className={`w-full px-4 py-3 ${autoRefresh ? 'bg-orange-600 hover:bg-orange-700' : 'bg-blue-600 hover:bg-blue-700'} text-white rounded-lg transition font-medium shadow-sm`}
              >
                {autoRefresh ? 'Disable Auto-Refresh' : 'Enable Auto-Refresh'}
              </button>
              <button 
                onClick={exportData}
                className="w-full px-4 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition font-medium flex items-center justify-center gap-2 shadow-sm"
              >
                <Download className="w-4 h-4" />
                Export Report (JSON)
              </button>
            </div>
          </div>
        </div>

        {/* Alert Logs */}
        <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
              <Bell className="w-5 h-5 text-green-600" />
              Recent Alerts
            </h3>
            <div className="flex gap-3">
              <select 
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white shadow-sm hover:border-gray-400 transition"
              >
                <option value="all">All Types</option>
                <option value="motion">Motion Detection</option>
                <option value="vibration">Vibration (Tree Cutting)</option>
                <option value="sound">Sound (Gunshot/Chainsaw)</option>
              </select>
            </div>
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
            {alerts.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <AlertTriangle className="w-16 h-16 mx-auto mb-4 opacity-30" />
                <p className="text-lg font-medium">No alerts found</p>
                <p className="text-sm mt-1">All clear in the monitored zones</p>
              </div>
            ) : (
              alerts.map(alert => (
                <div key={alert.id} className="border border-gray-200 rounded-lg p-4 hover:bg-gray-50 hover:border-gray-300 transition-all duration-200">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${getSeverityColor(alert.severity)}`}>
                          {alert.severity.toUpperCase()}
                        </span>
                        <span className="text-xs text-gray-500 uppercase font-semibold tracking-wider">{alert.type}</span>
                        <div className="flex items-center gap-1">
                          <div className={`w-2 h-2 rounded-full ${getStatusColor(alert.status)}`} />
                          <span className="text-xs text-gray-600 capitalize">{alert.status.replace('_', ' ')}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-600 mb-2">
                        <div className="flex items-center gap-1">
                          <MapPin className="w-4 h-4 text-gray-400" />
                          <span>{alert.location}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Clock className="w-4 h-4 text-gray-400" />
                          <span>{formatTimestamp(alert.timestamp)}</span>
                        </div>
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        {alert.sensors && alert.sensors.map((sensor, idx) => (
                          <span key={idx} className="px-2 py-1 bg-gray-100 text-gray-700 rounded text-xs font-medium">
                            {sensor}
                          </span>
                        ))}
                        <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded text-xs font-medium">
                          Device: {alert.deviceId}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-2 ml-4">
                      {alert.status === 'active' && (
                        <>
                          <button 
                            onClick={() => updateAlertStatus(alert.id, 'investigating')}
                            className="px-3 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition text-sm font-medium whitespace-nowrap shadow-sm"
                          >
                            Investigate
                          </button>
                          <button 
                            onClick={() => updateAlertStatus(alert.id, 'resolved')}
                            className="px-3 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition text-sm font-medium whitespace-nowrap shadow-sm"
                          >
                            Resolve
                          </button>
                        </>
                      )}
                      {alert.status === 'investigating' && (
                        <button 
                          onClick={() => updateAlertStatus(alert.id, 'resolved')}
                          className="px-3 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition text-sm font-medium whitespace-nowrap shadow-sm"
                        >
                          Mark Resolved
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="max-w-7xl mx-auto px-6 py-4 text-center text-gray-500 text-sm">
        <p>WildGuard IoT System • Connected to: {BACKEND_URL}</p>
        <p className="text-xs mt-1">Real-time monitoring with {autoRefresh ? '30-second' : 'manual'} refresh</p>
      </div>
    </div>
  );
};

export default App;