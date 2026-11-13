<!-- ============================================================ -->
<!-- DATEI: src/components/AdminSettings.vue                      -->
<!-- ============================================================ -->

<script setup>
import { ref } from 'vue';
import { io } from 'socket.io-client';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  roomsConfig,
  newRoom,
  addRoom,
  deleteRoom,
  newFailCategory,
  addFailCategory,
  deleteFailCategory,
  updateFailCategory,
  newHoliday,
  addHoliday,
  deleteHoliday,
  triggerResetProgress,
  triggerSetupWizard,
  exportSystemBackup,
  importSystemBackup,
  saveState
} = useAblaufState();

// Referenz auf das versteckte Datei-Eingabeelement für den Backup-Import
const fileInputRef = ref(null);

const triggerFileInput = () => {
  if (fileInputRef.value) {
    fileInputRef.value.click();
  }
};

// =========================================================
// UPDATE- & RESTART-STEUERUNG
// =========================================================
const isCheckingUpdate = ref(false);
const updateCheckResult = ref(null);
const isRestarting = ref(false);

const checkUpdateManually = async () => {
  isCheckingUpdate.value = true;
  updateCheckResult.value = null;

  try {
    const socket = io(`http://${window.location.hostname}:3000`);
    
    socket.emit('check-update-now', (data) => {
      updateCheckResult.value = data;
      isCheckingUpdate.value = false;
      socket.disconnect();
    });

    setTimeout(async () => {
      if (isCheckingUpdate.value) {
        try {
          const res = await fetch(`http://${window.location.hostname}:3000/api/check-update`);
          const data = await res.json();
          updateCheckResult.value = data;
        } catch (fetchErr) {
          updateCheckResult.value = { error: "Keine Verbindung zum Praxisserver (Port 3000) möglich." };
        } finally {
          isCheckingUpdate.value = false;
        }
      }
    }, 3000);
  } catch (err) {
    updateCheckResult.value = { error: "Verbindungsaufbau fehlgeschlagen." };
    isCheckingUpdate.value = false;
  }
};

const triggerServerUpdate = async () => {
  try {
    const socket = io(`http://${window.location.hostname}:3000`);
    socket.emit('trigger-update');
  } catch (err) {
    try {
      await fetch(`http://${window.location.hostname}:3000/api/trigger-update`, { method: 'POST' });
    } catch (e) {
      alert("Konnte Update-Prozess nicht auslösen.");
    }
  }
};

const restartServer = async () => {
  if (!confirm("Möchtest du den Praxisserver wirklich neu starten? Die Verbindung wird für ca. 5 Sekunden kurz getrennt.")) {
    return;
  }

  isRestarting.value = true;
  try {
    const socket = io(`http://${window.location.hostname}:3000`);
    socket.emit('trigger-restart');
  } catch (e) {
    fetch(`http://${window.location.hostname}:3000/api/restart-server`, { method: 'POST' }).catch(() => {});
  }

  setTimeout(() => {
    const checkInterval = setInterval(() => {
      fetch(`http://${window.location.hostname}:3000/api/license`, { cache: 'no-store' })
        .then(res => {
          if (res.ok) {
            clearInterval(checkInterval);
            window.location.reload();
          }
        })
        .catch(() => {});
    }, 1500);
  }, 3000);
};
</script>

