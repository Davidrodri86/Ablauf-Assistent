<!-- ============================================================ -->
<!-- DATEI: src/App.vue                                           -->
<!-- ============================================================ -->

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import { io } from 'socket.io-client';
import { useAblaufState } from './composables/useAblaufState';

import SetupWizard from './components/SetupWizard.vue';
import LoginScreen from './components/LoginScreen.vue';
import HeaderSection from './components/HeaderSection.vue';
import TeamRadar from './components/TeamRadar.vue';
import AdminPanel from './components/AdminPanel.vue';
import TaskChecklist from './components/TaskChecklist.vue';
import ReportModal from './components/ReportModal.vue';

const {
  state,
  isLoggedIn,
  isAdminActive,
  activeView,
  toasts,
  removeToast,
  confirmModal,
  noteModal,
  renameRoleModal,
  deleteTaskNote,
  saveTaskNote,
  saveRenameRole
} = useAblaufState();

// ==============================================================================
// LIZENZ- & UPDATE-STATUSMANAGEMENT
// ==============================================================================
let socket = null;
const isLicenseValid = ref(true);
const licenseInfo = ref({
  validUntil: '',
  licensedTo: '',
  licenseKey: '',
  needsActivation: false,
  reason: ''
});

const inputKey = ref('');
const activationError = ref('');
const isActivating = ref(false);

const DEFAULT_DOWNLOAD_URL = 'https://github.com/Davidrodri86/Ablauf-Assistent/releases/download/latest/Ablauf-Assistent-Setup.bat';
const updateAvailable = ref(false);
const updateDownloadUrl = ref(DEFAULT_DOWNLOAD_URL);
const showUpdateModal = ref(false);
const isUpdating = ref(false);
const updateBannerDismissed = ref(false);

const submitActivation = () => {
  activationError.value = '';
  if (!inputKey.value.trim()) {
    activationError.value = 'Bitte geben Sie Ihren Lizenzschlüssel ein.';
    return;
  }

  isActivating.value = true;
  if (socket && socket.connected) {
    socket.emit('activate-license', inputKey.value.trim(), (response) => {
      isActivating.value = false;
      if (response && response.success) {
        inputKey.value = '';
        isLicenseValid.value = true;
      } else {
        activationError.value = response?.message || 'Ungültiger Lizenzschlüssel.';
      }
    });
  } else {
    fetch(`http://${window.location.hostname}:3000/api/activate-license`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: inputKey.value.trim() })
    })
      .then(res => res.json())
      .then(data => {
        isActivating.value = false;
        if (data.success) {
          inputKey.value = '';
          isLicenseValid.value = true;
        } else {
          activationError.value = data.message || 'Ungültiger Lizenzschlüssel.';
        }
      })
      .catch(() => {
        isActivating.value = false;
        activationError.value = 'Verbindung zum Praxisserver fehlgeschlagen.';
      });
  }
};

const startUpdate = () => {
  showUpdateModal.value = false;
  isUpdating.value = true;

  if (socket && socket.connected) {
    socket.emit('trigger-update');
  } else {
    fetch(`http://${window.location.hostname}:3000/api/trigger-update`, { method: 'POST' }).catch(() => {});
  }

  setTimeout(() => {
    const reloadInterval = setInterval(() => {
      fetch(`http://${window.location.hostname}:3000/api/license`, { cache: 'no-store' })
        .then(res => {
          if (res.ok) {
            clearInterval(reloadInterval);
            window.location.reload();
          }
        })
        .catch(() => {});
    }, 2000);
  }, 7000);
};

onMounted(() => {
  try {
    socket = io(`http://${window.location.hostname}:3000`);

    socket.on('license-status', (data) => {
      if (data) {
        isLicenseValid.value = data.valid !== false;
        licenseInfo.value = {
          validUntil: data.validUntil || '',
          licensedTo: data.licensedTo || 'Praxis',
          licenseKey: data.licenseKey || '',
          needsActivation: !!data.needsActivation,
          reason: data.reason || ''
        };
      }
    });

    socket.on('update-status', (data) => {
      if (data && typeof data.updateAvailable === 'boolean') {
        updateAvailable.value = data.updateAvailable;
      }
      if (data && data.downloadUrl) {
        updateDownloadUrl.value = data.downloadUrl;
      }
    });

    socket.on('update-in-progress', () => {
      isUpdating.value = true;
    });

    socket.on('server-restarting', () => {
      isUpdating.value = true;
    });

    socket.on('connect', () => {
      if (isUpdating.value) {
        window.location.reload();
      }
    });
  } catch (err) {
    console.error("Socket-Listener in App.vue fehlgeschlagen:", err);
  }
});

