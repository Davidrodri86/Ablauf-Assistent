// ============================================================
// DATEI: src/components/TaskChecklist.vue
// ============================================================

<script setup>
import confetti from 'canvas-confetti';
import { computed, watch, ref } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  activeMfa,
  activeView,
  activeBlockIndex,
  isAdminActive,
  realMfas,
  newCustomTask,
  getEmployeeFullName,
  getMfaActiveScheduleAndFunction,
  getMfaCompletionStats,
  getMfaRadarStatus,
  getTaskCheckedState,
  getTaskTextClass,
  getTaskNote,
  getTaskTimestamp,
  getTaskDelay,
  isEmployeeFreeToday,
  isPracticeClosedToday,
  getActiveBlock,
  getPhaseBadgeClass,
  getPhaseBadgeText,
  getActivePhaseTimer,
  navigateBlock,
  getRoomBadgeStyle,
  getRoomEmoji,
  getTaskContainerClass,
  toggleTaskChecked,
  openNoteEditor,
  addCustomTask,
  rotationProjections,
  failModal,
  triggerFailTask,
  saveFailTask,
  saveState
} = useAblaufState();

// Motivations-Sprüche basierend auf dem Fortschritt
const progressQuote = computed(() => {
  if (!activeMfa.value) return "";
  const pct = getMfaCompletionStats(activeMfa.value)?.percent || 0;
  if (pct === 100) return "Tagesziel erreicht! Weltklasse. 🌟";
  if (pct >= 80) return "Endspurt! Fast geschafft. 🏃‍♀️";
  if (pct >= 50) return "Bergfest! Die Hälfte ist geschafft. 🏔️";
  return "Packen wir's an! 💪";
});

// Konfetti-Auslöser, wenn 100% erreicht werden
watch(() => getMfaCompletionStats(activeMfa.value)?.percent, (newVal) => {
  if (newVal === 100 && activeMfa.value && !isAdminActive.value && !isPracticeClosedToday.value.closed) {
    if (!state.hasSeenConfettiToday[activeMfa.value]) {
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        zIndex: 9999
      });
      state.hasSeenConfettiToday[activeMfa.value] = true;
      saveState();
    }
  }
});

// Logik für die schwebenden Punkte (+1 ⭐)
const floatingPoints = ref([]);

const triggerFloatingPoint = (event) => {
  const x = event?.clientX || window.innerWidth / 2;
  const y = event?.clientY || window.innerHeight / 2;
  const id = Date.now() + Math.random();
  
  floatingPoints.value.push({ id, x, y });
  
  setTimeout(() => {
    floatingPoints.value = floatingPoints.value.filter(pt => pt.id !== id);
  }, 5000);
};

const handleDoneClick = (event, mfa, bIdx, tIdx) => {
  if (getTaskCheckedState(mfa, bIdx, tIdx) !== 'done') {
    triggerFloatingPoint(event);
  }
  toggleTaskChecked(mfa, bIdx, tIdx, 'done');
};
</script>