<template>
  <div class="space-y-8 animate-fade-in pb-16">
    
    <!-- HEADER -->
    <div class="flex items-center gap-4 mb-2 pb-2">
      <div class="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center text-2xl shadow-inner">
        ⚙️
      </div>
      <div class="flex-grow">
        <h3 class="text-xl font-black text-slate-800 tracking-tight">Verwaltung & System</h3>
        <p class="text-sm font-medium text-slate-500 mt-0.5">Konfiguriere Räume, Gründe, Feiertage, Updates und Datensicherungen.</p>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- SOFTWARE-UPDATES & SERVER-KONTROLLE                       -->
    <!-- ========================================================= -->
    <div class="bg-gradient-to-r from-sky-50 to-indigo-50 border border-sky-200 rounded-3xl p-6 sm:p-8 shadow-sm">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
        <div>
          <h3 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <span class="text-lg">🚀</span> Software & Server-Steuerung
          </h3>
          <p class="text-xs font-semibold text-slate-500 mt-1">Prüfe auf GitHub-Updates oder starte den Hintergrund-Serverdienst direkt neu.</p>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            @click="restartServer"
            :disabled="isRestarting"
            class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-4 py-2.5 rounded-xl text-xs font-bold shadow-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span :class="{'animate-spin': isRestarting}">🔄</span>
            <span>{{ isRestarting ? 'Server startet neu...' : 'Server neu starten' }}</span>
          </button>

          <button
            type="button"
            @click="checkUpdateManually"
            :disabled="isCheckingUpdate"
            class="bg-sky-600 hover:bg-sky-700 text-white px-5 py-2.5 rounded-xl text-xs font-black shadow-sm transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <span v-if="isCheckingUpdate" class="animate-spin">⏳</span>
            <span v-else>🔍</span>
            <span>{{ isCheckingUpdate ? 'Prüfe GitHub...' : 'Jetzt nach Updates suchen' }}</span>
          </button>
        </div>
      </div>

      <!-- Rückmeldung der manuellen Prüfung -->
      <div v-if="updateCheckResult" class="mt-4 p-4 rounded-2xl bg-white border border-sky-100 text-xs font-bold animate-fade-in">
        <div v-if="updateCheckResult.error" class="text-rose-600 flex items-center gap-2">
          <span>⚠️</span> {{ updateCheckResult.error }}
        </div>
        <div v-else-if="updateCheckResult.updateAvailable" class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-emerald-700">
          <div class="flex items-center gap-2">
            <span class="text-lg">🎉</span>
            <span>Eine neue Version steht bereit! (Lokal: {{ updateCheckResult.localHash }} ➔ GitHub: {{ updateCheckResult.remoteHash }})</span>
          </div>
          <button
            @click="triggerServerUpdate"
            class="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-black shadow-sm transition"
          >
            Update jetzt installieren ➔
          </button>
        </div>
        <div v-else class="text-slate-600 flex items-center gap-2">
          <span class="text-emerald-500 text-base">✓</span>
          <span>Die Software ist auf dem neuesten Stand! (Version: {{ updateCheckResult.localHash || 'Aktuell' }})</span>
        </div>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- RÄUME VERWALTEN                                           -->
    <!-- ========================================================= -->
    <div class="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
      <h3 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2 mb-6">
        <span class="text-lg">📍</span> Räume verwalten
      </h3>
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-6">
        <div v-for="(config, name) in state.roomsConfig" :key="name" class="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-3 group">
          <div class="flex items-center gap-2 overflow-hidden">
            <span class="text-lg shrink-0">{{ config.emoji }}</span>
            <span class="text-xs font-bold text-slate-700 truncate" :title="name">{{ name }}</span>
          </div>
          <button @click="deleteRoom(name)" class="text-slate-300 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100" title="Raum löschen">✕</button>
        </div>
      </div>
      <div class="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-100">
        <input v-model="newRoom.emoji" type="text" placeholder="Emoji (z.B. 🧪)" class="w-full sm:w-32 text-sm bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-sky-500 text-center">
        <input v-model="newRoom.name" type="text" placeholder="Neuer Raum (z.B. EKG)" class="flex-grow text-sm bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-sky-500">
        <button @click="addRoom" class="bg-sky-600 hover:bg-sky-700 text-white px-6 py-2.5 rounded-xl text-sm font-black shadow-sm transition whitespace-nowrap">+ Hinzufügen</button>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- GRÜNDE FÜR NICHT GESCHAFFTE AUFGABEN                      -->
    <!-- ========================================================= -->
    <div class="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
      <h3 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2 mb-6">
        <span class="text-lg">❌</span> "Nicht geschafft" - Gründe (QM)
      </h3>
      <div class="space-y-3 mb-6">
        <div v-for="cat in state.failCategories" :key="cat.name" class="flex flex-col sm:flex-row sm:items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-2 pl-4 group">
          <input type="text" :value="cat.name" @change="e => updateFailCategory(cat.name, e.target.value, cat.requiresText)" class="flex-grow bg-transparent outline-none text-sm font-semibold text-slate-700 py-1" />
          <div class="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto border-t sm:border-t-0 border-slate-200 pt-2 sm:pt-0 mt-2 sm:mt-0 pr-2">
            <label class="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" :checked="cat.requiresText" @change="e => updateFailCategory(cat.name, cat.name, e.target.checked)" class="w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500 cursor-pointer">
              <span class="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Text-Pflicht</span>
            </label>
            <button @click="deleteFailCategory(cat.name)" class="text-slate-400 hover:text-rose-500 bg-white sm:bg-transparent border sm:border-none border-slate-200 w-8 h-8 rounded-lg flex items-center justify-center transition-colors" title="Löschen">🗑️</button>
          </div>
        </div>
      </div>
      <div class="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-100">
        <input v-model="newFailCategory.name" @keyup.enter="addFailCategory" type="text" placeholder="Neuer Grund (z.B. IT-Ausfall)" class="flex-grow text-sm bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-sky-500">
        <label class="flex items-center gap-2 bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200 cursor-pointer shrink-0">
          <input type="checkbox" v-model="newFailCategory.requiresText" class="w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500 cursor-pointer">
          <span class="text-xs font-bold text-slate-600 uppercase tracking-wider">Text erzwingen</span>
        </label>
        <button @click="addFailCategory" class="bg-slate-800 hover:bg-slate-900 text-white px-6 py-2.5 rounded-xl text-sm font-black shadow-sm transition whitespace-nowrap">+ Grund anlegen</button>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- FEIERTAGE / SCHLIEßTAGE                                   -->
    <!-- ========================================================= -->
    <div class="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
      <div class="flex items-center justify-between mb-6">
        <h3 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <span class="text-lg">🏖️</span> Schließtage & Feiertage
        </h3>
        <span class="text-xs font-bold bg-amber-100 text-amber-700 px-3 py-1 rounded-lg">{{ state.holidays.length }} Tage</span>
      </div>
      
      <div class="max-h-60 overflow-y-auto mb-6 pr-2 space-y-2 custom-scrollbar">
        <div v-for="holiday in state.holidays" :key="holiday.date" class="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl p-3 group hover:bg-white transition-colors">
          <div class="flex items-center gap-3">
            <span class="text-xs font-mono font-black text-slate-500 bg-slate-200/50 px-2 py-1 rounded-md">{{ holiday.date.split('-').reverse().join('.') }}</span>
            <span class="text-sm font-bold text-slate-700">{{ holiday.name }}</span>
          </div>
          <button @click="deleteHoliday(holiday.date)" class="text-slate-300 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100 px-2" title="Löschen">✕</button>
        </div>
        <div v-if="state.holidays.length === 0" class="text-center py-4 text-sm font-medium text-slate-400 border border-dashed border-slate-200 rounded-xl">
          Keine Schließtage eingetragen.
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
        <div class="flex flex-col gap-1 md:col-span-1">
          <label class="text-[10px] font-bold text-slate-400 uppercase ml-1">Von (Datum)</label>
          <input v-model="newHoliday.startDate" type="date" class="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-amber-500 uppercase font-mono">
        </div>
        <div class="flex flex-col gap-1 md:col-span-1">
          <label class="text-[10px] font-bold text-slate-400 uppercase ml-1">Bis (Optional)</label>
          <input v-model="newHoliday.endDate" type="date" class="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-amber-500 uppercase font-mono">
        </div>
        <div class="flex flex-col gap-1 md:col-span-2">
          <label class="text-[10px] font-bold text-slate-400 uppercase ml-1">Grund / Name</label>
          <div class="flex gap-2">
            <input v-model="newHoliday.name" @keyup.enter="addHoliday" type="text" placeholder="Z.B. Betriebsurlaub..." class="flex-grow text-sm bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-amber-500">
            <button @click="addHoliday" class="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2.5 rounded-xl text-sm font-black shadow-sm transition">Speichern</button>
          </div>
        </div>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- DANGER ZONE & DATENSICHERUNG                              -->
    <!-- ========================================================= -->
    <div class="bg-rose-50 border-2 border-rose-100 rounded-3xl p-6 sm:p-8 space-y-6">
      <h3 class="text-sm font-black text-rose-800 uppercase tracking-widest flex items-center gap-2">
        <span class="text-lg">⚠️</span> Danger Zone & Datensicherung
      </h3>
      
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <!-- 1. TAGESFORTSCHRITT ZURÜCKSETZEN -->
        <div class="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm flex flex-col justify-between">
          <div>
            <h4 class="font-black text-slate-800 mb-1">Dienstplan zurücksetzen</h4>
            <p class="text-xs text-slate-500 mb-4 leading-relaxed">Löscht alle Haken, Notizen und Fortschritte des aktuellen Tages sofort.</p>
          </div>
          <button @click="triggerResetProgress" class="w-full bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 hover:border-rose-300 py-2.5 rounded-xl text-sm font-bold transition shadow-sm cursor-pointer">
            Jetzt zurücksetzen
          </button>
        </div>

        <!-- 2. SETUP-ASSISTENT NEU STARTEN -->
        <div class="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm flex flex-col justify-between">
          <div>
            <h4 class="font-black text-slate-800 mb-1">Setup-Assistent</h4>
            <p class="text-xs text-slate-500 mb-4 leading-relaxed">Startet die Ersteinrichtung erneut. Bestehende Daten bleiben erhalten.</p>
          </div>
          <button @click="triggerSetupWizard" class="w-full bg-rose-600 hover:bg-rose-700 text-white py-2.5 rounded-xl text-sm font-bold transition shadow-sm flex items-center justify-center gap-2 cursor-pointer">
            <span>🧙‍♂️</span> Setup starten
          </button>
        </div>

        <!-- 3. SICHERUNG HERUNTERLADEN (EXPORT) -->
        <div class="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm flex flex-col justify-between">
          <div>
            <h4 class="font-black text-slate-800 mb-1">Sicherung erstellen</h4>
            <p class="text-xs text-slate-500 mb-4 leading-relaxed">Speichert alle Pläne, Rollen, Räume und Einstellungen als JSON-Datei.</p>
          </div>
          <button @click="exportSystemBackup" class="w-full bg-slate-800 hover:bg-slate-900 text-white border border-slate-800 py-2.5 rounded-xl text-sm font-bold transition shadow-sm flex items-center justify-center gap-2 cursor-pointer">
            <span>💾</span> Backup exportieren
          </button>
        </div>

        <!-- 4. SICHERUNG WIEDERHERSTELLEN (IMPORT) -->
        <div class="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm flex flex-col justify-between">
          <div>
            <h4 class="font-black text-slate-800 mb-1">Sicherung wiederherstellen</h4>
            <p class="text-xs text-slate-500 mb-4 leading-relaxed">Spielt eine Sicherung ein und führt historische QM-Daten sicher zusammen.</p>
          </div>
          <div>
            <input
              ref="fileInputRef"
              type="file"
              accept=".json,application/json"
              class="hidden"
              @change="importSystemBackup"
            />
            <button @click="triggerFileInput" class="w-full bg-sky-600 hover:bg-sky-700 text-white border border-sky-600 py-2.5 rounded-xl text-sm font-bold transition shadow-sm flex items-center justify-center gap-2 cursor-pointer">
              <span>📂</span> Backup importieren
            </button>
          </div>
        </div>

      </div>
    </div>

  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #cbd5e1;
  border-radius: 10px;
}
</style>