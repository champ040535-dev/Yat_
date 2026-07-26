/* 
 * app.js
 * Core Navigation, State Management, and API Communication
 */

// Global state container
window.globalState = {
  pump: false,
  zone1: false,
  zone2: false,
  zone3: false, // UI placeholder for extension
  light: false,
  temperature: 28.5,
  humidity: 65.2,
  soil: 45.0,
  soilRaw: 512,
  soilDry: 800,
  soilWet: 300,
  mode: "manual", // "manual" or "auto"
  time: "12:00:00",
  device: "ESP8266-SmartFarm",
  firmware: "v2.4.1",
  wifi: "YAT_Farm_IoT",
  mqtt: "connected",
  rtc: "OK",
  freeHeap: 28440,
  uptime: 86400,
  wateringPhase: "idle",
  wateringZone: 0,
  aiStatus: "optimal", // "optimal", "watering_recommended", "extreme_heat", "rain_incoming"
  
  soilMoisture: 45.0,
  soilPercent: 45,
  dhtError: false,
  
  timerRunning: false,
  timerRemaining: 0,
  
  logs: [
    { timestamp: "2026-07-26 11:45:12", message: "ระบบเริ่มทำงานปกติ (System Initialized Successfully)" },
    { timestamp: "2026-07-26 11:50:00", message: "MQTT เชื่อมต่อแล้ว (MQTT Broker connected to broker.emqx.io)" },
    { timestamp: "2026-07-26 11:55:04", message: "วิเคราะห์สภาพดิน: ความชื้นปกติ 45%" }
  ],
  
  weather: {
    temperature: 31.0,
    humidity: 62.0,
    pressure: 1011,
    windSpeed: 4.5,
    rain1h: 0.0,
    rainProbability: 25,
    description: "มีเมฆบางส่วน (scattered clouds)",
    lastUpdated: "2026-07-26 12:00:00",
    dhtTemp: 28.5,
    dhtHumidity: 65.2
  },
  
  schedules: [
    { id: 1, time: "06:00", zone: 1, duration: 15, days: "Daily", active: true },
    { id: 2, time: "17:30", zone: 2, duration: 10, days: "Mon, Wed, Fri", active: false }
  ],
  
  settings: {
    auto: false,
    soilThreshold: 40,
    wateringDuration: 10,
    ssid: "YAT_Farm_IoT",
    mqttServer: "broker.emqx.io",
    mqttPort: 1883,
    mqttUser: "yat_farm",
    telegramBotToken: "627419234:AAEgHJKl1234...",
    telegramChatId: "987654321",
    weatherApiKey: "f9d8s7f9d8s7f9d8...",
    weatherLocation: "Bangkok, TH"
  },
  
  currentUser: {
    username: "YAT Admin",
    email: "admin@yatsmartfarm.com",
    role: "Administrator",
    permissions: "Full Access"
  },
  
  isOnline: true,
  isMockMode: false
};

// Event emitter helper for cross-module updates
window.appEvents = {
  events: {},
  on(event, callback) {
    if (!this.events[event]) this.events[event] = [];
    this.events[event].push(callback);
  },
  emit(event, data) {
    if (this.events[event]) {
      this.events[event].forEach(cb => cb(data));
    }
  }
};

