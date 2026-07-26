/**
 * dashboard.js — Real-time dashboard data fetching and control
 * Polls API every 1 second, updates all UI elements
 * Smart Farm Dashboard — YAT SmartFarm
 */

// ==================== POLLING CONFIG ====================
const POLL_INTERVALS = {
  status: 1000,    // 1 second
  sensors: 1000,   // 1 second
  timer: 1000,     // 1 second
  weather: 30000,  // 30 seconds
  logs: 10000,     // 10 seconds
  system: 30000    // 30 seconds
};

// ==================== DATA CACHE ====================
let lastStatus = null;
let lastSensors = null;
let lastWeather = null;

// ==================== INITIALIZATION ====================

/**
 * Initialize dashboard: start polling loops and attach control listeners
 */
function initDashboard() {
  // Start polling loops
  pollStatus();
  App.polling.statusInterval = setInterval(pollStatus, POLL_INTERVALS.status);

  pollSensors();
  App.polling.sensorsInterval = setInterval(pollSensors, POLL_INTERVALS.sensors);

  pollTimer();
  App.polling.timerInterval = setInterval(pollTimer, POLL_INTERVALS.timer);

  pollWeather();
  App.polling.weatherInterval = setInterval(pollWeather, POLL_INTERVALS.weather);

  pollLogs();
  App.polling.logsInterval = setInterval(pollLogs, POLL_INTERVALS.logs);

  pollSystem();
  App.polling.systemInterval = setInterval(pollSystem, POLL_INTERVALS.system);

  // Attach event listeners
  attachControlListeners();
  attachSettingsListeners();
  attachOTAUpload();
}

// ==================== STATUS POLLING ====================

/**
 * Poll /api/status — updates all dashboard stat cards every 1 second
 */
async function pollStatus() {
  const data = await fetchJSON('/api/status');
  if (!data) {
    updateOnlineStatus(false);
    return;
  }

  lastStatus = data;
  updateOnlineStatus(true);

  // Stat cards
  updateElement('stat-temp', (data.temperature || 0).toFixed(1) + '\u00B0C');
  updateElement('stat-humidity', (data.humidity || 0).toFixed(0) + '%');
  updateElement('stat-soil', (data.soil || 0) + '%');
  updateElement('stat-heap', formatBytes(data.freeHeap || 0));
  updateElement('stat-uptime', formatUptime(data.uptime || 0));
  updateElement('stat-mode', data.mode === 'auto' ? 'Auto' : 'Manual');
  updateElement('stat-esp', (data.device || '--') + ' v' + (data.firmware || '--'));

  // Relay status
  updateRelayStatus('pump', data.pump);
  updateRelayStatus('zone1', data.zone1);
  updateRelayStatus('zone2', data.zone2);
  updateRelayStatus('light', data.light);

  // System status
  updateStatusCard('stat-wifi', data.wifi, 'Online', 'Offline');
  updateStatusCard('stat-mqtt', data.mqtt, 'Connected', 'Disconnected');
  updateStatusCard('stat-rtc', data.rtc, 'OK', 'Fail');

  // Footer
  updateElement('footer-esp-status', data.wifi ? 'ESP8266: Online' : 'ESP8266: Offline');
  updateElement('footer-mqtt-status', data.mqtt ? 'MQTT: Connected' : 'MQTT: Disconnected');

  // Sync toggles
  syncToggle('pump-toggle', data.pump);
  syncToggle('zone1-toggle', data.zone1);
  syncToggle('zone2-toggle', data.zone2);
  syncToggle('light-toggle', data.light);
  syncToggle('settings-auto', data.mode === 'auto');
  updateModeSelector(data.mode);
  updateWateringPhase(data.wateringPhase, data.wateringZone);

  // Update charts
  if (typeof updateCharts === 'function') updateCharts(data);

  // Update AI
  if (typeof updateAI === 'function') updateAI(data, lastSensors, lastWeather);
}

