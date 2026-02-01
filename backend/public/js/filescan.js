// File scanning module
import * as api from '../utils/api.js';

export function initFileUpload() {
  const fileInput = document.getElementById('fileInput');
  const fileUpload = document.getElementById('fileUpload');
  const resultContainer = document.getElementById('fileResult');
  
  if (!fileInput || !fileUpload) return;
  
  // Click to upload
  fileUpload.addEventListener('click', () => fileInput.click());
  
  // File input change
  fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      scanFile(file);
    }
  });
  
  // Drag and drop
  fileUpload.addEventListener('dragover', (e) => {
    e.preventDefault();
    fileUpload.classList.add('dragover');
  });
  
  fileUpload.addEventListener('dragleave', () => {
    fileUpload.classList.remove('dragover');
  });
  
  fileUpload.addEventListener('drop', (e) => {
    e.preventDefault();
    fileUpload.classList.remove('dragover');
    
    const file = e.dataTransfer.files[0];
    if (file) {
      fileInput.files = e.dataTransfer.files;
      scanFile(file);
    }
  });
}

async function scanFile(file) {
  const resultContainer = document.getElementById('fileResult');
  if (!resultContainer) return;
  
  // Validate file size (16MB max)
  if (file.size > 16 * 1024 * 1024) {
    resultContainer.innerHTML = '<div style="color: var(--accent-red);">File size exceeds 16MB limit.</div>';
    return;
  }
  
  resultContainer.innerHTML = '<div style="color: var(--text-secondary);">Scanning file... Please wait.</div>';
  
  try {
    const result = await api.scanFile(file);
    displayFileResult(result);
    
    // Refresh dashboard and alerts if high risk
    if (result.level === 'high') {
      setTimeout(() => {
        window.refreshAll?.();
      }, 1000);
    }
  } catch (error) {
    resultContainer.innerHTML = `<div style="color: var(--accent-red);">Error: ${error.message}</div>`;
  }
}

function displayFileResult(result) {
  const resultContainer = document.getElementById('fileResult');
  if (!resultContainer) return;
  
  const fileSizeKB = (result.file_size / 1024).toFixed(2);
  const badgeClass = `badge-${result.level || 'low'}`;
  
  resultContainer.innerHTML = `
    <div class="file-scan-result">
      <div class="file-info">
        <div class="file-info-item">
          <div class="file-info-label">Filename</div>
          <div class="file-info-value">${result.filename}</div>
        </div>
        <div class="file-info-item">
          <div class="file-info-label">File Type</div>
          <div class="file-info-value">${result.file_type || 'Unknown'}</div>
        </div>
        <div class="file-info-item">
          <div class="file-info-label">File Size</div>
          <div class="file-info-value">${fileSizeKB} KB</div>
        </div>
        <div class="file-info-item">
          <div class="file-info-label">Risk Level</div>
          <div class="file-info-value">
            <span class="badge ${badgeClass}">${result.level || 'low'}</span>
            <span style="margin-left: 0.5rem;">Score: ${result.risk_score}/10</span>
          </div>
        </div>
      </div>
      
      ${result.file_hash ? `
        <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border-color);">
          <div class="file-info-label">File Hash (SHA256)</div>
          <div style="font-family: monospace; font-size: 0.75rem; color: var(--text-secondary); word-break: break-all;">
            ${result.file_hash}
          </div>
        </div>
      ` : ''}
      
      ${result.threats && result.threats.length > 0 ? `
        <div class="threats-list">
          <div style="font-weight: 600; margin-bottom: 0.5rem;">Threats Detected:</div>
          ${result.threats.map(threat => `
            <div class="threat-item">${threat}</div>
          `).join('')}
        </div>
      ` : ''}
      
      <div style="margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--border-color); font-size: 0.85rem; color: var(--text-secondary);">
        ${result.message || ''}
      </div>
    </div>
  `;
}

export async function loadFileHistory() {
  try {
    const data = await api.getFileScanHistory();
    renderFileHistory(data.scans || []);
    return data;
  } catch (error) {
    console.error('Failed to load file history:', error);
    throw error;
  }
}

function renderFileHistory(scans) {
  const container = document.getElementById('fileHistoryContainer');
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