// Initialize Toast Utility
function showToast(title, message, type = 'success', duration = 5000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `custom-toast ${type}`;
  
  let iconClass = 'fa-circle-check';
  if (type === 'info') iconClass = 'fa-circle-info';
  if (type === 'warning') iconClass = 'fa-triangle-exclamation';
  if (type === 'danger') iconClass = 'fa-circle-exclamation';
  
  toast.innerHTML = `
    <i class="fa-solid ${iconClass} toast-icon" style="color: var(--${type === 'success' ? 'primary' : type})"></i>
    <div class="toast-content">
      <div class="toast-title">${title}</div>
      <div class="toast-msg">${message}</div>
    </div>
    <button class="toast-close" onclick="this.parentElement.remove()"><i class="fa-solid fa-xmark"></i></button>
  `;
  
  container.appendChild(toast);
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(50px)';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}
window.showToast = showToast;

// Loading Spinner Helpers
function showLoading() {
  document.getElementById('loading-overlay').classList.remove('hidden');
}
function hideLoading() {
  document.getElementById('loading-overlay').classList.add('hidden');
}
window.showLoading = showLoading;
window.hideLoading = hideLoading;

// Core API Communication
const API = {
  async fetchWithTimeout(url, options = {}, timeout = 3000) {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(id);
      return response;
    } catch (e) {
      clearTimeout(id);
      throw e;
    }
  },

  async get(endpoint) {
    try {
      const res = await this.fetchWithTimeout(endpoint);
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      window.globalState.isOnline = true;
      if (window.globalState.isMockMode) {
        window.globalState.isMockMode = false;
        showToast('ESP8266 Online', 'เชื่อมต่อกับอุปกรณ์จริงเรียบร้อยแล้ว', 'success');
      }
      return await res.json();
    } catch (err) {
      if (!window.globalState.isMockMode) {
        window.globalState.isMockMode = true;
        window.globalState.isOnline = true; // Still active but in simulation mode
        showToast('Demo Mode', 'ไม่พบการเชื่อมต่ออุปกรณ์จริง เข้าสู่โหมดจำลอง (Simulated Mode)', 'warning');
      }
      return this.getMockData(endpoint);
    }
  },

  async post(endpoint, data = {}) {
    try {
      const res = await this.fetchWithTimeout(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
      return await res.json();
    } catch (err) {
      if (window.globalState.isMockMode) {
        // Handle post request locally in simulation mode
        this.simulatePostAction(endpoint, data);
        return { success: true, message: "Simulation success" };
      }
      throw err;
    }
  },

  getMockData(endpoint) {
    const state = window.globalState;
    if (endpoint === '/api/status') {
      // Slightly fluctuate sensors for realism
      state.temperature += (Math.random() - 0.5) * 0.1;
      state.humidity += (Math.random() - 0.5) * 0.2;
      state.soil += (Math.random() - 0.5) * 0.1;
      state.soil = Math.max(10, Math.min(100, state.soil));
      state.soilRaw = Math.round(state.soilDry - (state.soil * (state.soilDry - state.soilWet) / 100));
      return {
        pump: state.pump, zone1: state.zone1, zone2: state.zone2, light: state.light,
        temperature: state.temperature, humidity: state.humidity, soil: state.soil,
        soilRaw: state.soilRaw, soilDry: state.soilDry, soilWet: state.soilWet,
        mode: state.mode, time: new Date().toLocaleTimeString(), device: state.device,
        firmware: state.firmware, wifi: state.wifi, mqtt: state.mqtt, rtc: state.rtc,
        freeHeap: state.freeHeap, uptime: state.uptime++, wateringPhase: state.wateringPhase,
        wateringZone: state.wateringZone, aiStatus: state.aiStatus
      };
    }
    if (endpoint === '/api/sensors') {
      return {
        soilMoisture: state.soil, soilPercent: Math.round(state.soil),
        soilDry: state.soilDry, soilWet: state.soilWet,
        temperature: state.temperature, humidity: state.humidity, dhtError: state.dhtError
      };
    }
    if (endpoint === '/api/relays') {
      return { pump: state.pump, zone1: state.zone1, zone2: state.zone2, light: state.light };
    }
    if (endpoint === '/api/timer') {
      return { running: state.timerRunning, remaining_minutes: state.timerRemaining };
    }
    if (endpoint === '/api/logs') {
      return state.logs;
    }
    if (endpoint === '/api/weather') {
      state.weather.dhtTemp = state.temperature;
      state.weather.dhtHumidity = state.humidity;
      return state.weather;
    }
    if (endpoint === '/api/system') {
      return {
        device: state.device, firmware: state.firmware, freeHeap: state.freeHeap,
        uptime: state.uptime, wifiSSID: state.wifi, mqttStatus: state.mqtt,
        rtcStatus: state.rtc, flashSize: 4194304
      };
    }
    if (endpoint === '/api/ota/info') {
      return {
        firmware: state.device, version: state.firmware,
        freeSketchSpace: 1204000, sketchSize: 612000,
        flashSize: 4194304, chipId: 1234567, device: state.device
      };
    }
    return {};
  },

  simulatePostAction(endpoint, data) {
    const state = window.globalState;
    const now = new Date().toLocaleTimeString();
    
    if (endpoint === '/api/pump') {
      state.pump = data.state;
      state.logs.unshift({ timestamp: `2026-07-26 ${now}`, message: `ปั๊มน้ำหลักถูก ${state.pump ? 'เปิด (ON)' : 'ปิด (OFF)'} ผ่านหน้าปัดควบคุม` });
      showToast(state.pump ? 'Pump Started' : 'Pump Stopped', `ปั๊มน้ำหลักถูก ${state.pump ? 'เปิด' : 'ปิด'} เรียบร้อยแล้ว`, state.pump ? 'success' : 'warning');
    }
    else if (endpoint === '/api/zone') {
      const zNum = data.zone;
      const zState = data.state;
      if (zNum === 1) state.zone1 = zState;
      if (zNum === 2) state.zone2 = zState;
      if (zNum === 3) state.zone3 = zState;
      state.logs.unshift({ timestamp: `2026-07-26 ${now}`, message: `วาล์วโซน ${zNum} ถูก ${zState ? 'เปิด (ON)' : 'ปิด (OFF)'}` });
      showToast(`Zone ${zNum} Updated`, `โซน ${zNum} ถูก ${zState ? 'เปิด' : 'ปิด'} เรียบร้อยแล้ว`, zState ? 'success' : 'warning');
    }
    else if (endpoint === '/api/light') {
      state.light = data.state;
      state.logs.unshift({ timestamp: `2026-07-26 ${now}`, message: `ระบบแสงสว่างถูก ${state.light ? 'เปิด (ON)' : 'ปิด (OFF)'}` });
      showToast('Light Control', `ระบบแสงสว่างถูก ${state.light ? 'เปิด' : 'ปิด'}`, state.light ? 'success' : 'warning');
    }
    else if (endpoint === '/api/stop') {
      state.pump = false;
      state.zone1 = false;
      state.zone2 = false;
      state.zone3 = false;
      state.timerRunning = false;
      state.timerRemaining = 0;
      state.wateringPhase = "idle";
      state.wateringZone = 0;
      state.logs.unshift({ timestamp: `2026-07-26 ${now}`, message: "⚠️ เปิดใช้งานการหยุดฉุกเฉิน! ปิดอุปกรณ์ทั้งหมดแล้ว" });
      showToast('Emergency STOP', 'ปิดการทำงานของระบบและปั๊มทั้งหมดทันที!', 'danger');
    }
    else if (endpoint === '/api/timer') {
      if (data.action === "start") {
        state.timerRunning = true;
        state.timerRemaining = data.duration;
        state.wateringZone = data.zone;
        state.logs.unshift({ timestamp: `2026-07-26 ${now}`, message: `เริ่มตั้งเวลาให้น้ำ โซน ${data.zone} เป็นเวลา ${data.duration} นาที` });
        showToast('Timer Started', `เริ่มตั้งเวลาให้น้ำ โซน ${data.zone} เป็นเวลา ${data.duration} นาที`, 'info');
      } else {
        state.timerRunning = false;
        state.timerRemaining = 0;
        state.logs.unshift({ timestamp: `2026-07-26 ${now}`, message: "ยกเลิกการตั้งเวลาให้น้ำ" });
        showToast('Timer Stopped', 'ยกเลิกการนับเวลาเรียบร้อยแล้ว', 'warning');
      }
    }
    else if (endpoint === '/api/settings') {
      if (data.auto !== undefined) {
        state.mode = data.auto ? "auto" : "manual";
        state.settings.auto = data.auto;
      }
      if (data.soilThreshold !== undefined) state.settings.soilThreshold = data.soilThreshold;
      if (data.wateringDuration !== undefined) state.settings.wateringDuration = data.wateringDuration;
      
      state.logs.unshift({ timestamp: `2026-07-26 ${now}`, message: `บันทึกการตั้งค่าใหม่: โหมด Auto=${state.settings.auto}, เกณฑ์ความชื้น=${state.settings.soilThreshold}%` });
      showToast('Settings Saved', 'บันทึกการตั้งค่าระบบเรียบร้อยแล้ว', 'success');
    }
    else if (endpoint === '/api/reboot') {
      showToast('Device Reboot', 'กำลังส่งคำสั่งรีบูทไปยัง ESP8266...', 'warning');
      state.logs.unshift({ timestamp: `2026-07-26 ${now}`, message: "🔄 คำสั่งระบบ: สั่งรีบูทอุปกรณ์ ESP8266..." });
    }
    else if (endpoint === '/api/resetwifi') {
      showToast('WiFi Resetting', 'รีเซ็ตข้อมูล WiFi บนอุปกรณ์และเข้าสู่ AP Mode', 'danger');
      state.logs.unshift({ timestamp: `2026-07-26 ${now}`, message: "⚠️ คำสั่งระบบ: ล้างค่า WiFi และกำลังเข้าสู่โหมดตั้งค่า SmartConfig / AP Mode" });
    }
    
    window.appEvents.emit('stateUpdated', state);
  }
};
window.API = API;

// Routing logic for SPA
function handleNavigation() {
  const hash = window.location.hash || '#dashboard';
  const targetPageId = `page-${hash.replace('#', '')}`;
  const sections = document.querySelectorAll('.page-section');
  const navLinks = document.querySelectorAll('.sidebar-nav .nav-link');
  
  let targetExists = false;
  
  sections.forEach(sec => {
    if (sec.id === targetPageId) {
      sec.classList.add('active');
      targetExists = true;
    } else {
      sec.classList.remove('active');
    }
  });

  if (!targetExists) {
    // Fallback to dashboard
    document.getElementById('page-dashboard').classList.add('active');
    window.location.hash = '#dashboard';
  }

  // Update active state in sidebar links
  navLinks.forEach(link => {
    const pageAttr = link.getAttribute('data-page');
    if (`#${pageAttr}` === hash) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Emit event to trigger page-specific setup (like chart rendering)
  window.appEvents.emit('routeChanged', hash);
  
  // Auto close mobile sidebar on nav
  document.getElementById('sidebar').classList.remove('show-mobile');
}

// Polling & sync task
async function updateStateSync() {
  try {
    const status = await API.get('/api/status');
    const sensors = await API.get('/api/sensors');
    const timer = await API.get('/api/timer');
    const weather = await API.get('/api/weather');
    
    // Merge into globalState
    Object.assign(window.globalState, status, sensors, {
      timerRunning: timer.running,
      timerRemaining: timer.remaining_minutes,
      weather: weather
    });
    
    // Simulate active timer count down
    if (window.globalState.isMockMode && window.globalState.timerRunning) {
      if (Math.random() > 0.7) { // decrement slowly for simulation
        window.globalState.timerRemaining = Math.max(0, window.globalState.timerRemaining - 1);
        if (window.globalState.timerRemaining === 0) {
          window.globalState.timerRunning = false;
          window.globalState.pump = false;
          window.globalState.zone1 = false;
          window.globalState.zone2 = false;
          window.globalState.zone3 = false;
          window.globalState.logs.unshift({ 
            timestamp: `2026-07-26 ${new Date().toLocaleTimeString()}`, 
            message: `สิ้นสุดระยะเวลาตั้งเวลาให้น้ำ (Timer Finished) ปิดการทำงานทุกโซน` 
          });
          showToast('Timer Completed', 'สิ้นสุดระยะเวลาให้น้ำแล้ว ปิดการทำงานปั๊มทั้งหมด', 'success');
        }
      }
    }

    // Emit event that state is refreshed
    window.appEvents.emit('stateUpdated', window.globalState);
  } catch (e) {
    console.error('Error during state sync', e);
  }
}

// App Initialization
document.addEventListener('DOMContentLoaded', () => {
  // Setup SPA navigation
  window.addEventListener('hashchange', handleNavigation);
  handleNavigation();

  // Sidebar collapsible trigger
  const toggleBtn = document.getElementById('sidebar-toggle-btn');
  const sidebar = document.getElementById('sidebar');
  if (toggleBtn && sidebar) {
    toggleBtn.addEventListener('click', () => {
      sidebar.classList.toggle('collapsed');
      const icon = toggleBtn.querySelector('i');
      if (sidebar.classList.contains('collapsed')) {
        icon.className = 'fa-solid fa-indent';
      } else {
        icon.className = 'fa-solid fa-outdent';
      }
    });
  }

  // Mobile sidebar trigger in navbar
  const mobileToggle = document.getElementById('mobile-sidebar-toggle');
  if (mobileToggle) {
    mobileToggle.addEventListener('click', () => {
      sidebar.classList.add('show-mobile');
    });
  }

  // Theme toggle
  const themeToggle = document.getElementById('theme-toggle');
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      document.body.classList.toggle('light-mode');
      const isLight = document.body.classList.contains('light-mode');
      themeToggle.innerHTML = isLight ? '<i class="fa-solid fa-moon"></i>' : '<i class="fa-solid fa-sun"></i>';
      showToast('Theme Changed', `เปลี่ยนเป็นโหมด ${isLight ? 'กลางวัน (Light Mode)' : 'กลางคืน (Dark Mode)'} เรียบร้อยแล้ว`, 'info');
      window.appEvents.emit('themeChanged', isLight);
    });
  }

  // Profile logout trigger
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', (e) => {
      e.preventDefault();
      showToast('Logout', 'ออกจากระบบเรียบร้อยแล้ว', 'info');
      // Just simulate a log out / login reload
      showLoading();
      setTimeout(() => {
        hideLoading();
        showToast('Sign In', 'กรุณาเข้าสู่ระบบอีกครั้งเพื่อดำเนินการต่อ', 'warning');
      }, 1000);
    });
  }

  // Initial Poll and start interval
  updateStateSync();
  setInterval(updateStateSync, 3000);
  
  // Hide loading overlay after 800ms
  setTimeout(hideLoading, 800);
});
