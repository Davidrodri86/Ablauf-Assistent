<!-- ============================================================ -->
<!-- DATEI: src/components/HeaderSection.vue                      -->
<!-- ============================================================ -->

<script setup>
import { ref, computed } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  loggedInUser,
  activeMfa,
  isCurrentAdminViewingMfa,
  returnToAdmin,
  realMfas,
  currentDay,
  formattedRealTime,
  isTestMode,
  simulatedDay,
  simulatedTime,
  getEmployeeFullName,
  setActiveMfa,
  saveState,
  logout
} = useAblaufState();

const showSimModal = ref(false);

const isUserAdmin = computed(() => {
  const current = loggedInUser.value || localStorage.getItem('mfa_logged_in_user');
  return state.employeeData[current]?.role === 'admin';
});

const adminId = computed(() => {
  const current = loggedInUser.value || localStorage.getItem('mfa_logged_in_user');
  if (state.employeeData[current]?.role === 'admin') return current;
  return Object.keys(state.employeeData).find(k => state.employeeData[k].role === 'admin') || 'DRA';
});

const getHeaderBtnClass = (mfaKey) => {
  const isSelected = activeMfa.value === mfaKey;
  if (isSelected) {
    return 'bg-sky-600 text-white font-black shadow-sm border-sky-700 ring-2 ring-sky-200';
  }
  return 'bg-white hover:bg-slate-100 text-slate-700 font-bold border-slate-300 shadow-2xs';
};

const toggleSimulation = () => {
  isTestMode.value = !isTestMode.value;
  saveState();
};

const resetToRealTime = () => {
  isTestMode.value = false;
  saveState();
  showSimModal.value = false;
};
</script>

