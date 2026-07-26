/**
 * mqtt.js — MQTT over WebSocket for real-time updates
 * Falls back to AJAX polling if WebSocket not available
 * Smart Farm Dashboard — YAT SmartFarm
 */

const MQTT_CONFIG = {
  topics: {
    status: 'yat/farm/YAT-FARM-001/status',
    control: 'yat/farm/YAT-FARM-001/control',
    health: 'yat/farm/YAT-FARM-001/health',
    online: 'yat/farm/YAT-FARM-001/online'
  },
  wsUrl: null,
  client: null,
  connected: false
};

/**
 * Initialize MQTT connection via WebSocket
 * Falls back to AJAX polling if not available
 */
function initMQTT() {
  try {
    const host = window.location.hostname;
    MQTT_CONFIG.wsUrl = 'ws://' + host + ':9001';
    // MQTT.js library not loaded via CDN — use AJAX polling
    // This is a placeholder for future WebSocket integration
    if (App.debug) console.log('MQTT: Using AJAX polling (WebSocket not configured)');
  } catch (e) {
    console.info('MQTT: AJAX polling mode');
  }
}

/**
 * Handle incoming MQTT message
 * @param {string} topic - MQTT topic
 * @param {string} message - JSON message payload
 */
function onMQTTMessage(topic, message) {
  let data;
  try { data = JSON.parse(message); } catch (e) { return; }

  if (topic === MQTT_CONFIG.topics.status) {
    updateOnlineStatus(true);
    updateElement('stat-temp', (data.temperature || 0).toFixed(1) + '\u00B0C');
    updateElement('stat-humidity', (data.humidity || 0).toFixed(0) + '%');
    updateElement('stat-soil', (data.soil || 0) + '%');
    updateRelayStatus('pump', data.pump);
    updateRelayStatus('zone1', data.zone1);
    updateRelayStatus('zone2', data.zone2);
    updateRelayStatus('light', data.light);
    if (typeof updateCharts === 'function') updateCharts(data);
    if (typeof updateAI === 'function') updateAI(data, lastSensors, lastWeather);
  } else if (topic === MQTT_CONFIG.topics.online) {
    if (data.online) { showToast('success', 'Device Online', 'YAT SmartFarm online'); updateOnlineStatus(true); }
    else { showToast('error', 'Device Offline', 'YAT SmartFarm offline'); updateOnlineStatus(false); }
  }
}

/**
 * Publish command via MQTT
 * @param {object} payload - command payload
 */
function publishCommand(payload) {
  if (MQTT_CONFIG.connected && MQTT_CONFIG.client) {
    MQTT_CONFIG.client.publish(MQTT_CONFIG.topics.control, JSON.stringify(payload), { qos: 0 });
  }
}
