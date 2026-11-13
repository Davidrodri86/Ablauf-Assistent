<!-- ============================================================ -->
<!-- DATEI: src/components/TaskChecklist.vue                      -->
<!-- ============================================================ -->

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
  getBlockCompletionStats,
  getMfaRadarStatus,
  getTaskCheckedState,
  getTaskTakenOverInfo,
  formatRoleChips,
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
  getRoomEmoji,
  toggleTaskChecked,
  openNoteEditor,
  addCustomTask,
  rotationProjections,
  failModal,
  triggerFailTask,
  saveFailTask,
  saveState,
  isActiveBlockCompleted,
  isLastBlock,
  currentMotivation
} = useAblaufState();

// Zerlegt Aufgaben-Präfixe sauber in Badges + sauberen Aufgabentitel
const parseTaskDisplay = (rawTask) => {
  let title = String(rawTask || '');
  const badges = [];

  const takeoverMatch = title.match(/^🤝\s*\[Von ([^\]]+)\]\s*(.*)$/);
  if (takeoverMatch) {
    badges.push({ label: `🤝 Übernommen von ${takeoverMatch[1]}`, style: 'bg-sky-50 text-sky-800 border-sky-200' });
    title = takeoverMatch[2];
  }

  const extraMatch = title.match(/^📌\s*\[Extra\]\s*(.*)$/);
  if (extraMatch) {
    badges.push({ label: '📌 Extra', style: 'bg-amber-50 text-amber-800 border-amber-200' });
    title = extraMatch[1];
  }

  const prioMatch = title.match(/^\[?Prio\s*1\]?:?\s*(.*)$/i);
  if (prioMatch) {
    badges.unshift({ label: 'Prio 1', style: 'bg-rose-100 text-rose-700 border-rose-300 font-black' });
    title = prioMatch[1];
  }

  return { title, badges };
};

// Motivations-Sprüche basierend auf dem Fortschritt
const progressQuote = computed(() => {
  if (!activeMfa.value) return "";
  const pct = getMfaCompletionStats(activeMfa.value)?.percent || 0;
  if (pct === 100) return "Tagesziel erreicht! 🏆";
  if (pct >= 80) return "Endspurt! Fast geschafft 🔥";
  if (pct >= 50) return "Bergfest! Hälfte geschafft 💪";
  return "Packen wir's an! 🚀";
});

// Konfetti-Auslöser
watch(() => getMfaCompletionStats(activeMfa.value)?.percent, (newVal) => {
  if (newVal === 100 && activeMfa.value && !isAdminActive.value && !isPracticeClosedToday.value.closed) {
    if (!state.hasSeenConfettiToday[activeMfa.value]) {
      confetti({
        particleCount: 150,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#0ea5e9', '#10b981', '#ffffff'],
        zIndex: 9999
      });
      state.hasSeenConfettiToday[activeMfa.value] = true;
      saveState();
    }
  }
});

// Schwebende Punkte (+1)
const floatingPoints = ref([]);
const triggerFloatingPoint = (event) => {
  const x = event?.clientX || window.innerWidth / 2;
  const y = event?.clientY || window.innerHeight / 2;
  const id = Date.now() + Math.random();
  floatingPoints.value.push({ id, x, y });
  setTimeout(() => {
    floatingPoints.value = floatingPoints.value.filter(pt => pt.id !== id);
  }, 3000);
};

const handleDoneClick = (event, mfa, bIdx, tIdx) => {
  if (getTaskCheckedState(mfa, bIdx, tIdx) !== 'done') {
    triggerFloatingPoint(event);
  }
  toggleTaskChecked(mfa, bIdx, tIdx, 'done');
};
</script>

