from flask import Flask, jsonify, request, render_template, abort, send_file
from flask_cors import CORS
import os
from urllib.parse import urlparse, parse_qs
import ipaddress
import time
import requests
import sqlite3
import json
from datetime import datetime, timedelta
from werkzeug.utils import secure_filename
import hashlib
import mimetypes

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TEMPLATE_DIR = os.path.join(BASE_DIR, "templates")
UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
DB_PATH = os.path.join(BASE_DIR, "threat_detection.db")

# Create uploads directory if it doesn't exist
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Allowed file extensions for scanning
ALLOWED_EXTENSIONS = {
    "txt", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx",
    "jpg", "jpeg", "png", "gif", "zip", "rar", "exe", "dll",
    "js", "html", "css", "py", "java", "cpp", "c", "php"
}

# In-memory demo data (for backward compatibility)
TRAFFIC_LOGS = []
ALERTS = []

# Simple rule configuration (can be tweaked from admin panel)
RULES = {
    "suspicious_keywords": ["login", "admin", "panel", "verify", "bank", "test", "attack"],
    "high_risk_tlds": ["tk", "ru", "cn", "ga", "ml"],
    "common_tlds": ["com", "in", "org", "net", "edu"],
    "max_url_length": 100,
    "max_query_params": 5,
    "high_risk_threshold": 8,
    "medium_risk_threshold": 4,
}

ADMIN_EMAIL = "admin@threat.local"
ADMIN_PASSWORD = "admin123"
ADMIN_TOKEN = "threat-admin-demo-token"

PUBLIC_DIR = os.path.join(BASE_DIR, "public")

app = Flask(__name__, template_folder=TEMPLATE_DIR, static_folder=PUBLIC_DIR, static_url_path="/public")
app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER
app.config["MAX_CONTENT_LENGTH"] = 16 * 1024 * 1024  # 16MB max file size