onBeforeUnmount(() => {
  if (socket) socket.disconnect();
});
</script>

<template>
  <!-- LIZENZ SPERRBILDSCHIRM -->
  <div
    v-if="!isLicenseValid"
    class="fixed inset-0 z-[99999] bg-gradient-to-br from-slate-950 via-slate-900 to-sky-950 text-white flex items-center justify-center p-6 select-none animate-fade-in"
  >
    <div class="max-w-xl w-full bg-slate-900/90 border-2 border-sky-500/40 rounded-3xl p-8 sm:p-10 shadow-2xl backdrop-blur-xl text-center space-y-6">
      <div class="w-20 h-20 bg-sky-600/20 border-2 border-sky-400 text-sky-400 rounded-3xl mx-auto flex items-center justify-center text-4xl shadow-lg">
        {{ licenseInfo.needsActivation ? '🔑' : '🔒' }}
      </div>

      <div class="space-y-2">
        <span class="text-xs uppercase tracking-widest font-black text-sky-400 bg-sky-950/80 px-3.5 py-1.5 rounded-full border border-sky-500/40">
          {{ licenseInfo.needsActivation ? 'Aktivierung' : 'Lizenz abgelaufen' }}
        </span>
        <h1 class="text-3xl sm:text-4xl font-black tracking-tight text-white pt-2">
          {{ licenseInfo.needsActivation ? 'Ablauf-Assistent freischalten' : 'Lizenzverlängerung erforderlich' }}
        </h1>
      </div>

      <p class="text-sm font-medium text-slate-300 leading-relaxed">
        <template v-if="licenseInfo.needsActivation">
          Willkommen beim <strong>Ablauf-Assistenten</strong>! Bitte fügen Sie Ihren persönlichen Lizenzschlüssel ein, um die Anwendung freizuschalten.
        </template>
        <template v-else>
          Die Lizenz für <strong>{{ licenseInfo.licensedTo }}</strong> ist abgelaufen. Bitte tragen Sie Ihren neuen Verlängerungsschlüssel ein.
        </template>
      </p>

      <form @submit.prevent="submitActivation" class="space-y-4 pt-2">
        <div class="text-left space-y-1.5">
          <label class="text-[11px] font-bold text-slate-400 uppercase tracking-wider pl-1">Lizenzschlüssel eingeben:</label>
          <input
            v-model="inputKey"
            type="text"
            placeholder="AA-eyJsaWNlbnNlVG8..."
            class="w-full text-xs font-mono bg-slate-950 border-2 border-slate-700 focus:border-sky-500 rounded-xl px-4 py-3 outline-none text-white tracking-wide shadow-inner transition"
            :disabled="isActivating"
          />
        </div>

        <div v-if="activationError" class="p-3 bg-rose-950/80 border border-rose-600/60 text-rose-300 rounded-xl text-xs font-bold text-left animate-shake">
          ⚠️ {{ activationError }}
        </div>

        <button type="submit" :disabled="isActivating" class="w-full bg-sky-600 hover:bg-sky-500 text-white font-black py-3.5 px-6 rounded-xl shadow-lg transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 text-sm">
          <span v-if="isActivating">Prüfe Schlüssel...</span>
          <span v-else>Lizenz jetzt aktivieren ➔</span>
        </button>
      </form>
    </div>
  </div>

  <!-- UPDATE LADEBILDSCHIRM -->
  <div v-if="isUpdating" class="fixed inset-0 z-[99998] bg-slate-900/90 backdrop-blur-md flex items-center justify-center p-6 text-white text-center animate-fade-in">
    <div class="max-w-md w-full bg-slate-800 border border-slate-700 rounded-3xl p-8 shadow-2xl space-y-6">
      <div class="w-16 h-16 border-4 border-sky-400 border-t-transparent rounded-full animate-spin mx-auto"></div>
      <div class="space-y-2">
        <h3 class="text-2xl font-black tracking-tight text-white">Vorgang wird ausgeführt...</h3>
        <p class="text-xs text-slate-400">Das System synchronisiert sich und lädt in wenigen Sekunden automatisch neu.</p>
      </div>
    </div>
  </div>

  <!-- HAUPTANWENDUNG -->
  <div v-if="isLicenseValid">
    
    <SetupWizard v-if="state.isSetupComplete === false" />

    <div v-else>
      <!-- UPDATE-BENACHRICHTIGUNGSLEISTE MIT DIREKTEM DOWNLOAD-LINK -->
      <div v-if="updateAvailable && !updateBannerDismissed" class="bg-gradient-to-r from-sky-600 via-teal-600 to-emerald-600 text-white px-4 py-2.5 shadow-md flex items-center justify-between gap-4 flex-wrap print:hidden relative z-40">
        <div class="flex items-center gap-3">
          <span class="text-xl">🚀</span>
          <div class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2">
            <span class="text-xs sm:text-sm font-black">Ein neues Update ist verfügbar!</span>
            <span class="text-[11px] text-white/90">Update-Datei herunterladen und im Praxis-Ordner doppelklicken.</span>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <a
            :href="updateDownloadUrl"
            target="_blank"
            rel="noopener noreferrer"
            download="Ablauf-Assistent-Setup.bat"
            class="bg-white text-slate-900 hover:bg-slate-100 px-4 py-1.5 rounded-xl text-xs font-black shadow-md transition inline-flex items-center gap-1.5"
          >
            ⬇️ Update herunterladen (.bat)
          </a>
          <button @click="showUpdateModal = true" class="bg-white/20 hover:bg-white/30 text-white px-3 py-1.5 rounded-xl text-xs font-bold transition">
            Details
          </button>
          <button @click="updateBannerDismissed = true" class="text-white/80 hover:text-white px-2 py-1 text-xs font-bold">✕</button>
        </div>
      </div>

      <!-- UPDATE-MODAL MIT DOWNLOAD-LINK & ANLEITUNG -->
      <div v-if="showUpdateModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fade-in print:hidden">
        <div class="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 sm:p-8 space-y-5">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center text-2xl shadow-inner shrink-0">🚀</div>
            <div>
              <h3 class="text-lg font-black text-slate-800">Neues Update verfügbar</h3>
              <p class="text-xs text-slate-500">Ihre Praxisdaten und Lizenz bleiben beim Update vollständig erhalten.</p>
            </div>
          </div>

          <div class="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2.5 text-xs text-slate-700">
            <p class="font-bold text-slate-800">So installieren Sie das Update:</p>
            <ol class="list-decimal list-inside space-y-1">
              <li>Klicken Sie unten auf <strong>Update-Datei herunterladen</strong>.</li>
              <li>Verschieben Sie die Datei <strong>Ablauf-Assistent-Setup.bat</strong> in Ihren Praxis-Ordner und starten Sie sie einmal per Doppelklick.</li>
            </ol>
            <div class="pt-1">
              <a
                :href="updateDownloadUrl"
                target="_blank"
                rel="noopener noreferrer"
                download="Ablauf-Assistent-Setup.bat"
                class="text-[11px] font-mono text-sky-700 underline break-all hover:text-sky-900"
              >
                {{ updateDownloadUrl }}
              </a>
            </div>
          </div>

          <div class="flex flex-wrap justify-end gap-2 pt-2">
            <button @click="showUpdateModal = false" class="px-4 py-2.5 text-xs font-bold text-slate-600 border rounded-xl hover:bg-slate-50">Schließen</button>
            <a
              :href="updateDownloadUrl"
              target="_blank"
              rel="noopener noreferrer"
              download="Ablauf-Assistent-Setup.bat"
              class="px-5 py-2.5 text-xs font-black text-white bg-sky-600 hover:bg-sky-700 rounded-xl shadow-md inline-flex items-center gap-1.5"
            >
              ⬇️ Update-Datei herunterladen (.bat)
            </a>
          </div>
        </div>
      </div>

      <LoginScreen v-if="!isLoggedIn" />

      <div v-else class="flex flex-col min-h-screen bg-slate-50 text-slate-800">
        <div class="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none print:hidden">
          <transition-group name="toast-fade">
            <div v-for="toast in toasts" :key="toast.id" class="pointer-events-auto bg-slate-900 border-l-4 border-amber-400 text-white p-4 rounded-xl shadow-xl flex justify-between items-center animate-fade-in">
              <span class="text-xs font-semibold">{{ toast.text }}</span>
              <button @click.prevent="removeToast(toast.id)" class="text-amber-400 hover:text-white ml-3 text-xs font-bold">✕</button>
            </div>
          </transition-group>
        </div>

        <HeaderSection class="print:hidden" />

        <main class="flex-grow max-w-[1600px] w-full mx-auto px-4 pt-4 pb-6 sm:px-6 lg:px-8 print:hidden" :class="isAdminActive ? 'flex flex-col gap-8' : 'grid grid-cols-1 lg:grid-cols-12 gap-6'">
          <template v-if="isAdminActive">
            <div class="flex flex-col gap-6"><TaskChecklist /></div>
            <AdminPanel v-if="activeView === 'admin_settings'" />
          </template>
          <template v-else>
            <div class="lg:col-span-7 flex flex-col gap-6"><TaskChecklist /></div>
            <div class="lg:col-span-5 flex flex-col gap-6"><TeamRadar /></div>
          </template>
        </main>

        <ReportModal />

        <div v-if="confirmModal.show" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in print:hidden">
          <div class="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6">
            <div class="flex items-center gap-3 text-red-600 mb-3"><span class="text-2xl">⚠️</span><h3 class="text-lg font-bold">{{ confirmModal.title }}</h3></div>
            <p class="text-xs text-slate-500 mb-5">{{ confirmModal.text }}</p>
            <div class="flex justify-end gap-2">
              <button @click.prevent="confirmModal.show = false" class="px-4 py-2 text-xs font-bold border rounded-xl">Abbrechen</button>
              <button @click.prevent="confirmModal.onConfirm" class="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl">Ja, fortfahren</button>
            </div>
          </div>
        </div>

        <div v-if="noteModal.show" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in print:hidden">
          <div class="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6">
            <div class="flex items-center gap-3 text-amber-600 mb-3"><span class="text-2xl">💬</span><h3 class="text-lg font-bold">Notiz eintragen</h3></div>
            <textarea v-model="noteModal.value" rows="3" class="w-full text-xs p-3 border rounded-xl outline-none focus:ring-2 focus:ring-amber-500 mb-5 resize-none"></textarea>
            <div class="flex justify-between gap-2">
              <button @click.prevent="deleteTaskNote" class="px-3 py-2 text-[10px] font-bold text-red-600 border rounded-xl">Löschen</button>
              <div class="flex gap-2 justify-end">
                <button @click.prevent="noteModal.show = false" class="px-4 py-2 text-xs font-bold border rounded-xl">Abbrechen</button>
                <button @click.prevent="saveTaskNote" class="px-4 py-2 text-xs font-bold text-white bg-amber-500 rounded-xl">Speichern</button>
              </div>
            </div>
          </div>
        </div>

        <div v-if="renameRoleModal.show" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in print:hidden">
          <div class="bg-white rounded-2xl shadow-xl max-w-sm w-full p-6">
            <div class="flex items-center gap-3 text-amber-800 mb-3"><span class="text-2xl">✏️</span><h3 class="text-lg font-bold">Rolle umbenennen</h3></div>
            <input type="text" v-model="renameRoleModal.value" class="w-full text-xs px-3 py-2.5 bg-slate-50 border rounded-xl outline-none focus:ring-2 mb-5 font-bold">
            <div class="flex justify-end gap-2">
              <button @click.prevent="renameRoleModal.show = false" class="px-4 py-2 text-xs font-bold border rounded-xl">Abbrechen</button>
              <button @click.prevent="saveRenameRole" class="px-4 py-2 text-xs font-bold text-white bg-amber-700 rounded-xl">Speichern</button>
            </div>
          </div>
        </div>

      </div>
    </div>
  </div>
</template>