// ==================== SENSORS POLLING ====================

/**
 * Poll /api/sensors — updates sensor page elements
 */
async function pollSensors() {
  const data = await fetchJSON('/api/sensors');
  if (!data) return;
  lastSensors = data;

  updateElement('sensor-temp', (data.temperature || 0).toFixed(1) + '\u00B0C');
  updateElement('sensor-humidity', (data.humidity || 0).toFixed(0) + '%');
  updateElement('sensor-soil', (data.soilPercent || 0) + '%');
  updateElement('sensor-soil-raw', data.soilMoisture || 0);
  updateElement('sensor-dht-error', data.dhtError ? 'Error!' : 'OK');
  updateStatusCard('sensor-soil-dry', data.soilDry, 'DRY', 'Normal');
  updateStatusCard('sensor-soil-wet', data.soilWet, 'WET', 'Normal');
}

// ==================== WEATHER POLLING ====================

/**
 * Poll /api/weather — updates weather page
 */
async function pollWeather() {
  const data = await fetchJSON('/api/weather');
  if (!data) return;
  lastWeather = data;

  updateElement('weather-temp', (data.temperature || 0).toFixed(1) + '\u00B0C');
  updateElement('weather-desc', data.description || '--');
  updateElement('weather-humidity', (data.humidity || 0) + '%');
  updateElement('weather-pressure', (data.pressure || 0) + ' hPa');
  updateElement('weather-wind', (data.windSpeed || 0) + ' m/s');
  updateElement('weather-rain', (data.rain1h || 0) + ' mm');
  updateElement('weather-rain-prob', (data.rainProbability || 0) + '%');
  updateElement('weather-dht-temp', (data.dhtTemp || 0).toFixed(1) + '\u00B0C');
  updateElement('weather-dht-humidity', (data.dhtHumidity || 0).toFixed(0) + '%');
  if (data.lastUpdated) updateElement('weather-updated', formatDateTime(new Date(data.lastUpdated).toISOString()));
}

// ==================== TIMER POLLING ====================

/**
 * Poll /api/timer — updates timer display
 */
async function pollTimer() {
  const data = await fetchJSON('/api/timer');
  if (!data) return;
  const display = document.getElementById('timer-display');
  if (data.running) {
    updateElement('timer-display', data.remaining_minutes + ' min remaining');
    if (display) display.classList.add('active');
  } else {
    updateElement('timer-display', 'Not running');
    if (display) display.classList.remove('active');
  }
}

// ==================== LOGS POLLING ====================

/**
 * Poll /api/logs — updates logs table (every 10s)
 */
async function pollLogs() {
  const data = await fetchJSON('/api/logs');
  if (!data || !Array.isArray(data)) return;
  const tbody = document.getElementById('logs-table-body');
  if (!tbody) return;
  tbody.innerHTML = '';
  data.slice(-50).reverse().forEach(log => {
    const row = document.createElement('tr');
    row.innerHTML = '<td>' + formatDateTime(log.timestamp) + '</td><td>' + log.message + '</td>';
    tbody.appendChild(row);
  });
}

// ==================== SYSTEM POLLING ====================

/**
 * Poll /api/system and /api/ota/info
 */
async function pollSystem() {
  const sysData = await fetchJSON('/api/system');
  const otaData = await fetchJSON('/api/ota/info');
  if (sysData) updateElement('system-info', JSON.stringify(sysData, null, 2));
  if (otaData) {
    updateElement('ota-info', JSON.stringify(otaData, null, 2));
    updateElement('footer-version', 'v' + (otaData.firmware || '--'));
  }
}

// ==================== CONTROL FUNCTIONS ====================

