// API utility functions

// API Base URL - supports both development and production
// In production, set this via Netlify environment variable or update directly
const API_BASE = window.API_BASE_URL || 
                 (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' ? '' : 'https://your-threat-detection-backend.railway.app');

console.log('API_BASE configured as:', API_BASE || '(empty - using relative URLs)');

async function apiRequest(endpoint, options = {}) {
  try {
    const url = `${API_BASE}${endpoint}`;
    const method = options.method || 'GET';
    
    const config = {
      method: method,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    };
    
    // Add body for POST/PUT/PATCH requests
    if (options.body) {
      config.body = typeof options.body === 'string' ? options.body : JSON.stringify(options.body);
    }
    
    console.log('API Request:', method, url, config);
    const response = await fetch(url, config);
    
    console.log('API Response status:', response.status, response.statusText);
    
    if (!response.ok) {
      let errorData;
      try {
        errorData = await response.json();
      } catch (e) {
        errorData = { error: `HTTP ${response.status}: ${response.statusText}` };
      }
      console.error('API Error:', errorData);
      throw new Error(errorData.error || errorData.message || `HTTP ${response.status}`);
    }
    
    const data = await response.json();
    console.log('API Response data:', data);
    return data;
  } catch (error) {
    console.error('API request failed:', endpoint, error);
    throw error;
  }
}

// Health check
export async function checkHealth() {
  return apiRequest('/health');
}

// Dashboard
export async function getDashboardSummary() {
  return apiRequest('/api/dashboard/summary');
}

// Traffic
export async function getTraffic() {
  return apiRequest('/api/traffic');
}

// Alerts
export async function getAlerts() {
  return apiRequest('/api/alerts');
}

export async function getAlertHistory() {
  return apiRequest('/api/history/alerts');
}

export async function resolveAlert(alertId) {
  return apiRequest(`/api/alerts/${alertId}/resolve`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('adminToken') || ''}`,
    },
  });
}

export async function deleteAlert(alertId) {
  return apiRequest(`/api/alerts/${alertId}/delete`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('adminToken') || ''}`,
    },
  });
}

// URL Scanning
export async function scanUrl(url) {
  return apiRequest('/api/threat-check', {
    method: 'POST',
    body: JSON.stringify({ url }),
  });
}

export async function getUrlScanHistory() {
  return apiRequest('/api/history/url-scans');
}

// File Scanning
export async function scanFile(file) {
  const formData = new FormData();
  formData.append('file', file);
  
  const response = await fetch(`${API_BASE}/api/file-scan`, {
    method: 'POST',
    body: formData,
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }
  
  return await response.json();
}

export async function getFileScanHistory() {
  return apiRequest('/api/history/file-scans');
}

// Network Status
export async function getNetworkStatus() {
  return apiRequest('/api/network-status');
}

// Attack Simulation
export async function simulateAttack(type = 'SMB exploitation attempt') {
  return apiRequest('/api/simulate-attack', {
    method: 'POST',
    body: JSON.stringify({ type }),
  });
}

// Admin
export async function adminLogin(email, password) {
  const response = await apiRequest('/api/admin/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  
  if (response.success && response.token) {
    localStorage.setItem('adminToken', response.token);
    localStorage.setItem('isAdmin', 'true');
  }
  
  return response;
}

export async function getRules() {
  return apiRequest('/api/rules');
}

export async function updateRules(rules) {
  return apiRequest('/api/rules', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${localStorage.getItem('adminToken') || ''}`,
    },
    body: JSON.stringify(rules),
  });
}

// Export
export async function getReport() {
  return apiRequest('/api/export/report');
}
