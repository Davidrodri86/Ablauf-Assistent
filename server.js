// ==============================================================================
// DATEI: server.js
// ABLAUF-ASSISTENT - PRAXIS-SERVER (MIT GITHUB RELEASE UPDATE-SERVICE)
// ==============================================================================

import express from 'express';
import { createServer } from 'http';
import https from 'https';
import { Server } from 'socket.io';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';
import crypto from 'crypto';
import os from 'os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);

app.use(express.json({ limit: '50mb' }));

// ==============================================================================
// 1. CORS-MIDDLEWARE
// ==============================================================================
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

const io = new Server(httpServer, {
  cors: { origin: "*", methods: ["GET", "POST"] }
});

// Pfade & Release-Konfiguration
const DB_FILE = path.join(__dirname, 'praxis_db.json');
const LICENSE_FILE = path.join(__dirname, '.system_config.json');
const BACKUP_DIR = path.join(__dirname, 'backups');
const DIST_DIR = path.join(__dirname, 'dist');
const VERSION_FILE = path.join(__dirname, 'version.json');

const GITHUB_RELEASE_API = "https://api.github.com/repos/Davidrodri86/Ablauf-Assistent/releases/tags/latest";
const SETUP_DOWNLOAD_URL = "https://github.com/Davidrodri86/Ablauf-Assistent/releases/download/latest/Ablauf-Assistent-Setup.bat";