# CORS configuration for production (allow Netlify domains)
CORS(app, resources={
    r"/api/*": {
        "origins": [
            "http://localhost:*",
            "https://*.netlify.app",
            "https://*.netlify.com",
            os.getenv("FRONTEND_URL", "")
        ],
        "methods": ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})

# Initialize database
def init_db():
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    # Traffic logs table
    c.execute("""
        CREATE TABLE IF NOT EXISTS traffic_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source_ip TEXT,
            port INTEGER,
            type TEXT,
            level TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # Alerts table with priority
    c.execute("""
        CREATE TABLE IF NOT EXISTS alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            message TEXT,
            priority TEXT DEFAULT 'medium',
            status TEXT DEFAULT 'active',
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # URL scans history
    c.execute("""
        CREATE TABLE IF NOT EXISTS url_scans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            url TEXT,
            risk_score REAL,
            level TEXT,
            reasons TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    # File scans history
    c.execute("""
        CREATE TABLE IF NOT EXISTS file_scans (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            filename TEXT,
            file_type TEXT,
            file_size INTEGER,
            risk_score REAL,
            level TEXT,
            threats TEXT,
            file_hash TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)
    
    conn.commit()
    conn.close()

# Initialize database on startup
init_db()


@app.get("/health")
def health_check():
    return jsonify({"status": "ok", "service": "threat-detection-system"})


@app.get("/")
def home():
    """
    Simple UI page so you can test the API from browser.
    """
    return render_template("index.html")


@app.get("/api/traffic")
def get_traffic():
    # Get from database
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        SELECT source_ip, port, type, level, timestamp 
        FROM traffic_logs 
        ORDER BY timestamp DESC 
        LIMIT 100
    """)
    rows = c.fetchall()
    conn.close()
    
    events = [
        {
            "source_ip": row[0],
            "port": row[1],
            "type": row[2],
            "level": row[3],
            "timestamp": row[4]
        }
        for row in rows
    ]
    
    # Also include in-memory logs for backward compatibility
    events.extend(TRAFFIC_LOGS)
    
    return jsonify({"events": events})


@app.get("/api/alerts")
def get_alerts():
    # Get from database
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        SELECT title, message, priority, status, timestamp 
        FROM alerts 
        WHERE status = 'active'
        ORDER BY 
            CASE priority
                WHEN 'high' THEN 1
                WHEN 'medium' THEN 2
                WHEN 'low' THEN 3
            END,
            timestamp DESC 
        LIMIT 50
    """)
    rows = c.fetchall()
    conn.close()
    
    alerts = [
        {
            "title": row[0],
            "message": row[1],
            "priority": row[2],
            "status": row[3],
            "timestamp": row[4]
        }
        for row in rows
    ]
    
    # Also include in-memory alerts for backward compatibility
    alerts.extend(ALERTS)
    
    return jsonify({"alerts": alerts})


@app.get("/api/dashboard/summary")
def dashboard_summary():
    # Get from database
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    # Total events
    c.execute("SELECT COUNT(*) FROM traffic_logs")
    total = c.fetchone()[0] + len(TRAFFIC_LOGS)
    
    # Anomalies
    c.execute("SELECT COUNT(*) FROM traffic_logs WHERE level != 'low'")
    anomalies = c.fetchone()[0] + sum(1 for e in TRAFFIC_LOGS if e.get("level") != "low")
    
    # Active alerts
    c.execute("SELECT COUNT(*) FROM alerts WHERE status = 'active'")
    alerts_count = c.fetchone()[0] + len(ALERTS)
    
    # Attack types
    c.execute("SELECT type, COUNT(*) FROM traffic_logs GROUP BY type")
    attack_types = {row[0]: row[1] for row in c.fetchall()}
    for e in TRAFFIC_LOGS:
        attack_types[e.get("type", "Unknown")] = attack_types.get(e.get("type", "Unknown"), 0) + 1
    
    # Recent activity (last 24 hours)
    c.execute("""
        SELECT COUNT(*) FROM traffic_logs 
        WHERE timestamp > datetime('now', '-1 day')
    """)
    recent_events = c.fetchone()[0]
    
    conn.close()
    
    return jsonify(
        {
            "total_events": total,
            "anomalies": anomalies,
            "alerts": alerts_count,
            "attack_types": attack_types,
            "recent_events_24h": recent_events,
        }
    )


@app.post("/api/admin/login")
def admin_login():
    data = request.get_json(silent=True) or {}
    email = data.get("email", "")
    password = data.get("password", "")
    if email == ADMIN_EMAIL and password == ADMIN_PASSWORD:
        return jsonify({"success": True, "token": ADMIN_TOKEN})
    return jsonify({"success": False, "message": "Invalid credentials"}), 401


@app.get("/api/rules")
def get_rules():
    return jsonify(RULES)


def require_admin():
    auth = request.headers.get("Authorization", "")
    # Expecting Authorization: Bearer <token>
    parts = auth.split()
    if len(parts) == 2 and parts[0].lower() == "bearer" and parts[1] == ADMIN_TOKEN:
        return
    abort(401)


@app.post("/api/rules")
def update_rules():
    require_admin()
    data = request.get_json(silent=True) or {}
    if "suspicious_keywords" in data and isinstance(data["suspicious_keywords"], list):
        RULES["suspicious_keywords"] = [str(x).strip() for x in data["suspicious_keywords"] if str(x).strip()]
    if "high_risk_tlds" in data and isinstance(data["high_risk_tlds"], list):
        RULES["high_risk_tlds"] = [str(x).strip().lstrip(".") for x in data["high_risk_tlds"] if str(x).strip()]
    if "max_url_length" in data:
        try:
            RULES["max_url_length"] = int(data["max_url_length"])
        except (TypeError, ValueError):
            pass
    if "max_query_params" in data:
        try:
            RULES["max_query_params"] = int(data["max_query_params"])
        except (TypeError, ValueError):
            pass
    return jsonify({"success": True, "rules": RULES})


@app.get("/api/network-status")
def network_status():
    """
    Quick, lightweight network check (NOT full Ookla-style speedtest).
    - Tries small HTTP requests to common endpoints
    - Measures latency and approximate download speed
    """
    tests = []
    urls = ["https://www.google.com/generate_204", "https://1.1.1.1"]

    for url in urls:
        start = time.perf_counter()
        try:
            resp = requests.get(url, timeout=5)
            elapsed_ms = (time.perf_counter() - start) * 1000
            tests.append(
                {
                    "url": url,
                    "ok": True,
                    "status": resp.status_code,
                    "latency_ms": round(elapsed_ms, 2),
                }
            )
        except Exception as exc:  # pragma: no cover - best effort
            tests.append({"url": url, "ok": False, "error": str(exc)})

    # Simple mini-speed test: download small amount of data from a fast endpoint
    speed_mbps = None
    try:
        test_url = "https://www.google.com/images/branding/googlelogo/1x/googlelogo_color_272x92dp.png"
        start = time.perf_counter()
        resp = requests.get(test_url, timeout=5)
        elapsed = time.perf_counter() - start
        if resp.ok and elapsed > 0:
            size_bytes = len(resp.content)
            speed_mbps = round((size_bytes * 8) / (elapsed * 1024 * 1024), 2)
    except Exception:
        speed_mbps = None

    connected = any(t.get("ok") for t in tests)
    return jsonify(
        {
            "connected": connected,
            "tests": tests,
            "approx_download_mbps": speed_mbps,
            "note": "Quick HTTP-based check only. For full speed test use tools like Ookla separately.",
        }
    )


@app.post("/api/threat-check")
def threat_check():
    """
    Basic dummy threat check endpoint.
    You send a JSON body: {"url": "https://example.com"}
    It returns a fake risk score and status.
    """
    data = request.get_json(silent=True) or {}
    url = data.get("url", "")

    # ---- Rule-based URL analysis (no external APIs, safe for college demo) ----
    reasons = []
    score = 0

    try:
        parsed = urlparse(url if "://" in url else f"http://{url}")
    except Exception:
        return jsonify(
            {
                "url": url,
                "risk_score": 0,
                "level": "low",
                "reasons": ["Invalid URL format"],
                "scheme": None,
                "host": None,
                "tld": None,
            }
        )

    host = parsed.hostname or ""
    scheme = parsed.scheme or ""
    path = parsed.path or ""
    query = parsed.query or ""

    # 1) HTTP vs HTTPS
    if scheme == "http":
        score += 3
        reasons.append("Uses HTTP (no encryption)")
    elif scheme == "https":
        reasons.append("Uses HTTPS (encrypted connection)")

    # 2) Suspicious keywords in URL (configurable)
    suspicious_keywords = RULES.get("suspicious_keywords", [])
    hits = [k for k in suspicious_keywords if k in url.lower()]
    if hits:
        score += 3
        reasons.append(f"Suspicious keywords found: {', '.join(hits)}")

    # 3) TLD based heuristic (configurable)
    tld = None
    if "." in host:
        tld = host.split(".")[-1]
        high_risk_tlds = set(RULES.get("high_risk_tlds", []))
        common_tlds = set(RULES.get("common_tlds", []))
        if tld in high_risk_tlds:
            score += 3
            reasons.append(f"TLD '.{tld}' is often abused for spam/phishing")
        elif tld not in common_tlds:
            score += 1
            reasons.append(f"Uncommon TLD '.{tld}'")

    # 4) Raw IP address as host
    try:
        if host:
            ipaddress.ip_address(host)
            score += 2
            reasons.append("URL uses bare IP address instead of domain name")
    except ValueError:
        # not an IP, ignore
        pass

    # 5) Long / complex URL
    if len(url) > RULES.get("max_url_length", 100):
        score += 2
        reasons.append("URL length is unusually long")

    # 6) Many query parameters
    params = parse_qs(query)
    if len(params) >= RULES.get("max_query_params", 5):
        score += 2
        reasons.append("URL contains many query parameters")

    # Normalize score to 0–10
    risk_score = max(0, min(10, score))
    level = "low"
    if risk_score >= RULES.get("high_risk_threshold", 8):
        level = "high"
    elif risk_score >= RULES.get("medium_risk_threshold", 4):
        level = "medium"

    # Save to database
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        INSERT INTO url_scans (url, risk_score, level, reasons)
        VALUES (?, ?, ?, ?)
    """, (url, risk_score, level, json.dumps(reasons)))
    conn.commit()
    conn.close()
    
    # If high risk, also push an event + alert so UI updates
    if level == "high":
        event = {
            "source_ip": "203.0.113.{}".format(len(TRAFFIC_LOGS) + 20),
            "port": 443,
            "type": "Suspicious URL scan",
            "level": "high",
        }
        TRAFFIC_LOGS.append(event)
        
        # Save to database
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("""
            INSERT INTO traffic_logs (source_ip, port, type, level)
            VALUES (?, ?, ?, ?)
        """, (event["source_ip"], event["port"], event["type"], event["level"]))
        conn.commit()
        conn.close()
        
        # Save alert with priority
        alert_data = {
            "title": "High-Risk URL Detected",
            "message": f"URL '{url}' flagged as high risk (score {risk_score}).",
            "priority": "high"
        }
        ALERTS.append(alert_data)
        
        # Save to database
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("""
            INSERT INTO alerts (title, message, priority)
            VALUES (?, ?, ?)
        """, (alert_data["title"], alert_data["message"], alert_data["priority"]))
        conn.commit()
        conn.close()

    if not reasons:
        reasons.append("No obvious red flags detected by rule-based checks")

    return jsonify(
        {
            "url": url,
            "risk_score": risk_score,
            "level": level,
            "scheme": scheme,
            "host": host,
            "tld": tld,
            "reasons": reasons,
            "message": "Rule-based local analysis only. No external threat intelligence used.",
        }
    )


@app.post("/api/simulate-attack")
def simulate_attack():
    """
    Fake attack simulation: add a new high-risk event + alert.
    """
    data = request.get_json(silent=True) or {}
    attack_type = data.get("type", "SMB exploitation attempt")
    
    event = {
        "source_ip": "45.12.34.{}".format(len(TRAFFIC_LOGS) + 10),
        "port": 445,
        "type": attack_type,
        "level": "high",
    }
    TRAFFIC_LOGS.append(event)
    
    # Save to database
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        INSERT INTO traffic_logs (source_ip, port, type, level)
        VALUES (?, ?, ?, ?)
    """, (event["source_ip"], event["port"], event["type"], event["level"]))
    conn.commit()
    conn.close()
    
    alert_data = {
        "title": "Simulated Attack Detected",
        "message": f"High-risk event from {event['source_ip']} on port {event['port']} ({event['type']}).",
        "priority": "high"
    }
    ALERTS.append(alert_data)
    
    # Save alert to database
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        INSERT INTO alerts (title, message, priority)
        VALUES (?, ?, ?)
    """, (alert_data["title"], alert_data["message"], alert_data["priority"]))
    conn.commit()
    conn.close()
    
    return jsonify(event)


# Helper function to check allowed file extensions
def allowed_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXTENSIONS

# File scan endpoint
@app.post("/api/file-scan")
def file_scan():
    """
    Scan uploaded file for threats.
    """
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400
    
    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400
    
    if not allowed_file(file.filename):
        return jsonify({"error": "File type not allowed"}), 400
    
    # Save file
    filename = secure_filename(file.filename)
    filepath = os.path.join(app.config["UPLOAD_FOLDER"], filename)
    file.save(filepath)
    
    # Get file info
    file_size = os.path.getsize(filepath)
    file_type = mimetypes.guess_type(filename)[0] or "unknown"
    ext = filename.rsplit(".", 1)[1].lower() if "." in filename else ""
    
    # Calculate file hash
    with open(filepath, "rb") as f:
        file_hash = hashlib.sha256(f.read()).hexdigest()
    
    # Threat analysis (rule-based simulation)
    threats = []
    risk_score = 0
    level = "low"
    
    # Check file extension
    dangerous_extensions = ["exe", "dll", "bat", "cmd", "scr", "vbs", "js"]
    if ext in dangerous_extensions:
        risk_score += 4
        threats.append(f"File extension '.{ext}' is commonly used for executables")
    
    # Check file size (very large files might be suspicious)
    if file_size > 10 * 1024 * 1024:  # > 10MB
        risk_score += 1
        threats.append("File size is unusually large")
    
    # Check for suspicious keywords in filename
    suspicious_keywords = ["virus", "malware", "trojan", "hack", "crack", "keygen"]
    filename_lower = filename.lower()
    hits = [kw for kw in suspicious_keywords if kw in filename_lower]
    if hits:
        risk_score += 3
        threats.append(f"Suspicious keywords in filename: {', '.join(hits)}")
    
    # Read file content for text-based analysis (limited to text files)
    if ext in ["txt", "js", "html", "css", "py", "java", "cpp", "c", "php"]:
        try:
            with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                content = f.read(10000)  # Read first 10KB
                content_lower = content.lower()
                
                # Check for suspicious patterns
                suspicious_patterns = [
                    "eval(", "exec(", "system(", "shell_exec",
                    "base64_decode", "document.write", "<script>",
                    "onerror=", "javascript:", "data:text/html"
                ]
                pattern_hits = [p for p in suspicious_patterns if p in content_lower]
                if pattern_hits:
                    risk_score += 3
                    threats.append(f"Suspicious code patterns detected: {', '.join(pattern_hits[:3])}")
        except:
            pass
    
    # Normalize score
    risk_score = max(0, min(10, risk_score))
    if risk_score >= 8:
        level = "high"
    elif risk_score >= 4:
        level = "medium"
    
    if not threats:
        threats.append("No obvious threats detected by rule-based analysis")
    
    # Save to database
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        INSERT INTO file_scans (filename, file_type, file_size, risk_score, level, threats, file_hash)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (filename, file_type, file_size, risk_score, level, json.dumps(threats), file_hash))
    conn.commit()
    conn.close()
    
    # If high risk, create alert
    if level == "high":
        conn = sqlite3.connect(DB_PATH)
        c = conn.cursor()
        c.execute("""
            INSERT INTO alerts (title, message, priority)
            VALUES (?, ?, ?)
        """, (f"High-Risk File Detected: {filename}", 
              f"File '{filename}' flagged as high risk (score {risk_score}). Threats: {', '.join(threats[:2])}", 
              "high"))
        conn.commit()
        conn.close()
    
    return jsonify({
        "filename": filename,
        "file_type": file_type,
        "file_size": file_size,
        "file_hash": file_hash,
        "risk_score": risk_score,
        "level": level,
        "threats": threats,
        "message": "Rule-based file analysis. For production, use professional antivirus APIs."
    })

# History endpoints
@app.get("/api/history/url-scans")
def get_url_scan_history():
    """Get URL scan history"""
    limit = request.args.get("limit", 50, type=int)
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        SELECT url, risk_score, level, reasons, timestamp 
        FROM url_scans 
        ORDER BY timestamp DESC 
        LIMIT ?
    """, (limit,))
    rows = c.fetchall()
    conn.close()
    
    scans = [
        {
            "url": row[0],
            "risk_score": row[1],
            "level": row[2],
            "reasons": json.loads(row[3]) if row[3] else [],
            "timestamp": row[4]
        }
        for row in rows
    ]
    return jsonify({"scans": scans})

