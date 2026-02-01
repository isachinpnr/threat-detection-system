// Admin module
import * as api from '../utils/api.js';

let isAdmin = false;
let adminToken = null;

export function initAdmin() {
  // Check if already logged in
  adminToken = localStorage.getItem('adminToken');
  isAdmin = localStorage.getItem('isAdmin') === 'true';
  
  if (isAdmin) {
    updateAdminUI(true);
    loadRules();
  }
}

export async function login() {
  console.log('Login function called');
  
  const emailInput = document.getElementById('adminEmail');
  const passwordInput = document.getElementById('adminPassword');
  
  console.log('Email input:', emailInput);
  console.log('Password input:', passwordInput);
  
  if (!emailInput || !passwordInput) {
    console.error('Login form elements not found');
    alert('Login form elements not found. Please refresh the page.');
    return;
  }
  
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  
  console.log('Email:', email);
  console.log('Password length:', password.length);
  
  if (!email || !password) {
    alert('Please enter email and password');
    return;
  }
  
  try {
    console.log('Attempting login with:', email);
    const result = await api.adminLogin(email, password);
    console.log('Login result:', result);
    
    if (result && result.success && result.token) {
      console.log('Login successful! Token received');
      isAdmin = true;
      adminToken = result.token;
      // Save to localStorage
      localStorage.setItem('adminToken', adminToken);
      localStorage.setItem('isAdmin', 'true');
      console.log('Admin state saved to localStorage');
      
      updateAdminUI(true);
      console.log('UI updated');
      
      try {
        await loadRules();
        console.log('Rules loaded');
      } catch (rulesError) {
        console.error('Error loading rules:', rulesError);
      }
      
      // Refresh alerts and dashboard to show admin controls
      if (window.refreshAll) {
        try {
          await window.refreshAll();
          console.log('Dashboard refreshed');
        } catch (refreshError) {
          console.error('Error refreshing dashboard:', refreshError);
        }
      }
      
      alert('Login successful!');
    } else {
      console.error('Login failed - invalid response:', result);
      alert(result?.message || 'Login failed - invalid response');
    }
  } catch (error) {
    console.error('Login error:', error);
    console.error('Error details:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    alert('Login failed: ' + error.message);
  }
}

export function logout() {
  isAdmin = false;
  adminToken = null;
  localStorage.removeItem('adminToken');
  localStorage.removeItem('isAdmin');
  updateAdminUI(false);
  document.getElementById('rulesCard')?.style.setProperty('display', 'none');
}

function updateAdminUI(loggedIn) {
  const loginStatus = document.getElementById('loginStatus');
  const loginBox = document.getElementById('loginBox');
  const rulesCard = document.getElementById('rulesCard');
  const emailInput = document.getElementById('adminEmail');
  const passwordInput = document.getElementById('adminPassword');
  const loginBtn = document.getElementById('adminLoginBtn');
  
  if (loginStatus) {
    loginStatus.textContent = loggedIn ? 'Logged in as Admin' : 'Viewer mode';
    loginStatus.style.color = loggedIn ? 'var(--accent-green, #4caf50)' : 'var(--text-secondary, #666)';
  }
  
  if (rulesCard) {
    rulesCard.style.display = loggedIn ? 'block' : 'none';
  }
  
  // Hide/show login form elements
  if (emailInput) {
    emailInput.style.display = loggedIn ? 'none' : 'block';
  }
  if (passwordInput) {
    passwordInput.style.display = loggedIn ? 'none' : 'block';
  }
  if (loginBtn) {
    loginBtn.style.display = loggedIn ? 'none' : 'block';
  }
  
  // Add/remove logout button
  if (loginBox) {
    let logoutBtn = loginBox.querySelector('.logout-btn');
    if (loggedIn) {
      if (!logoutBtn) {
        logoutBtn = document.createElement('button');
        logoutBtn.className = 'btn btn-small btn-secondary logout-btn';
        logoutBtn.textContent = 'Logout';
        logoutBtn.onclick = logout;
        loginBox.appendChild(logoutBtn);
      }
    } else {
      if (logoutBtn) {
        logoutBtn.remove();
      }
    }
  }
}

export async function loadRules() {
  try {
    const rules = await api.getRules();
    populateRulesForm(rules);
    return rules;
  } catch (error) {
    console.error('Failed to load rules:', error);
    throw error;
  }
}

function populateRulesForm(rules) {
  const keywordsInput = document.getElementById('ruleKeywords');
  const tldsInput = document.getElementById('ruleTlds');
  const maxLenInput = document.getElementById('ruleMaxLen');
  const maxParamsInput = document.getElementById('ruleMaxParams');
  const highThresholdInput = document.getElementById('ruleHighThreshold');
  const mediumThresholdInput = document.getElementById('ruleMediumThreshold');
  
  if (keywordsInput) {
    keywordsInput.value = (rules.suspicious_keywords || []).join(', ');
  }
  if (tldsInput) {
    tldsInput.value = (rules.high_risk_tlds || []).join(', ');
  }
  if (maxLenInput) {
    maxLenInput.value = rules.max_url_length || 100;
  }
  if (maxParamsInput) {
    maxParamsInput.value = rules.max_query_params || 5;
  }
  if (highThresholdInput) {
    highThresholdInput.value = rules.high_risk_threshold || 8;
  }
  if (mediumThresholdInput) {
    mediumThresholdInput.value = rules.medium_risk_threshold || 4;
  }
}

export async function saveRules() {
  if (!isAdmin) {
    alert('Admin login required');
    return;
  }
  
  const keywordsInput = document.getElementById('ruleKeywords');
  const tldsInput = document.getElementById('ruleTlds');
  const maxLenInput = document.getElementById('ruleMaxLen');
  const maxParamsInput = document.getElementById('ruleMaxParams');
  const highThresholdInput = document.getElementById('ruleHighThreshold');
  const mediumThresholdInput = document.getElementById('ruleMediumThreshold');
  
  const rules = {
    suspicious_keywords: keywordsInput?.value.split(',').map(s => s.trim()).filter(s => s) || [],
    high_risk_tlds: tldsInput?.value.split(',').map(s => s.trim().replace(/^\./, '')).filter(s => s) || [],
    max_url_length: parseInt(maxLenInput?.value || '100', 10),
    max_query_params: parseInt(maxParamsInput?.value || '5', 10),
    high_risk_threshold: parseInt(highThresholdInput?.value || '8', 10),
    medium_risk_threshold: parseInt(mediumThresholdInput?.value || '4', 10),
  };
  
  try {
    await api.updateRules(rules);
    alert('Rules updated successfully!');
  } catch (error) {
    if (error.message.includes('401')) {
      alert('Session expired. Please login again.');
      logout();
    } else {
      alert('Failed to update rules: ' + error.message);
    }
  }
}

export function getIsAdmin() {
  return isAdmin;
}

// Make functions available globally
window.adminLogin = login;
window.adminLogout = logout;
window.saveRules = saveRules;

// Also expose for direct button onclick
console.log('Admin module loaded. Functions available:', {
  adminLogin: typeof login,
  adminLogout: typeof logout,
  saveRules: typeof saveRules
});