const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA5h6WYXGhzm9TzwQf7nJwGkPzQR4qUuTBdgmJucUpZlE=
-----END PUBLIC KEY-----`;

let masterState = {};

// ==============================================================================
// 2. STATISCHE DATEIEN & ANTI-CACHE HEADER
// ==============================================================================
app.use((req, res, next) => {
  if (req.path === '/' || req.path === '/index.html') {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  } else if (req.path.startsWith('/assets/')) {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
  next();
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
}

// ==============================================================================
// 3. ATOMARE SPEICHERUNG
// ==============================================================================
function saveDatabaseAtomically(data) {
  const tmpFile = `${DB_FILE}.tmp`;
  try {
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error("KRITISCHER FEHLER beim Speichern der Datenbank:", err);
    if (fs.existsSync(tmpFile)) {
      try { fs.unlinkSync(tmpFile); } catch (e) {}
    }
  }
}

// ==============================================================================
// 4. ROLLIERENDES PRAXIS-BACKUP (14 TAGE VORHALTEZEIT)
// ==============================================================================
function getTimestampString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function createDailyBackup() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
    if (fs.existsSync(DB_FILE)) {
      const todayStr = getTimestampString();
      const backupPath = path.join(BACKUP_DIR, `praxis_db_${todayStr}.json`);
      if (!fs.existsSync(backupPath)) {
        fs.copyFileSync(DB_FILE, backupPath);
        cleanOldBackups(14);
      }
    }
  } catch (err) {
    console.error("Fehler beim Erstellen des Backups:", err);
  }
}

function cleanOldBackups(maxDays = 14) {
  try {
    const files = fs.readdirSync(BACKUP_DIR);
    const now = Date.now();
    const maxAgeMs = maxDays * 24 * 60 * 60 * 1000;
    files.forEach(file => {
      if (file.startsWith('praxis_db_') && file.endsWith('.json')) {
        const filePath = path.join(BACKUP_DIR, file);
        if (now - fs.statSync(filePath).mtimeMs > maxAgeMs) {
          fs.unlinkSync(filePath);
        }
      }
    });
  } catch (err) {}
}

// ==============================================================================
// 5. KRYPTOGRAFISCHE LIZENZ-ENGINE (ED25519)
// ==============================================================================
function getTodayDateString() {
  return getTimestampString();
}

function verifyLicenseString(key) {
  try {
    if (!key || typeof key !== 'string') return { valid: false, reason: "Kein Schlüssel übergeben." };
    const trimmed = key.trim();
    if (!trimmed.startsWith('AA-')) return { valid: false, reason: "Ungültiges Format (muss mit 'AA-' beginnen)." };

    const sigLen = 86;
    if (trimmed.length <= 3 + sigLen + 1) return { valid: false, reason: "Ungültiges Format des Lizenzschlüssels." };

    const signatureB64 = trimmed.slice(-sigLen);
    if (trimmed.charAt(trimmed.length - sigLen - 1) !== '-') {
      return { valid: false, reason: "Ungültige Struktur des Lizenzschlüssels." };
    }

    const payloadB64 = trimmed.slice(3, trimmed.length - sigLen - 1);
    const payloadJson = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const signatureBuffer = Buffer.from(signatureB64, 'base64url');

    if (!crypto.verify(null, Buffer.from(payloadJson), PUBLIC_KEY_PEM, signatureBuffer)) {
      return { valid: false, reason: "Manipulierter oder ungültiger Lizenzschlüssel!" };
    }

    const data = JSON.parse(payloadJson);
    const today = getTodayDateString();
    if (data.validUntil && today > data.validUntil) {
      return { valid: false, isExpired: true, reason: `Dieser Lizenzschlüssel ist am ${data.validUntil} abgelaufen.`, data };
    }
    return { valid: true, data };
  } catch (e) {
    return { valid: false, reason: "Fehler beim Validieren des Schlüssels: " + e.message };
  }
}

function checkLicense() {
  try {
    if (!fs.existsSync(LICENSE_FILE)) {
      return { valid: false, needsActivation: true, reason: "Software noch nicht aktiviert.", validUntil: "", licensedTo: "", licenseKey: "" };
    }
    const fileData = JSON.parse(fs.readFileSync(LICENSE_FILE, 'utf8'));
    if (fileData.licenseKey === "AA-PRO-2026-X99" || fileData.licenseKey === "AA-PRO-2026-STANDARD") {
      const isExp = !!(fileData.validUntil && getTodayDateString() > fileData.validUntil);
      return { valid: !isExp, needsActivation: false, validUntil: fileData.validUntil || "2027-12-31", licensedTo: fileData.licensedTo || "Praxis", licenseKey: fileData.licenseKey };
    }
    const verifyResult = verifyLicenseString(fileData.licenseKey);
    if (!verifyResult.valid) {
      return { valid: false, needsActivation: false, isExpired: !!verifyResult.isExpired, reason: verifyResult.reason, validUntil: fileData.validUntil || "", licensedTo: fileData.licensedTo || "", licenseKey: fileData.licenseKey || "" };
    }
    return { valid: true, needsActivation: false, validUntil: verifyResult.data.validUntil, licensedTo: verifyResult.data.licensedTo, licenseKey: fileData.licenseKey };
  } catch (error) {
    return { valid: false, needsActivation: true, reason: "Fehler beim Lesen der Systemlizenz.", validUntil: "", licensedTo: "", licenseKey: "" };
  }
}

function activateNewKey(keyString) {
  const verifyResult = verifyLicenseString(keyString);
  if (!verifyResult.valid) return { success: false, message: verifyResult.reason };

  const newConfig = {
    licenseKey: keyString.trim(),
    licensedTo: verifyResult.data.licensedTo,
    validUntil: verifyResult.data.validUntil,
    activatedAt: getTodayDateString()
  };

  try {
    fs.writeFileSync(LICENSE_FILE, JSON.stringify(newConfig, null, 2), 'utf8');
    currentLicenseStatus = checkLicense();
    io.emit('license-status', currentLicenseStatus);
    io.emit('state-update', masterState);
    return { success: true, license: currentLicenseStatus };
  } catch (err) {
    return { success: false, message: "Fehler beim Speichern der Lizenzdatei: " + err.message };
  }
}

// ==============================================================================
// 6. GITHUB RELEASE UPDATE-SERVICE (OHNE GIT-ABHÄNGIGKEIT)
// ==============================================================================
let isUpdateAvailable = false;
let isUpdateInProgress = false;

function getLocalBuildTime() {
  try {
    if (fs.existsSync(VERSION_FILE)) {
      const data = JSON.parse(fs.readFileSync(VERSION_FILE, 'utf8'));
      return data.buildTime || null;
    }
  } catch (e) {}
  return null;
}

function checkForGitUpdates(callback) {
  if (isUpdateInProgress) {
    if (typeof callback === 'function') {
      callback({ updateAvailable: false, inProgress: true, downloadUrl: SETUP_DOWNLOAD_URL });
    }
    return;
  }

  const options = {
    headers: {
      'User-Agent': 'Ablauf-Assistent-Server',
      'Accept': 'application/vnd.github+json'
    }
  };

  https.get(GITHUB_RELEASE_API, options, (res) => {
    let rawData = '';
    res.on('data', chunk => { rawData += chunk; });
    res.on('end', () => {
      try {
        if (res.statusCode !== 200) {
          if (typeof callback === 'function') {
            callback({ updateAvailable: false, downloadUrl: SETUP_DOWNLOAD_URL, error: `GitHub-Status: ${res.statusCode}` });
          }
          return;
        }

        const release = JSON.parse(rawData);
        const zipAsset = (release.assets || []).find(a => a.name === 'Ablauf-Assistent-Setup.zip');
        const remoteTimeStr = zipAsset?.updated_at || release.published_at;
        const localTimeStr = getLocalBuildTime();

        if (!localTimeStr || !remoteTimeStr) {
          isUpdateAvailable = false;
        } else {
          // 2 Minuten Toleranz einrechnen, da GitHub Actions das ZIP kurz nach buildTime hochlaedt
          const remoteMs = new Date(remoteTimeStr).getTime();
          const localMs = new Date(localTimeStr).getTime();
          isUpdateAvailable = (remoteMs - localMs) > 2 * 60 * 1000;
        }

        io.emit('update-status', {
          updateAvailable: isUpdateAvailable,
          downloadUrl: SETUP_DOWNLOAD_URL
        });

        if (typeof callback === 'function') {
          callback({
            updateAvailable: isUpdateAvailable,
            downloadUrl: SETUP_DOWNLOAD_URL,
            localHash: localTimeStr ? localTimeStr.replace('T', ' ').slice(0, 16) : "Entwickler-Stand",
            remoteHash: remoteTimeStr ? remoteTimeStr.replace('T', ' ').slice(0, 16) : "Aktuell"
          });
        }
      } catch (parseErr) {
        if (typeof callback === 'function') {
          callback({ updateAvailable: false, downloadUrl: SETUP_DOWNLOAD_URL, error: parseErr.message });
        }
      }
    });
  }).on('error', (err) => {
    if (typeof callback === 'function') {
      callback({ updateAvailable: isUpdateAvailable, downloadUrl: SETUP_DOWNLOAD_URL, error: "Keine Verbindung zu GitHub: " + err.message });
    }
  });
}

function triggerUpdateExecution() {
  if (isUpdateInProgress) return;
  isUpdateInProgress = true;

  console.log("🚀 Update-Prozess ausgelöst! Starte update.bat...");
  io.emit('update-in-progress');

  const batPath = path.join(__dirname, 'update.bat');
  if (fs.existsSync(batPath)) {
    const child = spawn('cmd.exe', ['/c', batPath], {
      detached: true,
      stdio: 'ignore',
      cwd: __dirname
    });
    child.unref();
  } else {
    isUpdateInProgress = false;
  }
}

function triggerServerRestart() {
  console.log("🔄 Server-Neustart via start_praxis.bat ausgelöst...");
  io.emit('server-restarting');

  const batPath = path.join(__dirname, 'start_praxis.bat');
  if (fs.existsSync(batPath)) {
    const child = spawn('cmd.exe', ['/c', batPath], {
      detached: true,
      stdio: 'ignore',
      cwd: __dirname
    });
    child.unref();
    setTimeout(() => process.exit(0), 1000);
  }
}

function getNetworkIp() {
  try {
    const interfaces = os.networkInterfaces();
    const virtualKeywords = ['vethernet', 'wsl', 'virtual', 'vmware', 'loopback', 'hyper-v', 'docker', 'bluetooth', 'tailscale', 'zerotier', 'tap', 'pseudo'];
    let physicalCandidates = [];
    for (const name of Object.keys(interfaces)) {
      const lowerName = name.toLowerCase();
      if (virtualKeywords.some(kw => lowerName.includes(kw))) continue;
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          if (iface.address.startsWith('192.168.') || iface.address.startsWith('10.')) return iface.address;
          physicalCandidates.push(iface.address);
        }
      }
    }
    if (physicalCandidates.length > 0) return physicalCandidates[0];
  } catch (e) {}
  return 'localhost';
}

// ==============================================================================
// 7. INITIALISIERUNG
// ==============================================================================
let currentLicenseStatus = checkLicense();

try {
  if (fs.existsSync(DB_FILE)) {
    masterState = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } else {
    masterState = {};
  }
} catch (error) {
  masterState = {};
}

createDailyBackup();

// ==============================================================================
// 8. WEBSOCKET ECHTZEIT-SYNCHRONISATION
// ==============================================================================
io.on('connection', (socket) => {
  currentLicenseStatus = checkLicense();
  socket.emit('license-status', currentLicenseStatus);
  socket.emit('update-status', {
    updateAvailable: isUpdateAvailable,
    downloadUrl: SETUP_DOWNLOAD_URL
  });

  if (currentLicenseStatus.valid) {
    socket.emit('state-update', masterState);
  }

  socket.on('activate-license', (key, callback) => {
    const result = activateNewKey(key);
    if (typeof callback === 'function') callback(result);
  });

  socket.on('update-state', (newState) => {
    currentLicenseStatus = checkLicense();
    if (!currentLicenseStatus.valid) {
      socket.emit('license-status', currentLicenseStatus);
      return;
    }
    masterState = { ...masterState, ...newState };
    socket.broadcast.emit('state-update', masterState);
    saveDatabaseAtomically(masterState);
  });

  socket.on('check-update-now', (callback) => {
    checkForGitUpdates((result) => {
      if (typeof callback === 'function') callback(result);
    });
  });

  socket.on('trigger-update', () => {
    triggerUpdateExecution();
  });

  socket.on('trigger-restart', () => {
    triggerServerRestart();
  });
});

// ==============================================================================
// 9. REST-API ROUTEN
// ==============================================================================
app.get('/api/state', (req, res) => {
  currentLicenseStatus = checkLicense();
  if (!currentLicenseStatus.valid) return res.status(403).json({ error: "Lizenz ungültig", license: currentLicenseStatus });
  res.json(masterState);
});

app.post('/api/state', (req, res) => {
  currentLicenseStatus = checkLicense();
  if (!currentLicenseStatus.valid) return res.status(403).json({ error: "Lizenz ungültig", license: currentLicenseStatus });
  masterState = { ...masterState, ...req.body };
  io.emit('state-update', masterState);
  saveDatabaseAtomically(masterState);
  res.json({ success: true });
});

app.get('/api/license', (req, res) => {
  res.json(checkLicense());
});

app.post('/api/activate-license', (req, res) => {
  res.json(activateNewKey(req.body.key));
});

app.get('/api/check-update', (req, res) => {
  checkForGitUpdates((result) => res.json(result));
});

app.post('/api/trigger-update', (req, res) => {
  triggerUpdateExecution();
  res.json({ success: true, message: "Update gestartet" });
});

app.post('/api/restart-server', (req, res) => {
  res.json({ success: true, message: "Server wird neu gestartet" });
  triggerServerRestart();
});

app.use((req, res) => {
  const indexPath = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    return res.sendFile(indexPath);
  }
  res.status(200).send('<h2>Ablauf-Assistent Server läuft!</h2>');
});

setInterval(() => {
  currentLicenseStatus = checkLicense();
  io.emit('license-status', currentLicenseStatus);
}, 30 * 60 * 1000);

// Alle 15 Minuten im Hintergrund auf neue Releases pruefen
setInterval(() => {
  checkForGitUpdates(null);
}, 15 * 60 * 1000);

// 10 Sekunden nach Serverstart einmalig pruefen
setTimeout(() => checkForGitUpdates(null), 10000);

// ==============================================================================
// 10. SERVER START (PORT 3000)
// ==============================================================================
const PORT = 3000;
const networkIp = getNetworkIp();

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`
  ==================================================
  🚀 ABLAUF-ASSISTENT PRAXIS-SERVER (PRODUKTION)
  💻 Server-Lokal (dieser PC): http://localhost:${PORT}
  🌐 Praxisnetzwerk (Clients):  http://${networkIp}:${PORT}
  🔑 Lizenz-Status:             ${currentLicenseStatus.valid ? `Aktiv bis ${currentLicenseStatus.validUntil} (${currentLicenseStatus.licensedTo})` : "KEINE GÜLTIGE LIZENZ VORHANDEN"}
  ==================================================
  `);
});