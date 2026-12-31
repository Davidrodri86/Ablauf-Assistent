<!-- ============================================================ -->
<!-- DATEI: src/components/AdminSettings.vue                      -->
<!-- ============================================================ -->

<script setup>
import { ref, reactive } from 'vue';
import { io } from 'socket.io-client';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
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
  importSystemBackup
} = useAblaufState();

// Alle Einstellungs-Unterreiter starten standardmäßig zugeklappt
const openSections = reactive({
  software: false,
  raeume: false,
  qmGruende: false,
  feiertage: false,
  dangerZone: false
});

const fileInputRef = ref(null);

const triggerFileInput = () => {
  if (fileInputRef.value) {
    fileInputRef.value.click();
  }
};

// =========================================================
// UPDATE- & RESTART-STEUERUNG
// =========================================================
const DEFAULT_DOWNLOAD_URL = 'https://github.com/Davidrodri86/Ablauf-Assistent/releases/download/latest/Ablauf-Assistent-Setup.bat';
const isLocalBrowser = ['localhost', '127.0.0.1'].includes(window.location.hostname);
const isCheckingUpdate = ref(false);
const updateCheckResult = ref(null);
const isStartingUpdate = ref(false);
const updateStartError = ref('');
const isRestarting = ref(false);

const canDownloadOnThisPc = (result) => {
  if (!isLocalBrowser) return false;
  if (result && typeof result.isServerPc === 'boolean') return result.isServerPc;
  return true;
};

