// URL scanning module
import * as api from '../utils/api.js';

export async function scanUrl() {
  const urlInput = document.getElementById('urlInput');
  const resultContainer = document.getElementById('urlResult');
  
  if (!urlInput || !resultContainer) return;
  
  const url = urlInput.value.trim();
  if (!url) {
    resultContainer.textContent = 'Please enter a URL to scan.';
    return;
  }
  
  resultContainer.textContent = 'Scanning URL...';
  resultContainer.style.color = 'var(--text-secondary)';
  
  try {
    const result = await api.scanUrl(url);
    displayUrlResult(result);
    
    // Refresh dashboard and alerts if high risk
    if (result.level === 'high') {
      setTimeout(() => {
        window.refreshAll?.();
      }, 1000);
    }
  } catch (error) {
    resultContainer.textContent = `Error: ${error.message}`;
    resultContainer.style.color = 'var(--accent-red)';
  }
}

function displayUrlResult(result) {
  const resultContainer = document.getElementById('urlResult');
  if (!resultContainer) return;
  
  resultContainer.style.display = 'block';
  
  const lines = [
    `URL: ${result.url}`,
    `Risk Score: ${result.risk_score}/10 (${result.level.toUpperCase()})`,
    `Scheme: ${result.scheme || 'unknown'}`,
    `Host: ${result.host || 'unknown'}`,
    `TLD: ${result.tld || 'unknown'}`,
    '',
    'Analysis:',
    ...(result.reasons || []).map(r => `  • ${r}`),
    '',
    result.message || '',
  ];
  
  resultContainer.textContent = lines.join('\n');
  resultContainer.style.color = 
    result.level === 'high' ? 'var(--accent-red)' :
    result.level === 'medium' ? 'var(--accent-yellow)' :
    'var(--accent-green)';
}

export async function loadUrlHistory() {
  try {
    const data = await api.getUrlScanHistory();
    renderUrlHistory(data.scans || []);
    return data;
  } catch (error) {
    console.error('Failed to load URL history:', error);
    throw error;
  }
}

function renderUrlHistory(scans) {
  const container = document.getElementById('urlHistoryContainer');
  if (!container) return;
  
  if (scans.length === 0) {
    container.innerHTML = '<div class="empty-state">No URL scan history</div>';
    return;
  }
  
  container.innerHTML = scans.map(scan => {
    const badgeClass = `badge-${scan.level || 'low'}`;
    const timestamp = scan.timestamp ? new Date(scan.timestamp).toLocaleString() : 'Unknown';
    
    return `
      <div class="history-item">
        <div class="history-header">
          <div class="history-title">${scan.url}</div>
          <div>
            <span class="badge ${badgeClass}">${scan.level || 'low'}</span>
            <span style="margin-left: 0.5rem; font-size: 0.75rem; color: var(--text-secondary);">
              Score: ${scan.risk_score}/10
            </span>
          </div>
        </div>
        <div class="history-time">${timestamp}</div>
        ${scan.reasons && scan.reasons.length > 0 ? `
          <div class="history-details">
            ${scan.reasons.slice(0, 3).join(' • ')}
          </div>
        ` : ''}
      </div>
    `;
  }).join('');
}