function attachControlListeners() {
  const pumpToggle = document.getElementById('pump-toggle');
  if (pumpToggle) pumpToggle.addEventListener('change', () => togglePump(pumpToggle.checked));
  const z1 = document.getElementById('zone1-toggle');
  if (z1) z1.addEventListener('change', () => toggleZone(1, z1.checked));
  const z2 = document.getElementById('zone2-toggle');
  if (z2) z2.addEventListener('change', () => toggleZone(2, z2.checked));
  const lightToggle = document.getElementById('light-toggle');
  if (lightToggle) lightToggle.addEventListener('change', () => toggleLight(lightToggle.checked));
  const estop = document.getElementById('emergency-stop');
  if (estop) estop.addEventListener('click', () => { if (confirm('Emergency Stop ทุกระบบ?')) doEmergencyStop(); });
  const modeAuto = document.getElementById('mode-auto');
  if (modeAuto) modeAuto.addEventListener('click', () => setMode(true));
  const modeManual = document.getElementById('mode-manual');
  if (modeManual) modeManual.addEventListener('click', () => setMode(false));
  const tStart = document.getElementById('timer-start');
  if (tStart) tStart.addEventListener('click', startTimer);
  const tStop = document.getElementById('timer-stop');
  if (tStop) tStop.addEventListener('click', stopTimer);
}

async function togglePump(state) {
  const res = await postJSON('/api/pump', { state });
  if (res.error) { showToast('error', 'Pump', res.error); syncToggle('pump-toggle', !state); }
  else showToast('success', 'Pump', state ? 'Pump ON' : 'Pump OFF');
}

async function toggleZone(zone, state) {
  const res = await postJSON('/api/zone', { zone, state });
  if (res.error) { showToast('error', 'Zone ' + zone, res.error); syncToggle('zone' + zone + '-toggle', !state); }
  else showToast('success', 'Zone ' + zone, state ? 'ON' : 'OFF');
}

async function toggleLight(state) {
  const res = await postJSON('/api/light', { state });
  if (res.error) { showToast('error', 'Light', res.error); syncToggle('light-toggle', !state); }
  else showToast('success', 'Light', state ? 'ON' : 'OFF');
}

async function doEmergencyStop() {
  const res = await postJSON('/api/stop', {});
  if (res.error) showToast('error', 'E-Stop', res.error);
  else { showToast('warning', 'E-Stop', 'All systems stopped'); syncToggle('pump-toggle', false); syncToggle('zone1-toggle', false); syncToggle('zone2-toggle', false); syncToggle('light-toggle', false); }
}

async function setMode(auto) {
  const res = await postJSON('/api/settings', { auto });
  if (res.error) showToast('error', 'Mode', res.error);
  else { showToast('info', 'Mode', auto ? 'Auto' : 'Manual'); updateModeSelector(auto ? 'auto' : 'manual'); }
}

async function startTimer() {
  const dur = parseInt(document.getElementById('timer-duration')?.value || 0);
  const zone = parseInt(document.getElementById('timer-zone')?.value || 0);
  if (!dur || dur < 1 || dur > 120) { showToast('warning', 'Timer', '1-120 min'); return; }
  const res = await postJSON('/api/timer', { action: 'start', duration: dur, zone });
  if (res.error) showToast('error', 'Timer', res.error);
  else showToast('success', 'Timer', dur + ' min started');
}

async function stopTimer() {
  const res = await postJSON('/api/timer', { action: 'stop' });
  if (res.error) showToast('error', 'Timer', res.error);
  else showToast('info', 'Timer', 'Stopped');
}

// ==================== SETTINGS ====================

function attachSettingsListeners() {
  const saveBtn = document.getElementById('btn-save-settings');
  if (saveBtn) saveBtn.addEventListener('click', saveSettingsData);
  const reboot = document.getElementById('btn-reboot');
  if (reboot) reboot.addEventListener('click', () => { if (confirm('Reboot ESP8266?')) doReboot(); });
  const resetWifi = document.getElementById('btn-reset-wifi');
  if (resetWifi) resetWifi.addEventListener('click', () => { if (confirm('Reset WiFi?')) doResetWifi(); });
  const factoryReset = document.getElementById('btn-factory-reset');
  if (factoryReset) factoryReset.addEventListener('click', () => { if (confirm('Factory Reset? All settings will be lost.')) doResetWifi(); });
}

