<!-- ============================================================ -->
<!-- DATEI: src/components/AdminPanel.vue                         -->
<!-- ============================================================ -->

<script setup>
import { reactive, onMounted } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';
import AdminSchedule from './AdminSchedule.vue';
import AdminWorkflow from './AdminWorkflow.vue';
import AdminEmployees from './AdminEmployees.vue';
import AdminSettings from './AdminSettings.vue';
import AdminSpecialPlaner from './AdminSpecialPlaner.vue';

// Alle 5 Reiter starten beim Betreten des Admin-Panels standardmäßig geschlossen
const openPanels = reactive({
  auswertung: false,
  dienstplanung: false,
  arbeitsablaeufe: false,
  spezialplaene: false,
  praxisfuhrung: false
});

onMounted(() => {
  localStorage.removeItem('praxis_admin_panels');
});

const { openReport } = useAblaufState();
</script>

<template>
  <div class="space-y-5 relative w-full max-w-5xl mx-auto animate-fade-in pb-16">
    <div class="px-2 mb-8">
      <h2 class="text-3xl font-black text-slate-800 tracking-tight">Praxis-Verwaltung</h2>
      <p class="text-sm font-medium text-slate-500 mt-1">Zentrale Steuerung aller Abläufe, Dienstpläne und Einstellungen.</p>
    </div>

    <!-- 1. AUSWERTUNG -->
    <div class="bg-white rounded-3xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition-all duration-300">
      <button
        type="button"
        @click.prevent="openPanels.auswertung = !openPanels.auswertung"
        class="w-full px-6 py-5 cursor-pointer group flex justify-between items-center text-left bg-white hover:bg-slate-50/50 transition-colors"
      >
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
            📊
          </div>
          <div>
            <span class="block font-black text-slate-800 text-base tracking-wide">Auswertung & QM-Report</span>
            <span class="block text-xs font-semibold text-slate-400 mt-0.5">Analysen und PDF-Exporte</span>
          </div>
        </div>
        <span class="text-slate-400 text-sm font-bold transition-transform duration-300" :class="{'rotate-180': openPanels.auswertung}">▼</span>
      </button>

      <div v-show="openPanels.auswertung" class="p-6 border-t border-slate-100 bg-slate-50/30">
        <button
          type="button"
          @click.prevent="openReport"
          class="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white text-sm font-black tracking-wide py-3 px-6 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
        >
          <span>📈</span> QM-Dashboard & PDF-Export öffnen
        </button>
      </div>
    </div>

    <!-- 2. DIENSTPLANUNG -->
    <div class="bg-white rounded-3xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition-all duration-300">
      <button
        type="button"
        @click.prevent="openPanels.dienstplanung = !openPanels.dienstplanung"
        class="w-full px-6 py-5 cursor-pointer group flex justify-between items-center text-left bg-white hover:bg-slate-50/50 transition-colors"
      >
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
            📅
          </div>
          <div>
            <span class="block font-black text-slate-800 text-base tracking-wide">Dienstplanung</span>
            <span class="block text-xs font-semibold text-slate-400 mt-0.5">Wer arbeitet wann und wo?</span>
          </div>
        </div>
        <span class="text-slate-400 text-sm font-bold transition-transform duration-300" :class="{'rotate-180': openPanels.dienstplanung}">▼</span>
      </button>

      <div v-show="openPanels.dienstplanung" class="p-6 border-t border-slate-100 bg-slate-50/30">
        <AdminSchedule />
      </div>
    </div>

    <!-- 3. DIENSTROLLEN -->
    <div class="bg-white rounded-3xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition-all duration-300">
      <button
        type="button"
        @click.prevent="openPanels.arbeitsablaeufe = !openPanels.arbeitsablaeufe"
        class="w-full px-6 py-5 cursor-pointer group flex justify-between items-center text-left bg-white hover:bg-slate-50/50 transition-colors"
      >
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
            📋
          </div>
          <div>
            <span class="block font-black text-slate-800 text-base tracking-wide">Dienstrollen (Standardabläufe)</span>
            <span class="block text-xs font-semibold text-slate-400 mt-0.5">Feste Aufgaben pro Bereich konfigurieren</span>
          </div>
        </div>
        <span class="text-slate-400 text-sm font-bold transition-transform duration-300" :class="{'rotate-180': openPanels.arbeitsablaeufe}">▼</span>
      </button>

      <div v-show="openPanels.arbeitsablaeufe" class="p-6 border-t border-slate-100 bg-slate-50/30">
        <AdminWorkflow />
      </div>
    </div>

    <!-- 4. INDIVIDUELLE ANPASSUNG & EXTRA-AUFGABEN -->
    <div class="bg-white rounded-3xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition-all duration-300 relative">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-fuchsia-400 opacity-80"></div>
      <button
        type="button"
        @click.prevent="openPanels.spezialplaene = !openPanels.spezialplaene"
        class="w-full px-6 py-5 cursor-pointer group flex justify-between items-center text-left bg-white hover:bg-slate-50/50 transition-colors pl-8"
      >
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-2xl bg-fuchsia-50 text-fuchsia-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
            ✨
          </div>
          <div>
            <span class="block font-black text-slate-800 text-base tracking-wide">Individuelle Anpassung</span>
            <span class="block text-xs font-semibold text-fuchsia-500 mt-0.5">Extra-Aufgaben und Ausnahmen</span>
          </div>
        </div>
        <span class="text-slate-400 text-sm font-bold transition-transform duration-300" :class="{'rotate-180': openPanels.spezialplaene}">▼</span>
      </button>

      <div v-show="openPanels.spezialplaene" class="p-6 border-t border-slate-100 bg-slate-50/30">
        <AdminSpecialPlaner />
      </div>
    </div>

    <!-- 5. PRAXISFÜHRUNG -->
    <div class="bg-white rounded-3xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition-all duration-300">
      <button
        type="button"
        @click.prevent="openPanels.praxisfuhrung = !openPanels.praxisfuhrung"
        class="w-full px-6 py-5 cursor-pointer group flex justify-between items-center text-left bg-white hover:bg-slate-50/50 transition-colors"
      >
        <div class="flex items-center gap-4">
          <div class="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
            🏥
          </div>
          <div>
            <span class="block font-black text-slate-800 text-base tracking-wide">Praxisführung</span>
            <span class="block text-xs font-semibold text-slate-400 mt-0.5">Mitarbeiterverwaltung, Räume & Urlaube</span>
          </div>
        </div>
        <span class="text-slate-400 text-sm font-bold transition-transform duration-300" :class="{'rotate-180': openPanels.praxisfuhrung}">▼</span>
      </button>

      <div v-show="openPanels.praxisfuhrung" class="p-6 border-t border-slate-100 bg-slate-50/30 space-y-8">
        <AdminSettings />
        <div class="pt-8 border-t border-slate-200">
          <AdminEmployees />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 8px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #334155;
  border-radius: 20px;
}
</style>