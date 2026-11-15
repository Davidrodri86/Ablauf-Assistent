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

const openPanels = reactive({
  auswertung: false,
  dienstplanung: false,
  arbeitsablaeufe: false,
  spezialplaene: false,
  praxisfuhrung: false
});

const { openReport, monthlyKPIs, realMfas, customizableSchedules, extraTaskRules } = useAblaufState();

onMounted(() => {
  localStorage.removeItem('praxis_admin_panels');
});

const closeAll = () => {
  openPanels.auswertung = false;
  openPanels.dienstplanung = false;
  openPanels.arbeitsablaeufe = false;
  openPanels.spezialplaene = false;
  openPanels.praxisfuhrung = false;
};
</script>

<template>
  <div class="w-full animate-fade-in pb-16">
    
    <!-- KOMBINE-KOPFLEISTE -->
    <div class="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
      <div>
        <h2 class="text-3xl font-black text-slate-800 tracking-tight leading-none">Praxis-Verwaltung</h2>
        <p class="text-sm font-medium text-slate-500 mt-2">Zentrale Steuerung aller Abläufe, Dienstpläne und Einstellungen.</p>
      </div>
    </div>

    <!-- ANSICHT 1: DAS BENTO-KACHELRASTER (Sichtbar, wenn alles zu ist) -->
    <div v-if="!Object.values(openPanels).includes(true)" class="space-y-6 animate-fade-in">
      
      <!-- OBERE REIHE (3 Kacheln) -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        <!-- Kachel 1: Auswertung & QM-Report -->
        <button
          type="button"
          @click.prevent="openPanels.auswertung = true"
          class="bg-white rounded-3xl p-6 text-left border border-slate-200 shadow-sm hover:shadow-md hover:border-sky-300 transition-all duration-300 relative overflow-hidden group cursor-pointer flex flex-col justify-between h-48"
        >
          <div class="absolute left-0 top-0 bottom-0 w-2 bg-sky-400"></div>
          <div class="flex justify-between items-start w-full pl-3">
            <div class="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
              📊
            </div>
            <span class="px-3 py-1 rounded-lg bg-sky-50 text-sky-800 text-[11px] font-black tracking-wide border border-sky-200 shadow-2xs">
              Monatsquote {{ monthlyKPIs?.percent || 0 }}%
            </span>
          </div>
          <div class="pl-3">
            <h3 class="text-lg font-black text-slate-800 leading-tight">Auswertung & QM-Report</h3>
            <p class="text-xs font-semibold text-slate-500 mt-1">Analysen und PDF-Exporte</p>
          </div>
        </button>

        <!-- Kachel 2: Dienstplanung -->
        <button
          type="button"
          @click.prevent="openPanels.dienstplanung = true"
          class="bg-white rounded-3xl p-6 text-left border border-slate-200 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all duration-300 relative overflow-hidden group cursor-pointer flex flex-col justify-between h-48"
        >
          <div class="absolute left-0 top-0 bottom-0 w-2 bg-emerald-400"></div>
          <div class="flex justify-between items-start w-full pl-3">
            <div class="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
              📅
            </div>
            <span class="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-black tracking-wide border border-emerald-200 shadow-2xs">
              {{ realMfas?.length || 0 }} MFAs aktiv
            </span>
          </div>
          <div class="pl-3">
            <h3 class="text-lg font-black text-slate-800 leading-tight">Dienstplanung</h3>
            <p class="text-xs font-semibold text-slate-500 mt-1">Wer arbeitet wann und wo?</p>
          </div>
        </button>

        <!-- Kachel 3: Dienstrollen -->
        <button
          type="button"
          @click.prevent="openPanels.arbeitsablaeufe = true"
          class="bg-white rounded-3xl p-6 text-left border border-slate-200 shadow-sm hover:shadow-md hover:border-teal-300 transition-all duration-300 relative overflow-hidden group cursor-pointer flex flex-col justify-between h-48"
        >
          <div class="absolute left-0 top-0 bottom-0 w-2 bg-teal-400"></div>
          <div class="flex justify-between items-start w-full pl-3">
            <div class="w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
              📋
            </div>
            <span class="px-3 py-1 rounded-lg bg-slate-50 text-slate-700 text-[11px] font-black tracking-wide border border-slate-200 shadow-2xs">
              {{ Object.keys(customizableSchedules || {}).length }} Rollen
            </span>
          </div>
          <div class="pl-3">
            <h3 class="text-lg font-black text-slate-800 leading-tight">Dienstrollen (Standardabläufe)</h3>
            <p class="text-xs font-semibold text-slate-500 mt-1">Feste Aufgaben pro Bereich konfigurieren</p>
          </div>
        </button>

      </div>

      <!-- UNTERE REIHE (2 Kacheln) -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        <!-- Kachel 4: Individuelle Anpassung -->
        <button
          type="button"
          @click.prevent="openPanels.spezialplaene = true"
          class="bg-white rounded-3xl p-6 text-left border border-slate-200 shadow-sm hover:shadow-md hover:border-fuchsia-300 transition-all duration-300 relative overflow-hidden group cursor-pointer flex flex-col justify-between h-48"
        >
          <div class="absolute left-0 top-0 bottom-0 w-2 bg-fuchsia-400"></div>
          <div class="flex justify-between items-start w-full pl-3">
            <div class="w-12 h-12 rounded-2xl bg-fuchsia-50 text-fuchsia-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
              ✨
            </div>
            <span class="px-3 py-1 rounded-lg bg-fuchsia-50 text-fuchsia-800 text-[11px] font-black tracking-wide border border-fuchsia-200 shadow-2xs">
              {{ extraTaskRules?.length || 0 }} Regeln aktiv
            </span>
          </div>
          <div class="pl-3">
            <h3 class="text-lg font-black text-slate-800 leading-tight">Individuelle Anpassung</h3>
            <p class="text-xs font-semibold text-slate-500 mt-1">Extra-Aufgaben und Ausnahmen</p>
          </div>
        </button>

        <!-- Kachel 5: Praxisführung -->
        <button
          type="button"
          @click.prevent="openPanels.praxisfuhrung = true"
          class="bg-white rounded-3xl p-6 text-left border border-slate-200 shadow-sm hover:shadow-md hover:border-amber-300 transition-all duration-300 relative overflow-hidden group cursor-pointer flex flex-col justify-between h-48"
        >
          <div class="absolute left-0 top-0 bottom-0 w-2 bg-amber-400"></div>
          <div class="flex justify-between items-start w-full pl-3">
            <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300">
              🏥
            </div>
            <span class="px-3 py-1 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-black tracking-wide border border-amber-200 shadow-2xs">
              Team & Räume
            </span>
          </div>
          <div class="pl-3">
            <h3 class="text-lg font-black text-slate-800 leading-tight">Praxisführung</h3>
            <p class="text-xs font-semibold text-slate-500 mt-1">Mitarbeiterverwaltung, Räume & Urlaube</p>
          </div>
        </button>

      </div>
    </div>


    <!-- ANSICHT 2: GEÖFFNETE KACHEL (Breiter Arbeitsbereich) -->
    <div v-if="Object.values(openPanels).includes(true)" class="bg-white rounded-3xl shadow-md border border-slate-200 overflow-hidden animate-fade-in relative min-h-[500px]">
      
      <!-- Zurück-Button & Header der geöffneten Kachel -->
      <div class="border-b border-slate-200 bg-slate-50 p-4 sm:px-6 flex items-center gap-4">
        <button
          type="button"
          @click.prevent="closeAll"
          class="w-10 h-10 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-sky-600 hover:border-sky-300 flex items-center justify-center shadow-sm transition-colors cursor-pointer shrink-0"
          title="Zurück zur Übersicht"
        >
          <span class="text-lg font-black leading-none mt-[-2px]">←</span>
        </button>
        <div>
          <h3 class="text-lg font-black text-slate-800 tracking-tight leading-none">
            <span v-if="openPanels.auswertung">Auswertung & QM-Report</span>
            <span v-if="openPanels.dienstplanung">Dienstplanung</span>
            <span v-if="openPanels.arbeitsablaeufe">Dienstrollen (Standardabläufe)</span>
            <span v-if="openPanels.spezialplaene">Individuelle Anpassung</span>
            <span v-if="openPanels.praxisfuhrung">Praxisführung</span>
          </h3>
        </div>
      </div>

      <!-- Der eigentliche Inhalt -->
      <div class="p-6">
        <div v-if="openPanels.auswertung" class="flex flex-col items-center justify-center py-10 space-y-6">
          <div class="text-center space-y-2">
            <div class="text-6xl drop-shadow-sm">📊</div>
            <h4 class="text-xl font-black text-slate-800">QM-Report Zentrale</h4>
            <p class="text-sm font-semibold text-slate-500 max-w-md mx-auto">Exportieren Sie hier die monatlichen Nachweise für das Qualitätsmanagement.</p>
          </div>
          <button
            type="button"
            @click.prevent="openReport"
            class="bg-blue-600 hover:bg-blue-700 text-white text-sm font-black tracking-wide py-3.5 px-8 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>📈</span> QM-Dashboard & PDF-Export öffnen
          </button>
        </div>

        <AdminSchedule v-if="openPanels.dienstplanung" />
        <AdminWorkflow v-if="openPanels.arbeitsablaeufe" />
        <AdminSpecialPlaner v-if="openPanels.spezialplaene" />
        
        <div v-if="openPanels.praxisfuhrung" class="space-y-12">
          <AdminSettings />
          <div class="pt-8 border-t border-slate-200">
            <AdminEmployees />
          </div>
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