<template>
  <div class="flex flex-col gap-4 w-full animate-fade-in relative max-w-5xl mx-auto">
    <!-- PRAXIS GESCHLOSSEN BANNER -->
    <div v-if="isPracticeClosedToday.closed" class="bg-sky-50 text-sky-900 p-6 rounded-2xl shadow-sm flex items-center justify-between flex-wrap gap-4 border-2 border-sky-300">
      <div class="flex items-center gap-4">
        <span class="text-4xl leading-none drop-shadow-sm">🏖️</span>
        <div>
          <h2 class="text-lg font-black tracking-tight">Praxis heute geschlossen</h2>
          <p class="text-sm font-semibold opacity-80 mt-0.5">Grund: {{ isPracticeClosedToday.reason }} Der Ablauf-Assistent befindet sich im Ruhemodus.</p>
        </div>
      </div>
    </div>

    <!-- ADMIN BEREICH -->
    <div v-if="isAdminActive" class="bg-white rounded-3xl shadow-md border border-slate-200 p-6 sm:p-8 w-full animate-fade-in overflow-hidden">
      <div class="flex flex-col sm:flex-row gap-3 bg-slate-100 p-2 rounded-2xl mb-8 border border-slate-200">
        <button
          type="button"
          @click.prevent="activeView = 'admin_radar'"
          :class="activeView === 'admin_radar' ? 'bg-sky-600 text-white shadow-md border-sky-600' : 'bg-transparent text-slate-600 hover:bg-slate-200 hover:text-slate-900'"
          class="flex-1 py-3.5 px-4 rounded-xl text-sm font-black transition-all border flex items-center justify-center gap-2"
        >
          <span>📡</span> Live-Team-Monitor
        </button>
        <button
          type="button"
          @click.prevent="activeView = 'admin_settings'"
          :class="activeView === 'admin_settings' ? 'bg-sky-600 text-white shadow-md border-sky-600' : 'bg-transparent text-slate-600 hover:bg-slate-200 hover:text-slate-900'"
          class="flex-1 py-3.5 px-4 rounded-xl text-sm font-black transition-all border flex items-center justify-center gap-2"
        >
          <span>⚙️</span> Verwaltung & Auswertung
        </button>
      </div>

      <!-- TAB 1: Live-Monitor & Spontane Aufgaben -->
      <div v-if="activeView === 'admin_radar'" class="flex flex-col gap-8 animate-fade-in">
        <div class="flex items-center justify-between pb-4 border-b-2 border-slate-100">
          <div class="flex items-center gap-4">
            <div class="w-12 h-12 rounded-xl bg-emerald-500 text-white flex items-center justify-center text-2xl shadow-sm">
              📡
            </div>
            <div>
              <h2 class="text-xl font-black tracking-tight text-slate-800">Live-Team-Monitor</h2>
              <p class="text-[11px] font-bold text-slate-500 uppercase tracking-widest mt-1">Praxisweite Übersicht</p>
            </div>
          </div>
        </div>

        <!-- Spontane Aufgaben funken -->
        <div class="p-6 rounded-2xl bg-slate-800 border border-slate-700 shadow-md text-white">
          <h3 class="text-sm font-black text-emerald-400 uppercase tracking-widest mb-5 flex items-center gap-2">
            <span>⚡</span> Spontane Einzeltask funken
          </h3>
          <form @submit.prevent="addCustomTask" class="flex flex-col xl:flex-row gap-4 xl:items-end">
            <div class="w-full xl:w-48 shrink-0">
              <label class="block text-[11px] font-bold text-slate-400 uppercase mb-2 tracking-wider">Mitarbeiterin:</label>
              <select v-model="newCustomTask.recipient" class="text-sm bg-slate-700 border border-slate-600 rounded-xl px-4 py-3 outline-none w-full font-bold text-white focus:ring-2 focus:ring-emerald-500 shadow-sm cursor-pointer">
                <option v-for="emp in realMfas" :key="emp" :value="emp">{{ emp }}</option>
              </select>
            </div>
            <div class="w-full xl:w-56 shrink-0">
              <label class="block text-[11px] font-bold text-slate-400 uppercase mb-2 tracking-wider">Zeitfenster:</label>
              <select v-model="newCustomTask.time" class="text-sm bg-slate-700 border border-slate-600 rounded-xl px-4 py-3 outline-none w-full font-semibold text-white focus:ring-2 focus:ring-emerald-500 shadow-sm cursor-pointer">
                <option v-for="phase in getMfaActiveScheduleAndFunction(newCustomTask.recipient)?.schedule || []" :key="phase?.time || Math.random()" :value="phase?.time">{{ phase?.time || 'Unbekannt' }}</option>
              </select>
            </div>
            <div class="flex-grow w-full">
              <label class="block text-[11px] font-bold text-slate-400 uppercase mb-2 tracking-wider">Aufgabe:</label>
              <input type="text" v-model="newCustomTask.task" placeholder="Z. B. Bitte kurz Behandlungszimmer 3 unterstützen..." required class="w-full text-sm font-semibold text-slate-900 px-4 py-3 rounded-xl border-2 border-transparent outline-none bg-white focus:border-emerald-500 shadow-sm transition placeholder:text-slate-400" />
            </div>
            <button type="submit" class="w-full xl:w-auto bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-black py-3 px-8 rounded-xl shadow-lg shrink-0 transition transform hover:-translate-y-0.5 flex items-center justify-center">
              Senden
            </button>
          </form>
        </div>

        <!-- Radar Grid -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 w-full">
          <div v-for="mfa in realMfas" :key="mfa" class="flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow relative group">
            <div
              class="absolute left-0 top-0 bottom-0 w-2 transition-colors"
              :class="isPracticeClosedToday.closed || getMfaRadarStatus(mfa)?.isFree || isEmployeeFreeToday(mfa) || getMfaRadarStatus(mfa)?.isFeierabend ? 'bg-slate-300' : 'bg-emerald-500'"
            ></div>

            <div class="p-4 pl-7 flex justify-between items-start gap-2 border-b border-slate-200 bg-slate-50">
              <div class="flex items-start gap-3.5">
                <div class="w-10 h-10 rounded-xl bg-white border border-slate-300 text-slate-800 font-black flex items-center justify-center text-sm shadow-sm shrink-0">{{ mfa }}</div>
                <div class="flex flex-col">
                  <span class="text-base font-black text-slate-800 leading-tight">{{ getEmployeeFullName(mfa) }}</span>
                  <div class="flex flex-wrap gap-1 mt-1">
                    <span
                      v-for="(chip, cIdx) in formatRoleChips(getMfaActiveScheduleAndFunction(mfa)?.currentFunction)"
                      :key="cIdx"
                      class="text-[10px] font-bold px-2 py-0.5 rounded-md border"
                      :class="cIdx === 0 ? 'bg-slate-200/70 text-slate-700 border-slate-300' : 'bg-sky-50 text-sky-700 border-sky-200'"
                    >
                      {{ chip }}
                    </span>
                  </div>
                </div>
              </div>
              <div class="px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-sm border border-slate-200 bg-white flex items-center gap-1.5 whitespace-nowrap text-slate-700 shrink-0">
                <span>{{ getRoomEmoji(getMfaRadarStatus(mfa)?.room) }}</span>
                <span>{{ getMfaRadarStatus(mfa)?.room || 'Pause' }}</span>
              </div>
            </div>

            <div class="p-5 pl-7 flex-grow flex flex-col justify-between">
              <div class="space-y-4">
                <template v-if="isPracticeClosedToday.closed">
                  <div class="text-sm font-bold text-slate-500 italic py-4 text-center bg-slate-100 rounded-xl border border-dashed border-slate-300">Praxis geschlossen ({{ isPracticeClosedToday.reason }})</div>
                </template>
                <template v-else-if="getMfaRadarStatus(mfa)?.isFree || isEmployeeFreeToday(mfa)">
                  <div class="text-sm font-bold text-slate-500 italic py-4 text-center bg-slate-100 rounded-xl border border-dashed border-slate-300">Genießt den freien Tag! 🌴</div>
                </template>
                <template v-else-if="getMfaRadarStatus(mfa)?.isFeierabend">
                  <div class="text-sm font-bold text-slate-500 italic py-4 text-center bg-slate-100 rounded-xl border border-dashed border-slate-300">Schicht beendet 🏠</div>
                </template>
                <template v-else>
                  <div v-if="getMfaRadarStatus(mfa)?.time" class="flex flex-wrap justify-between bg-slate-800 text-white px-4 py-3 rounded-xl gap-2 items-center shadow-md">
                    <span class="font-bold flex items-center gap-2 text-xs text-slate-300">
                      <span>⏰</span> Zeitfenster:
                    </span>
                    <div class="flex items-center gap-2">
                      <span v-if="getMfaRadarStatus(mfa)?.isDelayed" class="text-[10px] bg-rose-500 text-white font-black px-2.5 py-0.5 rounded-lg uppercase tracking-wider animate-pulse shadow-sm">Überfällig</span>
                      <span class="font-mono font-black text-sm text-emerald-400">{{ getMfaRadarStatus(mfa)?.time }}</span>
                    </div>
                  </div>

                  <div class="space-y-3 pt-3">
                    <div v-for="(task, tIdx) in getMfaRadarStatus(mfa)?.tasks || []" :key="tIdx" class="flex items-start gap-3">
                      <span class="text-base mt-[1px] shrink-0 drop-shadow-sm">
                        <span v-if="getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) === 'done'">✅</span>
                        <span v-else-if="getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) === 'failed'">❌</span>
                        <span v-else-if="getTaskTakenOverInfo(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)" class="inline-flex w-5 h-5 rounded-full bg-sky-600 text-white text-[11px] font-black items-center justify-center">↪</span>
                        <span v-else-if="getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) === 'skipped'">⏭️</span>
                        <span v-else class="text-slate-300 text-[18px] leading-none block mt-[2px]">⭕</span>
                      </span>
                      <div class="flex-grow">
                        <p class="text-sm font-bold leading-snug" :class="['done', 'skipped', 'failed'].includes(getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)) ? 'text-slate-400 line-through' : 'text-slate-800'">
                          {{ task }}
                          <span v-if="getTaskTimestamp(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)" class="text-[10px] font-mono text-emerald-600 font-bold ml-1.5 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 no-underline inline-block">
                            {{ getTaskTimestamp(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) }}
                          </span>
                        </p>
                        <div v-if="getTaskNote(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)" class="text-[11px] font-bold text-sky-900 bg-sky-100 px-3 py-1.5 rounded-lg border border-sky-300 inline-block mt-2 shadow-sm">
                          📝 {{ getTaskNote(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) }}
                        </div>
                      </div>
                    </div>
                  </div>
                </template>
              </div>

              <div class="mt-6 pt-5 border-t border-slate-200 space-y-3">
                <div v-if="getMfaRadarStatus(mfa)?.nextInfo" class="flex items-center gap-2 text-[11px] font-bold text-slate-500 uppercase tracking-widest bg-slate-50 p-2 rounded-lg border border-slate-200">
                  <span class="text-sm">🔜</span>
                  <span>{{ getMfaRadarStatus(mfa)?.nextInfo }}</span>
                </div>
                <div v-if="!isPracticeClosedToday.closed && !getMfaRadarStatus(mfa)?.isFree && !isEmployeeFreeToday(mfa)">
                  <div class="flex justify-between items-center text-[10px] text-slate-500 font-bold mb-1.5">
                    <span class="uppercase tracking-widest">Fortschritt</span>
                    <span class="text-slate-800">{{ getMfaCompletionStats(mfa)?.done || 0 }}/{{ getMfaCompletionStats(mfa)?.total || 0 }} ({{ getMfaCompletionStats(mfa)?.percent || 0 }}%)</span>
                  </div>
                  <div class="w-full bg-slate-200 h-2 rounded-full overflow-hidden shadow-inner">
                    <div class="bg-emerald-500 h-full rounded-full transition-all duration-500" :style="{ width: (getMfaCompletionStats(mfa)?.percent || 0) + '%' }"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- MFA BEREICH -->
    <div v-if="!isAdminActive" class="w-full animate-fade-in">
      <!-- KOMPAKTE TAB- & TAGESFORTSCHRITTS-LEISTE -->
      <div class="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3 bg-white p-2 rounded-2xl mb-4 border border-slate-200 shadow-xs">
        <div class="flex flex-col sm:flex-row gap-2 flex-grow">
          <button
            type="button"
            @click.prevent="activeView = 'phase'"
            :class="activeView === 'phase' ? 'bg-sky-600 text-white shadow-sm border-sky-600' : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 border-transparent'"
            class="flex-1 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-black transition-all border flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>⏱️</span> <span>Aktives Zeitfenster</span>
          </button>
          <button
            type="button"
            @click.prevent="activeView = 'master'"
            :class="activeView === 'master' ? 'bg-sky-600 text-white shadow-sm border-sky-600' : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 border-transparent'"
            class="flex-1 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-black transition-all border flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>📋</span> <span>Tagesübersicht</span>
          </button>
          <button
            type="button"
            @click.prevent="activeView = 'schedule'"
            :class="activeView === 'schedule' ? 'bg-sky-600 text-white shadow-sm border-sky-600' : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 border-transparent'"
            class="flex-1 py-2.5 px-3.5 rounded-xl text-xs sm:text-sm font-black transition-all border flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>🗓️</span> <span>Dienstplan</span>
          </button>
        </div>

        <!-- TAGESFORTSCHRITT DIREKT IM BLICK -->
        <div
          v-if="!isPracticeClosedToday.closed && !isEmployeeFreeToday(activeMfa)"
          class="flex items-center gap-3 px-3.5 py-2 bg-slate-50 rounded-xl border border-slate-200 shrink-0"
          :title="progressQuote"
        >
          <div class="flex flex-col min-w-[115px]">
            <div class="flex justify-between items-center text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1">
              <span>Heute</span>
              <span class="text-slate-800">{{ getMfaCompletionStats(activeMfa)?.done || 0 }}/{{ getMfaCompletionStats(activeMfa)?.total || 0 }} ({{ getMfaCompletionStats(activeMfa)?.percent || 0 }}%)</span>
            </div>
            <div class="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
              <div
                class="h-full rounded-full transition-all duration-500"
                :class="getMfaCompletionStats(activeMfa)?.percent === 100 ? 'bg-emerald-500' : 'bg-sky-600'"
                :style="{ width: (getMfaCompletionStats(activeMfa)?.percent || 0) + '%' }"
              ></div>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 1: Aktives Zeitfenster -->
      <div v-if="activeView === 'phase'" class="animate-fade-in space-y-4">
        <div v-if="isPracticeClosedToday.closed" class="bg-slate-100 border-2 border-dashed border-slate-300 p-10 rounded-3xl text-center space-y-3">
          <span class="text-6xl drop-shadow-sm">🏖️</span>
          <h4 class="text-2xl font-black text-slate-800">Praxis heute geschlossen</h4>
          <p class="text-base font-semibold text-slate-500">Grund: {{ isPracticeClosedToday.reason }}</p>
        </div>
        <div v-else-if="isEmployeeFreeToday(activeMfa)" class="bg-slate-100 border-2 border-dashed border-slate-300 p-10 rounded-3xl text-center space-y-3">
          <span class="text-6xl drop-shadow-sm">🌴</span>
          <h4 class="text-2xl font-black text-slate-800">Schönen freien Tag, {{ getEmployeeFullName(activeMfa) }}!</h4>
          <p class="text-base font-semibold text-slate-500">Erhol dich gut und bis bald.</p>
        </div>
        <div v-else class="space-y-4">
          <!-- OPTIMIERTE HERO-CARD -->
          <div class="bg-slate-900 rounded-3xl p-5 sm:p-6 shadow-md border border-slate-800 text-white relative overflow-hidden">
            <div class="absolute left-0 top-0 bottom-0 w-2 bg-sky-500"></div>
            <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-5 pl-3">
              <!-- LINKS: NAME & STRUKTURIERTE ROLLEN-CHIPS -->
              <div class="flex flex-col gap-2 w-full">
                <p class="text-[10px] text-sky-400 font-black uppercase tracking-widest flex items-center gap-2">
                  <span class="w-2 h-2 rounded-full bg-sky-400 animate-pulse"></span> Aktiver Dienstlauf
                </p>
                <h2 class="text-2xl sm:text-3xl font-black tracking-tight leading-none text-white">
                  {{ getEmployeeFullName(activeMfa) }}
                </h2>
                <div class="flex flex-wrap items-center gap-1.5 mt-1">
                  <span
                    v-for="(chip, idx) in formatRoleChips(getMfaActiveScheduleAndFunction(activeMfa)?.currentFunction)"
                    :key="idx"
                    class="text-xs font-bold px-2.5 py-1 rounded-lg border"
                    :class="idx === 0 ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' : 'bg-slate-800 text-sky-200 border-slate-700'"
                  >
                    {{ chip }}
                  </span>
                </div>
              </div>

              <!-- RECHTS: ZEITFENSTER, BLOCK-FORTSCHRITT & DIREKTER WEITER-BUTTON -->
              <div class="flex flex-col gap-2.5 w-full lg:w-auto shrink-0">
                <div class="flex items-center justify-between sm:justify-start gap-2.5 bg-slate-800/90 p-2 rounded-2xl border border-slate-700">
                  <span class="text-sm sm:text-base font-black text-white bg-slate-700 px-3.5 py-1.5 rounded-xl shadow-inner font-mono tracking-wide border border-slate-600">
                    {{ getActiveBlock(activeMfa)?.time || '00:00' }}
                  </span>
                  <span
                    :class="getPhaseBadgeClass(activeMfa, activeBlockIndex).replace('bg-gold-100 text-gold-800', 'bg-emerald-500 text-white border-emerald-600').replace('bg-grau-100 text-grau-500', 'bg-slate-700 text-slate-300 border-slate-600')"
                    class="text-xs sm:text-sm font-black px-3.5 py-1.5 rounded-xl border shadow-sm"
                  >
                    {{ getPhaseBadgeText(activeMfa, activeBlockIndex) }}
                  </span>
                </div>

                <!-- BLOCK-FORTSCHRITT -->
                <div class="bg-slate-800/70 px-3.5 py-2 rounded-xl border border-slate-700/80">
                  <div class="flex justify-between items-center text-[11px] font-bold text-slate-300 mb-1.5">
                    <span>Block-Fortschritt</span>
                    <span class="font-mono text-white font-black">
                      {{ getBlockCompletionStats(activeMfa, activeBlockIndex).done }} / {{ getBlockCompletionStats(activeMfa, activeBlockIndex).total }} erledigt
                    </span>
                  </div>
                  <div class="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all duration-500"
                      :class="isActiveBlockCompleted ? 'bg-emerald-400' : 'bg-sky-400'"
                      :style="{ width: getBlockCompletionStats(activeMfa, activeBlockIndex).percent + '%' }"
                    ></div>
                  </div>
                </div>

                <div class="flex items-center justify-between gap-2.5 bg-white text-slate-900 p-1.5 rounded-2xl border border-slate-200 shadow-sm">
                  <div class="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                    <button type="button" @click.prevent="navigateBlock(-1)" class="w-8 h-8 hover:bg-white rounded-lg transition text-slate-700 font-black flex items-center justify-center shadow-2xs cursor-pointer" title="Vorheriges Zeitfenster">◀</button>
                    <span class="text-[11px] font-black text-slate-700 px-3 uppercase tracking-widest">{{ activeBlockIndex+1 }} / {{ getMfaActiveScheduleAndFunction(activeMfa)?.schedule?.length || 1 }}</span>
                    <button type="button" @click.prevent="navigateBlock(1)" class="w-8 h-8 hover:bg-white rounded-lg transition text-slate-700 font-black flex items-center justify-center shadow-2xs cursor-pointer" title="Nächstes Zeitfenster">▶</button>
                  </div>
                  <div class="flex items-center justify-center px-3 py-1 font-black text-xs sm:text-sm text-slate-800">
                    <span class="mr-1.5 text-base">{{ getRoomEmoji(getActiveBlock(activeMfa)?.room) }}</span> {{ getActiveBlock(activeMfa)?.room || 'Raum' }}
                  </div>
                </div>

                <!-- PROMINENTER WEITER-BUTTON BEI ABGESCHLOSSENEM BLOCK -->
                <button
                  v-if="isActiveBlockCompleted && !isLastBlock"
                  type="button"
                  @click.prevent="navigateBlock(1)"
                  class="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm py-2.5 px-4 rounded-2xl shadow-lg transition transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Nächstes Zeitfenster</span> <span class="text-lg leading-none">→</span>
                </button>

                <!-- LESBARE TIMER- & ÜBERFÄLLIGKEITS-ANZEIGE -->
                <div
                  v-else-if="getActivePhaseTimer(activeMfa, activeBlockIndex)"
                  :class="getActivePhaseTimer(activeMfa, activeBlockIndex)?.isOvertime ? 'bg-rose-500 text-white animate-pulse border-rose-400' : 'bg-slate-800 text-slate-300 border-slate-700'"
                  class="flex items-center justify-center gap-2 text-xs sm:text-sm font-black px-4 py-2 rounded-2xl border transition-colors shadow-sm"
                >
                  <span class="text-base">⏳</span>
                  <span class="font-mono tracking-wide">{{ getActivePhaseTimer(activeMfa, activeBlockIndex)?.text }}</span>
                </div>
              </div>
            </div>
          </div>

          <!-- AKTIVE AUFGABEN-LISTE -->
          <div class="bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden">
            <div class="bg-slate-50 border-b border-slate-200 px-5 py-3 flex justify-between items-center text-[11px] font-black text-slate-500 uppercase tracking-widest">
              <span>Zu erledigende Aufgaben</span>
              <span>Aktionen</span>
            </div>

            <div class="divide-y divide-slate-100">
              <div
                v-for="(task, tIdx) in getActiveBlock(activeMfa)?.tasks || []"
                :key="tIdx"
                :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'done' ? 'bg-slate-50/60' : getTaskTakenOverInfo(activeMfa, activeBlockIndex, tIdx) ? 'bg-sky-50/30' : getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed' ? 'bg-rose-50/30' : 'bg-white hover:bg-slate-50/80 transition-colors'"
                class="flex items-stretch group relative"
              >
                <!-- FARBIGER STATUS-STREIFEN LINKS -->
                <div
                  class="w-1.5 shrink-0 transition-colors"
                  :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'done' ? 'bg-emerald-500' : getTaskTakenOverInfo(activeMfa, activeBlockIndex, tIdx) ? 'bg-sky-500' : getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed' ? 'bg-rose-500' : getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'skipped' ? 'bg-slate-400' : 'bg-transparent'"
                ></div>

                <!-- AUFGABEN-INHALT & EINDEUTIGES STATUS-ICON -->
                <div class="flex-grow p-4 flex items-start sm:items-center gap-3.5 cursor-pointer" @click.prevent="handleDoneClick($event, activeMfa, activeBlockIndex, tIdx)">
                  <!-- 1. Erledigt (Grüner Haken) -->
                  <div
                    v-if="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'done'"
                    class="w-7 h-7 rounded-full bg-emerald-500 border-2 border-emerald-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs mt-0.5 sm:mt-0"
                  >
                    <span class="text-sm font-black">✓</span>
                  </div>
                  <!-- 2. Durch Kollegin übernommen (Blauer Weiterleitungs-Pfeil) -->
                  <div
                    v-else-if="getTaskTakenOverInfo(activeMfa, activeBlockIndex, tIdx)"
                    class="w-7 h-7 rounded-full bg-sky-600 border-2 border-sky-700 text-white flex items-center justify-center flex-shrink-0 shadow-xs mt-0.5 sm:mt-0"
                    title="Durch Kollegin übernommen"
                  >
                    <span class="text-sm font-black">↪</span>
                  </div>
                  <!-- 3. Nicht geschafft (Korallenrotes X) -->
                  <div
                    v-else-if="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed'"
                    class="w-7 h-7 rounded-full bg-rose-500 border-2 border-rose-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs mt-0.5 sm:mt-0"
                    title="Nicht geschafft"
                  >
                    <span class="text-xs font-black">✕</span>
                  </div>
                  <!-- 4. Übersprungen (Schiefergraues Skip-Icon) -->
                  <div
                    v-else-if="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'skipped'"
                    class="w-7 h-7 rounded-full bg-slate-400 border-2 border-slate-500 text-white flex items-center justify-center flex-shrink-0 shadow-xs mt-0.5 sm:mt-0"
                    title="Übersprungen"
                  >
                    <span class="text-xs font-black">⏭</span>
                  </div>
                  <!-- 5. Offen (Leerer Kreis) -->
                  <div
                    v-else
                    class="w-7 h-7 rounded-full bg-white border-2 border-slate-300 text-transparent group-hover:border-emerald-500 flex items-center justify-center flex-shrink-0 transition-colors shadow-2xs mt-0.5 sm:mt-0"
                  >
                    <span class="text-sm font-black">✓</span>
                  </div>

                  <div class="flex flex-col gap-1">
                    <div class="flex items-center gap-2 flex-wrap">
                      <!-- STRUKTURIERTE BADGES (PRIO 1 / ÜBERNOMMEN / EXTRA) -->
                      <span
                        v-for="(badge, bIdx) in parseTaskDisplay(task).badges"
                        :key="bIdx"
                        class="text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0"
                        :class="badge.style"
                      >
                        {{ badge.label }}
                      </span>

                      <span
                        class="text-[15px] font-bold leading-snug transition-colors"
                        :class="['done', 'skipped', 'failed'].includes(getTaskCheckedState(activeMfa, activeBlockIndex, tIdx)) ? 'text-slate-400 line-through' : 'text-slate-800 group-hover:text-sky-700'"
                      >
                        {{ parseTaskDisplay(task).title }}
                      </span>

                      <span
                        v-if="getActiveBlock(activeMfa)?.isTakeover"
                        class="text-[10px] font-bold text-fuchsia-800 bg-fuchsia-100 px-2.5 py-0.5 rounded-md border border-fuchsia-300 flex items-center gap-1 shrink-0 shadow-2xs"
                      >
                        🤝 Übernommen von {{ getActiveBlock(activeMfa)?.takeoverFrom }}
                      </span>
                    </div>

                    <div class="flex flex-wrap gap-1.5 mt-0.5">
                      <span
                        v-if="getTaskTimestamp(activeMfa, activeBlockIndex, tIdx)"
                        class="text-[10px] font-mono font-black px-2 py-0.5 rounded-md border tracking-wide"
                        :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed' ? 'bg-rose-50 text-rose-600 border-rose-200' : getTaskTakenOverInfo(activeMfa, activeBlockIndex, tIdx) ? 'bg-sky-50 text-sky-700 border-sky-200' : getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'skipped' ? 'bg-slate-100 text-slate-600 border-slate-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'"
                      >
                        {{ getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed' ? '✕' : getTaskTakenOverInfo(activeMfa, activeBlockIndex, tIdx) ? '↪' : getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'skipped' ? '⏭' : '🕒' }} {{ getTaskTimestamp(activeMfa, activeBlockIndex, tIdx) }}
                      </span>
                      <span v-if="getTaskDelay(activeMfa, activeBlockIndex, tIdx) > 0" class="text-[10px] font-mono text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200">
                        +{{ getTaskDelay(activeMfa, activeBlockIndex, tIdx) }} Min
                      </span>
                      <span
                        v-if="getTaskNote(activeMfa, activeBlockIndex, tIdx)"
                        class="text-[10px] font-bold px-2 py-0.5 rounded-md border flex items-center gap-1"
                        :class="getTaskTakenOverInfo(activeMfa, activeBlockIndex, tIdx) ? 'text-sky-800 bg-sky-50 border-sky-200' : 'text-amber-900 bg-amber-50 border-amber-200'"
                      >
                        {{ getTaskTakenOverInfo(activeMfa, activeBlockIndex, tIdx) ? '' : '💬 ' }}{{ getTaskNote(activeMfa, activeBlockIndex, tIdx) }}
                      </span>
                    </div>
                  </div>
                </div>

                <!-- KONTRASTSTARKE, FARBCODIERTE AKTIONS-BUTTONS -->
                <div class="px-3.5 py-3 flex items-center justify-end gap-1.5 shrink-0 border-l border-slate-100 bg-slate-50/40">
                  <button
                    type="button"
                    @click.prevent="triggerFailTask(activeMfa, activeBlockIndex, tIdx, task)"
                    class="w-9 h-9 flex items-center justify-center rounded-xl border transition-all shadow-2xs cursor-pointer"
                    :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed' ? 'bg-rose-600 text-white border-rose-700' : 'bg-white border-rose-200 text-rose-600 hover:bg-rose-50 hover:border-rose-400'"
                    title="Nicht geschafft (Grund angeben)"
                  >
                    <span class="text-sm font-black">✕</span>
                  </button>
                  <button
                    type="button"
                    @click.prevent="toggleTaskChecked(activeMfa, activeBlockIndex, tIdx, 'skipped')"
                    class="w-9 h-9 flex items-center justify-center rounded-xl border transition-all shadow-2xs cursor-pointer"
                    :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'skipped' ? 'bg-sky-600 text-white border-sky-700' : 'bg-white border-sky-200 text-sky-600 hover:bg-sky-50 hover:border-sky-400'"
                    title="Überspringen"
                  >
                    <span class="text-sm font-black">⏭</span>
                  </button>
                  <button
                    type="button"
                    @click.prevent="openNoteEditor(activeMfa, activeBlockIndex, tIdx, task)"
                    class="w-9 h-9 flex items-center justify-center rounded-xl border transition-all shadow-2xs cursor-pointer"
                    :class="getTaskNote(activeMfa, activeBlockIndex, tIdx) ? 'bg-amber-500 text-white border-amber-600' : 'bg-white border-amber-200 text-amber-600 hover:bg-amber-50 hover:border-amber-400'"
                    title="Notiz hinzufügen"
                  >
                    <span class="text-sm font-black">📝</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- ERFOLGS-BANNER -->
          <div v-if="isActiveBlockCompleted" class="mt-4 animate-fade-in-up">
            <div class="bg-gradient-to-r from-emerald-400 to-teal-500 rounded-3xl p-1 shadow-lg">
              <div class="bg-white rounded-[22px] p-5 text-center border border-emerald-100">
                <div class="text-4xl mb-2">🎉</div>
                <h3 class="text-lg font-black text-slate-800 mb-1">{{ currentMotivation }}</h3>
                <p class="text-xs font-medium text-slate-500 mb-4">Alle Aufgaben in diesem Zeitraum sind erledigt.</p>
                <button v-if="!isLastBlock" @click="navigateBlock(1)" class="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-base font-black py-3.5 rounded-xl shadow-md transition flex items-center justify-center gap-2 cursor-pointer">
                  Nächstes Zeitfenster starten <span class="text-xl leading-none">➔</span>
                </button>
                <div v-else class="text-emerald-600 text-base font-black py-2 flex items-center justify-center gap-2">
                  <span>🏆</span> Tagesziel erreicht!
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 2: Tagesübersicht -->
      <div v-else-if="activeView === 'master'" class="animate-fade-in space-y-5">
        <div v-if="isPracticeClosedToday.closed" class="bg-slate-50 border-2 border-dashed border-slate-300 p-10 rounded-3xl text-center space-y-3">
          <span class="text-6xl drop-shadow-sm">🏖️</span>
          <h4 class="text-2xl font-black text-slate-800">Praxis heute geschlossen</h4>
          <p class="text-base font-semibold text-slate-500">Grund: {{ isPracticeClosedToday.reason }}</p>
        </div>
        <div v-else-if="isEmployeeFreeToday(activeMfa)" class="bg-slate-50 border-2 border-dashed border-slate-300 p-10 rounded-3xl text-center space-y-3">
          <span class="text-6xl drop-shadow-sm">🌴</span>
          <h4 class="text-2xl font-black text-slate-800">Schönen freien Tag!</h4>
        </div>
        <div v-else class="space-y-5">
          <div
            v-for="(phase, bIdx) in getMfaActiveScheduleAndFunction(activeMfa)?.schedule || []"
            :key="bIdx"
            class="border border-slate-300 rounded-3xl overflow-hidden bg-white shadow-sm hover:shadow-md hover:border-sky-300 transition-all group"
          >
            <div @click.prevent="activeBlockIndex = bIdx; activeView = 'phase'" class="px-6 py-4 border-b border-slate-200 flex justify-between items-center cursor-pointer bg-slate-50 hover:bg-sky-50 transition-colors">
              <div class="flex items-center gap-3.5 w-full flex-wrap">
                <span class="text-sm font-mono font-black text-white bg-slate-800 px-3.5 py-1.5 rounded-xl shadow-sm">{{ phase?.time || '?' }}</span>
                <span class="text-base font-black text-slate-800 flex items-center gap-2">
                  <span class="text-xl drop-shadow-sm">{{ getRoomEmoji(phase?.room) }}</span>
                  {{ phase?.room || '?' }}
                </span>

                <span
                  v-if="phase?.isTakeover"
                  class="text-xs font-bold text-fuchsia-800 bg-fuchsia-100 px-3 py-1 rounded-xl border border-fuchsia-300 flex items-center gap-1 shadow-2xs"
                >
                  🤝 Übernommen von {{ phase?.takeoverFrom }}
                </span>
              </div>
              <span class="text-[11px] font-black uppercase tracking-widest text-sky-600 bg-sky-100 px-3.5 py-1.5 rounded-xl shadow-2xs whitespace-nowrap">Öffnen →</span>
            </div>

            <div class="p-5 space-y-2.5 bg-white">
              <div
                v-for="(task, tIdx) in phase?.tasks || []"
                :key="tIdx"
                :class="getTaskCheckedState(activeMfa, bIdx, tIdx) === 'failed' ? 'bg-rose-50 border-rose-200' : getTaskTakenOverInfo(activeMfa, bIdx, tIdx) ? 'bg-sky-50/50 border-sky-200' : 'bg-slate-50 border-slate-200'"
                class="flex flex-col p-3.5 rounded-2xl border transition-colors"
              >
                <div class="flex items-start gap-3.5">
                  <span class="text-lg mt-[1px] shrink-0 drop-shadow-sm">
                    <span v-if="getTaskCheckedState(activeMfa, bIdx, tIdx) === 'done'">✅</span>
                    <span v-else-if="getTaskTakenOverInfo(activeMfa, bIdx, tIdx)" class="inline-flex w-6 h-6 rounded-full bg-sky-600 text-white text-xs font-black items-center justify-center">↪</span>
                    <span v-else-if="getTaskCheckedState(activeMfa, bIdx, tIdx) === 'failed'">❌</span>
                    <span v-else-if="getTaskCheckedState(activeMfa, bIdx, tIdx) === 'skipped'">⏭️</span>
                    <span v-else class="text-slate-300 text-2xl leading-none block">⭕</span>
                  </span>
                  <div class="flex flex-col flex-grow">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span
                        v-for="(badge, badgeIdx) in parseTaskDisplay(task).badges"
                        :key="badgeIdx"
                        class="text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0"
                        :class="badge.style"
                      >
                        {{ badge.label }}
                      </span>
                      <span class="text-[15px] font-bold leading-snug" :class="['done', 'skipped', 'failed'].includes(getTaskCheckedState(activeMfa, bIdx, tIdx)) ? 'text-slate-400 line-through' : 'text-slate-800'">
                        {{ parseTaskDisplay(task).title }}
                      </span>
                    </div>

                    <div v-if="getTaskNote(activeMfa, bIdx, tIdx)" class="mt-2 p-2.5 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900 flex items-start gap-2">
                      <span class="text-sky-500 text-sm leading-none mt-0.5">📝</span>
                      <div>
                        <span class="font-bold">{{ getTaskNote(activeMfa, bIdx, tIdx) }}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- TAB 3: Dienstplan -->
      <div v-else-if="activeView === 'schedule'" class="animate-fade-in space-y-6">
        <div v-if="!isPracticeClosedToday.closed && !isEmployeeFreeToday(activeMfa)" class="bg-white rounded-3xl shadow-sm border border-slate-200 p-6 sm:p-8 animate-fade-in w-full">
          <div class="flex items-center gap-3 mb-6 pb-4 border-b-2 border-slate-100">
            <div class="w-12 h-12 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center text-xl shadow-inner border border-sky-200">🗓️</div>
            <div>
              <h3 class="text-xl font-black text-slate-800 tracking-tight">Deine Dienstrollen-Vorschau</h3>
              <p class="text-xs font-semibold text-slate-500 mt-0.5">Übersicht der vorausberechneten Rollenverteilung für die nächsten 3 Monate.</p>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div v-for="projection in rotationProjections" :key="projection.month" class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
              <div class="bg-slate-50 border-b border-slate-200 py-4 text-center">
                <h4 class="text-xs font-black text-slate-600 uppercase tracking-widest">{{ projection.month }}</h4>
              </div>
              <div class="p-5 space-y-4 flex-grow">
                <template v-for="(mfa, role) in projection.assignments" :key="role">
                  <div
                    v-if="state.rotatableRoles[role] !== false || mfa === activeMfa"
                    class="flex justify-between items-center text-sm"
                  >
                    <span class="text-slate-600 font-bold truncate pr-3">{{ role }}</span>
                    <span
                      :class="mfa === activeMfa ? 'bg-sky-600 text-white shadow-md ring-4 ring-sky-100 scale-105 transform' : 'bg-slate-100 text-slate-700 border-slate-200'"
                      class="px-3 py-1.5 rounded-xl border font-black shrink-0 text-center min-w-[48px] transition-all"
                    >
                      {{ mfa }}
                    </span>
                  </div>
                </template>
              </div>
            </div>
          </div>
        </div>

        <div v-else class="bg-slate-50 border-2 border-dashed border-slate-300 p-10 rounded-3xl text-center space-y-3">
          <span class="text-6xl drop-shadow-sm">🗓️</span>
          <h4 class="text-2xl font-black text-slate-800">Dienstplan-Vorschau pausiert</h4>
          <p class="text-base font-semibold text-slate-500">Am freien Tag oder an Schließtagen ist keine aktive Dienstvorschau erforderlich.</p>
        </div>
      </div>
    </div>

    <!-- FEHLER-TRACKING MODAL -->
    <div v-if="failModal.show" class="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
      <div class="bg-white rounded-3xl p-8 max-w-2xl w-full shadow-2xl border border-slate-200 flex flex-col gap-6 transform scale-100 transition-transform">
        <div class="flex items-center gap-4 border-b-2 border-slate-100 pb-4">
          <div class="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center text-2xl shadow-inner border border-rose-200">❌</div>
          <div>
            <h3 class="text-xl font-black text-slate-800 tracking-tight">Nicht geschafft</h3>
            <p class="text-[11px] text-slate-500 font-bold mt-0.5 uppercase tracking-widest">Bitte Grund für QM-Auswertung wählen</p>
          </div>
        </div>

        <div class="text-sm font-bold text-slate-800 bg-slate-50 p-5 rounded-2xl border border-slate-200 shadow-inner">
          "{{ failModal.taskName }}"
        </div>

        <div>
          <label class="block text-[11px] font-black text-slate-500 uppercase tracking-widest mb-3 pl-1">Häufigste Gründe (Antippen):</label>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              v-for="cat in failModal.categories"
              :key="cat.name"
              @click="failModal.category = cat.name"
              type="button"
              class="text-left px-4 py-3.5 rounded-xl border-2 transition-all text-sm font-bold flex items-center justify-between shadow-sm min-h-[54px]"
              :class="failModal.category === cat.name ? 'border-rose-500 bg-rose-50 text-rose-900 ring-4 ring-rose-100' : 'border-slate-300 bg-white text-slate-700 hover:border-rose-300 hover:bg-slate-50 hover:text-slate-900'"
            >
              <span class="whitespace-normal leading-snug pr-2">{{ cat.name }}</span>
              <span v-if="failModal.category === cat.name" class="text-rose-600 text-xl font-black flex-shrink-0 drop-shadow-sm">✓</span>
            </button>
          </div>
        </div>

        <div>
          <label class="block text-[11px] font-black uppercase tracking-widest mb-2 pl-1" :class="failModal.categories.find(c => c.name === failModal.category)?.requiresText ? 'text-rose-600' : 'text-slate-500'">
            {{ failModal.categories.find(c => c.name === failModal.category)?.requiresText ? 'Beschreibung erforderlich * :' : 'Zusätzliche Details (Optional):' }}
          </label>
          <textarea
            v-model="failModal.value"
            :placeholder="failModal.category ? 'Weitere Details zum Vorfall hier ergänzen...' : 'Bitte wähle zuerst oben einen Grund aus...'"
            class="w-full h-28 text-sm p-4 border-2 border-slate-300 rounded-xl outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-100 bg-white shadow-inner resize-none transition-all font-semibold text-slate-800 placeholder:text-slate-400"
          ></textarea>
        </div>

        <div class="flex flex-col gap-3 mt-2">
          <button @click="saveFailTask" class="w-full bg-rose-600 hover:bg-rose-700 text-white font-black tracking-wide py-4 rounded-xl shadow-lg transition transform hover:-translate-y-0.5 text-sm flex justify-center items-center gap-2">
            <span>💾</span> Als "Nicht geschafft" speichern
          </button>
          <button @click="failModal.show = false" class="w-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 font-bold text-xs py-3 rounded-xl transition border-2 border-transparent hover:border-slate-200">
            Aus Versehen geklickt? Zurück.
          </button>
        </div>
      </div>
    </div>

    <!-- Rendern der fliegenden +1 Punkte -->
    <div v-for="pt in floatingPoints" :key="pt.id" class="fixed pointer-events-none z-[9999] animate-float-up text-3xl font-black text-sky-500 drop-shadow-md whitespace-nowrap" :style="{ left: pt.x + 'px', top: pt.y + 'px' }">
      +1 🌟
    </div>
  </div>
</template>

<style>
@keyframes floatUp {
  0% { opacity: 1; transform: translate(-50%, -50%) scale(0.8); }
  50% { transform: translate(-50%, -150%) scale(1.2); }
  100% { opacity: 0; transform: translate(-50%, -250%) scale(1); }
}
.animate-float-up {
  animation: floatUp 3s cubic-bezier(0.25, 1, 0.5, 1) forwards;
}
</style>