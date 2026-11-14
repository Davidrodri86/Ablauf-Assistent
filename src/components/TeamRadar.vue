<!-- ============================================================ -->
<!-- DATEI: src/components/TeamRadar.vue                          -->
<!-- ============================================================ -->

<script setup>
import { ref, computed } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  activeMfa,
  isAdminActive,
  realMfas,
  getEmployeeFullName,
  getMfaActiveScheduleAndFunction,
  getMfaRadarStatus,
  getTaskCheckedState,
  getTaskTakenOverInfo,
  takeOverColleagueTask,
  formatRoleChips,
  getTaskTimestamp,
  getTaskNote,
  getRoomBadgeStyle,
  getRoomEmoji,
  getMfaCompletionStats,
  isEmployeeFreeToday,
  isPracticeClosedToday
} = useAblaufState();

const isMonitorOpen = ref(true);

const RESOLVED_STATES = ['done', 'failed', 'skipped'];

// Parst Prio-1-Marker und Übernahme-Hinweise aus dem Aufgabentext
const parseTask = (rawTask) => {
  let text = String(rawTask || '').trim();
  let isPrio1 = false;
  let takeoverFrom = null;

  const takeoverMatch = text.match(/^🤝\s*\[Von\s+([^\]]+)\]\s*(.*)$/i);
  if (takeoverMatch) {
    takeoverFrom = takeoverMatch[1].trim();
    text = takeoverMatch[2].trim();
  }

  const prioMatch = text.match(/^(?:\[Prio\s*1\]|\(Prio\s*1\)|Prio\s*1\s*:|⚡|!)\s*(.*)$/i);
  if (prioMatch) {
    isPrio1 = true;
    text = prioMatch[1].trim();
  }

  return { cleanTitle: text, isPrio1, takeoverFrom };
};

// Prüft, ob eine Aufgabe bereits erledigt, übersprungen oder übernommen wurde
const isTaskResolved = (mfa, bIdx, tIdx) => {
  const status = getTaskCheckedState(mfa, bIdx, tIdx);
  return RESOLVED_STATES.includes(status);
};

// Intelligenter Filter für den Live-Monitor
const visibleTeamMembers = computed(() => {
  return realMfas.value.filter(mfa => {
    if (mfa === activeMfa.value && !isAdminActive.value) {
      return false;
    }
    if (isEmployeeFreeToday(mfa) || getMfaRadarStatus(mfa)?.isFree) {
      return false;
    }
    return true;
  });
});
</script>

