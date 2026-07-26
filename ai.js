/**
 * ai.js — AI analysis of farm sensor data
 * Analyzes soil, temperature, humidity, weather and provides recommendations
 * Smart Farm Dashboard — YAT SmartFarm
 */

// ==================== AI STATE ====================
const AIState = {
  anomalies: [],
  lastAnalysis: null
};

// ==================== INITIALIZATION ====================

/**
 * Initialize AI analysis module
 */
function initAI() {
  if (App.debug) console.log('AI module initialized');
}

// ==================== MAIN ANALYSIS ====================

/**
 * Main AI update function — called after each status poll
 * @param {object} statusData - data from /api/status
 * @param {object} sensorData - data from /api/sensors
 * @param {object} weatherData - data from /api/weather
 */
function updateAI(statusData, sensorData, weatherData) {
  if (!statusData) return;

  // Run all analysis functions
  if (sensorData) {
    analyzeSoil(sensorData.soilPercent, sensorData.soilDry, sensorData.soilWet);
    analyzeTemp(sensorData.temperature);
    analyzeHumidity(sensorData.humidity);
  } else if (statusData) {
    analyzeSoil(statusData.soil, statusData.soilDry, statusData.soilWet);
    analyzeTemp(statusData.temperature);
    analyzeHumidity(statusData.humidity);
  }

  if (weatherData) {
    analyzeWeather(weatherData, statusData.temperature, statusData.humidity);
    recommendWatering(statusData.soil, statusData.temperature, statusData.humidity, weatherData.rainProbability);
  } else {
    recommendWatering(statusData.soil, statusData.temperature, statusData.humidity, 0);
  }

  detectAnomaly(statusData, sensorData);

  // Update AI status
  updateElement('ai-status', statusData.aiStatus || 'Active');

  AIState.lastAnalysis = Date.now();
}

// ==================== SOIL ANALYSIS ====================

/**
 * Analyze soil moisture condition
 * @param {number} soilPercent - soil moisture percentage
 * @param {boolean} soilDry - dry flag
 * @param {boolean} soilWet - wet flag
 */
function analyzeSoil(soilPercent, soilDry, soilWet) {
  const el = document.getElementById('ai-soil');
  if (!el) return;

  let icon, text, color;

  if (soilPercent < 30 || soilDry) {
    icon = 'fa-droplet-slash';
    text = 'แห้งมาก — ควรรดน้ำทันที';
    color = '#EF4444';
  } else if (soilPercent < 50) {
    icon = 'fa-droplet';
    text = 'ค่อนข้างแห้ง — ควรรดน้ำเร็วๆ นี้';
    color = '#F59E0B';
  } else if (soilPercent <= 70) {
    icon = 'fa-droplet';
    text = 'เหมาะสม — ความชื้นดินอยู่ในเกณฑ์ดี';
    color = '#22C55E';
  } else if (soilWet) {
    icon = 'fa-water';
    text = 'ชื้นเกินไป — งดรดน้ำชั่วคราว';
    color = '#3B82F6';
  } else {
    icon = 'fa-droplet';
    text = 'ชื้นมาก — งดรดน้ำ';
    color = '#3B82F6';
  }

  el.innerHTML = `
    <div class="ai-card-icon" style="color: ${color}">
      <i class="fas ${icon}"></i>
    </div>
    <div class="ai-card-text" style="color: ${color}">${text}</div>
    <div class="ai-card-value">${soilPercent || 0}%</div>
  `;
}

// ==================== TEMPERATURE ANALYSIS ====================

/**
 * Analyze temperature conditions
 * @param {number} temperature - temperature in Celsius
 */
function analyzeTemp(temperature) {
  const el = document.getElementById('ai-temp');
  if (!el) return;

  let icon, text, color;

  if (temperature < 15) {
    icon = 'fa-snowflake';
    text = 'เย็นเกินไป — พืชอาจชะงอกการเติบโต';
    color = '#3B82F6';
  } else if (temperature <= 30) {
    icon = 'fa-temperature-half';
    text = 'เหมาะสม — อุณหภูมิเหมาะสำหรับการเจริญเติบโต';
    color = '#22C55E';
  } else if (temperature <= 35) {
    icon = 'fa-temperature-high';
    text = 'ร้อน — ควรเพิ่มการรดน้ำและร่มเงา';
    color = '#F59E0B';
  } else {
    icon = 'fa-fire';
    text = 'ร้อนมาก — อันตรายต่อพืช รดน้ำทันที';
    color = '#EF4444';
  }

  el.innerHTML = `
    <div class="ai-card-icon" style="color: ${color}">
      <i class="fas ${icon}"></i>
    </div>
    <div class="ai-card-text" style="color: ${color}">${text}</div>
    <div class="ai-card-value">${(temperature || 0).toFixed(1)}°C</div>
  `;
}

