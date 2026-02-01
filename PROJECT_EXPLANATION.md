# 🛡️ Threat Detection System - Complete Project Explanation

## 📋 Table of Contents
1. [Project Overview](#project-overview)
2. [How It Works](#how-it-works)
3. [Real-Life Use Cases](#real-life-use-cases)
4. [Tech Stack](#tech-stack)
5. [Architecture & Flow](#architecture--flow)
6. [Key Features Explained](#key-features-explained)
7. [For Students - Learning Points](#for-students---learning-points)

---

## 🎯 Project Overview

**Threat Detection System** is a web-based cybersecurity application that helps identify and analyze potential security threats in URLs and files. Think of it as a "security guard" for your digital world that checks if websites or files are safe before you interact with them.

### What Problem Does It Solve?
- **Phishing Protection**: Identifies suspicious URLs that might be trying to steal your information
- **Malware Detection**: Scans files to detect potential threats
- **Security Monitoring**: Provides a dashboard to monitor security events in real-time
- **Threat Analysis**: Gives detailed risk scores and explanations for why something is considered dangerous

---

## 🔧 How It Works

### High-Level Flow

```
User Input (URL/File) 
    ↓
Threat Analysis Engine (Rule-Based)
    ↓
Risk Scoring (0-10)
    ↓
Database Storage
    ↓
Dashboard Display
    ↓
Alert Generation (if high risk)
```

### Step-by-Step Process

1. **User Scans a URL**
   - User enters a URL in the dashboard
   - System parses the URL (extracts domain, TLD, parameters)
   - Applies multiple security rules:
     - Checks if it uses HTTP (insecure) or HTTPS (secure)
     - Looks for suspicious keywords (login, admin, bank, etc.)
     - Analyzes the domain extension (.com vs .tk, .ru)
     - Checks if URL uses IP address instead of domain name
     - Measures URL length (very long = suspicious)
     - Counts query parameters (too many = suspicious)

2. **Risk Calculation**
   - Each rule adds points to a risk score (0-10)
   - Score determines threat level:
     - **0-3**: Low Risk (Safe)
     - **4-7**: Medium Risk (Caution)
     - **8-10**: High Risk (Dangerous)

3. **Results & Storage**
   - Results saved to SQLite database
   - If high risk, automatically creates an alert
   - Dashboard updates in real-time

4. **File Scanning**
   - User uploads a file
   - System checks:
     - File extension (exe, dll = risky)
     - File size (very large = suspicious)
     - Filename keywords (virus, malware, etc.)
     - Code patterns in text files (suspicious scripts)
   - Calculates SHA256 hash for file identification
   - Generates threat report

---

## 🌍 Real-Life Use Cases

### 1. **Personal Security**
- **Before clicking links**: Check suspicious links from emails or messages
- **File downloads**: Scan files before opening them
- **Example**: You receive an email with a link claiming to be from your bank. Use this system to check if it's safe before clicking.

### 2. **Small Business Security**
- **Employee training**: Teach employees to check URLs before clicking
- **Basic security monitoring**: Track security events in your organization
- **Example**: A small business uses this to monitor suspicious activity and train staff.

### 3. **Educational Institutions**
- **Cybersecurity education**: Students learn how threat detection works
- **Research projects**: Understand security analysis concepts
- **Example**: College students use this to learn about phishing detection and URL analysis.

### 4. **Development & Testing**
- **Security testing**: Test your applications for security vulnerabilities
- **Attack simulation**: Simulate attacks to test your security systems
- **Example**: Developers test their websites by checking if they pass security rules.

### 5. **IT Departments**
- **Quick threat assessment**: Fast analysis of suspicious URLs/files
- **Security awareness**: Demonstrate security concepts to non-technical staff
- **Example**: IT team uses this to quickly assess if a reported link is dangerous.

---

## 💻 Tech Stack

### Backend
- **Python 3.x**: Main programming language
- **Flask**: Web framework (lightweight, easy to learn)
- **SQLite**: Database (file-based, no setup needed)
- **Requests**: HTTP library for network checks
- **Hashlib**: For file hashing (SHA256)

### Frontend
- **HTML5**: Structure
- **CSS3**: Styling (dark theme, modern design)
- **JavaScript (ES6 Modules)**: Interactive functionality
- **Chart.js**: Data visualization (attack types chart)

### Why These Technologies?
- **Flask**: Simple, beginner-friendly, perfect for learning web development
- **SQLite**: No database server needed, easy to set up
- **Vanilla JavaScript**: No complex frameworks, easy to understand
- **Chart.js**: Popular, well-documented charting library

---

## 🏗️ Architecture & Flow

### System Architecture

```
┌─────────────────┐
│   Web Browser   │  (User Interface)
└────────┬────────┘
         │ HTTP Requests
         ↓
┌─────────────────┐
│  Flask Server   │  (Backend API)
│   (app.py)      │
└────────┬────────┘
         │
    ┌────┴────┐
    ↓         ↓
┌────────┐ ┌──────────┐
│SQLite  │ │  File    │
│Database│ │  System  │
└────────┘ └──────────┘
```

### Data Flow Example: URL Scanning

1. **User Action**: User enters URL `https://suspicious-site.tk/login`
2. **Frontend**: JavaScript sends POST request to `/api/threat-check`
3. **Backend Processing**:
   ```
   - Parse URL → Extract: scheme=https, host=suspicious-site.tk, TLD=tk
   - Check Rules:
     * HTTPS: +0 (secure)
     * Keyword "login": +3 (suspicious)
     * TLD ".tk": +3 (high-risk TLD)
   - Total Score: 6/10 → Medium Risk
   ```
4. **Database**: Save scan result to `url_scans` table
5. **Response**: Return JSON with risk score, level, and reasons
6. **Frontend**: Display results in dashboard, update charts

### Database Schema

**traffic_logs**: Stores security events
- id, source_ip, port, type, level, timestamp

**alerts**: Stores security alerts
- id, title, message, priority, status, timestamp

**url_scans**: Stores URL scan history
- id, url, risk_score, level, reasons, timestamp

**file_scans**: Stores file scan history
- id, filename, file_type, risk_score, level, threats, file_hash, timestamp

---

## 🔑 Key Features Explained

### 1. **Security Dashboard**
- **Purpose**: Real-time overview of security status
- **Shows**: Total events, anomalies, active alerts, recent activity
- **Updates**: Every 10 seconds automatically
- **Visualization**: Bar chart showing attack types distribution

### 2. **URL Threat Analysis**
- **Method**: Rule-based analysis (no external APIs needed)
- **Rules Applied**:
  - Protocol check (HTTP vs HTTPS)
  - Keyword detection
  - TLD analysis
  - IP address detection
  - URL length analysis
  - Query parameter count
- **Output**: Risk score (0-10), level (Low/Medium/High), detailed reasons

### 3. **File Scanning**
- **Supported Types**: 20+ file extensions (txt, pdf, exe, dll, js, etc.)
- **Analysis**: Extension, size, filename, content patterns
- **Security**: SHA256 hash calculation for file identification
- **Max Size**: 16MB per file

### 4. **Traffic Monitoring**
- **Tracks**: Source IPs, ports, event types, risk levels
- **Purpose**: Monitor security events in real-time
- **Storage**: All events saved to database with timestamps

### 5. **Alert Management**
- **Priority Levels**: High, Medium, Low
- **Actions**: Resolve, Delete (admin only)
- **Auto-Generation**: High-risk detections automatically create alerts

### 6. **Admin Panel**
- **Authentication**: Bearer token-based
- **Features**: Configure detection rules, manage alerts
- **Customization**: Adjust keywords, TLDs, thresholds

### 7. **Attack Simulation**
- **Purpose**: Test the system, demonstrate features
- **Types**: Various attack simulations (SMB, phishing, etc.)
- **Result**: Generates test events and alerts

### 8. **Network Status**
- **Checks**: Internet connectivity, latency, download speed
- **Method**: HTTP requests to reliable endpoints
- **Purpose**: Monitor system health

### 9. **Reports & Exports**
- **Format**: PDF reports
- **Content**: Security summary, recent events, alerts
- **Method**: Browser print functionality

### 10. **History Tracking**
- **URL History**: All scanned URLs with results
- **File History**: All scanned files with threat analysis
- **Alert History**: Complete alert log

---

## 📚 For Students - Learning Points

### What You'll Learn

1. **Web Development**
   - RESTful API design
   - Frontend-backend communication
   - Database operations
   - Real-time updates

2. **Security Concepts**
   - Threat detection principles
   - Risk assessment
   - Security rule design
   - Alert management

3. **Python Programming**
   - Flask framework
   - URL parsing
   - File handling
   - Database integration (SQLite)

4. **JavaScript**
   - ES6 modules
   - Async/await
   - DOM manipulation
   - API calls (fetch)

5. **Database Design**
   - SQL queries
   - Data modeling
   - Relationships
   - Timestamps

### Key Concepts Explained Simply

**Rule-Based Analysis**: Instead of using complex AI, we use simple "if-then" rules. For example: "If URL contains 'login' and uses HTTP, add 3 points to risk score."

**Risk Scoring**: We assign points for each suspicious feature, then add them up. Higher score = higher risk.

**Real-Time Updates**: The dashboard automatically refreshes every 10 seconds to show new data without manual refresh.

**Database Persistence**: All data is saved to a database, so it doesn't disappear when you restart the server.

### Common Questions

**Q: Why not use AI/ML for threat detection?**
A: Rule-based systems are simpler, faster, and easier to understand. They're perfect for learning and can be upgraded to AI later.

**Q: Is this production-ready?**
A: This is a learning/demo project. For production, you'd add real threat intelligence APIs, better encryption, and more sophisticated analysis.

**Q: Can I extend this project?**
A: Yes! You can add:
- Real threat intelligence APIs (VirusTotal, etc.)
- Machine learning models
- Email scanning
- Network monitoring
- More sophisticated rules

---

## 🚀 Getting Started

### Prerequisites
- Python 3.7+
- Basic understanding of web development
- Text editor (VS Code recommended)

### Quick Start
```bash
# Navigate to project
cd threat-detection-system/backend

# Install dependencies
pip install -r requirements.txt

# Run server
python app.py

# Open browser
http://localhost:5000
```

### Default Credentials
- **Admin Email**: admin@threat.local
- **Admin Password**: admin123

---

## 📊 Project Statistics

- **Lines of Code**: ~800+ (Backend + Frontend)
- **API Endpoints**: 15+
- **Database Tables**: 4
- **Features**: 10+
- **Tech Stack**: 6 technologies

---

## 🎓 Conclusion

This project demonstrates:
- ✅ Web application development
- ✅ Security analysis concepts
- ✅ Database integration
- ✅ Real-time dashboards
- ✅ API design
- ✅ Frontend-backend communication

**Perfect for**: Students learning web development, cybersecurity enthusiasts, anyone interested in security monitoring systems.

---

*This project is designed for educational purposes and demonstrates real-world security concepts in an accessible way.*
