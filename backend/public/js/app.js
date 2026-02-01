// Main application module
import * as dashboard from './dashboard.js';
import * as traffic from './traffic.js';
import * as alerts from './alerts.js';
import * as urlscan from './urlscan.js';
import * as filescan from './filescan.js';
import * as admin from './admin.js';
import * as api from '../utils/api.js';

let currentSection = 'dashboard';
let refreshInterval = null;

// Initialize app
export async function init() {
  // Check health
  await checkHealth();
  
  // Initialize admin
  admin.initAdmin();
  
  // Initialize file upload
  filescan.initFileUpload();
  
  // Setup navigation
  setupNavigation();
  
  // Setup event listeners
  setupEventListeners();
  
  // Load initial data
  await refreshAll();
  
  // Auto-refresh every 10 seconds
  refreshInterval = setInterval(refreshAll, 10000);
}

async function checkHealth() {
  try {
    const data = await api.checkHealth();
    const statusEl = document.getElementById('status');
    if (statusEl) {
      statusEl.textContent = `Status: ${data.status} (${data.service})`;
    }
    updateStatusIndicator(true);
  } catch (error) {
    updateStatusIndicator(false);
    console.error('Health check failed:', error);
  }
}

function updateStatusIndicator(healthy) {
  const statusDot = document.getElementById('statusDot');
  if (statusDot) {
    statusDot.style.background = healthy ? 'var(--accent-green)' : 'var(--accent-red)';
  }
}

function setupNavigation() {
  const navButtons = document.querySelectorAll('.nav-btn');
  navButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const section = btn.dataset.section;
      if (section) {
        switchSection(section);
      }
    });
  });
  
  // Set initial active section
  switchSection('dashboard');
}

function switchSection(section) {
  // Update nav buttons
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.section === section);
  });
  
  // Update sections
  document.querySelectorAll('.section').forEach(sec => {
    sec.classList.toggle('active', sec.id === `${section}Section`);
  });
  
  currentSection = section;
  
  // Load section-specific data
  loadSectionData(section);
}

async function loadSectionData(section) {
  try {
    switch (section) {
      case 'dashboard':
        await dashboard.loadDashboard();
        await traffic.loadTraffic();
        await alerts.loadAlerts();
        break;
      case 'urlscan':
        await urlscan.loadUrlHistory();
        break;
      case 'filescan':
        await filescan.loadFileHistory();
        break;
      case 'history':
        // Load into history section containers
        try {
          const urlHistory2 = await api.getUrlScanHistory();
          const fileHistory2 = await api.getFileScanHistory();
          renderUrlHistory(urlHistory2.scans || [], 'urlHistoryContainer2');
          renderFileHistory(fileHistory2.scans || [], 'fileHistoryContainer2');
        } catch (error) {
          console.error('Failed to load history:', error);
        }
        break;
    }
  } catch (error) {
    console.error(`Failed to load ${section} data:`, error);
  }
}

function setupEventListeners() {
  // URL scan button
  const scanUrlBtn = document.getElementById('scanUrlBtn');
  if (scanUrlBtn) {
    scanUrlBtn.addEventListener('click', urlscan.scanUrl);
  }
  
  // URL input enter key
  const urlInput = document.getElementById('urlInput');
  if (urlInput) {
    urlInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        urlscan.scanUrl();
      }
    });
  }
  
  // Admin login
  const adminLoginBtn = document.getElementById('adminLoginBtn');
  if (adminLoginBtn) {
    console.log('Admin login button found, attaching event listener');
    adminLoginBtn.addEventListener('click', (e) => {
      e.preventDefault();
      console.log('Login button clicked');
      admin.login();
    });
  } else {
    console.error('Admin login button not found!');
  }
  
  // Admin password enter key
  const adminPassword = document.getElementById('adminPassword');
  if (adminPassword) {
    adminPassword.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        console.log('Enter key pressed in password field');
        admin.login();
      }
    });
  }
  
  // Also attach directly to button as fallback
  setTimeout(() => {
    const btn = document.getElementById('adminLoginBtn');
    if (btn && !btn.hasAttribute('data-listener-attached')) {
      btn.setAttribute('data-listener-attached', 'true');
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        console.log('Fallback login button click');
        admin.login();
      });
    }
  }, 100);
  
  // Save rules
  const saveRulesBtn = document.getElementById('saveRulesBtn');
  if (saveRulesBtn) {
    saveRulesBtn.addEventListener('click', admin.saveRules);
  }
  
  // Simulate attack
  const simulateAttackBtn = document.getElementById('simulateAttackBtn');
  if (simulateAttackBtn) {
    simulateAttackBtn.addEventListener('click', async () => {
      await simulateAttack();
    });
  }
  
  // Network check
  const checkNetworkBtn = document.getElementById('checkNetworkBtn');
  if (checkNetworkBtn) {
    checkNetworkBtn.addEventListener('click', checkNetwork);
  }
  
  // Export report
  const exportReportBtn = document.getElementById('exportReportBtn');
  if (exportReportBtn) {
    exportReportBtn.addEventListener('click', exportReport);
  }
}

