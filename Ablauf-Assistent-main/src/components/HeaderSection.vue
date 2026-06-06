<script setup>
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  activeMfa,
  currentDay,
  formattedRealTime,
  isTestMode,
  simulatedDay,
  simulatedTime,
  syncStatusText,
  syncStatusDotClass,
  sortedEmployeeList,
  isAdminActive,
  setActiveMfa,
  isEmployeeFreeToday,
  getEmployeeSubRole,
  getEmployeeFullName,
  getEmployeeButtonClass,
  logout
} = useAblaufState();
</script>

<template>
  <header class="bg-gradient-to-r from-grau-800 via-grau-700 to-grau-900 text-white shadow-lg shrink-0 border-b-2 border-gold-300 no-print">
    <div class="max-w-[1600px] mx-auto px-4 py-3 sm:px-6 lg:px-8 flex flex-col xl:flex-row justify-between items-center gap-4 xl:gap-8">
     
      <!-- Praxis Logo & Praxisname -->
      <div class="flex items-center gap-3 shrink-0">
        <div class="bg-white/10 p-2.5 rounded-xl border border-gold-300/30">
          <svg class="w-8 h-8 text-gold-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path>
          </svg>
        </div>
        <div class="flex flex-col items-center">
          <h1 class="text-xl sm:text-2xl font-black tracking-tight leading-tight">Ablauf-Assistent</h1>
          <span class="text-gold-300 text-xs sm:text-sm font-medium">{{ state.practiceName }}</span>
        </div>
      </div>

      <!-- MFA Ansicht: Nur Abmelden & Name zeigen -->
      <div v-if="!isAdminActive" class="flex-grow w-full xl:w-auto flex justify-center order-3 xl:order-none pt-3 border-t border-grau-600/50 xl:border-none xl:pt-0">
        <div class="bg-grau-800/80 border border-grau-600 px-5 py-2.5 rounded-xl flex items-center gap-4 shadow-inner">
          <div class="flex flex-col">
            <span class="text-[10px] text-gold-300 font-bold uppercase tracking-widest leading-none">Angemeldet als:</span>
            <span class="font-black text-white text-base">{{ getEmployeeFullName(activeMfa) }}</span>
          </div>
          <div class="w-px h-8 bg-grau-600/50"></div>
          <button type="button" @click.prevent="logout" class="bg-red-500/20 hover:bg-red-500/40 border border-red-500/30 text-red-300 font-bold px-4 py-1.5 rounded-lg text-xs transition duration-200 flex items-center gap-2">
            <span>🚪</span> Abmelden
          </button>
        </div>
      </div>

      <!-- Admin Ansicht: Die bekannte MFA Selector Leiste -->
      <div v-else class="flex-grow w-full xl:w-auto flex justify-center order-3 xl:order-none pt-3 border-t border-grau-600/50 xl:border-none xl:pt-0">
        <div class="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-1.5 sm:gap-2 w-full max-w-3xl">
          <button type="button" v-for="mfa in sortedEmployeeList" :key="mfa"
                  @click.prevent="setActiveMfa(mfa)"
                  :class="getEmployeeButtonClass(mfa)"
                  class="p-2 rounded-xl border font-bold flex flex-col items-center justify-center transition duration-200 cursor-pointer select-none">
            <span class="text-sm sm:text-base flex gap-1">
              {{ mfa }}
              <span v-if="isEmployeeFreeToday(mfa)" class="text-[10px]" title="Freier Tag / Urlaub">🏖️</span>
            </span>
            <span class="text-[9px] truncate w-full text-center opacity-90">
              {{ getEmployeeSubRole(mfa) }}
            </span>
          </button>
        </div>
      </div>

      <!-- Echtzeit-Praxiszeit & Admin Logout -->
      <div class="flex flex-wrap items-center gap-3 w-full xl:w-auto justify-center xl:justify-end shrink-0 order-2 xl:order-none">
        
        <button v-if="isAdminActive" type="button" @click.prevent="logout" class="bg-red-500/20 hover:bg-red-500/40 border border-red-500/30 text-red-300 font-bold px-3 h-[64px] rounded-xl text-xs transition duration-200 flex flex-col justify-center items-center gap-1">
          <span class="text-lg leading-none">🚪</span>
          <span>Logout</span>
        </button>

        <div class="bg-grau-950/60 px-4 rounded-xl text-center border border-white/10 min-w-[150px] h-[64px] flex flex-col justify-center items-center">
          <div class="text-[10px] text-grau-400 font-bold uppercase tracking-wider leading-none mb-1.5">Praxis-Zeit ({{ currentDay }})</div>
          <div class="text-base font-mono font-black text-gold-300 leading-none flex flex-col items-center">
            <span>{{ isTestMode ? simulatedTime : formattedRealTime }} Uhr</span>
            <span :class="isTestMode ? 'opacity-100' : 'opacity-0 pointer-events-none'" class="text-[9px] text-gold-400 block leading-none mt-1 transition-opacity duration-200">SIMULATION</span>
          </div>
        </div>
      </div>

    </div>

    <!-- Admin-Sub-Header für die Schichtsimulation -->
    <div v-if="isAdminActive" class="bg-grau-950 border-t border-grau-700/50 text-grau-300 shadow-md">
      <div class="max-w-[1600px] mx-auto px-4 py-2 sm:px-6 lg:px-8 flex flex-row justify-between items-center text-xs w-full min-h-[40px] gap-2">
        <div class="flex items-center gap-3 sm:gap-6 flex-wrap">
          <div class="flex items-center gap-1.5 cursor-help" title="Standard-Vorlagen bearbeiten.">
            <span class="text-sm">🔑</span>
            <span class="font-bold text-gold-300 uppercase tracking-wider">Admin-Leitstand</span>
          </div>
          <span class="text-grau-600">|</span>
          <div class="flex items-center gap-1.5">
            <span :class="syncStatusDotClass" class="w-2 h-2 rounded-full"></span>
            <span class="font-bold text-grau-200">{{ syncStatusText }}</span>
          </div>
        </div>

        <!-- Simulations-Steuerung (Layout Shift behoben durch opacity statt v-if) -->
        <div class="relative flex items-center h-8 shrink-0 select-none">
          <div :class="isTestMode ? 'opacity-100' : 'opacity-0 pointer-events-none'" 
               class="flex items-center gap-1 bg-grau-900 border border-grau-700 p-1.5 rounded-xl shadow-lg mr-2 transition-opacity duration-200">
            <select v-model="simulatedDay" class="bg-grau-800 text-white px-1.5 py-1 rounded text-[10px] border border-grau-600 font-semibold outline-none">
              <option value="Mo">Mo</option>
              <option value="Di">Di</option>
              <option value="Mi">Mi</option>
              <option value="Do">Do</option>
              <option value="Fr">Fr</option>
            </select>
            <input type="time" v-model="simulatedTime" class="bg-grau-800 text-white px-1.5 py-1 rounded text-[10px] border border-grau-600 font-mono outline-none">
          </div>
          <span class="font-bold text-gold-300 whitespace-nowrap">🕒 Sim:</span>
          <input type="checkbox" v-model="isTestMode" class="rounded text-gold-600 focus:ring-gold-500 w-4 h-4 cursor-pointer ml-1.5">
        </div>

      </div>
    </div>
  </header>
</template>