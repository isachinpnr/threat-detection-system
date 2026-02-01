// Dashboard module
import * as api from '../utils/api.js';

let chart = null;

export async function loadDashboard() {
  try {
    const data = await api.getDashboardSummary();
    
    // Update metrics
    document.getElementById('metric-total').textContent = data.total_events || 0;
    document.getElementById('metric-anomalies').textContent = data.anomalies || 0;
    document.getElementById('metric-alerts').textContent = data.alerts || 0;
    document.getElementById('metric-recent').textContent = data.recent_events_24h || 0;
    
    // Update chart
    updateChart(data.attack_types || {});
    
    return data;
  } catch (error) {
    console.error('Failed to load dashboard:', error);
    throw error;
  }
}

function updateChart(attackTypes) {
  const ctx = document.getElementById('attackChart');
  if (!ctx) return;
  
  const labels = Object.keys(attackTypes).length > 0 
    ? Object.keys(attackTypes) 
    : ['No Data'];
  const values = Object.keys(attackTypes).length > 0 
    ? Object.values(attackTypes) 
    : [0];
  
  if (chart) {
    chart.destroy();
  }
  
  chart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Events',
        data: values,
        backgroundColor: [
          'rgba(59, 130, 246, 0.8)',
          'rgba(248, 113, 113, 0.8)',
          'rgba(250, 204, 21, 0.8)',
          'rgba(34, 197, 94, 0.8)',
          'rgba(168, 85, 247, 0.8)',
        ],
        borderColor: [
          'rgba(59, 130, 246, 1)',
          'rgba(248, 113, 113, 1)',
          'rgba(250, 204, 21, 1)',
          'rgba(34, 197, 94, 1)',
          'rgba(168, 85, 247, 1)',
        ],
        borderWidth: 1,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { color: '#9ca3af' },
          grid: { color: '#334155' },
        },
        x: {
          ticks: { color: '#9ca3af' },
          grid: { color: '#334155' },
        },
      },
    },
  });
}

export function refreshDashboard() {
  return loadDashboard();
}
