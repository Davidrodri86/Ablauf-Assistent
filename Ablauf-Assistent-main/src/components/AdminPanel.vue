// ============================================================
// DATEI: src/components/AdminPanel.vue
// ============================================================

<script setup>
import { reactive, watch } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';
import AdminSchedule from './AdminSchedule.vue';
import AdminWorkflow from './AdminWorkflow.vue';
import AdminEmployees from './AdminEmployees.vue';
import AdminSettings from './AdminSettings.vue';
import AdminSpecialPlaner from './AdminSpecialPlaner.vue';

const savedState = localStorage.getItem('praxis_admin_panels');
const defaultPanels = {
  auswertung: false,
  dienstplanung: false,
  arbeitsablaeufe: false,
  spezialplaene: false, 
  praxisfuhrung: false
};
const parsedState = savedState ? JSON.parse(savedState) : {};

if (parsedState.vorlagen !== undefined) { parsedState.arbeitsablaeufe = parsedState.vorlagen; delete parsedState.vorlagen; }
delete parsedState.raeume;

const openPanels = reactive({ ...defaultPanels, ...parsedState });

watch(openPanels, (newVal) => {
  localStorage.setItem('praxis_admin_panels', JSON.stringify(newVal));
}, { deep: true });

const {
  exportCodeModal, copyExportCode, openReport
} = useAblaufState();
</script>

<template>
  <div class="space-y-4 relative">

    <div class="bg-white rounded-2xl shadow-sm border-2 border-blue-300 overflow-hidden">
      <button type="button" @click.prevent="openPanels.auswertung = !openPanels.auswertung" class="w-full px-5 py-4 cursor-pointer font-black text-blue-800 uppercase tracking-wider text-xs bg-blue-50 hover:bg-blue-100/70 transition flex justify-between items-center text-left">
        <div class="flex items-center gap-2"><span>📊</span> Auswertung</div>
        <span class="text-blue-700 text-sm font-normal">{{ openPanels.auswertung ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.auswertung" class="p-5 border-t border-blue-200 bg-white">
        <button type="button" @click.prevent="openReport" class="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition">
          🖨️ QM-Dashboard & PDF-Export öffnen
        </button>
      </div>
    </div>

    <div class="bg-white rounded-2xl shadow-sm border-2 border-amber-400 overflow-hidden">
      <button type="button" @click.prevent="openPanels.dienstplanung = !openPanels.dienstplanung" class="w-full px-5 py-4 cursor-pointer font-black text-amber-900 uppercase tracking-wider text-xs flex justify-between items-center bg-amber-100/60 hover:bg-amber-100 transition text-left">
        <div class="flex items-center gap-2"><span>📅</span> Dienstplanung</div>
        <span class="text-amber-800 text-sm font-normal">{{ openPanels.dienstplanung ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.dienstplanung" class="p-5 border-t border-amber-200 bg-white">
        <AdminSchedule />
      </div>
    </div>

    <div class="bg-white rounded-2xl shadow-sm border-2 border-emerald-400 overflow-hidden">
      <button type="button" @click.prevent="openPanels.arbeitsablaeufe = !openPanels.arbeitsablaeufe" class="w-full px-5 py-4 cursor-pointer font-black text-emerald-900 uppercase tracking-wider text-xs bg-emerald-50 hover:bg-emerald-100/70 transition flex justify-between items-center text-left">
        <div class="flex items-center gap-2"><span>🛠️</span> Dienstrollen</div>
        <span class="text-emerald-700 text-sm font-normal">{{ openPanels.arbeitsablaeufe ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.arbeitsablaeufe" class="p-5 border-t border-emerald-200 bg-white">
        <AdminWorkflow />
      </div>
    </div>

    <div class="bg-white rounded-2xl shadow-sm border-2 border-fuchsia-300 overflow-hidden">
      <button type="button" @click.prevent="openPanels.spezialplaene = !openPanels.spezialplaene" class="w-full px-5 py-4 cursor-pointer font-black text-fuchsia-900 uppercase tracking-wider text-xs bg-fuchsia-50 hover:bg-fuchsia-100/70 transition flex justify-between items-center text-left">
        <div class="flex items-center gap-2"><span>🌟</span> Wochenübersicht & Individuelle Anpassung</div>
        <span class="text-fuchsia-700 text-sm font-normal">{{ openPanels.spezialplaene ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.spezialplaene" class="p-5 border-t border-fuchsia-200 bg-white">
        <AdminSpecialPlaner />
      </div>
    </div>

    <div class="bg-white rounded-2xl shadow-sm border-2 border-red-300 overflow-hidden">
      <button type="button" @click.prevent="openPanels.praxisfuhrung = !openPanels.praxisfuhrung" class="w-full px-5 py-4 cursor-pointer font-black text-red-800 uppercase tracking-wider text-xs bg-red-50 hover:bg-red-100/70 transition flex justify-between items-center text-left">
        <div class="flex items-center gap-2"><span>🏛️</span> Praxisführung</div>
        <span class="text-red-700 text-sm font-normal">{{ openPanels.praxisfuhrung ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.praxisfuhrung" class="p-5 border-t border-red-200 space-y-6 bg-white">
        
        <AdminSettings />
        
        <div class="pt-5 border-t border-grau-100">
          <AdminEmployees />
        </div>

      </div>
    </div>

  </div>

  <div v-if="exportCodeModal.show" class="fixed inset-0 bg-[#18181b]/90 z-50 flex items-center justify-center p-4 animate-fade-in backdrop-blur-sm">
    <div class="bg-white rounded-3xl p-6 max-w-3xl w-full shadow-2xl border border-emerald-200 flex flex-col gap-4">
      <div class="flex justify-between items-start">
        <div>
          <h3 class="text-xl font-black text-emerald-900 mb-1">💾 Als neuen Standard speichern</h3>
          <p class="text-xs font-semibold text-grau-500 leading-snug">
            Da der Browser keine Systemdateien auf dem Server überschreiben darf, klicke unten auf <strong class="text-emerald-700">Code kopieren</strong> und ersetze den kompletten Inhalt der Datei <code class="bg-grau-100 px-1 py-0.5 rounded border border-grau-300 font-bold text-grau-800">src/rollenDefaults.js</code> damit.
          </p>
        </div>
        <button @click="exportCodeModal.show = false" class="text-grau-400 hover:bg-red-50 hover:text-red-600 w-8 h-8 flex items-center justify-center rounded-lg transition shrink-0">
          <span class="text-2xl mt-[-2px]">×</span>
        </button>
      </div>
      <textarea readonly :value="exportCodeModal.code" class="w-full h-80 text-[11px] font-mono p-4 bg-[#1e1e24] text-emerald-400 rounded-xl shadow-inner outline-none overflow-auto border-2 border-transparent focus:border-emerald-500 transition selection:bg-emerald-900"></textarea>
      <div class="flex flex-col sm:flex-row gap-3 mt-2">
        <button @click="copyExportCode" class="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-black tracking-wider py-3 rounded-xl shadow transition text-sm">
          📋 Code kopieren
        </button>
        <button @click="exportCodeModal.show = false" class="sm:w-1/3 bg-grau-100 hover:bg-grau-200 text-grau-700 font-bold py-3 rounded-xl border border-grau-300 transition text-sm">
          Abbrechen
        </button>
      </div>
    </div>
  </div>

</template>