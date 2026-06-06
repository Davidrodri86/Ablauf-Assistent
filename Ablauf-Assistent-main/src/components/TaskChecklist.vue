<script setup>
import { useAblaufState } from '../composables/useAblaufState';

const {
  activeMfa,
  activeView,
  activeBlockIndex,
  isAdminActive,
  realMfas,
  newCustomTask,
  getEmployeeFullName,
  getMfaActiveScheduleAndFunction,
  getMfaCompletionStats,
  getMfaCurrentStatus,
  getTaskCheckedState,
  getTaskTextClass,
  getTaskNote,
  isEmployeeFreeToday,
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
  addCustomTask
} = useAblaufState();
</script>

<template>
  <div class="flex flex-col gap-6 w-full">

    <!-- ============================================== -->
    <!-- HAUPTKARTE (Live Radar, Ansichten & Fortschritt) -->
    <!-- ============================================== -->
    <div class="bg-white rounded-3xl shadow-sm border border-grau-200 p-6">

      <!-- ANSICHT 1: ADMIN LIVE RADAR VIEW -->
      <div v-if="isAdminActive" class="flex flex-col gap-6 w-full animate-fade-in">
         <!-- Admin Header -->
         <div class="flex items-center justify-between mb-2 pb-2 border-b border-grau-800">
            <div class="flex items-center gap-2">
              <span class="text-xl">📍</span>
              <h2 class="text-sm font-black text-gold-500 uppercase tracking-widest">Live-Team-Monitor <span class="text-grau-500 text-[10px] capitalize">(Praxisweit)</span></h2>
            </div>
         </div>

         <!-- Cards -->
         <div v-for="mfa in realMfas" :key="mfa" class="flex flex-col bg-[#18181b] border border-[#27272a] rounded-[24px] overflow-hidden shadow-lg">
            <!-- Card Header -->
            <div class="p-4 flex justify-between items-center border-b border-[#3f3f46] bg-[#1f1f22]">
              <div class="flex items-center gap-3.5">
                <div class="w-10 h-10 rounded-full bg-gradient-to-br from-gold-400 to-gold-600 text-grau-900 font-black flex items-center justify-center text-sm shadow-inner ring-2 ring-gold-300/30">{{ mfa }}</div>
                <div class="flex flex-col">
                  <span class="text-[15px] font-black text-white leading-tight">{{ getEmployeeFullName(mfa) }}</span>
                  <span class="text-[11px] font-medium text-gold-400/90">{{ getMfaActiveScheduleAndFunction(mfa)?.currentFunction || 'Unbekannt' }}</span>
                </div>
              </div>
              <div :class="getRoomBadgeStyle(getMfaCurrentStatus(mfa)?.room)" class="px-3 py-1.5 rounded-xl text-[10px] font-bold shadow-sm border flex items-center gap-1.5 whitespace-nowrap">
                <span>{{ getRoomEmoji(getMfaCurrentStatus(mfa)?.room) }}</span>
                <span>{{ getMfaCurrentStatus(mfa)?.room || 'Pause' }}</span>
              </div>
            </div>

            <!-- Card Body -->
            <div class="p-5 flex-grow flex flex-col justify-between">
              <div class="space-y-4">
                 <template v-if="isEmployeeFreeToday(mfa)">
                   <div class="text-sm font-medium text-gray-400 italic py-2">Genießt den freien Tag! 🏖️</div>
                 </template>
                 <template v-else-if="getMfaCurrentStatus(mfa)?.room === 'Feierabend'">
                   <div class="text-sm font-medium text-gray-400 italic py-2">Schicht beendet 🎉</div>
                 </template>
                 <template v-else>
                    <!-- Tasks -->
                    <div class="space-y-2.5">
                      <div v-for="(task, tIdx) in getMfaCurrentStatus(mfa)?.activeBlockTasks || []" :key="tIdx" class="flex items-start gap-3">
                        <span class="text-xs mt-[1px] opacity-80 shrink-0">
                          <span v-if="getTaskCheckedState(mfa, getMfaCurrentStatus(mfa)?.blockIndex, tIdx) === 'done'">✅</span>
                          <span v-else-if="getTaskCheckedState(mfa, getMfaCurrentStatus(mfa)?.blockIndex, tIdx) === 'failed'">❌</span>
                          <span v-else class="text-gray-500 text-[18px] leading-none block mt-[2px]">•</span>
                        </span>
                        <div class="flex-grow">
                          <p class="text-[13px] font-medium leading-snug" :class="getTaskCheckedState(mfa, getMfaCurrentStatus(mfa)?.blockIndex, tIdx) === 'done' ? 'text-gray-500 line-through' : 'text-gray-200'">{{ task }}</p>
                          <span v-if="getTaskNote(mfa, getMfaCurrentStatus(mfa)?.blockIndex, tIdx)" class="text-[10px] text-amber-200/90 bg-amber-900/30 px-2 py-1 rounded-md border border-amber-500/30 inline-block mt-1.5">
                            💬 {{ getTaskNote(mfa, getMfaCurrentStatus(mfa)?.blockIndex, tIdx) }}
                          </span>
                        </div>
                      </div>
                    </div>
                    <!-- Danach Info -->
                    <div v-if="getMfaCurrentStatus(mfa)?.nextInfo" class="flex items-center gap-2 mt-4 pt-4 border-t border-[#3f3f46]/50 text-[11px] font-medium text-gold-400/90">
                      <span>⏭️</span>
                      <span>{{ getMfaCurrentStatus(mfa)?.nextInfo }}</span>
                    </div>
                 </template>
              </div>
              <!-- Progress Bar -->
              <div class="mt-6 pt-4 border-t border-[#3f3f46]">
                 <div class="flex justify-between items-center text-[10px] text-gray-400 font-bold mb-2">
                    <span class="uppercase tracking-wider">Fortschritt</span>
                    <span>{{ getMfaCompletionStats(mfa)?.done || 0 }}/{{ getMfaCompletionStats(mfa)?.total || 0 }} ({{ getMfaCompletionStats(mfa)?.percent || 0 }}%)</span>
                 </div>
                 <div class="w-full bg-[#18181b] h-1.5 rounded-full overflow-hidden shadow-inner border border-[#3f3f46]">
                    <div class="bg-gradient-to-r from-gold-500 to-gold-400 h-full rounded-full transition-all duration-300" :style="{ width: (getMfaCompletionStats(mfa)?.percent || 0) + '%' }"></div>
                 </div>
              </div>
            </div>
         </div>
      </div>

      <!-- ANSICHT 2: USER ACTIVE PHASE VIEW -->
      <div v-else-if="activeView === 'phase'" class="animate-fade-in space-y-4">
         <!-- Tab Nav -->
         <div class="flex border-b border-grau-250 -mx-6 -mt-6 sm:-mx-8 sm:-mt-8 mb-6 bg-grau-100 rounded-t-3xl overflow-hidden relative z-10">
            <button type="button" @click.prevent="activeView = 'phase'"
                    :class="activeView === 'phase' ? 'font-black border-b-2 border-gold-400 bg-white text-grau-900' : 'font-bold border-b-2 border-transparent text-grau-500 hover:text-grau-800 bg-grau-50/50'"
                    class="flex-1 pt-6 pb-4 sm:pt-7 sm:pb-5 text-xs text-center transition focus:outline-none flex items-center justify-center gap-2">
              📍 Aktiver Zeitraum
            </button>
            <button type="button" @click.prevent="activeView = 'master'"
                    :class="activeView === 'master' ? 'font-black border-b-2 border-gold-400 bg-white text-grau-900' : 'font-bold border-b-2 border-transparent text-grau-500 hover:text-grau-800 bg-grau-50/50'"
                    class="flex-1 pt-6 pb-4 sm:pt-7 sm:pb-5 text-xs text-center transition focus:outline-none flex items-center justify-center gap-2">
              📋 Tagesübersicht
            </button>
         </div>

         <div v-if="isEmployeeFreeToday(activeMfa)" class="bg-gold-50/50 border border-gold-200 p-8 rounded-2xl text-center space-y-2">
            <span class="text-5xl">🏖️</span>
            <h4 class="text-lg font-black text-gold-900">Schönen freien Tag, {{ getEmployeeFullName(activeMfa) }}!</h4>
         </div>
         <div v-else class="space-y-4">
            <!-- TOP HEADER ROW -->
            <div class="flex flex-col gap-5 pb-5 border-b border-grau-150">
               <!-- Zeile 1: Name & Rolle -->
               <div class="flex flex-col gap-1 w-full">
                 <p class="text-[10px] text-grau-500 font-black uppercase tracking-wider">Aktiver Dienstlauf</p>
                 <h2 class="text-2xl sm:text-3xl font-black text-grau-900 leading-none">
                   {{ getEmployeeFullName(activeMfa) }}
                   <span class="text-base text-grau-400 font-bold ml-1">({{ getMfaActiveScheduleAndFunction(activeMfa)?.currentFunction || '' }})</span>
                 </h2>
               </div>
               <!-- Zeile 2: Uhrzeit, Status & Stoppuhr -->
               <div class="flex flex-wrap items-center gap-2">
                 <span class="text-sm font-bold text-grau-700 bg-grau-100 px-3 py-1.5 rounded-xl border">{{ getActiveBlock(activeMfa)?.time || '00:00' }}</span>
                 <span :class="getPhaseBadgeClass(activeMfa, activeBlockIndex)" class="text-sm font-bold px-3 py-1.5 rounded-xl border shadow-3xs">{{ getPhaseBadgeText(activeMfa, activeBlockIndex) }}</span>
                 
                 <div v-if="getActivePhaseTimer(activeMfa, activeBlockIndex)"
                      :class="getActivePhaseTimer(activeMfa, activeBlockIndex)?.isOvertime ? 'bg-red-50 text-red-600 border-red-200 animate-pulse' : 'bg-grau-50 text-grau-500 border-grau-200'"
                      class="flex items-center gap-1.5 text-sm font-bold px-3 py-1.5 rounded-xl border shadow-3xs transition-colors">
                    <span>⏱️</span>
                    <span class="font-mono">{{ getActivePhaseTimer(activeMfa, activeBlockIndex)?.text }}</span>
                    <span v-if="getActivePhaseTimer(activeMfa, activeBlockIndex)?.isOvertime" class="text-[9px] uppercase tracking-wider bg-red-600 text-white px-1.5 py-0.5 rounded ml-1">Überfällig</span>
                 </div>
               </div>
               <!-- Zeile 3: Navigation & Raum -->
               <div class="flex flex-col sm:flex-row gap-3 w-full justify-between items-center">
                 <div class="flex items-center gap-4">
                   <div class="flex items-center justify-between bg-grau-100 p-1 rounded-xl shrink-0 w-[160px] shadow-inner border">
                     <button type="button" @click.prevent="navigateBlock(-1)" class="w-8 h-8 hover:bg-white rounded-lg transition text-grau-600 flex items-center justify-center shadow-xs border hover:border-grau-300">◀</button>
                     <span class="text-sm font-bold text-grau-700">Zeitraum {{ activeBlockIndex+1 }}/{{ getMfaActiveScheduleAndFunction(activeMfa)?.schedule?.length || 1 }}</span>
                     <button type="button" @click.prevent="navigateBlock(1)" class="w-8 h-8 hover:bg-white rounded-lg transition text-grau-600 flex items-center justify-center shadow-xs border hover:border-grau-300">▶</button>
                   </div>
                   <!-- Raumwechsel Hinweis -->
                   <div v-if="activeBlockIndex > 0 && getActiveBlock(activeMfa)?.room !== getMfaActiveScheduleAndFunction(activeMfa)?.schedule?.[activeBlockIndex - 1]?.room" 
                        class="flex items-center gap-1.5 bg-amber-50 text-amber-800 px-3 py-1.5 rounded-xl border border-amber-200 shadow-sm animate-fade-in">
                      <span class="animate-bounce">🏃‍♀️</span>
                      <span class="text-xs font-bold">Raumwechsel:</span>
                      <span class="text-xs font-black">{{ getRoomEmoji(getActiveBlock(activeMfa)?.room) }} {{ getActiveBlock(activeMfa)?.room }}</span>
                   </div>
                 </div>
                 <div :class="getRoomBadgeStyle(getActiveBlock(activeMfa)?.room)" class="flex items-center justify-center px-4 py-1.5 rounded-xl shadow-3xs border transition min-w-[140px]">
                   <span class="text-sm font-bold">{{ getRoomEmoji(getActiveBlock(activeMfa)?.room) }} {{ getActiveBlock(activeMfa)?.room || 'Unbekannt' }}</span>
                 </div>
               </div>
            </div>

            <!-- CHECKLISTE -->
            <div class="space-y-3">
              <div v-for="(task, tIdx) in getActiveBlock(activeMfa)?.tasks || []" :key="tIdx"
                   :class="getTaskContainerClass(activeMfa, activeBlockIndex, tIdx)"
                   class="flex flex-col p-3.5 rounded-xl border transition-all duration-300 shadow-xs">
                <div class="flex items-start gap-3 w-full">
                  <button type="button" @click.prevent="toggleTaskChecked(activeMfa, activeBlockIndex, tIdx, 'done')"
                          :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'done' ? 'bg-emerald-500 border-emerald-500 text-white' : 'bg-white border-grau-300'"
                          class="w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5">
                    <span v-if="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'done'">✓</span>
                  </button>
                  <span @click.prevent="toggleTaskChecked(activeMfa, activeBlockIndex, tIdx, 'done')"
                        :class="getTaskTextClass(activeMfa, activeBlockIndex, tIdx)"
                        class="text-xs leading-relaxed font-semibold flex-grow cursor-pointer">{{ task }}</span>
                 
                  <div class="flex flex-col gap-1">
                    <button type="button" @click.prevent="toggleTaskChecked(activeMfa, activeBlockIndex, tIdx, 'failed')"
                            :class="getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed' ? 'bg-red-500 text-white border-red-600 shadow-inner' : 'bg-grau-100 text-grau-500 hover:bg-red-100 border-grau-200'"
                            class="px-2 py-1 rounded-lg text-[10px] font-bold transition border shadow-xs">
                      ⏭️ {{ getTaskCheckedState(activeMfa, activeBlockIndex, tIdx) === 'failed' ? 'Nicht geschafft' : 'Überspringen' }}
                    </button>
                    <button type="button" @click.prevent="openNoteEditor(activeMfa, activeBlockIndex, tIdx, task)"
                            :class="getTaskNote(activeMfa, activeBlockIndex, tIdx) ? 'bg-amber-100 text-amber-700 border-amber-300' : 'bg-white text-grau-500 hover:bg-amber-50'"
                            class="px-2 py-1 rounded-lg text-[10px] font-bold border shadow-xs">
                      💬 {{ getTaskNote(activeMfa, activeBlockIndex, tIdx) ? 'Notiz ansehen' : '+ Notiz' }}
                    </button>
                  </div>
                </div>
                <div v-if="getTaskNote(activeMfa, activeBlockIndex, tIdx)" class="mt-3 ml-8 p-2 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-950">
                  <span class="font-bold text-[10px] text-amber-800 block uppercase">Notiz:</span>
                  {{ getTaskNote(activeMfa, activeBlockIndex, tIdx) }}
                </div>
              </div>
            </div>
         </div>
      </div>

      <!-- ANSICHT 3: MASTER DAY OVERVIEW -->
      <div v-else-if="activeView === 'master'" class="animate-fade-in space-y-4">
         <!-- Tab Nav -->
         <div class="flex border-b border-grau-250 -mx-6 -mt-6 sm:-mx-8 sm:-mt-8 mb-6 bg-grau-100 rounded-t-3xl overflow-hidden relative z-10">
            <button type="button" @click.prevent="activeView = 'phase'"
                    :class="activeView === 'phase' ? 'font-black border-b-2 border-gold-400 bg-white text-grau-900' : 'font-bold border-b-2 border-transparent text-grau-500 hover:text-grau-800 bg-grau-50/50'"
                    class="flex-1 pt-6 pb-4 sm:pt-7 sm:pb-5 text-xs text-center transition focus:outline-none flex items-center justify-center gap-2">
              📍 Aktiver Zeitraum
            </button>
            <button type="button" @click.prevent="activeView = 'master'"
                    :class="activeView === 'master' ? 'font-black border-b-2 border-gold-400 bg-white text-grau-900' : 'font-bold border-b-2 border-transparent text-grau-500 hover:text-grau-800 bg-grau-50/50'"
                    class="flex-1 pt-6 pb-4 sm:pt-7 sm:pb-5 text-xs text-center transition focus:outline-none flex items-center justify-center gap-2">
              📋 Tagesübersicht
            </button>
         </div>

         <div v-if="isEmployeeFreeToday(activeMfa)" class="bg-gold-50/50 border border-gold-200 p-8 rounded-2xl text-center space-y-2">
            <span class="text-5xl">🏖️</span>
            <h4 class="text-lg font-black text-gold-900">Schönen freien Tag!</h4>
         </div>
         <div v-else class="space-y-4">
            <div v-for="(phase, bIdx) in getMfaActiveScheduleAndFunction(activeMfa)?.schedule || []" :key="bIdx" class="mb-4 border border-grau-200 rounded-2xl overflow-hidden bg-white shadow-3xs hover:border-grau-300 transition duration-150">
              <div @click.prevent="activeBlockIndex = bIdx; activeView = 'phase'" class="px-4 py-3 border-b flex justify-between items-center cursor-pointer" :class="getRoomBadgeStyle(phase?.room)">
                <div class="flex items-center gap-2.5">
                  <span class="text-xs font-mono font-black bg-white/40 px-2 py-0.5 rounded">{{ phase?.time || '?' }}</span>
                  <span class="text-lg leading-none">{{ getRoomEmoji(phase?.room) }}</span>
                  <span class="text-xs font-bold">{{ phase?.room || '?' }}</span>
                </div>
                <span class="text-[10px] font-black uppercase tracking-wider text-grau-500 bg-white px-2 py-1 rounded-lg">🔍 Details</span>
              </div>
              <div class="p-4 space-y-2 bg-white/50">
                <div v-for="(task, tIdx) in phase?.tasks || []" :key="tIdx" class="flex flex-col p-2.5 rounded-xl border bg-white">
                  <div class="flex items-start gap-2.5">
                    <span class="text-xs">
                      <span v-if="getTaskCheckedState(activeMfa, bIdx, tIdx) === 'done'">✅</span>
                      <span v-else-if="getTaskCheckedState(activeMfa, bIdx, tIdx) === 'failed'">❌</span>
                      <span v-else>⏳</span>
                    </span>
                    <span class="text-xs font-semibold" :class="getTaskTextClass(activeMfa, bIdx, tIdx)">{{ task }}</span>
                  </div>
                </div>
              </div>
            </div>
         </div>
      </div>

      <!-- PERSÖNLICHER FORTSCHRITT BAR -->
      <div v-if="!isAdminActive && !isEmployeeFreeToday(activeMfa)" class="mt-6 pt-5 border-t border-grau-100">
         <div class="flex justify-between items-center text-xs text-grau-500 font-semibold mb-2">
            <span>Tagesfortschritt:</span>
            <span>{{ getMfaCompletionStats(activeMfa)?.done || 0 }}/{{ getMfaCompletionStats(activeMfa)?.total || 0 }} erledigt ({{ getMfaCompletionStats(activeMfa)?.percent || 0 }}%)</span>
         </div>
         <div class="w-full bg-grau-100 h-2 rounded-full overflow-hidden">
            <div class="bg-gradient-to-r from-gold-300 to-gold-400 h-full rounded-full transition-all duration-300"
                 :style="{ width: (getMfaCompletionStats(activeMfa)?.percent || 0) + '%' }"></div>
         </div>
      </div>
    </div> <!-- ENDE HAUPTKARTE -->

    <!-- ============================================== -->
    <!-- ZUSÄTZLICHE TAGESAUFGABEN (UNTERE KARTE)       -->
    <!-- ============================================== -->
    <div class="bg-white rounded-3xl shadow-sm border border-grau-200 p-6">
      <div class="flex items-center gap-2 mb-4 pb-2 border-b">
         <span class="text-lg">⚡</span>
         <h3 class="text-base font-bold text-grau-800">Zusätzliche Tagesaufgabe vergeben</h3>
      </div>
      <div class="p-5 rounded-2xl bg-gold-50/50 border border-gold-200">
         <form @submit.prevent="addCustomTask" class="space-y-3 flex flex-col md:flex-row md:items-end gap-3">
            <div v-if="isAdminActive" class="w-full md:w-48">
              <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">Mitarbeiterin:</label>
              <select v-model="newCustomTask.recipient" class="text-xs bg-white border rounded-xl p-2.5 outline-none w-full font-bold">
                 <option v-for="emp in realMfas" :key="emp" :value="emp">{{ emp }}</option>
              </select>
            </div>
            <div class="w-full md:w-48">
              <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">Zeitraum / Zeit:</label>
              <select v-model="newCustomTask.time" class="text-xs bg-white border rounded-xl p-2.5 outline-none w-full font-semibold">
                 <option v-for="phase in getMfaActiveScheduleAndFunction(isAdminActive ? newCustomTask.recipient : activeMfa)?.schedule || []" :key="phase?.time || Math.random()" :value="phase?.time">{{ phase?.time || 'Unbekannt' }}</option>
              </select>
            </div>
            <div class="flex-grow">
              <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">Aufgabe:</label>
              <input type="text" v-model="newCustomTask.task" placeholder="Z.B. Labor-Müll leeren..." required class="w-full text-xs p-2.5 rounded-xl border outline-none bg-white focus:ring-2 focus:ring-gold-400 transition">
            </div>
            <button type="submit" class="bg-grau-700 hover:bg-grau-850 text-gold-300 text-xs font-bold py-2.5 px-6 rounded-xl shadow h-[44px] shrink-0 transition">Eintragen</button>
         </form>
      </div>
    </div>

  </div> <!-- ENDE HAUPT-WRAPPER -->
</template>