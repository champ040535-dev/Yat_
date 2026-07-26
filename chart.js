/* 
 * chart.js
 * Visualizing ESP8266 dynamic sensor history using Chart.js 4.x
 */

(function() {
  let charts = {};

  // Mock historical data generator
  function generateTimeSeriesData(points = 24, min = 20, max = 35) {
    let arr = [];
    for (let i = 0; i < points; i++) {
      arr.push(parseFloat((Math.random() * (max - min) + min).toFixed(1)));
    }
    return arr;
  }

  function getLabels24h() {
    let labels = [];
    const now = new Date();
    for (let i = 23; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 60 * 60 * 1000);
      labels.push(`${d.getHours().toString().padStart(2, '0')}:00`);
    }
    return labels;
  }

  function getDaysLabels() {
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  }

  // Base options builder for consistent appearance
  function getChartOptions(title, isLight) {
    const textColor = isLight ? '#0f172a' : '#94a3b8';
    const gridColor = isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(255, 255, 255, 0.05)';
    
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: 'top',
          labels: {
            color: textColor,
            font: { family: 'Poppins', size: 11, weight: '500' }
          }
        },
        title: {
          display: false
        }
      },
      scales: {
        x: {
          grid: { color: gridColor },
          ticks: { color: textColor, font: { family: 'Poppins', size: 10 } }
        },
        y: {
          grid: { color: gridColor },
          ticks: { color: textColor, font: { family: 'Poppins', size: 10 } }
        }
      }
    };
  }

  // Create Chart instances
  function initCharts(isLight = false) {
    const labels24 = getLabels24h();
    const days = getDaysLabels();

    // Chart 1: Temp Chart
    const ctxTemp = document.getElementById('chart-temp');
    if (ctxTemp) {
      if (charts.temp) charts.temp.destroy();
      charts.temp = new Chart(ctxTemp, {
        type: 'line',
        data: {
          labels: labels24,
          datasets: [{
            label: 'Temperature (°C)',
            data: generateTimeSeriesData(24, 25, 33),
            borderColor: '#3b82f6',
            backgroundColor: 'rgba(59, 130, 246, 0.1)',
            fill: true,
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 2
          }]
        },
        options: getChartOptions('Temperature 24h', isLight)
      });
    }

    // Chart 2: Humidity Chart
    const ctxHum = document.getElementById('chart-humidity');
    if (ctxHum) {
      if (charts.hum) charts.hum.destroy();
      charts.hum = new Chart(ctxHum, {
        type: 'line',
        data: {
          labels: labels24,
          datasets: [{
            label: 'Humidity (%)',
            data: generateTimeSeriesData(24, 50, 85),
            borderColor: '#06b6d4',
            backgroundColor: 'rgba(6, 182, 212, 0.1)',
            fill: true,
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 2
          }]
        },
        options: getChartOptions('Humidity 24h', isLight)
      });
    }

    // Chart 3: Soil Moisture Chart
    const ctxSoil = document.getElementById('chart-soil');
    if (ctxSoil) {
      if (charts.soil) charts.soil.destroy();
      charts.soil = new Chart(ctxSoil, {
        type: 'line',
        data: {
          labels: labels24,
          datasets: [{
            label: 'Soil Moisture (%)',
            data: generateTimeSeriesData(24, 35, 70),
            borderColor: '#22c55e',
            backgroundColor: 'rgba(34, 197, 94, 0.1)',
            fill: true,
            tension: 0.4,
            borderWidth: 2,
            pointRadius: 2
          }]
        },
        options: getChartOptions('Soil Moisture 24h', isLight)
      });
    }

    // Chart 4: Water Usage Chart (Bar)
    const ctxWater = document.getElementById('chart-water');
    if (ctxWater) {
      if (charts.water) charts.water.destroy();
      charts.water = new Chart(ctxWater, {
        type: 'bar',
        data: {
          labels: days,
          datasets: [{
            label: 'Water Used (Liters)',
            data: [120, 150, 110, 180, 200, 140, 160],
            backgroundColor: 'rgba(59, 130, 246, 0.65)',
            borderColor: '#3b82f6',
            borderWidth: 1,
            borderRadius: 8
          }]
        },
        options: getChartOptions('Water Usage', isLight)
      });
    }

    // Chart 5: Pump Runtime Chart (Bar)
    const ctxRuntime = document.getElementById('chart-runtime');
    if (ctxRuntime) {
      if (charts.runtime) charts.runtime.destroy();
      charts.runtime = new Chart(ctxRuntime, {
        type: 'bar',
        data: {
          labels: days,
          datasets: [{
            label: 'Pump Runtime (Mins)',
            data: [25, 30, 20, 45, 50, 35, 40],
            backgroundColor: 'rgba(34, 197, 94, 0.65)',
            borderColor: '#22c55e',
            borderWidth: 1,
            borderRadius: 8
          }]
        },
        options: getChartOptions('Pump Runtime', isLight)
      });
    }

    // Chart 6: Rain Probability Chart (Bar)
    const ctxRain = document.getElementById('chart-rain');
    if (ctxRain) {
      if (charts.rain) charts.rain.destroy();
      charts.rain = new Chart(ctxRain, {
        type: 'bar',
        data: {
          labels: days,
          datasets: [{
            label: 'Rainfall (mm)',
            data: [0, 4.2, 0, 12.5, 8.0, 0, 1.5],
            backgroundColor: 'rgba(168, 85, 247, 0.65)',
            borderColor: '#a855f7',
            borderWidth: 1,
            borderRadius: 8
          }]
        },
        options: getChartOptions('Rain History', isLight)
      });
    }
  }

  // Handle updates when new values are measured
  function updateChartsLive(state) {
    if (!charts.temp) return;
    
    // Smoothly push live values into the latest index
    const updateDataset = (chart, newVal) => {
      const dataset = chart.data.datasets[0].data;
      dataset.shift();
      dataset.push(parseFloat(newVal.toFixed(1)));
      chart.update();
    };
    
    if (Math.random() > 0.8) { // update occasionally to mimic slow change
      updateDataset(charts.temp, state.temperature);
      updateDataset(charts.hum, state.humidity);
      updateDataset(charts.soil, state.soil);
    }
  }

  // Setup Event listeners
  document.addEventListener('DOMContentLoaded', () => {
    initCharts(false); // Default dark mode

    window.appEvents.on('themeChanged', (isLight) => {
      initCharts(isLight);
    });

    window.appEvents.on('stateUpdated', (state) => {
      updateChartsLive(state);
    });

    window.appEvents.on('routeChanged', (hash) => {
      if (hash === '#analytics' || hash === '#dashboard') {
        // Redraw on visible page load to prevent scale distortion
        setTimeout(() => {
          Object.values(charts).forEach(c => c.resize());
        }, 100);
      }
    });
  });
})();
