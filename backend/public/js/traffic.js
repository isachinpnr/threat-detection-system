// Traffic monitoring module
import * as api from '../utils/api.js';

export async function loadTraffic() {
  try {
    const data = await api.getTraffic();
    renderTraffic(data.events || []);
    return data;
  } catch (error) {
    console.error('Failed to load traffic:', error);
    document.getElementById('trafficBody').innerHTML = 
      '<tr><td colspan="4" class="empty-state">Failed to load traffic data</td></tr>';
    throw error;
  }
}

function renderTraffic(events) {
  const tbody = document.getElementById('trafficBody');
  if (!tbody) return;
  
  if (events.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-state">No traffic events</td></tr>';
    return;
  }
  
  tbody.innerHTML = events.map(event => {
    const badgeClass = `badge-${event.level || 'low'}`;
    const timestamp = event.timestamp ? new Date(event.timestamp).toLocaleString() : 'Just now';
    
    return `
      <tr>
        <td>${event.source_ip || 'Unknown'}</td>
        <td>${event.port || 'N/A'}</td>
        <td>${event.type || 'Unknown'}</td>
        <td><span class="badge ${badgeClass}">${event.level || 'low'}</span></td>
        <td style="font-size: 0.75rem; color: var(--text-secondary);">${timestamp}</td>
      </tr>
    `;
  }).join('');
}

export function refreshTraffic() {
  return loadTraffic();
}
