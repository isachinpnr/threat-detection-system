// Alerts module
import * as api from '../utils/api.js';
import * as dashboard from './dashboard.js';

export async function loadAlerts() {
  try {
    const data = await api.getAlerts();
    renderAlerts(data.alerts || []);
    return data;
  } catch (error) {
    console.error('Failed to load alerts:', error);
    document.getElementById('alertsContainer').innerHTML = 
      '<div class="empty-state">Failed to load alerts</div>';
    throw error;
  }
}

function renderAlerts(alerts) {
  const container = document.getElementById('alertsContainer');
  if (!container) return;
  
  if (alerts.length === 0) {
    container.innerHTML = '<div class="empty-state">No active alerts</div>';
    return;
  }
  
  container.innerHTML = alerts.map((alert, index) => {
    const priority = alert.priority || 'medium';
    const priorityClass = `alert-priority-${priority}`;
    const timestamp = alert.timestamp ? new Date(alert.timestamp).toLocaleString() : 'Just now';
    const alertId = alert.id || index;
    
    return `
      <div class="alert" data-alert-id="${alertId}">
        <div class="alert-title">
          <span class="alert-priority-icon ${priorityClass}"></span>
          ${alert.title || 'Alert'}
        </div>
        <div class="alert-message">${alert.message || ''}</div>
        <div class="alert-time">${timestamp}</div>
        ${isAdmin() ? `
          <div style="margin-top: 0.5rem; display: flex; gap: 0.5rem;">
            <button class="btn btn-small btn-success" onclick="resolveAlert(${alertId})">Resolve</button>
            <button class="btn btn-small btn-danger" onclick="deleteAlert(${alertId})">Delete</button>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}

function isAdmin() {
  return localStorage.getItem('isAdmin') === 'true';
}

export async function resolveAlert(alertId) {
  try {
    await api.resolveAlert(alertId);
    await loadAlerts();
    await dashboard.loadDashboard();
  } catch (error) {
    alert('Failed to resolve alert: ' + error.message);
  }
}

export async function deleteAlert(alertId) {
  if (!confirm('Are you sure you want to delete this alert?')) return;
  
  try {
    await api.deleteAlert(alertId);
    await loadAlerts();
    await dashboard.loadDashboard();
  } catch (error) {
    alert('Failed to delete alert: ' + error.message);
  }
}

// Make functions available globally
window.resolveAlert = resolveAlert;
window.deleteAlert = deleteAlert;

export function refreshAlerts() {
  return loadAlerts();
}