// ==================== HUMIDITY ANALYSIS ====================

/**
 * Analyze air humidity conditions
 * @param {number} humidity - humidity percentage
 */
function analyzeHumidity(humidity) {
  const el = document.getElementById('ai-humidity');
  if (!el) return;

  let icon, text, color;

  if (humidity < 40) {
    icon = 'fa-wind';
    text = 'แห้ง — ควรพ่นหมอกเพิ่มความชื้น';
    color = '#F59E0B';
  } else if (humidity <= 70) {
    icon = 'fa-cloud';
    text = 'เหมาะสม — ความชื้นในอากาศอยู่ในเกณฑ์ดี';
    color = '#22C55E';
  } else {
    icon = 'fa-cloud-rain';
    text = 'ชื้นสูง — ควรระบายอากาศลดความชื้น';
    color = '#3B82F6';
  }

  el.innerHTML = `
    <div class="ai-card-icon" style="color: ${color}">
      <i class="fas ${icon}"></i>
    </div>
    <div class="ai-card-text" style="color: ${color}">${text}</div>
    <div class="ai-card-value">${(humidity || 0).toFixed(0)}%</div>
  `;
}

// ==================== WEATHER ANALYSIS ====================

/**
 * Analyze weather impact on irrigation
 * @param {object} weatherData - weather data from API
 * @param {number} temp - current temperature
 * @param {number} humidity - current humidity
 */
function analyzeWeather(weatherData, temp, humidity) {
  const el = document.getElementById('ai-weather');
  if (!el) return;

  let icon, text, color;
  const rainProb = weatherData.rainProbability || 0;
  const rain1h = weatherData.rain1h || 0;

  if (rainProb > 70) {
    icon = 'fa-cloud-showers-heavy';
    text = 'ฝนกำลังจะตก — งดรดน้ำเพื่อประหยัดน้ำ';
    color = '#3B82F6';
  } else if (rain1h > 5) {
    icon = 'fa-cloud-rain';
    text = 'ฝนตกแล้ว — ลดการรดน้ำ ใช้ความชื้นจากฝน';
    color = '#22C55E';
  } else if (rainProb > 40) {
    icon = 'fa-cloud';
    text = 'มีโอกาสฝนตก — ลดปริมาณน้ำรดลง 30%';
    color = '#F59E0B';
  } else if (temp > 32 && humidity < 40) {
    icon = 'fa-sun';
    text = 'ร้อนและแห้ง — รดน้ำเพิ่ม ระวังความเครียดของพืช';
    color = '#EF4444';
  } else {
    icon = 'fa-sun';
    text = 'สภาพอากาศปกติ — รดน้ำตามตารางปกติ';
    color = '#22C55E';
  }

  el.innerHTML = `
    <div class="ai-card-icon" style="color: ${color}">
      <i class="fas ${icon}"></i>
    </div>
    <div class="ai-card-text" style="color: ${color}">${text}</div>
    <div class="ai-card-value">${weatherData.description || '--'} | ${rainProb}%</div>
  `;
}

// ==================== WATERING RECOMMENDATION ====================

/**
 * Recommend optimal watering schedule based on all conditions
 * @param {number} soilPercent - soil moisture
 * @param {number} temperature - temperature
 * @param {number} humidity - humidity
 * @param {number} rainProbability - rain probability
 */