async function saveSettingsData() {
  const auto = document.getElementById('settings-auto')?.checked || false;
  const soilThreshold = parseInt(document.getElementById('settings-soil-threshold')?.value || 35);
  const wateringDuration = parseInt(document.getElementById('settings-watering-duration')?.value || 10);
  const res = await postJSON('/api/settings', { auto, soilThreshold, wateringDuration });
  if (res.error) showToast('error', 'Settings', res.error);
  else showToast('success', 'Settings', 'Saved');
}

async function doReboot() {
  showToast('info', 'Reboot', 'Rebooting...');
  await postJSON('/api/reboot', {});
  showLoading();
  setTimeout(() => window.location.reload(), 10000);
}

async function doResetWifi() {
  showToast('warning', 'WiFi', 'Resetting...');
  await postJSON('/api/resetwifi', {});
  showLoading();
  setTimeout(() => window.location.reload(), 10000);
}

// ==================== OTA UPLOAD ====================

function attachOTAUpload() {
  const form = document.getElementById('ota-upload-form');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fileInput = document.getElementById('ota-file-input');
    if (!fileInput || !fileInput.files[0]) { showToast('warning', 'OTA', 'No file selected'); return; }
    showToast('info', 'OTA', 'Uploading...');
    const formData = new FormData();
    formData.append('firmware', fileInput.files[0]);
    try {
      const res = await fetch('/api/update', { method: 'POST', body: formData });
      const result = await res.json();
      if (result.error) showToast('error', 'OTA', result.error);
      else { showToast('success', 'OTA', 'Rebooting...'); showLoading(); setTimeout(() => window.location.reload(), 10000); }
    } catch (err) { showToast('error', 'OTA', err.message); }
  });
}

// ==================== UI HELPERS ====================

function updateElement(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function updateOnlineStatus(online) {
  const dot = document.getElementById('online-dot');
  const text = document.getElementById('online-text');
  if (dot) { dot.style.background = online ? '#22C55E' : '#EF4444'; dot.style.boxShadow = online ? '0 0 8px #22C55E' : '0 0 8px #EF4444'; }
  if (text) text.textContent = online ? 'Online' : 'Offline';
}

function updateRelayStatus(name, state) {
  const el = document.getElementById('stat-' + name);
  if (el) { el.textContent = state ? 'ON' : 'OFF'; el.style.color = state ? '#22C55E' : '#64748B'; }
  const led = document.getElementById(name + '-led');
  if (led) led.classList.toggle('active', state);
}

function updateStatusCard(id, ok, okText, failText) {
  const el = document.getElementById(id);
  if (el) { el.textContent = ok ? okText : failText; el.style.color = ok ? '#22C55E' : '#EF4444'; }
}

function syncToggle(id, state) {
  const toggle = document.getElementById(id);
  if (!toggle) return;
  if (toggle.checked !== state) { toggle.checked = state; const label = toggle.closest('.toggle-switch'); if (label) label.classList.toggle('on', state); }
}

function updateModeSelector(mode) {
  const auto = document.getElementById('mode-auto');
  const manual = document.getElementById('mode-manual');
  if (auto) auto.classList.toggle('active', mode === 'auto');
  if (manual) manual.classList.toggle('active', mode === 'manual');
}

function updateWateringPhase(phase, zone) {
  const el = document.getElementById('watering-phase');
  if (!el) return;
  const phases = ['Idle', 'Opening Valve', 'Starting Pump', 'Watering', 'Stopping Pump', 'Closing Valve'];
  el.textContent = phases[phase] || 'Unknown';
  el.style.color = phase === 0 ? '#64748B' : '#22C55E';
}

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
}
