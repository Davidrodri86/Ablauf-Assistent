// ============================================================
// DATEI: src/components/TeamRadar.vue
// ============================================================

<script setup>
import { ref } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  realMfas,
  getEmployeeFullName,
  getMfaActiveScheduleAndFunction,
  getMfaRadarStatus,
  getTaskCheckedState,
  getTaskTimestamp,
  getTaskNote,
  getRoomBadgeStyle,
  getRoomEmoji,
  getMfaCompletionStats,
  isEmployeeFreeToday,
  isPracticeClosedToday
} = useAblaufState();

const isMonitorOpen = ref(true);
</script>

<template>
  <div class="bg-[#18181b] border border-[#27272a] shadow-xl text-white rounded-3xl p-6 sm:p-8 relative overflow-hidden transition-all duration-300">

    <div class="absolute top-0 left-0 right-0 h-2.5 bg-gradient-to-r from-grau-600 via-gold-300 to-grau-800 z-20"></div>

    <div @click="isMonitorOpen = !isMonitorOpen" class="flex justify-between items-center mb-6 mt-2 pb-4 border-b border-[#3f3f46] cursor-pointer select-none group">
      <div class="flex items-center gap-2">
        <span class="text-xl group-hover:scale-110 transition-transform">📍</span>
        <h2 class="text-lg font-black text-gold-400 uppercase tracking-widest">
          Live-Team-Monitor
        </h2>
      </div>
      <button type="button" class="text-gray-500 hover:text-white transition-colors text-lg">
        <span v-if="isMonitorOpen">▲</span>
        <span v-else>▼</span>
      </button>
    </div>

    <div v-show="isMonitorOpen" class="flex flex-col gap-6 w-full animate-fade-in">

      <div v-for="mfa in realMfas" :key="mfa" class="flex flex-col bg-[#27272a] border border-[#3f3f46] rounded-[24px] overflow-hidden shadow-lg">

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

            <template v-else-if="getMfaRadarStatus(mfa)?.isFree || isEmployeeFreeToday(mfa)">
              <div class="text-sm font-medium text-gray-400 italic py-2">Genießt den freien Tag! 🏖️</div>
            </template>

            <template v-else-if="getMfaRadarStatus(mfa)?.isFeierabend">
              <div class="text-sm font-medium text-gray-400 italic py-2">Schicht beendet 🎉</div>
            </template>

            <template v-else>
              <div v-if="getMfaRadarStatus(mfa)?.time" class="flex items-center justify-between bg-[#1f1f22] px-3.5 py-2 rounded-xl border" :class="getMfaRadarStatus(mfa)?.isDelayed ? 'border-red-500/50' : 'border-[#3f3f46]'">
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
                      <span v-if="getTaskTimestamp(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)" class="text-[10px] font-mono text-emerald-400 font-bold ml-1.5">
                        ({{ getTaskTimestamp(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) }})
                      </span>
                    </p>
                    <div v-if="getTaskNote(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx)" class="text-[10px] text-amber-200/90 bg-amber-900/30 px-2 py-1 rounded-md border border-amber-500/30 inline-block mt-1.5">
                      💬 {{ getTaskNote(mfa, getMfaRadarStatus(mfa)?.blockIndex, tIdx) }}
                    </div>
                  </div>
                </div>
              </div>

              <div v-if="getMfaRadarStatus(mfa)?.nextInfo" class="flex items-center gap-2 mt-4 pt-4 border-t border-[#3f3f46]/50 text-[11px] font-medium text-gold-400/90">
                <span>⏭️</span>
                <span>{{ getMfaRadarStatus(mfa)?.nextInfo }}</span>
              </div>
            </template>

          </div>

          <div v-if="!isPracticeClosedToday.closed" class="mt-6 pt-4 border-t border-[#3f3f46]">
            <div class="flex justify-between items-center text-[10px] text-gray-400 font-bold mb-2">
              <span class="uppercase tracking-wider">Fortschritt</span>
              <span>{{ getMfaCompletionStats(mfa)?.done || 0 }}/{{ getMfaCompletionStats(mfa)?.total || 0 }} ({{ getMfaCompletionStats(mfa)?.percent || 0 }}%)</span>
            </div>
            <div class="w-full bg-[#18181b] h-1.5 rounded-full overflow-hidden shadow-inner border border-[#3f3f46]">
              <div class="bg-gradient-to-r from-gold-500 to-gold-400 h-full rounded-full transition-all duration-300"
                   :style="{ width: (getMfaCompletionStats(mfa)?.percent || 0) + '%' }"></div>
            </div>
          </div>

        </div>
      </div>

    </div>
  </div>
</template>