function recommendWatering(soilPercent, temperature, humidity, rainProbability) {
  const el = document.getElementById('ai-recommendation');
  if (!el) return;

  let time, duration, zone, reason, icon, color;

  // Skip if rain is likely
  if (rainProbability > 60) {
    time = '--:--';
    duration = '0 min';
    zone = '-';
    reason = 'ฝนกำลังจะตก — ไม่ต้องรดน้ำวันนี้';
    icon = 'fa-cloud-rain';
    color = '#3B82F6';
  }
  // Soil very dry — water immediately
  else if (soilPercent < 30) {
    time = 'ทันที';
    duration = '20-30 min';
    zone = 'ทุกโซน';
    reason = 'ความชื้นดินต่ำกว่า 30% — รดน้ำทันที';
    icon = 'fa-bolt';
    color = '#EF4444';
  }
  // Soil moderately dry — schedule for next watering window
  else if (soilPercent < 50) {
    const now = new Date();
    const hour = now.getHours();

    // Early morning (6:00-8:00) is optimal
    if (hour >= 5 && hour <= 9) {
      time = 'ทันที';
      reason = 'ช่วงเช้าเหมาะสม — รดน้ำได้เลย';
    } else if (hour < 5) {
      time = '06:00';
      reason = 'รอถึงเช้า (06:00) เพื่อรดน้ำในช่วงที่เหมาะสม';
    } else if (hour >= 17 && hour <= 19) {
      time = 'ทันที';
      reason = 'ช่วงเย็นเหมาะสม — รดน้ำได้เลย';
    } else {
      time = '17:00';
      reason = 'รอถึงเย็น (17:00) เพื่อรดน้ำในช่วงที่เหมาะสม';
    }

    duration = '10-15 min';
    zone = 'โซน 1-2';
    icon = 'fa-clock';
    color = '#F59E0B';
  }
  // Soil moisture adequate
  else if (soilPercent <= 70) {
    time = 'ไม่จำเป็น';
    duration = '0 min';
    zone = '-';
    reason = 'ความชื้นดินเหมาะสม — ไม่ต้องรดน้ำเพิ่ม';
    icon = 'fa-check-circle';
    color = '#22C55E';
  }
  // Soil too wet
  else {
    time = 'งดรดน้ำ';
    duration = '0 min';
    zone = '-';
    reason = 'ความชื้นดินสูงเกินไป — งดรดน้ำจนกว่าดินจะแห้งลง';
    icon = 'fa-ban';
    color = '#3B82F6';
  }

  el.innerHTML = `
    <div class="ai-rec-header">
      <div class="ai-rec-icon" style="color: ${color}">
        <i class="fas ${icon}"></i>
      </div>
      <div class="ai-rec-reason">${reason}</div>
    </div>
    <div class="ai-rec-details">
      <div class="ai-rec-item">
        <span class="ai-rec-label">เวลาที่แนะนำ</span>
        <span class="ai-rec-value">${time}</span>
      </div>
      <div class="ai-rec-item">
        <span class="ai-rec-label">ระยะเวลา</span>
        <span class="ai-rec-value">${duration}</span>
      </div>
      <div class="ai-rec-item">
        <span class="ai-rec-label">โซน</span>
        <span class="ai-rec-value">${zone}</span>
      </div>
    </div>
  `;
}

// ==================== ANOMALY DETECTION ====================

/**
 * Detect anomalies and abnormal conditions
 * @param {object} statusData - status from API
 * @param {object} sensorData - sensor data from API
 */
function detectAnomaly(statusData, sensorData) {
  const el = document.getElementById('ai-anomaly');
  if (!el) return;

  const anomalies = [];

  // DHT sensor error
  if (sensorData && sensorData.dhtError) {
    anomalies.push({ icon: 'fa-triangle-exclamation', text: 'DHT11 ไม่ทำงาน — ตรวจสอบสายเชื่อมต่อ', color: '#EF4444' });
  }

  // WiFi disconnected
  if (!statusData.wifi) {
    anomalies.push({ icon: 'fa-wifi', text: 'WiFi ขาดการเชื่อมต่อ', color: '#EF4444' });
  }

  // MQTT disconnected
  if (!statusData.mqtt) {
    anomalies.push({ icon: 'fa-satellite-dish', text: 'MQTT ขาดการเชื่อมต่อ', color: '#F59E0B' });
  }

  // RTC failure
  if (!statusData.rtc) {
    anomalies.push({ icon: 'fa-clock', text: 'RTC ไม่ทำงาน — เวลาอาจไม่ตรง', color: '#F59E0B' });
  }

  // Soil too dry + auto mode + pump OFF
  if (statusData.soil < 30 && statusData.mode === 'auto' && !statusData.pump) {
    anomalies.push({ icon: 'fa-droplet-slash', text: 'ความชื้นดินต่ำแต่ปั๊มป์ไม่ทำงาน — ตรวจสอบระบบอัตโนมัติ', color: '#EF4444' });
  }

  // Free heap too low
  if (statusData.freeHeap < 10000) {
    anomalies.push({ icon: 'fa-memory', text: 'หน่วยความจำเหลือน้อย (' + formatBytes(statusData.freeHeap) + ') — ควรรีบูต', color: '#F59E0B' });
  }

  // Update notification badge
  updateNotificationBadge(anomalies.length);

  // Render anomalies
  if (anomalies.length === 0) {
    el.innerHTML = `
      <div class="ai-anomaly-ok">
        <i class="fas fa-circle-check" style="color: #22C55E"></i>
        <span>ระบบทำงานปกติ — ไม่พบความผิดปกติ</span>
      </div>
    `;
  } else {
    let html = '';
    anomalies.forEach(a => {
      html += `
        <div class="ai-anomaly-item">
          <div class="ai-anomaly-icon" style="color: ${a.color}">
            <i class="fas ${a.icon}"></i>
          </div>
          <div class="ai-anomaly-text" style="color: ${a.color}">${a.text}</div>
        </div>
      `;
    });
    el.innerHTML = html;
  }

  AIState.anomalies = anomalies;
}