const checkUpdateManually = async () => {
  isCheckingUpdate.value = true;
  updateCheckResult.value = null;
  updateStartError.value = '';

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

const startAutoUpdate = async () => {
  if (!confirm("Möchtest du das Update jetzt automatisch auf dem Server starten? Der Server wird dabei kurz neu gestartet.")) {
    return;
  }

  isStartingUpdate.value = true;
  updateStartError.value = '';

  try {
    const res = await fetch(`http://${window.location.hostname}:3000/api/trigger-update`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      updateStartError.value = data?.message || 'Das Update konnte nicht automatisch gestartet werden.';
      isStartingUpdate.value = false;
    }
  } catch (err) {
    updateStartError.value = 'Verbindung zum Praxisserver fehlgeschlagen.';
    isStartingUpdate.value = false;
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
  <div class="space-y-4 animate-fade-in">

    <!-- 1. SOFTWARE-UPDATES & SERVER-KONTROLLE -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden relative transition-all">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-indigo-500"></div>

      <button
        type="button"
        @click.prevent="openSections.software = !openSections.software"
        class="w-full pl-6 pr-5 py-4 flex items-center justify-between gap-4 text-left bg-white hover:bg-slate-50/80 transition-colors cursor-pointer group"
      >
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center text-lg shadow-inner shrink-0">
            🚀
          </div>
          <div class="min-w-0">
            <span class="block text-sm font-black text-slate-800 uppercase tracking-widest leading-snug">Software & Server-Steuerung</span>
            <span class="block text-xs font-medium text-slate-500 mt-0.5 truncate">GitHub-Updates prüfen und Hintergrund-Serverdienst neu starten</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span class="hidden sm:inline-flex text-[11px] font-black bg-indigo-50 text-indigo-700 border border-indigo-200 px-2.5 py-1 rounded-lg">
            Server & Updates
          </span>
          <span class="text-slate-400 text-xs font-bold transition-transform duration-300 w-5 text-center" :class="{ 'rotate-180': openSections.software }">▼</span>
        </div>
      </button>

      <div v-show="openSections.software" class="p-6 pl-7 border-t border-slate-100 bg-gradient-to-r from-sky-50/60 to-indigo-50/60">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p class="text-xs font-semibold text-slate-600">Prüfe auf GitHub-Updates oder starte den Hintergrund-Serverdienst direkt neu.</p>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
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

        <div v-if="updateCheckResult" class="mt-4 p-4 rounded-2xl bg-white border border-sky-100 text-xs font-bold animate-fade-in">
          <div v-if="updateCheckResult.error" class="text-rose-600 flex items-center gap-2">
            <span>⚠️</span> {{ updateCheckResult.error }}
          </div>

          <!-- UPDATE VERFÜGBAR -->
          <div v-else-if="updateCheckResult.updateAvailable" class="space-y-3 text-emerald-800">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-2">
                <span class="text-lg">🎉</span>
                <span>Ein neues Update ist verfügbar! (Lokal: {{ updateCheckResult.localHash }} ➔ GitHub: {{ updateCheckResult.remoteHash }})</span>
              </div>

              <!-- 1-Klick-Start & Fallback-Download AUSSCHLIESSLICH auf dem Server-PC anzeigen -->
              <div v-if="canDownloadOnThisPc(updateCheckResult)" class="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  @click="startAutoUpdate"
                  :disabled="isStartingUpdate"
                  class="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2.5 rounded-xl text-xs font-black shadow-sm transition inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span>{{ isStartingUpdate ? '⏳' : '🚀' }}</span>
                  <span>{{ isStartingUpdate ? 'Update läuft...' : 'Jetzt automatisch aktualisieren' }}</span>
                </button>

                <a
                  :href="updateCheckResult.downloadUrl || DEFAULT_DOWNLOAD_URL"
                  target="_blank"
                  rel="noopener noreferrer"
                  download="Ablauf-Assistent-Setup.bat"
                  class="bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 px-3.5 py-2.5 rounded-xl text-xs font-bold shadow-2xs transition inline-flex items-center justify-center gap-1.5"
                >
                  ⬇️ .bat laden
                </a>
              </div>
            </div>

            <div v-if="updateStartError" class="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
              ⚠️ {{ updateStartError }}
            </div>

            <!-- Kurzanleitung nur auf dem Server-PC -->
            <div v-if="canDownloadOnThisPc(updateCheckResult)" class="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 font-normal text-slate-700 space-y-1">
              <p><strong>1-Klick-Update:</strong> Klicken Sie einfach auf <strong>„Jetzt automatisch aktualisieren“</strong>. Der Server startet die <code>1-Klick-Update.bat</code> (bzw. <code>Ablauf-Assistent-Setup.bat</code>) automatisch und lädt alle PCs danach von selbst neu.</p>
            </div>

            <!-- Schutz-Hinweis auf allen Client-PCs (ohne Download-Link) -->
            <div v-else class="p-3 rounded-xl bg-amber-50 border border-amber-200 font-normal text-amber-950">
              <strong>Hinweis (Client-Arbeitsplatz):</strong> Updates können nicht von einem Neben-PC aus heruntergeladen oder installiert werden. Bitte gehen Sie direkt an den <strong>Haupt-PC (Server)</strong> und öffnen Sie dort <em>Admin-Zentrale → Praxisführung → Software & Server-Steuerung</em>, um das Update einzuspielen.
            </div>
          </div>

          <div v-else class="text-slate-600 flex items-center gap-2">
            <span class="text-emerald-500 text-base">✓</span>
            <span>Die Software ist auf dem neuesten Stand! (Version: {{ updateCheckResult.localHash || 'Aktuell' }})</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 2. RÄUME VERWALTEN -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden relative transition-all">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-sky-500"></div>

      <button
        type="button"
        @click.prevent="openSections.raeume = !openSections.raeume"
        class="w-full pl-6 pr-5 py-4 flex items-center justify-between gap-4 text-left bg-white hover:bg-slate-50/80 transition-colors cursor-pointer group"
      >
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 flex items-center justify-center text-lg shadow-inner shrink-0">
            📍
          </div>
          <div class="min-w-0">
            <span class="block text-sm font-black text-slate-800 uppercase tracking-widest leading-snug">Räume verwalten</span>
            <span class="block text-xs font-medium text-slate-500 mt-0.5 truncate">Praxisräume und zugehörige Symbole anlegen oder entfernen</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span class="text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-lg">
            {{ Object.keys(state.roomsConfig || {}).length }} Räume
          </span>
          <span class="text-slate-400 text-xs font-bold transition-transform duration-300 w-5 text-center" :class="{ 'rotate-180': openSections.raeume }">▼</span>
        </div>
      </button>

      <div v-show="openSections.raeume" class="p-6 pl-7 border-t border-slate-100 bg-slate-50/40">
        <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 mb-6">
          <div v-for="(config, name) in state.roomsConfig" :key="name" class="flex items-center justify-between bg-white border border-slate-200 rounded-xl p-3 group shadow-2xs">
            <div class="flex items-center gap-2 overflow-hidden">
              <span class="text-lg shrink-0">{{ config.emoji }}</span>
              <span class="text-xs font-bold text-slate-700 truncate" :title="name">{{ name }}</span>
            </div>
            <button @click="deleteRoom(name)" class="text-slate-300 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer" title="Raum löschen">✕</button>
          </div>
        </div>
        <div class="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-200/70">
          <input v-model="newRoom.emoji" type="text" placeholder="Emoji (z.B. 🧪)" class="w-full sm:w-32 text-sm bg-white border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-sky-500 text-center">
          <input v-model="newRoom.name" type="text" placeholder="Neuer Raum (z.B. EKG)" class="flex-grow text-sm bg-white border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-sky-500">
          <button @click="addRoom" class="bg-sky-600 hover:bg-sky-700 text-white px-6 py-2.5 rounded-xl text-sm font-black shadow-sm transition whitespace-nowrap cursor-pointer">+ Hinzufügen</button>
        </div>
      </div>
    </div>

    <!-- 3. GRÜNDE FÜR NICHT GESCHAFFTE AUFGABEN -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden relative transition-all">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-rose-400"></div>

      <button
        type="button"
        @click.prevent="openSections.qmGruende = !openSections.qmGruende"
        class="w-full pl-6 pr-5 py-4 flex items-center justify-between gap-4 text-left bg-white hover:bg-slate-50/80 transition-colors cursor-pointer group"
      >
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center text-lg shadow-inner shrink-0">
            ❌
          </div>
          <div class="min-w-0">
            <span class="block text-sm font-black text-slate-800 uppercase tracking-widest leading-snug">"Nicht geschafft" – Gründe (QM)</span>
            <span class="block text-xs font-medium text-slate-500 mt-0.5 truncate">Auswahlgründe und Text-Pflicht für unerledigte Aufgaben verwalten</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span class="text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-lg">
            {{ (state.failCategories || []).length }} Gründe
          </span>
          <span class="text-slate-400 text-xs font-bold transition-transform duration-300 w-5 text-center" :class="{ 'rotate-180': openSections.qmGruende }">▼</span>
        </div>
      </button>

      <div v-show="openSections.qmGruende" class="p-6 pl-7 border-t border-slate-100 bg-slate-50/40">
        <div class="space-y-3 mb-6">
          <div v-for="cat in state.failCategories" :key="cat.name" class="flex flex-col sm:flex-row sm:items-center gap-3 bg-white border border-slate-200 rounded-xl p-2 pl-4 group shadow-2xs">
            <input type="text" :value="cat.name" @change="e => updateFailCategory(cat.name, e.target.value, cat.requiresText)" class="flex-grow bg-transparent outline-none text-sm font-semibold text-slate-700 py-1" />
            <div class="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto border-t sm:border-t-0 border-slate-200 pt-2 sm:pt-0 mt-2 sm:mt-0 pr-2">
              <label class="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" :checked="cat.requiresText" @change="e => updateFailCategory(cat.name, cat.name, e.target.checked)" class="w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500 cursor-pointer">
                <span class="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Text-Pflicht</span>
              </label>
              <button @click="deleteFailCategory(cat.name)" class="text-slate-400 hover:text-rose-500 bg-slate-50 sm:bg-transparent border sm:border-none border-slate-200 w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer" title="Löschen">🗑️</button>
            </div>
          </div>
        </div>
        <div class="flex flex-col sm:flex-row gap-3 pt-4 border-t border-slate-200/70">
          <input v-model="newFailCategory.name" @keyup.enter="addFailCategory" type="text" placeholder="Neuer Grund (z.B. IT-Ausfall)" class="flex-grow text-sm bg-white border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-sky-500">
          <label class="flex items-center gap-2 bg-white px-4 py-2.5 rounded-xl border border-slate-200 cursor-pointer shrink-0">
            <input type="checkbox" v-model="newFailCategory.requiresText" class="w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500 cursor-pointer">
            <span class="text-xs font-bold text-slate-600 uppercase tracking-wider">Text erzwingen</span>
          </label>
          <button @click="addFailCategory" class="bg-slate-800 hover:bg-slate-900 text-white px-6 py-2.5 rounded-xl text-sm font-black shadow-sm transition whitespace-nowrap cursor-pointer">+ Grund anlegen</button>
        </div>
      </div>
    </div>

    <!-- 4. FEIERTAGE / SCHLIEßTAGE -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden relative transition-all">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-amber-400"></div>

      <button
        type="button"
        @click.prevent="openSections.feiertage = !openSections.feiertage"
        class="w-full pl-6 pr-5 py-4 flex items-center justify-between gap-4 text-left bg-white hover:bg-slate-50/80 transition-colors cursor-pointer group"
      >
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center text-lg shadow-inner shrink-0">
            🏖️
          </div>
          <div class="min-w-0">
            <span class="block text-sm font-black text-slate-800 uppercase tracking-widest leading-snug">Schließtage & Feiertage</span>
            <span class="block text-xs font-medium text-slate-500 mt-0.5 truncate">Betriebsurlaub und gesetzliche Feiertage pflegen</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span class="text-xs font-bold bg-amber-100 text-amber-700 px-2.5 py-1 rounded-lg">
            {{ (state.holidays || []).length }} Tage
          </span>
          <span class="text-slate-400 text-xs font-bold transition-transform duration-300 w-5 text-center" :class="{ 'rotate-180': openSections.feiertage }">▼</span>
        </div>
      </button>

      <div v-show="openSections.feiertage" class="p-6 pl-7 border-t border-slate-100 bg-slate-50/40">
        <div class="max-h-60 overflow-y-auto mb-6 pr-2 space-y-2 custom-scrollbar">
          <div v-for="holiday in state.holidays" :key="holiday.date" class="flex items-center justify-between bg-white border border-slate-200 rounded-xl p-3 group hover:bg-slate-50 transition-colors shadow-2xs">
            <div class="flex items-center gap-3">
              <span class="text-xs font-mono font-black text-slate-600 bg-slate-100 px-2 py-1 rounded-md">{{ holiday.date.split('-').reverse().join('.') }}</span>
              <span class="text-sm font-bold text-slate-700">{{ holiday.name }}</span>
            </div>
            <button @click="deleteHoliday(holiday.date)" class="text-slate-300 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100 px-2 cursor-pointer" title="Löschen">✕</button>
          </div>
          <div v-if="(state.holidays || []).length === 0" class="text-center py-4 text-sm font-medium text-slate-400 border border-dashed border-slate-200 rounded-xl bg-white">
            Keine Schließtage eingetragen.
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-4 border-t border-slate-200/70">
          <div class="flex flex-col gap-1 md:col-span-1">
            <label class="text-[10px] font-bold text-slate-400 uppercase ml-1">Von (Datum)</label>
            <input v-model="newHoliday.startDate" type="date" class="w-full text-sm bg-white border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-amber-500 uppercase font-mono">
          </div>
          <div class="flex flex-col gap-1 md:col-span-1">
            <label class="text-[10px] font-bold text-slate-400 uppercase ml-1">Bis (Optional)</label>
            <input v-model="newHoliday.endDate" type="date" class="w-full text-sm bg-white border border-slate-200 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-amber-500 uppercase font-mono">
          </div>
          <div class="flex flex-col gap-1 md:col-span-2">
            <label class="text-[10px] font-bold text-slate-400 uppercase ml-1">Grund / Name</label>
            <div class="flex gap-2">
              <input v-model="newHoliday.name" @keyup.enter="addHoliday" type="text" placeholder="Z.B. Betriebsurlaub..." class="flex-grow text-sm bg-white border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-amber-500">
              <button @click="addHoliday" class="bg-amber-500 hover:bg-amber-600 text-white px-4 py-2.5 rounded-xl text-sm font-black shadow-sm transition cursor-pointer">Speichern</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 5. DANGER ZONE & DATENSICHERUNG (GANZ UNTEN) -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden relative transition-all">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-rose-600"></div>

      <button
        type="button"
        @click.prevent="openSections.dangerZone = !openSections.dangerZone"
        class="w-full pl-6 pr-5 py-4 flex items-center justify-between gap-4 text-left bg-white hover:bg-rose-50/40 transition-colors cursor-pointer group"
      >
        <div class="flex items-center gap-3.5 min-w-0">
          <div class="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center text-lg shadow-inner shrink-0">
            ⚠️
          </div>
          <div class="min-w-0">
            <span class="block text-sm font-black text-rose-800 uppercase tracking-widest leading-snug">Danger Zone & Datensicherung</span>
            <span class="block text-xs font-medium text-slate-500 mt-0.5 truncate">Tagesplan zurücksetzen, Setup-Assistent starten, Backup exportieren oder einspielen</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span class="hidden sm:inline-flex text-[11px] font-black bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-lg">
            Backup & Reset
          </span>
          <span class="text-slate-400 text-xs font-bold transition-transform duration-300 w-5 text-center" :class="{ 'rotate-180': openSections.dangerZone }">▼</span>
        </div>
      </button>

      <div v-show="openSections.dangerZone" class="p-6 pl-7 border-t border-rose-100 bg-rose-50/60">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          <div class="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm flex flex-col justify-between">
            <div>
              <h4 class="font-black text-slate-800 mb-1">Dienstplan zurücksetzen</h4>
              <p class="text-xs text-slate-500 mb-4 leading-relaxed">Löscht alle Haken, Notizen und Fortschritte des aktuellen Tages sofort.</p>
            </div>
            <button @click="triggerResetProgress" class="w-full bg-white hover:bg-rose-50 text-rose-600 border border-rose-200 hover:border-rose-300 py-2.5 rounded-xl text-sm font-bold transition shadow-sm cursor-pointer">
              Jetzt zurücksetzen
            </button>
          </div>

          <div class="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm flex flex-col justify-between">
            <div>
              <h4 class="font-black text-slate-800 mb-1">Setup-Assistent</h4>
              <p class="text-xs text-slate-500 mb-4 leading-relaxed">Startet die Ersteinrichtung erneut. Bestehende Daten bleiben erhalten.</p>
            </div>
            <button @click="triggerSetupWizard" class="w-full bg-rose-600 hover:bg-rose-700 text-white py-2.5 rounded-xl text-sm font-bold transition shadow-sm flex items-center justify-center gap-2 cursor-pointer">
              <span>🧙‍♂️</span> Setup starten
            </button>
          </div>

          <div class="bg-white rounded-2xl p-5 border border-rose-100 shadow-sm flex flex-col justify-between">
            <div>
              <h4 class="font-black text-slate-800 mb-1">Sicherung erstellen</h4>
              <p class="text-xs text-slate-500 mb-4 leading-relaxed">Speichert alle Pläne, Rollen, Räume und Einstellungen als JSON-Datei.</p>
            </div>
            <button @click="exportSystemBackup" class="w-full bg-slate-800 hover:bg-slate-900 text-white border border-slate-800 py-2.5 rounded-xl text-sm font-bold transition shadow-sm flex items-center justify-center gap-2 cursor-pointer">
              <span>💾</span> Backup exportieren
            </button>
          </div>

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