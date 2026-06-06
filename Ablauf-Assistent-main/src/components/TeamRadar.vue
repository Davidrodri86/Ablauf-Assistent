<script setup>
import { ref } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  realMfas,
  getEmployeeFullName,
  getMfaActiveScheduleAndFunction,
  getMfaCurrentStatus,
  getTaskCheckedState,
  getTaskTextClass,
  getTaskNote,
  getRoomBadgeStyle,
  getRoomEmoji,
  getMfaCompletionStats,
  isEmployeeFreeToday
} = useAblaufState();

// Steuert das Ein- und Ausklappen des gesamten Monitors
const isMonitorOpen = ref(true);
</script>

<template>
  <div class="bg-[#18181b] border border-[#27272a] shadow-xl text-white rounded-3xl p-6 sm:p-8 relative overflow-hidden transition-all duration-300">
    
    <!-- Top Accent Line -->
    <div class="absolute top-0 left-0 right-0 h-2.5 bg-gradient-to-r from-grau-600 via-gold-300 to-grau-800 z-20"></div>

    <!-- Header (Klickbar für Collapse) -->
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

    <!-- Body (Mitarbeiter-Karten) -->
    <div v-show="isMonitorOpen" class="flex flex-col gap-6 w-full animate-fade-in">
      
      <div v-for="mfa in realMfas" :key="mfa" class="flex flex-col bg-[#27272a] border border-[#3f3f46] rounded-[24px] overflow-hidden shadow-lg">
        
        <!-- Card Header -->
        <div class="p-4 flex justify-between items-center border-b border-[#3f3f46] bg-[#1f1f22]">
          <div class="flex items-center gap-3.5">
            <div class="w-10 h-10 rounded-full bg-gradient-to-br from-gold-400 to-gold-600 text-grau-900 font-black flex items-center justify-center text-sm shadow-inner ring-2 ring-gold-300/30">{{ mfa }}</div>
            <div class="flex flex-col">
              <span class="text-[15px] font-black text-white leading-tight">{{ getEmployeeFullName(mfa) }}</span>
              <span class="text-[11px] font-medium text-gold-400/90">{{ getMfaActiveScheduleAndFunction(mfa).currentFunction }}</span>
            </div>
          </div>
          
          <div :class="getRoomBadgeStyle(getMfaCurrentStatus(mfa).room)" class="px-3 py-1.5 rounded-xl text-[10px] font-bold shadow-sm border flex items-center gap-1.5 whitespace-nowrap">
            <span>{{ getRoomEmoji(getMfaCurrentStatus(mfa).room) }}</span>
            <span>{{ getMfaCurrentStatus(mfa).room }}</span>
          </div>
        </div>
        
        <!-- Card Body -->
        <div class="p-5 flex-grow flex flex-col justify-between">
          <div class="space-y-4">
            
            <template v-if="isEmployeeFreeToday(mfa)">
               <div class="text-sm font-medium text-gray-400 italic py-2">Genießt den freien Tag! 🏖️</div>
            </template>
            
            <template v-else-if="getMfaCurrentStatus(mfa).room === 'Feierabend'">
               <div class="text-sm font-medium text-gray-400 italic py-2">Schicht beendet 🎉</div>
            </template>
            
            <template v-else>
              <!-- AUFGABEN LISTE -->
              <div class="space-y-2.5">
                <div v-for="(task, tIdx) in getMfaCurrentStatus(mfa).activeBlockTasks" :key="tIdx" class="flex items-start gap-3">
                  <span class="text-xs mt-[1px] opacity-80 shrink-0">
                    <span v-if="getTaskCheckedState(mfa, getMfaCurrentStatus(mfa).blockIndex, tIdx) === 'done'">✅</span>
                    <span v-else-if="getTaskCheckedState(mfa, getMfaCurrentStatus(mfa).blockIndex, tIdx) === 'failed'">❌</span>
                    <span v-else class="text-gray-500 text-[18px] leading-none block mt-[2px]">•</span>
                  </span>
                  <div class="flex-grow">
                    <p class="text-[13px] font-medium leading-snug" :class="getTaskCheckedState(mfa, getMfaCurrentStatus(mfa).blockIndex, tIdx) === 'done' ? 'text-gray-500 line-through' : 'text-gray-200'">{{ task }}</p>
                    <div v-if="getTaskNote(mfa, getMfaCurrentStatus(mfa).blockIndex, tIdx)" class="text-[10px] text-amber-200/90 bg-amber-900/30 px-2 py-1 rounded-md border border-amber-500/30 inline-block mt-1.5">
                      💬 {{ getTaskNote(mfa, getMfaCurrentStatus(mfa).blockIndex, tIdx) }}
                    </div>
                  </div>
                </div>
              </div>
              
              <!-- DANACH INFO -->
              <div v-if="getMfaCurrentStatus(mfa).nextInfo" class="flex items-center gap-2 mt-4 pt-4 border-t border-[#3f3f46]/50 text-[11px] font-medium text-gold-400/90">
                <span>⏭️</span>
                <span>{{ getMfaCurrentStatus(mfa).nextInfo }}</span>
              </div>
            </template>

          </div>
          
          <!-- PROGRESS BAR FOOTER -->
          <div class="mt-6 pt-4 border-t border-[#3f3f46]">
             <div class="flex justify-between items-center text-[10px] text-gray-400 font-bold mb-2">
                <span class="uppercase tracking-wider">Fortschritt</span>
                <span>{{ getMfaCompletionStats(mfa).done }}/{{ getMfaCompletionStats(mfa).total }} ({{ getMfaCompletionStats(mfa).percent }}%)</span>
             </div>
             <div class="w-full bg-[#18181b] h-1.5 rounded-full overflow-hidden shadow-inner border border-[#3f3f46]">
                <div class="bg-gradient-to-r from-gold-500 to-gold-400 h-full rounded-full transition-all duration-300"
                     :style="{ width: getMfaCompletionStats(mfa).percent + '%' }"></div>
             </div>
          </div>
          
        </div>
      </div>

    </div>
  </div>
</template>