<template>
  <header class="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs print:hidden">
    <div class="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-col gap-2">
      
      <!-- OBERE ZEILE: LOGO, BENUTZER-STATUS & UHRZEIT -->
      <div class="flex items-center justify-between gap-3 flex-wrap">
        
        <!-- LOGO & PRAXISNAME -->
        <div class="flex items-center gap-3 cursor-pointer" @click="isUserAdmin ? setActiveMfa(adminId) : null">
          <div class="w-10 h-10 rounded-2xl bg-sky-50 border border-sky-200 text-sky-600 flex items-center justify-center text-xl shadow-inner">
            🗂️
          </div>
          <div>
            <h1 class="text-lg font-black text-slate-800 tracking-tight leading-none">Ablauf-Assistent</h1>
            <p class="text-[11px] font-bold text-sky-600 mt-0.5">{{ state.practiceName || 'Praxis Rodriguez' }}</p>
          </div>
        </div>

        <!-- MITTE: ANGEMELDETER BENUTZER & ABMELDEN -->
        <div class="flex items-center gap-3 bg-slate-50 border border-slate-200 px-3.5 py-1.5 rounded-2xl shadow-2xs">
          <div class="flex flex-col text-left">
            <span class="text-[9px] font-black uppercase tracking-wider text-slate-400">Angemeldet als:</span>
            <span class="text-xs sm:text-sm font-black text-slate-800">
              {{ getEmployeeFullName(loggedInUser || activeMfa) }}
              <span v-if="isUserAdmin" class="text-[10px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 ml-1">Admin</span>
            </span>
          </div>

          <button
            type="button"
            @click.prevent="logout"
            class="ml-2 bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 hover:border-rose-200 px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-2xs cursor-pointer"
            title="Sitzung beenden"
          >
            <span>🚪</span> <span class="hidden sm:inline">Abmelden</span>
          </button>
        </div>

        <!-- RECHTS: PRAXIS-ZEIT & SIMULATION -->
        <div class="flex items-center gap-3">
          <div
            @click="showSimModal = true"
            class="px-3.5 py-1.5 rounded-2xl text-right shadow-2xs cursor-pointer transition-all border group select-none"
            :class="isTestMode ? 'bg-amber-50 border-amber-300 hover:bg-amber-100 ring-2 ring-amber-200' : 'bg-slate-50 border-slate-200 hover:bg-slate-100 hover:border-slate-300'"
            title="Klicken, um Tag und Uhrzeit zu simulieren"
          >
            <div class="flex items-center justify-end gap-1.5">
              <span v-if="isTestMode" class="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
              <span class="text-[9px] font-black uppercase tracking-wider block" :class="isTestMode ? 'text-amber-800 font-extrabold' : 'text-slate-400'">
                {{ isTestMode ? '🧪 Simulation aktiv' : 'Praxis-Zeit (Echtzeit)' }}
              </span>
              <span class="text-[11px] text-slate-400 group-hover:text-slate-700 transition-colors">⚙️</span>
            </div>
            <span class="text-xs sm:text-sm font-mono font-black tracking-wide" :class="isTestMode ? 'text-amber-950 font-black' : 'text-slate-800'">
              {{ currentDay }}, {{ isTestMode ? simulatedTime : formattedRealTime }} Uhr
            </span>
          </div>
        </div>

      </div>

      <!-- UNTERE ZEILE: KOMPAKTE ADMIN-MITARBEITER-SCHALTLEISTE INKL. INSPEKTIONS-RÜCKKEHR -->
      <div v-if="isUserAdmin" class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 overflow-x-auto">
        
        <div class="flex items-center gap-2">
          <button
            type="button"
            @click.prevent="setActiveMfa(adminId)"
            class="px-3 py-1 rounded-xl text-xs font-black transition border flex items-center gap-1.5 cursor-pointer shadow-2xs shrink-0"
            :class="activeMfa === adminId ? 'bg-emerald-600 text-white border-emerald-700 ring-2 ring-emerald-200' : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'"
          >
            <span>🛡️</span> Admin-Zentrale
          </button>

          <span class="text-slate-300 font-bold">|</span>
          <span class="text-[10px] font-bold text-slate-400 uppercase tracking-widest hidden sm:inline">MFA-Ansicht prüfen:</span>

          <button
            v-for="mfa in realMfas"
            :key="mfa"
            type="button"
            @click.prevent="setActiveMfa(mfa)"
            class="px-2.5 py-1 rounded-xl text-xs border transition cursor-pointer shrink-0 flex items-center gap-1"
            :class="getHeaderBtnClass(mfa)"
            :title="getEmployeeFullName(mfa)"
          >
            <span>👤</span> {{ mfa }}
          </button>
        </div>

        <!-- KOMPAKTER INSPEKTIONS-HINWEIS & DIREKTE RÜCKKEHR -->
        <div
          v-if="isCurrentAdminViewingMfa"
          class="flex items-center gap-2 bg-indigo-950 text-white pl-3 pr-1.5 py-1 rounded-xl border border-indigo-500/40 shrink-0 shadow-xs"
        >
          <span class="text-[11px] font-bold text-indigo-200 hidden md:inline">
            👁️ Prüfe: <strong class="text-white">{{ getEmployeeFullName(activeMfa) }}</strong>
          </span>
          <button
            type="button"
            @click.prevent="returnToAdmin"
            class="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[11px] px-2.5 py-1 rounded-lg transition cursor-pointer flex items-center gap-1"
          >
            <span>🛡️</span> Zurück zum Admin
          </button>
        </div>

      </div>

    </div>
  </header>

  <!-- SIMULATIONS-DIALOGFENSTER -->
  <div
    v-if="showSimModal"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fade-in print:hidden select-none"
    @click.self="showSimModal = false"
  >
    <div class="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 sm:p-7 space-y-6">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center text-xl shadow-inner">
            🧪
          </div>
          <div>
            <h3 class="text-base font-black text-slate-800 tracking-tight">Zeit- & Tag-Simulation</h3>
            <p class="text-xs font-semibold text-slate-500">Teste Dienstpläne, Übergaben und Aufgaben zu jeder beliebigen Zeit.</p>
          </div>
        </div>
        <button
          type="button"
          @click="showSimModal = false"
          class="w-8 h-8 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center font-bold text-sm transition cursor-pointer"
        >
          ✕
        </button>
      </div>

      <div
        class="flex items-center justify-between p-4 rounded-2xl border transition-all cursor-pointer"
        :class="isTestMode ? 'bg-amber-50/80 border-amber-300' : 'bg-slate-50 border-slate-200'"
        @click="toggleSimulation"
      >
        <div class="flex items-center gap-3">
          <span class="text-2xl">{{ isTestMode ? '⚡' : '⏸️' }}</span>
          <div>
            <span class="text-sm font-black text-slate-800 block">Simulationsmodus aktivieren</span>
            <span class="text-xs font-medium text-slate-500">
              {{ isTestMode ? 'Das System nutzt die unten eingestellte Zeit' : 'Das System nutzt die reale Server-Uhrzeit' }}
            </span>
          </div>
        </div>

        <label class="relative inline-flex items-center cursor-pointer pointer-events-none">
          <input type="checkbox" :checked="isTestMode" class="sr-only peer" />
          <div class="w-12 h-6 bg-slate-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-500"></div>
        </label>
      </div>

      <div v-if="isTestMode" class="space-y-5 animate-fade-in pt-1">
        <div>
          <label class="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-2">Simulierter Wochentag:</label>
          <div class="grid grid-cols-7 gap-1.5">
            <button
              v-for="d in ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']"
              :key="d"
              type="button"
              @click="simulatedDay = d; saveState()"
              class="py-2.5 rounded-xl text-xs font-black transition border text-center cursor-pointer"
              :class="simulatedDay === d ? 'bg-amber-500 text-white border-amber-600 shadow-sm ring-2 ring-amber-200' : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'"
            >
              {{ d }}
            </button>
          </div>
        </div>

        <div>
          <label class="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-2">Simulierte Uhrzeit:</label>
          <input
            type="time"
            v-model="simulatedTime"
            @change="saveState"
            class="w-full text-lg font-mono font-black text-slate-800 bg-slate-50 border-2 border-slate-200 focus:border-amber-500 rounded-2xl px-4 py-3 outline-none shadow-inner"
          />
        </div>

        <div>
          <label class="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">Typische Praxiszeiten:</label>
          <div class="flex flex-wrap gap-1.5">
            <button
              v-for="preset in [
                { time: '07:55', label: '07:55 (Start)' },
                { time: '09:30', label: '09:30 (Pause)' },
                { time: '12:00', label: '12:00 (Übergabe)' },
                { time: '13:15', label: '13:15 (Feierabend)' }
              ]"
              :key="preset.time"
              type="button"
              @click="simulatedTime = preset.time; saveState()"
              class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition border cursor-pointer"
              :class="simulatedTime === preset.time ? 'bg-slate-800 text-white border-slate-900 shadow-xs' : 'bg-slate-50 hover:bg-amber-50 text-slate-600 border-slate-200 hover:border-amber-200'"
            >
              {{ preset.label }}
            </button>
          </div>
        </div>
      </div>

      <div class="flex items-center justify-between pt-3 border-t border-slate-100">
        <button
          v-if="isTestMode"
          type="button"
          @click="resetToRealTime"
          class="text-xs font-bold text-rose-600 hover:text-rose-800 transition py-2 cursor-pointer"
        >
          ↺ Auf Echtzeit zurücksetzen
        </button>
        <div v-else></div>

        <button
          type="button"
          @click="showSimModal = false"
          class="bg-slate-800 hover:bg-slate-900 text-white text-xs font-black px-6 py-2.5 rounded-xl shadow-md transition cursor-pointer"
        >
          Fertig
        </button>
      </div>

    </div>
  </div>
</template>