<template>
  <div class="flex flex-col gap-6 w-full animate-fade-in relative">

    <div v-if="isPracticeClosedToday.closed" class="bg-gradient-to-r from-amber-500 to-gold-400 text-grau-950 p-6 rounded-3xl shadow-lg flex items-center justify-between flex-wrap gap-4 border-2 border-gold-300">
      <div class="flex items-center gap-4">
        <span class="text-4xl leading-none">🏝️</span>
        <div>
          <h2 class="text-lg font-black tracking-tight">Praxis heute geschlossen</h2>
          <p class="text-xs font-semibold opacity-90 mt-0.5">Grund: {{ isPracticeClosedToday.reason }} • Der Ablauf-Assistent befindet sich im Ruhemodus.</p>
        </div>
      </div>
    </div>

    <!-- ADMIN BEREICH -->
    <div v-if="isAdminActive" class="bg-white rounded-3xl shadow-sm border border-grau-200 p-6 w-full animate-fade-in">
      
      <!-- NEU: Admin Tab-Navigation -->
      <div class="flex border-b border-grau-250 -mx-6 -mt-6 sm:-mx-8 sm:-mt-8 mb-6 bg-grau-100 rounded-t-3xl overflow-hidden relative z-10">
        <button type="button" @click.prevent="activeView = 'admin_radar'" :class="activeView === 'admin_radar' ? 'font-black border-b-2 border-gold-400 bg-white text-grau-900' : 'font-bold border-b-2 border-transparent text-grau-500 hover:text-grau-800 bg-grau-50/50'" class="flex-1 pt-6 pb-4 sm:pt-7 sm:pb-5 text-[11px] sm:text-xs text-center transition focus:outline-none flex items-center justify-center gap-1.5 sm:gap-2">
          📍 Live-Team-Monitor
        </button>
        <button type="button" @click.prevent="activeView = 'admin_settings'" :class="activeView === 'admin_settings' ? 'font-black border-b-2 border-gold-400 bg-white text-grau-900' : 'font-bold border-b-2 border-transparent text-grau-500 hover:text-grau-800 bg-grau-50/50'" class="flex-1 pt-6 pb-4 sm:pt-7 sm:pb-5 text-[11px] sm:text-xs text-center transition focus:outline-none flex items-center justify-center gap-1.5 sm:gap-2">
          ⚙️ Verwaltung & Auswertung
        </button>
      </div>

      <!-- TAB 1: Live-Monitor & Aufgabe funken -->
      <div v-if="activeView === 'admin_radar'" class="flex flex-col gap-6 animate-fade-in">
        
        <div class="flex items-center justify-between pb-2 border-b border-grau-800">
          <div class="flex items-center gap-2">
            <span class="text-xl">📍</span>
            <h2 class="text-sm font-black uppercase tracking-widest text-gold-500">
              Live-Team-Monitor <span class="text-[10px] capitalize text-grau-500">(Praxisweit)</span>
            </h2>
          </div>
        </div>

        <!-- NEU: Aufgabe funken zwischen Header und MFAs platziert -->
        <div class="p-5 rounded-2xl bg-gold-50/50 border border-gold-200 shadow-3xs">
          <h3 class="text-xs font-black text-grau-800 uppercase tracking-wider mb-3 flex items-center gap-2">
            <span class="text-base">⚡</span> Aufgabe an Teammitglied funken
          </h3>
          <form @submit.prevent="addCustomTask" class="flex flex-col sm:flex-row gap-3 items-end">
            <div class="w-full sm:w-48">
              <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">Mitarbeiterin:</label>
              <select v-model="newCustomTask.recipient" class="text-xs bg-white border rounded-xl p-2.5 outline-none w-full font-bold">
                <option v-for="emp in realMfas" :key="emp" :value="emp">{{ emp }}</option>
              </select>
            </div>
            <div class="w-full sm:w-48">
              <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">Zeitfenster:</label>
              <select v-model="newCustomTask.time" class="text-xs bg-white border rounded-xl p-2.5 outline-none w-full font-semibold">
                <option v-for="phase in getMfaActiveScheduleAndFunction(newCustomTask.recipient)?.schedule || []" :key="phase?.time || Math.random()" :value="phase?.time">{{ phase?.time || 'Unbekannt' }}</option>
              </select>
            </div>
            <div class="flex-grow w-full">
              <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">Aufgabe:</label>
              <input type="text" v-model="newCustomTask.task" placeholder="Z.B. Bitte kurz Behandlungszimmer 3 unterstützen..." required class="w-full text-xs p-2.5 rounded-xl border outline-none bg-white focus:ring-2 focus:ring-gold-400 transition" />
            </div>
            <button type="submit" class="w-full sm:w-auto bg-grau-700 hover:bg-grau-850 text-gold-300 text-xs font-bold py-2.5 px-6 rounded-xl shadow h-[44px] shrink-0 transition">Senden</button>
          </form>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
          <div v-for="mfa in realMfas" :key="mfa" class="flex flex-col bg-[#18181b] border border-[#27272a] rounded-[24px] overflow-hidden shadow-lg animate-fade-in">
            <div class="p-4 flex justify-between items-center border-b border-[#3f3f46] bg-[#1f1f22]">
              <div class="flex items-center gap-3.5">
                <div class="w-10 h-10 rounded-full bg-gradient-to-br from-gold-400 to-gold-600 text-grau-900 font-black flex items-center justify-center text-sm shadow-inner ring-2 ring-gold-300/30">{{ mfa }}</div>
                <div class="flex flex-col">
                  <span class="text-[15px] font-black text-white leading-tight">{{ getEmployeeFullName(mfa) }}</span>
                  <span class="text-[11px] font-medium text-gold-400/90">{{ getMfaActiveScheduleAndFunction(mfa)?.currentFunction || 'Unbekannt' }}</span>
                </div>
              </div>
              <div :class="getRoomBadgeStyle(getMfaRadarStatus(mfa)?.room)" class="px-3 py-1.5 rounded-xl text-[10px] font-bold shadow-sm border flex items-center gap-1.5 whitespace-nowrap">
                <span>{{ getRoomEmoji(getMfaRadarStatus(mfa)?.room) }}</span>
                <span>{{ getMfaRadarStatus(mfa)?.room || 'Pause' }}</span>
              </div>
            </div>

            <div class="p-5 flex-grow flex flex-col justify-between">
              <div class="space-y-4">
                <template v-if="isPracticeClosedToday.closed">
                  <div class="text-sm font-medium text-gray-400 italic py-2">Praxis geschlossen ({{ isPracticeClosedToday.reason }}) 🏖️</div>
                </template>
                <template v-else-if="getMfaRadarStatus(mfa)?.isFree">
                  <div class="text-sm font-medium text-gray-400 italic py-2">Genießt den freien Tag! 🏖️</div>
                </template>
                <template v-else-if="getMfaRadarStatus(mfa)?.isFeierabend">
                  <div class="text-sm font-medium text-gray-400 italic py-2">Schicht beendet 🎉</div>
                </template>
                <template v-else>
                  <div v-if="getMfaRadarStatus(mfa)?.time" class="flex items-center justify-between bg-[#27272a] px-3.5 py-2 rounded-xl border" :class="getMfaRadarStatus(mfa)?.isDelayed ? 'border-red-500/50' : 'border-[#3f3f46]'">
                    <span class="font-bold text-gold-400 flex items-center gap-1.5 text-xs">⏱️ Arbeitet an Zeitfenster:</span>
                    <div class="flex items-center gap-2">
                      <span v-if="getMfaRadarStatus(mfa)?.isDelayed" class="text-[10px] bg-red-600 text-white font-black px-2 py-0.5 rounded uppercase tracking-wider animate-pulse shadow-[0_0_8px_rgba(220,38,38,0.6)]">Überfällig</span>
                      <span class="font-mono font-black text-white tracking-wide text-xs">{{ getMfaRadarStatus(mfa)?.time }}</span>
                    </div>
                  </div>

                  <div class="space-y-2.5">
                    <div v-for="(task, tIdx) in getMfaRadarStatus(mfa)?.tasks || []" :key="tIdx" class="flex items-start gap-3">
                      <span class="text-xs mt-[1px] opacity-80 shrink-0">
                        <span v-if="getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) === 'done'">✅</span>
                        <span v-else-if="getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) === 'failed'">❌</span>
                        <span v-else-if="getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) === 'skipped'">⏭️</span>
                        <span v-else class="text-gray-500 text-[18px] leading-none block mt-[2px]">•</span>
                      </span>
                      <div class="flex-grow">
                        <p class="text-[13px] font-medium leading-snug" :class="['done', 'skipped', 'failed'].includes(getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)) ? 'text-gray-500 line-through' : 'text-gray-200'">
                          {{ task }}
                          <span v-if="getTaskTimestamp(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)" class="text-[10px] font-mono text-emerald-400 font-bold ml-1.5">({{ getTaskTimestamp(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) }})</span>
                        </p>
                        <span v-if="getTaskNote(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)" class="text-[10px] text-amber-200/90 bg-amber-900/30 px-2 py-1 rounded-md border border-amber-500/30 inline-block mt-1.5">💬 {{ getTaskNote(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) }}</span>
                      </div>
                    </div>
                  </div>
                </template>
              </div>

              <div v-if="!isPracticeClosedToday.closed" class="mt-6 pt-4 border-t border-[#3f3f46]">
                <div class="flex justify-between items-center text-[10px] text-gray-400 font-bold mb-2">
                  <span class="uppercase tracking-wider">Fortschritt</span>
                  <span>{{ getMfaCompletionStats(mfa)?.done || 0 }}/{{ getMfaCompletionStats(mfa)?.total || 0 }} ({{ getMfaCompletionStats(mfa)?.percent || 0 }}%) <span v-if="getMfaCompletionStats(mfa)?.percent === 100">🏆</span></span>
                </div>
                <div class="w-full bg-[#18181b] h-1.5 rounded-full overflow-hidden shadow-inner border border-[#3f3f46]">
                  <div class="bg-gradient-to-r from-gold-500 to-gold-400 h-full rounded-full transition-all duration-300" :style="{ width: (getMfaCompletionStats(mfa)?.percent || 0) + '%' }"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- MFA BEREICH -->
    <div v-if="!isAdminActive" class="bg-white rounded-3xl shadow-sm border border-grau-200 p-6 w-full animate-fade-in">

      <div class="flex border-b border-grau-250 -mx-6 -mt-6 sm:-mx-8 sm:-mt-8 mb-6 bg-grau-100 rounded-t-3xl overflow-hidden relative z-10">
        <button type="button" @click.prevent="activeView = 'phase'" :class="activeView === 'phase' ? 'font-black border-b-2 border-gold-400 bg-white text-grau-900' : 'font-bold border-b-2 border-transparent text-grau-500 hover:text-grau-800 bg-grau-50/50'" class="flex-1 pt-6 pb-4 sm:pt-7 sm:pb-5 text-[11px] sm:text-xs text-center transition focus:outline-none flex items-center justify-center gap-1.5 sm:gap-2">
          📍 <span class="hidden sm:inline">Aktives </span>Zeitfenster
        </button>
        <button type="button" @click.prevent="activeView = 'master'" :class="activeView === 'master' ? 'font-black border-b-2 border-gold-400 bg-white text-grau-900' : 'font-bold border-b-2 border-transparent text-grau-500 hover:text-grau-800 bg-grau-50/50'" class="flex-1 pt-6 pb-4 sm:pt-7 sm:pb-5 text-[11px] sm:text-xs text-center transition focus:outline-none flex items-center justify-center gap-1.5 sm:gap-2">
          📋 Tagesübersicht
        </button>
      </div>

      <div v-if="activeView === 'phase'" class="animate-fade-in space-y-4">
        <div v-if="isPracticeClosedToday.closed" class="bg-gold-50/50 border border-gold-200 p-8 rounded-2xl text-center space-y-2">
          <span class="text-5xl">🏝️</span>
          <h4 class="text-lg font-black text-gold-900">Praxis heute geschlossen ({{ isPracticeClosedToday.reason }})</h4>
        </div>
        <div v-else-if="isEmployeeFreeToday(activeMfa)" class="bg-gold-50/50 border border-gold-200 p-8 rounded-2xl text-center space-y-2">
          <span class="text-5xl">🏖️</span>
          <h4 class="text-lg font-black text-gold-900">Schönen freien Tag, {{ getEmployeeFullName(activeMfa) }}!</h4>
        </div>
        <div v-else class="space-y-4">
          <div class="flex flex-col gap-5 pb-5 border-b border-grau-150">
            <div class="flex flex-col gap-1 w-full">
              <p class="text-[10px] text-grau-500 font-black uppercase tracking-wider">Aktiver Dienstlauf</p>
              <h2 class="text-2xl sm:text-3xl font-black text-grau-900 leading-none">
                {{ getEmployeeFullName(activeMfa) }}
                <span class="text-base text-grau-400 font-bold ml-1">({{ getMfaActiveScheduleAndFunction(activeMfa)?.currentFunction || '' }})</span>
              </h2>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <span class="text-sm font-bold text-grau-700 bg-grau-100 px-3 py-1.5 rounded-xl border">{{ getActiveBlock(activeMfa)?.time || '00:00' }}</span>
              <span :class="getPhaseBadgeClass(activeMfa, activeBlockIndex)" class="text-sm font-bold px-3 py-1.5 rounded-xl border shadow-3xs">{{ getPhaseBadgeText(activeMfa, activeBlockIndex) }}</span>

              <div v-if="getActivePhaseTimer(activeMfa, activeBlockIndex)"
                   :class="getActivePhaseTimer(activeMfa, activeBlockIndex)?.isOvertime ? 'bg-red-50 text-red-600 border-red-200 animate-pulse' : 'bg-grau-50 text-grau-500 border-grau-200'"
                   class="flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-xl border shadow-3xs transition-colors">
                <span>⏱️</span>
                <span class="font-mono">{{ getActivePhaseTimer(activeMfa, activeBlockIndex)?.text }}</span>
              </div>
            </div>

            <div class="flex flex-col sm:flex-row gap-3 w-full justify-between items-center">
              <div class="flex items-center gap-4">
                <div class="flex items-center justify-between bg-grau-100 p-1 rounded-xl shrink-0 w-[180px] shadow-inner border">
                  <button type="button" @click.prevent="navigateBlock(-1)" class="w-8 h-8 hover:bg-white rounded-lg transition text-grau-600 flex items-center justify-center shadow-xs border hover:border-grau-300">◀</button>
                  <span class="text-xs font-bold text-grau-700 flex-grow text-center">Zeitfenster {{ activeBlockIndex+1 }}/{{ getMfaActiveScheduleAndFunction(activeMfa)?.schedule?.length || 1 }}</span>
                  <button type="button" @click.prevent="navigateBlock(1)" class="w-8 h-8 hover:bg-white rounded-lg transition text-grau-600 flex items-center justify-center shadow-xs border hover:border-grau-300">▶</button>
                </div>
              </div>
              <div :class="getRoomBadgeStyle(getActiveBlock(activeMfa)?.room)" class="flex items-center justify-center px-4 py-1.5 rounded-xl shadow-3xs border transition min-w-[140px]">
                <span class="text-sm font-bold">{{ getRoomEmoji(getActiveBlock(activeMfa)?.room) }} {{ getActiveBlock(activeMfa)?.room || 'Unbekannt' }}</span>
              </div>
            </div>
          </div>

          <div class="space-y-3">
            <div v-for="(task, tIdx) in getActiveBlock(activeMfa)?.tasks || []" :key="tIdx"
                 :class="getTaskContainerClass(activeMfa, activeBlockIndex, tIdx)"
                 class="flex flex-col p-3.5 rounded-xl border transition-all duration-300 shadow-xs">

              <div class="flex items-start gap-3 w-full mb-3">
                <span :class="getTaskTextClass(activeMfa, activeBlockIndex, tIdx)" class="text-[13px] leading-relaxed font-bold flex-grow">
                  {{ task }}
                  <span v-if="getTaskTimestamp(activeMfa, activeBlockIndex, tIdx)" class="text-[10px] font-mono font-bold ml-2 px-2 py-0.5 rounded border inline-block"
                        :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed' ? 'bg-red-100 text-red-700 border-red-300' : getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'skipped' ? 'bg-grau-200 text-grau-700 border-grau-300' : 'bg-emerald-100/80 text-emerald-700 border-emerald-300/60'">
                    {{ getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed' ? '❌' : getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'skipped' ? '⏭️' : '✓' }} {{ getTaskTimestamp(activeMfa, activeBlockIndex, tIdx) }}
                  </span>
                  <span v-if="getTaskDelay(activeMfa, activeBlockIndex, tIdx) > 0" class="text-[10px] font-mono text-red-700 font-bold ml-1.5 bg-red-100 px-2 py-0.5 rounded border border-red-300 inline-block animate-pulse">
                    ⚠️ +{{ getTaskDelay(activeMfa, activeBlockIndex, tIdx) }} Min
                  </span>
                </span>
              </div>

              <div class="flex flex-wrap gap-2">
                <button type="button" @click.prevent="handleDoneClick($event, activeMfa, activeBlockIndex, tIdx)" :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'done' ? 'bg-emerald-500 text-white shadow-inner' : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'" class="px-3 py-1.5 rounded-lg text-[11px] font-black transition border shadow-sm flex items-center gap-1.5">
                  <span>✅</span> Geschafft
                </button>
                <button type="button" @click.prevent="triggerFailTask(activeMfa, activeBlockIndex, tIdx, task)" :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed' ? 'bg-red-500 text-white shadow-inner' : 'bg-white text-red-700 border-red-200 hover:bg-red-50'" class="px-3 py-1.5 rounded-lg text-[11px] font-black transition border shadow-sm flex items-center gap-1.5">
                  <span>❌</span> Nicht geschafft
                </button>
                <button type="button" @click.prevent="toggleTaskChecked(activeMfa, activeBlockIndex, tIdx, 'skipped')" :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'skipped' ? 'bg-grau-500 text-white shadow-inner' : 'bg-white text-grau-600 border-grau-200 hover:bg-grau-50'" class="px-3 py-1.5 rounded-lg text-[11px] font-black transition border shadow-sm flex items-center gap-1.5">
                  <span>⏭️</span> Nicht notwendig
                </button>
                <button type="button" @click.prevent="openNoteEditor(activeMfa, activeBlockIndex, tIdx, task)" :class="getTaskNote(activeMfa, activeBlockIndex, tIdx) ? 'bg-amber-100 text-amber-800 border-amber-300' : 'bg-white text-amber-700 border-amber-200 hover:bg-amber-50'" class="px-3 py-1.5 rounded-lg text-[11px] font-black transition border shadow-sm flex items-center gap-1.5">
                  <span>💬</span> {{ getTaskNote(activeMfa, activeBlockIndex, tIdx) ? 'Kommentar bearbeiten' : 'Kommentar' }}
                </button>
              </div>

              <div v-if="getTaskNote(activeMfa, activeBlockIndex, tIdx)" class="mt-3 p-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950 flex items-start gap-2">
                <span class="text-amber-500">💬</span>
                <div><span class="font-black text-[10px] text-amber-800 block uppercase mb-0.5">Notiz / Grund:</span><span class="font-medium">{{ getTaskNote(activeMfa, activeBlockIndex, tIdx) }}</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-else-if="activeView === 'master'" class="animate-fade-in space-y-4">
        <div v-if="isPracticeClosedToday.closed" class="bg-gold-50/50 border border-gold-200 p-8 rounded-2xl text-center space-y-2">
          <span class="text-5xl">🏝️</span>
          <h4 class="text-lg font-black text-gold-900">Praxis heute geschlossen ({{ isPracticeClosedToday.reason }})</h4>
        </div>
        <div v-else-if="isEmployeeFreeToday(activeMfa)" class="bg-gold-50/50 border border-gold-200 p-8 rounded-2xl text-center space-y-2">
          <span class="text-5xl">🏖️</span>
          <h4 class="text-lg font-black text-gold-900">Schönen freien Tag!</h4>
        </div>
        <div v-else class="space-y-4">
          <div v-for="(phase, bIdx) in getMfaActiveScheduleAndFunction(activeMfa)?.schedule || []" :key="bIdx" class="mb-4 border border-grau-200 rounded-2xl overflow-hidden bg-white shadow-3xs hover:border-grau-300 transition duration-150">
            <div @click.prevent="activeBlockIndex = bIdx; activeView = 'phase'" class="px-4 py-3 border-b flex justify-between items-center cursor-pointer" :class="getRoomBadgeStyle(phase?.room)">
              <div class="flex items-center gap-2.5">
                <span class="text-xs font-mono font-black bg-white/40 px-2 py-0.5 rounded">{{ phase?.time || '?' }}</span>
                <span class="text-xs font-bold">{{ getRoomEmoji(phase?.room) }} {{ phase?.room || '?' }}</span>
              </div>
              <span class="text-[10px] font-black uppercase text-grau-500 bg-white px-2 py-1 rounded-lg">🔍 Details</span>
            </div>
            
            <div class="p-4 space-y-2 bg-white/50">
              <div v-for="(task, tIdx) in phase?.tasks || []" :key="tIdx" 
                   :class="getTaskCheckedState(activeMfa, bIdx, tIdx) === 'failed' ? 'bg-red-50 border-red-200' : 'bg-white border-grau-200'" 
                   class="flex flex-col p-2.5 rounded-xl border">
                <div class="flex items-start gap-2.5">
                  <span class="text-xs mt-[2px]">
                    <span v-if="getTaskCheckedState(activeMfa, bIdx, tIdx) === 'done'">✅</span>
                    <span v-else-if="getTaskCheckedState(activeMfa, bIdx, tIdx) === 'failed'">❌</span>
                    <span v-else-if="getTaskCheckedState(activeMfa, bIdx, tIdx) === 'skipped'">⏭️</span>
                    <span v-else>⏳</span>
                  </span>
                  <div class="flex flex-col flex-grow">
                    <span class="text-[13px] font-semibold" :class="getTaskTextClass(activeMfa, bIdx, tIdx)">{{ task }}</span>
                    
                    <div v-if="getTaskNote(activeMfa, bIdx, tIdx)" class="mt-2 p-2 bg-amber-50/80 border border-amber-200 rounded-lg text-[11px] text-amber-950 flex items-start gap-1.5">
                      <span class="text-amber-500 text-[10px] mt-[1px]">💬</span>
                      <div>
                        <span class="font-black text-[9px] text-amber-800 block uppercase mb-0.5 tracking-wider">Notiz / Grund:</span>
                        <span class="font-medium text-[11px] leading-snug block">{{ getTaskNote(activeMfa, bIdx, tIdx) }}</span>
                      </div>
                    </div>

                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div v-if="!isPracticeClosedToday.closed && !isEmployeeFreeToday(activeMfa)" class="mt-6 pt-5 border-t border-grau-100">
        <div class="flex justify-between items-end mb-2">
          <div class="flex flex-col">
            <span class="text-[10px] uppercase font-black text-grau-400 tracking-wider mb-0.5">Tagesfortschritt</span>
            <span class="text-xs font-black text-gold-600">{{ progressQuote }}</span>
          </div>
          <span class="text-xs font-bold text-grau-600">
            {{ getMfaCompletionStats(activeMfa)?.done || 0 }}/{{ getMfaCompletionStats(activeMfa)?.total || 0 }} ({{ getMfaCompletionStats(activeMfa)?.percent || 0 }}%)
          </span>
        </div>
        <div class="w-full bg-grau-100 h-2 rounded-full overflow-hidden shadow-inner">
          <div class="bg-gradient-to-r from-gold-300 to-gold-400 h-full rounded-full transition-all duration-500" 
               :style="{ width: (getMfaCompletionStats(activeMfa)?.percent || 0) + '%' }"></div>
        </div>
      </div>
    </div>

    <div v-if="!isAdminActive && !isPracticeClosedToday.closed && !isEmployeeFreeToday(activeMfa)" class="bg-white rounded-3xl shadow-sm border border-grau-200 p-6 animate-fade-in w-full">
      <div class="flex items-center gap-2 mb-4 pb-2 border-b">
        <span class="text-lg">⚡</span>
        <h3 class="text-base font-bold text-grau-800">Zusätzliche Tagesaufgabe vergeben</h3>
      </div>
      <div class="p-5 rounded-2xl bg-gold-50/50 border border-gold-200">
        <form @submit.prevent="addCustomTask" class="space-y-3 flex flex-col md:flex-row md:items-end gap-3">
          <div class="w-full md:w-48">
            <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">Zeitfenster:</label>
            <select v-model="newCustomTask.time" class="text-xs bg-white border rounded-xl p-2.5 outline-none w-full font-semibold">
              <option v-for="phase in getMfaActiveScheduleAndFunction(activeMfa)?.schedule || []" :key="phase?.time || Math.random()" :value="phase?.time">{{ phase?.time || 'Unbekannt' }}</option>
            </select>
          </div>
          <div class="flex-grow">
            <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">Aufgabe:</label>
            <input type="text" v-model="newCustomTask.task" placeholder="Z.B. Labor-Müll leeren..." required class="w-full text-xs p-2.5 rounded-xl border outline-none bg-white" />
          </div>
          <button type="submit" class="bg-grau-700 hover:bg-grau-850 text-gold-300 text-xs font-bold py-2.5 px-6 rounded-xl shadow h-[44px] shrink-0 transition">Eintragen</button>
        </form>
      </div>
    </div>

    <div v-if="!isAdminActive && !isPracticeClosedToday.closed && !isEmployeeFreeToday(activeMfa)" class="bg-white rounded-3xl shadow-sm border border-grau-200 p-6 animate-fade-in w-full">
      <div class="flex items-center gap-2 mb-4 pb-2 border-b border-grau-200">
        <span class="text-lg">🔮</span>
        <h3 class="text-base font-bold text-grau-800">Deine Dienstrollen-Vorschau</h3>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div v-for="projection in rotationProjections" :key="projection.month" class="bg-grau-50/50 rounded-2xl border border-grau-200 p-4 shadow-3xs">
          <h4 class="text-xs font-black text-grau-500 uppercase tracking-widest border-b border-grau-200 pb-2 mb-3 text-center bg-white py-1.5 rounded-lg shadow-sm">{{ projection.month }}</h4>
          <div class="space-y-2">
            <div v-for="(mfa, role) in projection.assignments" :key="role" class="flex justify-between items-center text-xs">
              <span class="text-grau-600 font-semibold truncate pr-2">{{ role }}</span>
              <span :class="mfa === activeMfa ? 'bg-gold-100 text-gold-900 border-gold-300 ring-1 ring-gold-400 font-black scale-105 transform' : 'bg-white text-grau-700 border-grau-200 font-bold'" class="px-2 py-1 rounded-lg border shadow-3xs shrink-0 text-center min-w-[36px]">{{ mfa }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>

  </div>

  <!-- ERWEITERTES FEHLER-TRACKING MODAL -->
  <div v-if="failModal.show" class="fixed inset-0 bg-[#18181b]/90 z-50 flex items-center justify-center p-4 animate-fade-in backdrop-blur-sm">
    <div class="bg-white rounded-3xl p-6 max-w-2xl w-full shadow-2xl border border-red-200 flex flex-col gap-4">
      
      <div class="flex items-center gap-3 border-b border-grau-100 pb-3">
        <span class="text-3xl">❌</span>
        <div>
          <h3 class="text-lg font-black text-red-700 leading-none">Nicht geschafft</h3>
          <p class="text-[11px] text-grau-500 font-bold mt-1 uppercase tracking-wider">Grund für QM-Auswertung wählen</p>
        </div>
      </div>
      
      <div class="text-sm font-bold text-grau-800 bg-grau-50 p-3 rounded-xl border border-grau-200">{{ failModal.taskName }}</div>
      
      <!-- Auswahl-Kacheln -->
      <div>
        <label class="block text-[11px] font-black text-grau-600 uppercase tracking-wider mb-2">Häufigste Gründe (Bitte antippen):</label>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            v-for="cat in failModal.categories" 
            :key="cat.name"
            @click.prevent="failModal.category = cat.name"
            type="button"
            class="text-left px-3 py-2.5 rounded-xl border-2 transition-all text-xs font-bold flex items-center justify-between shadow-sm h-full"
            :class="failModal.category === cat.name ? 'border-red-500 bg-red-50 text-red-800 ring-2 ring-red-200' : 'border-grau-200 bg-white text-grau-700 hover:border-red-300 hover:bg-grau-50'"
          >
            <span class="whitespace-normal leading-snug pr-2">{{ cat.name }}</span>
            <span v-if="failModal.category === cat.name" class="text-red-500 text-sm font-black flex-shrink-0">✓</span>
          </button>
        </div>
      </div>

      <!-- Dynamische Anpassung des Labels -->
      <div>
        <label class="block text-[11px] font-black text-grau-600 uppercase tracking-wider mb-1.5">
          {{ failModal.categories.find(c => c.name === failModal.category)?.requiresText ? 'Beschreibung erforderlich:' : 'Zusätzliche Details (Optional):' }}
        </label>
        <textarea v-model="failModal.value" 
                  :placeholder="failModal.category ? 'Weitere Details zum Vorfall hier ergänzen...' : 'Bitte wähle zuerst oben einen Grund aus...'" 
                  class="w-full h-24 text-xs p-3 border-2 border-grau-300 rounded-xl outline-none focus:border-red-400 bg-white shadow-inner resize-none transition font-medium"></textarea>
      </div>

      <div class="flex flex-col gap-2 mt-2">
        <button @click="saveFailTask" class="w-full bg-red-600 hover:bg-red-700 text-white font-black tracking-wider py-3.5 rounded-xl shadow-md transition text-sm">
          Als "Nicht geschafft" speichern
        </button>
        <button @click="failModal.show = false" class="w-full text-grau-400 hover:text-grau-600 font-bold text-[11px] py-2 transition underline">
          Aus Versehen geklickt? Zurück zu den Aufgaben
        </button>
      </div>

    </div>
  </div>

  <!-- Rendern der fliegenden +1 Punkte -->
  <div v-for="pt in floatingPoints" :key="pt.id" 
       class="fixed pointer-events-none z-[9999] animate-float-up text-2xl font-black text-gold-500 drop-shadow-md whitespace-nowrap"
       :style="{ left: pt.x + 'px', top: pt.y + 'px' }">
    +1 ⭐
  </div>

</template>

<style>
@keyframes floatUp {
  0% {
    opacity: 1;
    transform: translate(-50%, -50%) scale(0.8);
  }
  50% {
    transform: translate(-50%, -150%) scale(1.2);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -250%) scale(1);
  }
}
.animate-float-up {
  animation: floatUp 5s cubic-bezier(0.25, 1, 0.5, 1) forwards;
}
</style>