<template>
  <div class="flex flex-col gap-4 w-full animate-fade-in">

    <!-- EIGENE TAGESFORTSCHRITTS-KARTE OBEN RECHTS (BÜNDIG ZUR TAB-LEISTE LINKS) -->
    <div
      v-if="!isAdminActive && activeMfa && !isPracticeClosedToday.closed && !isEmployeeFreeToday(activeMfa)"
      class="bg-white border border-slate-200 shadow-xs rounded-2xl px-5 py-3.5 flex items-center justify-between gap-4"
    >
      <div class="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden shadow-inner">
        <div
          class="h-full rounded-full transition-all duration-500 ease-out"
          :class="getMfaCompletionStats(activeMfa)?.percent === 100 ? 'bg-emerald-500' : 'bg-sky-600'"
          :style="{ width: (getMfaCompletionStats(activeMfa)?.percent || 0) + '%' }"
        ></div>
      </div>

      <span class="text-xs sm:text-sm font-black text-slate-700 whitespace-nowrap shrink-0 font-mono">
        {{ getMfaCompletionStats(activeMfa)?.done || 0 }} / {{ getMfaCompletionStats(activeMfa)?.total || 0 }} erledigt
        <span class="text-slate-400 font-bold">({{ getMfaCompletionStats(activeMfa)?.percent || 0 }}%)</span>
      </span>
    </div>

    <!-- LIVE-TEAM-MONITOR DARUNTER (BÜNDIG ZUR HERO-CARD LINKS) -->
    <div class="bg-white border border-slate-200 shadow-sm rounded-3xl p-6 sm:p-8 relative overflow-hidden transition-all duration-300">

      <!-- HEADER -->
      <div @click="isMonitorOpen = !isMonitorOpen" class="flex justify-between items-center mb-6 pb-5 border-b border-slate-100 cursor-pointer select-none group">
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
            📍
          </div>
          <div>
            <h2 class="text-xl font-black text-slate-800 tracking-tight">
              Live-Team-Monitor
            </h2>
            <p class="text-[11px] font-medium text-slate-500 mt-0.5 uppercase tracking-widest">Wer arbeitet gerade woran?</p>
          </div>
        </div>
        <button type="button" class="text-slate-400 hover:text-slate-700 transition-colors text-lg flex items-center justify-center w-8 h-8 rounded-full hover:bg-slate-50">
          <span v-if="isMonitorOpen" class="transition-transform">▲</span>
          <span v-else class="transition-transform rotate-180">▲</span>
        </button>
      </div>

      <!-- MONITOR INHALT -->
      <div v-show="isMonitorOpen" class="flex flex-col gap-5 w-full animate-fade-in">

        <!-- Status: Praxis ist komplett geschlossen -->
        <template v-if="isPracticeClosedToday.closed">
          <div class="text-sm font-medium text-slate-500 italic py-6 bg-slate-50 rounded-2xl border border-dashed border-slate-300 text-center">
            <span class="text-3xl block mb-2">🏖️</span>
            Praxis heute geschlossen ({{ isPracticeClosedToday.reason }})
          </div>
        </template>

        <!-- Status: Liste ist leer (MFA ist alleine) -->
        <template v-else-if="visibleTeamMembers.length === 0">
          <div class="text-center p-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
            <span class="text-4xl block mb-3 drop-shadow-sm">🦸‍♀️</span>
            <p class="text-base font-black text-slate-700">Du rockst die Praxis heute alleine!</p>
            <p class="text-xs font-semibold text-slate-400 mt-1.5">Es sind aktuell keine anderen Teammitglieder anwesend.</p>
          </div>
        </template>

        <!-- Die gefilterte MFA Liste -->
        <template v-else>
          <div v-for="mfa in visibleTeamMembers" :key="mfa" class="flex flex-col bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow relative group">

            <!-- Farbiger Seitenindikator -->
            <div
              class="absolute left-0 top-0 bottom-0 w-1.5 transition-colors"
              :class="getMfaRadarStatus(mfa)?.isFeierabend ? 'bg-slate-200' : getMfaRadarStatus(mfa)?.isDelayed ? 'bg-rose-500' : 'bg-teal-400'"
            ></div>

            <!-- MFA Karte: Kopfbereich -->
            <div class="p-4 pl-6 flex justify-between items-start gap-3 border-b border-slate-100 bg-slate-50/60">
              <div class="flex items-start gap-3.5 min-w-0">
                <div class="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 font-black flex items-center justify-center text-sm shadow-inner border border-teal-100 shrink-0 mt-0.5">
                  {{ mfa }}
                </div>
                <div class="flex flex-col min-w-0">
                  <span class="text-[15px] font-black text-slate-800 leading-tight">{{ getEmployeeFullName(mfa) }}</span>

                  <!-- Bereinigte Dienstrollen-Chips ohne Duplikate -->
                  <div class="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span
                      v-for="(chip, cIdx) in formatRoleChips(getMfaActiveScheduleAndFunction(mfa)?.currentFunction)"
                      :key="cIdx"
                      class="text-[11px] font-bold px-2 py-0.5 rounded-md border"
                      :class="cIdx === 0 ? 'bg-slate-200/70 text-slate-700 border-slate-300/80' : 'bg-sky-50 text-sky-700 border-sky-200'"
                    >
                      {{ chip }}
                    </span>
                  </div>
                </div>
              </div>

              <!-- Raum-Badge -->
              <div :class="getRoomBadgeStyle(getMfaRadarStatus(mfa)?.room)" class="px-3 py-1.5 rounded-xl text-xs font-bold shadow-2xs border flex items-center gap-1.5 whitespace-nowrap shrink-0">
                <span class="drop-shadow-sm">{{ getRoomEmoji(getMfaRadarStatus(mfa)?.room) }}</span>
                <span>{{ getMfaRadarStatus(mfa)?.room || 'Pause' }}</span>
              </div>
            </div>

            <!-- MFA Karte: Aufgaben & Status -->
            <div class="p-5 pl-6 flex-grow flex flex-col justify-between">
              <div class="space-y-4">

                <!-- Status: Feierabend -->
                <template v-if="getMfaRadarStatus(mfa)?.isFeierabend">
                  <div class="text-sm font-medium text-slate-400 italic py-3 bg-slate-50 rounded-xl px-4 border border-dashed border-slate-200 text-center">
                    Schicht beendet 🎉
                  </div>
                </template>

                <!-- Status: Arbeitet -->
                <template v-else>
                  <!-- Aktuelles Zeitfenster -->
                  <div
                    v-if="getMfaRadarStatus(mfa)?.time"
                    class="flex flex-wrap gap-2 items-center justify-between px-4 py-2.5 rounded-xl border transition-colors"
                    :class="getMfaRadarStatus(mfa)?.isDelayed ? 'bg-rose-50 border-rose-200' : 'bg-slate-50/70 border-slate-200'"
                  >
                    <span class="font-bold flex items-center gap-2 text-xs" :class="getMfaRadarStatus(mfa)?.isDelayed ? 'text-rose-700' : 'text-slate-500'">
                      <span class="text-base">⏱️</span> <span>Aktuelles Zeitfenster:</span>
                    </span>

                    <div class="flex items-center gap-2">
                      <span v-if="getMfaRadarStatus(mfa)?.isDelayed" class="text-[10px] bg-rose-500 text-white font-black px-2.5 py-1 rounded-lg uppercase tracking-wider animate-pulse shadow-xs">
                        Überfällig
                      </span>
                      <span class="font-mono font-black tracking-wide text-sm" :class="getMfaRadarStatus(mfa)?.isDelayed ? 'text-rose-900' : 'text-slate-700'">
                        {{ getMfaRadarStatus(mfa)?.time }}
                      </span>
                    </div>
                  </div>

                  <!-- Checkliste / Aufgaben -->
                  <div class="space-y-2.5 pt-1">
                    <div
                      v-for="(task, tIdx) in getMfaRadarStatus(mfa)?.tasks || []"
                      :key="tIdx"
                      class="flex items-center justify-between gap-3 py-1.5 px-2 rounded-xl transition-colors"
                      :class="!isTaskResolved(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) ? 'hover:bg-slate-50' : ''"
                    >
                      <div class="flex items-start gap-3 min-w-0 flex-grow">
                        <!-- Eindeutiges Status Icon -->
                        <span class="text-base mt-[1px] shrink-0">
                          <span v-if="getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) === 'done'">✅</span>
                          <span v-else-if="getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) === 'failed'">❌</span>
                          <span
                            v-else-if="getTaskTakenOverInfo(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)"
                            class="inline-flex w-5 h-5 rounded-full bg-sky-600 text-white text-[11px] font-black items-center justify-center"
                            title="Durch Kollegin übernommen"
                          >↪</span>
                          <span v-else-if="getTaskCheckedState(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) === 'skipped'">⏭️</span>
                          <span v-else class="text-slate-300 text-[18px] leading-none block mt-[2px]">○</span>
                        </span>

                        <!-- Aufgabe Text, Prio-Badge & Notizen -->
                        <div class="flex-grow min-w-0">
                          <div class="flex items-center gap-2 flex-wrap">
                            <span
                              v-if="parseTask(task).isPrio1"
                              class="text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md shrink-0"
                            >
                              Prio 1
                            </span>

                            <p
                              class="text-sm font-semibold leading-snug transition-colors"
                              :class="isTaskResolved(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) ? 'text-slate-400 line-through' : 'text-slate-800'"
                            >
                              {{ parseTask(task).cleanTitle }}
                            </p>

                            <span
                              v-if="parseTask(task).takeoverFrom"
                              class="text-[10px] font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200 shrink-0"
                            >
                              🤝 von {{ parseTask(task).takeoverFrom }}
                            </span>

                            <span
                              v-if="getTaskTimestamp(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)"
                              class="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded border inline-block"
                              :class="getTaskTakenOverInfo(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)
                                ? 'text-sky-700 bg-sky-50 border-sky-200'
                                : 'text-teal-600 bg-teal-50 border-teal-100'"
                            >
                              {{ getTaskTimestamp(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) }}
                            </span>
                          </div>

                          <div
                            v-if="getTaskNote(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)"
                            class="text-[11px] font-semibold px-2.5 py-1 rounded-lg border inline-block mt-1.5"
                            :class="getTaskTakenOverInfo(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)
                              ? 'text-sky-800 bg-sky-50 border-sky-200'
                              : 'text-amber-800 bg-amber-50 border-amber-200'"
                          >
                            {{ getTaskTakenOverInfo(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) ? '' : '💬 ' }}{{ getTaskNote(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) }}
                          </div>
                        </div>
                      </div>

                      <!-- 1-Klick-Übernehmen Button (nur für heute, bei offenen Aufgaben von Kolleginnen) -->
                      <button
                        v-if="!isAdminActive && mfa !== activeMfa && !isTaskResolved(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)"
                        type="button"
                        @click.stop="takeOverColleagueTask(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)"
                        class="px-3 py-1.5 rounded-xl text-xs font-black transition-all shrink-0 cursor-pointer flex items-center gap-1 shadow-2xs"
                        :class="getMfaRadarStatus(mfa)?.isDelayed
                          ? 'bg-sky-600 hover:bg-sky-700 text-white shadow-sm'
                          : 'bg-sky-50 hover:bg-sky-600 text-sky-700 hover:text-white border border-sky-200'"
                        title="Aufgabe einmalig für heute in deinen Ablauf übernehmen"
                      >
                        <span>Übernehmen</span>
                      </button>
                    </div>
                  </div>

                  <!-- Info für den nächsten Block -->
                  <div v-if="getMfaRadarStatus(mfa)?.nextInfo" class="flex items-center gap-2 mt-4 pt-3.5 border-t border-slate-100 text-[11px] font-bold text-slate-500 uppercase tracking-widest">
                    <span class="text-sm">🔜</span>
                    <span>{{ getMfaRadarStatus(mfa)?.nextInfo }}</span>
                  </div>
                </template>

              </div>

              <!-- Fortschrittsbalken -->
              <div class="mt-5 pt-4 border-t border-slate-100">
                <div class="flex justify-between items-center text-[10px] text-slate-500 font-bold mb-2">
                  <span class="uppercase tracking-widest">Tagesfortschritt</span>
                  <span>
                    {{ getMfaCompletionStats(mfa)?.done || 0 }} von {{ getMfaCompletionStats(mfa)?.total || 0 }} Aufgaben
                    (<span :class="getMfaCompletionStats(mfa)?.percent === 100 ? 'text-emerald-600' : 'text-slate-700'">{{ getMfaCompletionStats(mfa)?.percent || 0 }}%</span>)
                  </span>
                </div>
                <div class="w-full bg-slate-100 h-2 rounded-full overflow-hidden shadow-inner">
                  <div
                    class="h-full rounded-full transition-all duration-500 ease-out"
                    :class="getMfaCompletionStats(mfa)?.percent === 100 ? 'bg-emerald-500' : 'bg-teal-500'"
                    :style="{ width: (getMfaCompletionStats(mfa)?.percent || 0) + '%' }"
                  ></div>
                </div>
              </div>

            </div>
          </div>
        </template>

      </div>
    </div>

  </div>
</template>