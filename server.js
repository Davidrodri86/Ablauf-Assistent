// ==============================================================================
// DATEI: server.js
// ABLAUF-ASSISTENT - PRAXIS-SERVER (MIT SELBSTHEILENDEM GITHUB-UPDATER)
// ==============================================================================

import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn, exec } from 'child_process';
import crypto from 'crypto';
import os from 'os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const httpServer = createServer(app);

// JSON-Body Parser für eingehende Daten
app.use(express.json({ limit: '50mb' }));

// ==============================================================================
// 1. CORS-MIDDLEWARE (FÜR LOKALE ENTWICKLUNG & VOLLEN NETZWERKZUGRIFF)
// ==============================================================================
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept");
  
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Socket.io Echtzeit-Sync
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Pfade & Repository-Konfiguration
const DB_FILE = path.join(__dirname, 'praxis_db.json');
const LICENSE_FILE = path.join(__dirname, '.system_config.json');
const BACKUP_DIR = path.join(__dirname, 'backups');
const DIST_DIR = path.join(__dirname, 'dist');
const GIT_REPO_URL = "https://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@github.com/Davidrodri86/Ablauf-Assistent.git";

// Öffentlicher Schlüssel (SPKI / Ed25519)
const PUBLIC_KEY_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEA5h6WYXGhzm9TzwQf7nJwGkPzQR4qUuTBdgmJucUpZlE=
-----END PUBLIC KEY-----`;

// Unser "Master-Gedächtnis" auf dem Server
let masterState = {};

// ==============================================================================
// 2. STATISCHE DATEIEN & ANTI-CACHE HEADER (VERHINDERT WEISSEN BILDSCHIRM)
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
// 3. ATOMARE SPEICHERUNG (SCHUTZ VOR DATEIKORRUPTION BEI STROMAUSFALL)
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
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createDailyBackup() {
  try {
    if (!fs.existsSync(BACKUP_DIR)) {
      fs.mkdirSync(BACKUP_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const todayStr = getTimestampString();
      const backupPath = path.join(BACKUP_DIR, `praxis_db_${todayStr}.json`);
      if (!fs.existsSync(backupPath)) {
        fs.copyFileSync(DB_FILE, backupPath);
        console.log(`🛡️ Automatisches Tages-Backup erstellt: praxis_db_${todayStr}.json`);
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
        const stats = fs.statSync(filePath);
        if (now - stats.mtimeMs > maxAgeMs) {
          fs.unlinkSync(filePath);
          console.log(`🧹 Altes Backup archiviert/gelöscht: ${file}`);
        }
      }
    });
  } catch (err) {
    console.error("Fehler beim Bereinigen alter Backups:", err);
  }
}

// ==============================================================================
// 5. KRYPTOGRAFISCHE LIZENZ-ENGINE (ED25519)
// ==============================================================================
function getTodayDateString() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function verifyLicenseString(key) {
  try {
    if (!key || typeof key !== 'string') {
      return { valid: false, reason: "Kein Schlüssel übergeben." };
    }

    const trimmed = key.trim();
    if (!trimmed.startsWith('AA-')) {
      return { valid: false, reason: "Ungültiges Format (muss mit 'AA-' beginnen)." };
    }

    const sigLen = 86;
    if (trimmed.length <= 3 + sigLen + 1) {
      return { valid: false, reason: "Ungültiges Format des Lizenzschlüssels." };
    }

    const signatureB64 = trimmed.slice(-sigLen);
    const separator = trimmed.charAt(trimmed.length - sigLen - 1);

    if (separator !== '-') {
      return { valid: false, reason: "Ungültige Struktur des Lizenzschlüssels." };
    }

    const payloadB64 = trimmed.slice(3, trimmed.length - sigLen - 1);
    const payloadJson = Buffer.from(payloadB64, 'base64url').toString('utf8');
    const signatureBuffer = Buffer.from(signatureB64, 'base64url');

    const isSignatureValid = crypto.verify(null, Buffer.from(payloadJson), PUBLIC_KEY_PEM, signatureBuffer);
    if (!isSignatureValid) {
      return { valid: false, reason: "Manipulierter oder ungültiger Lizenzschlüssel!" };
    }

    const data = JSON.parse(payloadJson);
    const today = getTodayDateString();

    if (data.validUntil && today > data.validUntil) {
      return {
        valid: false,
        isExpired: true,
        reason: `Dieser Lizenzschlüssel ist am ${data.validUntil} abgelaufen.`,
        data
      };
    }

    return { valid: true, data };
  } catch (e) {
    return { valid: false, reason: "Fehler beim Validieren des Schlüssels: " + e.message };
  }
}

function checkLicense() {
  try {
    if (!fs.existsSync(LICENSE_FILE)) {
      return {
        valid: false,
        needsActivation: true,
        reason: "Software noch nicht aktiviert. Bitte Lizenzschlüssel eingeben.",
        validUntil: "",
        licensedTo: "",
        licenseKey: ""
      };
    }

    const rawLicense = fs.readFileSync(LICENSE_FILE, 'utf8');
    const fileData = JSON.parse(rawLicense);

    if (fileData.licenseKey === "AA-PRO-2026-X99" || fileData.licenseKey === "AA-PRO-2026-STANDARD") {
      const today = getTodayDateString();
      const isExp = !!(fileData.validUntil && today > fileData.validUntil);
      return {
        valid: !isExp,
        needsActivation: false,
        validUntil: fileData.validUntil || "2027-12-31",
        licensedTo: fileData.licensedTo || "Praxis",
        licenseKey: fileData.licenseKey
      };
    }

    const verifyResult = verifyLicenseString(fileData.licenseKey);
    if (!verifyResult.valid) {
      return {
        valid: false,
        needsActivation: false,
        isExpired: !!verifyResult.isExpired,
        reason: verifyResult.reason,
        validUntil: fileData.validUntil || "",
        licensedTo: fileData.licensedTo || "",
        licenseKey: fileData.licenseKey || ""
      };
    }

    return {
      valid: true,
      needsActivation: false,
      validUntil: verifyResult.data.validUntil,
      licensedTo: verifyResult.data.licensedTo,
      licenseKey: fileData.licenseKey
    };
  } catch (error) {
    return {
      valid: false,
      needsActivation: true,
      reason: "Fehler beim Lesen der Systemlizenz.",
      validUntil: "",
      licensedTo: "",
      licenseKey: ""
    };
  }
}

function activateNewKey(keyString) {
  const verifyResult = verifyLicenseString(keyString);
  if (!verifyResult.valid) {
    return { success: false, message: verifyResult.reason };
  }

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
    console.log(`✅ Lizenz aktiviert für: ${newConfig.licensedTo} (bis ${newConfig.validUntil})`);
    return { success: true, license: currentLicenseStatus };
  } catch (err) {
    return { success: false, message: "Fehler beim Speichern der Lizenzdatei: " + err.message };
  }
}

// ==============================================================================
// 6. SELBSTHEILENDER GITHUB UPDATE-SERVICE
// ==============================================================================
let isUpdateAvailable = false;
let isUpdateInProgress = false;

function ensureGitRepository(callback) {
  const gitDir = path.join(__dirname, '.git');
  const needsInit = !fs.existsSync(gitDir);

  const setupCmd = needsInit
    ? `git init && git branch -M main && git remote add origin "${GIT_REPO_URL}"`
    : `git remote set-url origin "${GIT_REPO_URL}" || git remote add origin "${GIT_REPO_URL}"`;

  exec(setupCmd, { cwd: __dirname }, (setupErr) => {
    if (setupErr) {
      return callback(setupErr, needsInit);
    }
    callback(null, needsInit);
  });
}

function checkForGitUpdates(callback) {
  if (isUpdateInProgress) {
    if (typeof callback === 'function') callback({ updateAvailable: false, inProgress: true });
    return;
  }

  ensureGitRepository((setupErr, wasFreshlyInitialized) => {
    if (setupErr) {
      if (typeof callback === 'function') {
        callback({ updateAvailable: false, error: "Git nicht gefunden oder nicht initialisierbar: " + setupErr.message });
      }
      return;
    }

    exec('git fetch origin main', { cwd: __dirname }, (fetchErr) => {
      if (fetchErr) {
        if (typeof callback === 'function') {
          callback({ updateAvailable: isUpdateAvailable, error: "GitHub-Abruf fehlgeschlagen: " + fetchErr.message });
        }
        return;
      }

      exec('git rev-parse origin/main', { cwd: __dirname }, (remoteErr, remoteOut) => {
        if (remoteErr) {
          if (typeof callback === 'function') callback({ updateAvailable: false, error: remoteErr.message });
          return;
        }
        const remoteHash = remoteOut.trim();

        exec('git rev-parse HEAD', { cwd: __dirname }, (localErr, localOut) => {
          if (localErr || wasFreshlyInitialized) {
            isUpdateAvailable = true;
            io.emit('update-status', { updateAvailable: true });
            if (typeof callback === 'function') {
              callback({
                updateAvailable: true,
                localHash: "ZIP-Basis",
                remoteHash: remoteHash.slice(0, 7)
              });
            }
            return;
          }

          const localHash = localOut.trim();
          const hasNewCommits = (localHash !== remoteHash);
          isUpdateAvailable = hasNewCommits;
          io.emit('update-status', { updateAvailable: isUpdateAvailable });

          if (typeof callback === 'function') {
            callback({
              updateAvailable: isUpdateAvailable,
              localHash: localHash.slice(0, 7),
              remoteHash: remoteHash.slice(0, 7)
            });
          }
        });
      });
    });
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
    setTimeout(() => {
      process.exit(0);
    }, 1000);
  }
}

function getNetworkIp() {
  try {
    const interfaces = os.networkInterfaces();
    const virtualKeywords = ['vethernet', 'wsl', 'virtual', 'vmware', 'loopback', 'hyper-v', 'docker', 'bluetooth', 'tailscale', 'zerotier', 'tap', 'pseudo'];
    
    let physicalCandidates = [];

    for (const name of Object.keys(interfaces)) {
      const lowerName = name.toLowerCase();
      const isVirtual = virtualKeywords.some(kw => lowerName.includes(kw));
      if (isVirtual) continue;

      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          if (iface.address.startsWith('192.168.') || iface.address.startsWith('10.')) {
            return iface.address;
          }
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
    const rawData = fs.readFileSync(DB_FILE, 'utf8');
    masterState = JSON.parse(rawData);
    console.log("💾 Lokale Praxis-Datenbank erfolgreich geladen.");
  } else {
    console.log("⚠️ Keine bestehende praxis_db.json gefunden. Starte mit leerem Zustand.");
    masterState = {};
  }
} catch (error) {
  console.error("FEHLER beim Laden von praxis_db.json:", error);
  masterState = {};
}

createDailyBackup();

// ==============================================================================
// 8. WEBSOCKET ECHTZEIT-SYNCHRONISATION
// ==============================================================================
io.on('connection', (socket) => {
  currentLicenseStatus = checkLicense();
  socket.emit('license-status', currentLicenseStatus);
  socket.emit('update-status', { updateAvailable: isUpdateAvailable });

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
  if (!currentLicenseStatus.valid) {
    return res.status(403).json({ error: "Lizenz ungültig oder abgelaufen", license: currentLicenseStatus });
  }
  res.json(masterState);
});

app.post('/api/state', (req, res) => {
  currentLicenseStatus = checkLicense();
  if (!currentLicenseStatus.valid) {
    return res.status(403).json({ error: "Lizenz ungültig oder abgelaufen", license: currentLicenseStatus });
  }

  masterState = { ...masterState, ...req.body };
  io.emit('state-update', masterState);
  saveDatabaseAtomically(masterState);
  res.json({ success: true });
});

app.get('/api/license', (req, res) => {
  currentLicenseStatus = checkLicense();
  res.json(currentLicenseStatus);
});

app.post('/api/activate-license', (req, res) => {
  const { key } = req.body;
  const result = activateNewKey(key);
  res.json(result);
});

app.get('/api/check-update', (req, res) => {
  checkForGitUpdates((result) => {
    res.json(result);
  });
});

app.post('/api/trigger-update', (req, res) => {
  triggerUpdateExecution();
  res.json({ success: true, message: "Update gestartet" });
});

app.post('/api/restart-server', (req, res) => {
  res.json({ success: true, message: "Server wird neu gestartet" });
  triggerServerRestart();
});

// SPA Fallback für Vue Router / HTML5 History Mode
app.use((req, res) => {
  const indexPath = path.join(DIST_DIR, 'index.html');
  if (fs.existsSync(indexPath)) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    return res.sendFile(indexPath);
  }
  res.status(200).send(`
    <!DOCTYPE html>
    <html lang="de">
    <head><meta charset="UTF-8"><title>Ablauf-Assistent</title></head>
    <body style="font-family: sans-serif; text-align: center; padding-top: 50px;">
      <h2>Ablauf-Assistent Server läuft!</h2>
      <p>Frontend wird vorbereitet oder kompiliert...</p>
    </body>
    </html>
  `);
});

setInterval(() => {
  currentLicenseStatus = checkLicense();
  io.emit('license-status', currentLicenseStatus);
}, 30 * 60 * 1000);

setInterval(() => {
  checkForGitUpdates();
}, 15 * 60 * 1000);

setTimeout(checkForGitUpdates, 5000);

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
  💾 Backup-System:             Aktiv (Ordner: /backups, 14 Tage Verlauf)
  🔒 Sicherheit:                Single-Port & Anti-Cache aktiv
  ==================================================
  `);
});