async function simulateAttack() {
  const attackType = prompt('Enter attack type (or leave empty for default):', 'SMB exploitation attempt');
  try {
    await api.simulateAttack(attackType || 'SMB exploitation attempt');
    await refreshAll();
    alert('Attack simulated successfully!');
  } catch (error) {
    alert('Failed to simulate attack: ' + error.message);
  }
}

async function checkNetwork() {
  const resultContainer = document.getElementById('networkResult');
  if (!resultContainer) return;
  
  resultContainer.textContent = 'Checking network status...';
  
  try {
    const data = await api.getNetworkStatus();
    const lines = [
      `Connected: ${data.connected ? 'Yes' : 'No'}`,
      '',
      'Connection Tests:',
      ...(data.tests || []).map(t => 
        t.ok 
          ? `✓ ${t.url} - Status ${t.status} in ${t.latency_ms}ms`
          : `✗ ${t.url} - Error: ${t.error || 'Failed'}`
      ),
      '',
      data.approx_download_mbps !== null 
        ? `Approximate Download Speed: ${data.approx_download_mbps} Mbps`
        : 'Speed test not available',
      '',
      data.note || '',
    ];
    
    resultContainer.textContent = lines.join('\n');
  } catch (error) {
    resultContainer.textContent = `Error: ${error.message}`;
  }
}

async function exportReport() {
  try {
    const report = await api.getReport();
    
    // Generate PDF content
    const printContent = generatePrintContent(report);
    
    // Open print window
    const printWindow = window.open('', '_blank');
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
  } catch (error) {
    alert('Failed to generate report: ' + error.message);
  }
}

function generatePrintContent(report) {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Security Report - ${new Date().toLocaleDateString()}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h1 { color: #333; }
        .summary { background: #f5f5f5; padding: 15px; border-radius: 5px; margin: 20px 0; }
        .summary-item { margin: 10px 0; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
        th { background: #333; color: white; }
      </style>
    </head>
    <body>
      <h1>Threat Detection System - Security Report</h1>
      <p><strong>Generated:</strong> ${report.generated_at}</p>
      
      <div class="summary">
        <h2>Summary</h2>
        <div class="summary-item"><strong>Total Events:</strong> ${report.summary.total_events}</div>
        <div class="summary-item"><strong>High Risk Events:</strong> ${report.summary.high_risk_events}</div>
        <div class="summary-item"><strong>Active Alerts:</strong> ${report.summary.active_alerts}</div>
        <div class="summary-item"><strong>High Risk URLs:</strong> ${report.summary.high_risk_urls}</div>
        <div class="summary-item"><strong>High Risk Files:</strong> ${report.summary.high_risk_files}</div>
      </div>
      
      <h2>Recent High-Risk Events</h2>
      <table>
        <tr>
          <th>Source IP</th>
          <th>Port</th>
          <th>Type</th>
          <th>Level</th>
          <th>Timestamp</th>
        </tr>
        ${report.recent_high_risk_events.map(e => `
          <tr>
            <td>${e.source_ip}</td>
            <td>${e.port}</td>
            <td>${e.type}</td>
            <td>${e.level}</td>
            <td>${e.timestamp}</td>
          </tr>
        `).join('')}
      </table>
      
      <h2>Recent Alerts</h2>
      <table>
        <tr>
          <th>Title</th>
          <th>Message</th>
          <th>Priority</th>
          <th>Timestamp</th>
        </tr>
        ${report.recent_alerts.map(a => `
          <tr>
            <td>${a.title}</td>
            <td>${a.message}</td>
            <td>${a.priority}</td>
            <td>${a.timestamp}</td>
          </tr>
        `).join('')}
      </table>
    </body>
    </html>
  `;
}

export async function refreshAll() {
  try {
    await Promise.all([
      dashboard.loadDashboard(),
      traffic.loadTraffic(),
      alerts.loadAlerts(),
    ]);
  } catch (error) {
    console.error('Failed to refresh data:', error);
  }
}

// Helper functions for history section
function renderUrlHistory(scans, containerId) {
  const container = document.getElementById(containerId);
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

function renderFileHistory(scans, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  
  if (scans.length === 0) {
    container.innerHTML = '<div class="empty-state">No file scan history</div>';
    return;
  }
  
  container.innerHTML = scans.map(scan => {
    const badgeClass = `badge-${scan.level || 'low'}`;
    const timestamp = scan.timestamp ? new Date(scan.timestamp).toLocaleString() : 'Unknown';
    const fileSizeKB = scan.file_size ? (scan.file_size / 1024).toFixed(2) + ' KB' : 'Unknown';
    
    return `
      <div class="history-item">
        <div class="history-header">
          <div class="history-title">${scan.filename}</div>
          <div>
            <span class="badge ${badgeClass}">${scan.level || 'low'}</span>
            <span style="margin-left: 0.5rem; font-size: 0.75rem; color: var(--text-secondary);">
              Score: ${scan.risk_score}/10
            </span>
          </div>
        </div>
        <div class="history-time">${timestamp}</div>
        <div class="history-details">
          Type: ${scan.file_type || 'Unknown'} • Size: ${fileSizeKB}
          ${scan.threats && scan.threats.length > 0 ? ` • ${scan.threats.length} threat(s) detected` : ''}
        </div>
      </div>
    `;
  }).join('');
}

// Make refreshAll available globally
window.refreshAll = refreshAll;

// Initialize on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