@app.get("/api/history/file-scans")
def get_file_scan_history():
    """Get file scan history"""
    limit = request.args.get("limit", 50, type=int)
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        SELECT filename, file_type, file_size, risk_score, level, threats, timestamp 
        FROM file_scans 
        ORDER BY timestamp DESC 
        LIMIT ?
    """, (limit,))
    rows = c.fetchall()
    conn.close()
    
    scans = [
        {
            "filename": row[0],
            "file_type": row[1],
            "file_size": row[2],
            "risk_score": row[3],
            "level": row[4],
            "threats": json.loads(row[5]) if row[5] else [],
            "timestamp": row[6]
        }
        for row in rows
    ]
    return jsonify({"scans": scans})

@app.get("/api/history/alerts")
def get_alert_history():
    """Get all alerts (including resolved)"""
    limit = request.args.get("limit", 100, type=int)
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("""
        SELECT title, message, priority, status, timestamp 
        FROM alerts 
        ORDER BY timestamp DESC 
        LIMIT ?
    """, (limit,))
    rows = c.fetchall()
    conn.close()
    
    alerts = [
        {
            "title": row[0],
            "message": row[1],
            "priority": row[2],
            "status": row[3],
            "timestamp": row[4]
        }
        for row in rows
    ]
    return jsonify({"alerts": alerts})

# Alert management
@app.post("/api/alerts/<int:alert_id>/resolve")
def resolve_alert(alert_id):
    """Mark alert as resolved"""
    require_admin()
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("UPDATE alerts SET status = 'resolved' WHERE id = ?", (alert_id,))
    conn.commit()
    conn.close()
    return jsonify({"success": True})

@app.post("/api/alerts/<int:alert_id>/delete")
def delete_alert(alert_id):
    """Delete alert"""
    require_admin()
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    c.execute("DELETE FROM alerts WHERE id = ?", (alert_id,))
    conn.commit()
    conn.close()
    return jsonify({"success": True})

# Export/Report endpoints
@app.get("/api/export/report")
def export_report():
    """Generate comprehensive security report"""
    conn = sqlite3.connect(DB_PATH)
    c = conn.cursor()
    
    # Get summary data
    c.execute("SELECT COUNT(*) FROM traffic_logs")
    total_events = c.fetchone()[0]
    
    c.execute("SELECT COUNT(*) FROM traffic_logs WHERE level = 'high'")
    high_risk_events = c.fetchone()[0]
    
    c.execute("SELECT COUNT(*) FROM alerts WHERE status = 'active'")
    active_alerts = c.fetchone()[0]
    
    c.execute("SELECT COUNT(*) FROM url_scans WHERE level = 'high'")
    high_risk_urls = c.fetchone()[0]
    
    c.execute("SELECT COUNT(*) FROM file_scans WHERE level = 'high'")
    high_risk_files = c.fetchone()[0]
    
    # Get recent high-risk events
    c.execute("""
        SELECT source_ip, port, type, level, timestamp 
        FROM traffic_logs 
        WHERE level = 'high' 
        ORDER BY timestamp DESC 
        LIMIT 10
    """)
    recent_high_risk = [{"source_ip": r[0], "port": r[1], "type": r[2], "level": r[3], "timestamp": r[4]} 
                        for r in c.fetchall()]
    
    # Get recent alerts
    c.execute("""
        SELECT title, message, priority, timestamp 
        FROM alerts 
        WHERE status = 'active' 
        ORDER BY timestamp DESC 
        LIMIT 10
    """)
    recent_alerts = [{"title": r[0], "message": r[1], "priority": r[2], "timestamp": r[3]} 
                     for r in c.fetchall()]
    
    conn.close()
    
    report = {
        "generated_at": datetime.now().isoformat(),
        "summary": {
            "total_events": total_events,
            "high_risk_events": high_risk_events,
            "active_alerts": active_alerts,
            "high_risk_urls": high_risk_urls,
            "high_risk_files": high_risk_files
        },
        "recent_high_risk_events": recent_high_risk,
        "recent_alerts": recent_alerts
    }
    
    return jsonify(report)

if __name__ == "__main__":
    # Basic dev server, can be updated later
    app.run(host="0.0.0.0", port=5000, debug=True)

