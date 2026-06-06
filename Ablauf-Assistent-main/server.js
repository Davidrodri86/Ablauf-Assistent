import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import fs from 'fs';
import path from 'path';

const app = express();
const httpServer = createServer(app);

// Erlaube Verbindungen von jedem Tablet im Netzwerk
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Datei, in der der Praxis-Status als Backup gespeichert wird
const STATE_FILE = 'praxis_db.json';

// Unser "Master-Gedächtnis" auf dem Server
let masterState = {};

// Beim Start: Prüfen, ob schon alte Praxisdaten existieren und laden
try {
  if (fs.existsSync(STATE_FILE)) {
    const rawData = fs.readFileSync(STATE_FILE, 'utf8');
    masterState = JSON.parse(rawData);
    console.log("💾 Altes Praxis-Gedächtnis (praxis_db.json) erfolgreich geladen.");
  }
} catch (error) {
  console.log("⚠️ Konnte alte DB nicht laden. Starte mit leerem Gedächtnis.");
}

// Wenn sich ein neues Tablet/PC verbindet...
io.on('connection', (socket) => {
  console.log(`🟢 Neues Tablet verbunden: ${socket.id}`);

  // Schicke dem neuen Tablet sofort den aktuellen Praxis-Stand
  socket.emit('state-update', masterState);

  // Wenn ein Tablet einen Haken setzt oder etwas ändert...
  socket.on('update-state', (newState) => {
    // 1. Aktualisiere das Master-Gedächtnis auf dem Server
    masterState = { ...masterState, ...newState };
    
    // 2. Schicke den neuen Stand an ALLE ANDEREN Tablets (außer an das, was gerade gespeichert hat)
    socket.broadcast.emit('state-update', masterState);

    // 3. Speichere den Stand sicher auf der Festplatte des Servers (Backup bei Stromausfall)
    fs.writeFile(STATE_FILE, JSON.stringify(masterState), (err) => {
      if (err) console.error("Fehler beim Speichern der DB:", err);
    });
  });

  socket.on('disconnect', () => {
    console.log(`🔴 Tablet getrennt: ${socket.id}`);
  });
});

// Server auf Port 3000 starten
const PORT = 3000;
httpServer.listen(PORT, () => {
  console.log(`
  ==================================================
  🚀 PRAXIS-SERVER LÄUFT!
  📡 Warte auf Tablets auf Port: ${PORT}
  ==================================================
  `);
});