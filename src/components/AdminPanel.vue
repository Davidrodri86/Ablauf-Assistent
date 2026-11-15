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

// Alle 5 Bereiche starten beim Öffnen der Verwaltung sauber eingeklappt
const openPanels = reactive({
  auswertung: false,
  dienstplanung: false,
  arbeitsablaeufe: false,
  spezialplaene: false,
  praxisfuhrung: false
});

const {
  openReport,
  monthlyKPIs,
  realMfas,
  customizableSchedules,
  extraTaskRules
} = useAblaufState();

onMounted(() => {
  localStorage.removeItem('praxis_admin_panels');
});
</script>

<template>
  <div class="space-y-4 relative w-full max-w-7xl mx-auto animate-fade-in pb-16">

    <!-- 1. AUSWERTUNG & QM-REPORT -->
    <div class="bg-white rounded-3xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition-all duration-300 relative">
      <div class="absolute left-0 top-0 bottom-0 w-2 bg-sky-400"></div>
      <button
        type="button"
        @click.prevent="openPanels.auswertung = !openPanels.auswertung"
        class="w-full pl-7 pr-6 py-5 cursor-pointer group flex justify-between items-center gap-4 text-left bg-white hover:bg-slate-50/70 transition-colors"
      >
        <div class="flex items-center gap-4 min-w-0">
          <div class="w-12 h-12 rounded-2xl bg-sky-50 text-sky-600 border border-sky-100 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300 shrink-0">
            📊
          </div>
          <div class="min-w-0">
            <span class="block font-black text-slate-800 text-base sm:text-lg tracking-tight leading-snug">Auswertung & QM-Report</span>
            <span class="block text-xs font-semibold text-slate-500 mt-0.5">Analysen und PDF-Exporte</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span class="hidden sm:inline-flex px-3 py-1 rounded-lg bg-sky-50 text-sky-800 text-[11px] font-black tracking-wide border border-sky-200">
            Monatsquote {{ monthlyKPIs?.percent || 0 }}%
          </span>
          <span class="text-slate-400 text-sm font-bold transition-transform duration-300 w-6 text-center" :class="{ 'rotate-180': openPanels.auswertung }">▼</span>
        </div>
      </button>

      <div v-show="openPanels.auswertung" class="p-6 pl-8 border-t border-slate-100 bg-slate-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h4 class="text-sm font-black text-slate-800">Qualitätsmanagement-Auswertung & Archiv</h4>
          <p class="text-xs font-semibold text-slate-500 mt-0.5">Monatsquoten, Engpässe und Tagesprotokolle als PDF drucken oder als CSV exportieren.</p>
        </div>
        <button
          type="button"
          @click.prevent="openReport"
          class="w-full sm:w-auto bg-sky-600 hover:bg-sky-700 text-white text-sm font-black tracking-wide py-3 px-6 rounded-xl shadow-md hover:shadow-lg transition-all transform hover:-translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer shrink-0"
        >
          <span>📈</span> <span>QM-Dashboard & PDF-Export öffnen</span>
        </button>
      </div>
    </div>

    <!-- 2. DIENSTPLANUNG -->
    <div class="bg-white rounded-3xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition-all duration-300 relative">
      <div class="absolute left-0 top-0 bottom-0 w-2 bg-emerald-500"></div>
      <button
        type="button"
        @click.prevent="openPanels.dienstplanung = !openPanels.dienstplanung"
        class="w-full pl-7 pr-6 py-5 cursor-pointer group flex justify-between items-center gap-4 text-left bg-white hover:bg-slate-50/70 transition-colors"
      >
        <div class="flex items-center gap-4 min-w-0">
          <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300 shrink-0">
            📅
          </div>
          <div class="min-w-0">
            <span class="block font-black text-slate-800 text-base sm:text-lg tracking-tight leading-snug">Dienstplanung</span>
            <span class="block text-xs font-semibold text-slate-500 mt-0.5">Wer arbeitet wann und wo?</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span class="hidden sm:inline-flex px-3 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-black tracking-wide border border-emerald-200">
            {{ realMfas?.length || 0 }} MFAs aktiv
          </span>
          <span class="text-slate-400 text-sm font-bold transition-transform duration-300 w-6 text-center" :class="{ 'rotate-180': openPanels.dienstplanung }">▼</span>
        </div>
      </button>

      <div v-show="openPanels.dienstplanung" class="p-6 pl-8 border-t border-slate-100 bg-slate-50/40">
        <AdminSchedule />
      </div>
    </div>

    <!-- 3. DIENSTROLLEN (STANDARDABLÄUFE) -->
    <div class="bg-white rounded-3xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition-all duration-300 relative">
      <div class="absolute left-0 top-0 bottom-0 w-2 bg-teal-500"></div>
      <button
        type="button"
        @click.prevent="openPanels.arbeitsablaeufe = !openPanels.arbeitsablaeufe"
        class="w-full pl-7 pr-6 py-5 cursor-pointer group flex justify-between items-center gap-4 text-left bg-white hover:bg-slate-50/70 transition-colors"
      >
        <div class="flex items-center gap-4 min-w-0">
          <div class="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300 shrink-0">
            📋
          </div>
          <div class="min-w-0">
            <span class="block font-black text-slate-800 text-base sm:text-lg tracking-tight leading-snug">Dienstrollen (Standardabläufe)</span>
            <span class="block text-xs font-semibold text-slate-500 mt-0.5">Feste Aufgaben pro Bereich konfigurieren</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span class="hidden sm:inline-flex px-3 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-black tracking-wide border border-slate-200">
            {{ Object.keys(customizableSchedules || {}).length }} Rollen
          </span>
          <span class="text-slate-400 text-sm font-bold transition-transform duration-300 w-6 text-center" :class="{ 'rotate-180': openPanels.arbeitsablaeufe }">▼</span>
        </div>
      </button>

      <div v-show="openPanels.arbeitsablaeufe" class="p-6 pl-8 border-t border-slate-100 bg-slate-50/40">
        <AdminWorkflow />
      </div>
    </div>

    <!-- 4. INDIVIDUELLE ANPASSUNG -->
    <div class="bg-white rounded-3xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition-all duration-300 relative">
      <div class="absolute left-0 top-0 bottom-0 w-2 bg-fuchsia-500"></div>
      <button
        type="button"
        @click.prevent="openPanels.spezialplaene = !openPanels.spezialplaene"
        class="w-full pl-7 pr-6 py-5 cursor-pointer group flex justify-between items-center gap-4 text-left bg-white hover:bg-slate-50/70 transition-colors"
      >
        <div class="flex items-center gap-4 min-w-0">
          <div class="w-12 h-12 rounded-2xl bg-fuchsia-50 text-fuchsia-600 border border-fuchsia-100 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300 shrink-0">
            ✨
          </div>
          <div class="min-w-0">
            <span class="block font-black text-slate-800 text-base sm:text-lg tracking-tight leading-snug">Individuelle Anpassung</span>
            <span class="block text-xs font-semibold text-fuchsia-600 mt-0.5">Extra-Aufgaben und Ausnahmen</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span class="hidden sm:inline-flex px-3 py-1 rounded-lg bg-fuchsia-50 text-fuchsia-800 text-[11px] font-black tracking-wide border border-fuchsia-200">
            {{ extraTaskRules?.length || 0 }} Regeln aktiv
          </span>
          <span class="text-slate-400 text-sm font-bold transition-transform duration-300 w-6 text-center" :class="{ 'rotate-180': openPanels.spezialplaene }">▼</span>
        </div>
      </button>

      <div v-show="openPanels.spezialplaene" class="p-6 pl-8 border-t border-slate-100 bg-slate-50/40">
        <AdminSpecialPlaner />
      </div>
    </div>

    <!-- 5. PRAXISFÜHRUNG -->
    <div class="bg-white rounded-3xl shadow-sm hover:shadow-md border border-slate-200 overflow-hidden transition-all duration-300 relative">
      <div class="absolute left-0 top-0 bottom-0 w-2 bg-amber-400"></div>
      <button
        type="button"
        @click.prevent="openPanels.praxisfuhrung = !openPanels.praxisfuhrung"
        class="w-full pl-7 pr-6 py-5 cursor-pointer group flex justify-between items-center gap-4 text-left bg-white hover:bg-slate-50/70 transition-colors"
      >
        <div class="flex items-center gap-4 min-w-0">
          <div class="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform duration-300 shrink-0">
            🏥
          </div>
          <div class="min-w-0">
            <span class="block font-black text-slate-800 text-base sm:text-lg tracking-tight leading-snug">Praxisführung</span>
            <span class="block text-xs font-semibold text-slate-500 mt-0.5">Mitarbeiterverwaltung, Räume & Urlaube</span>
          </div>
        </div>

        <div class="flex items-center gap-3 shrink-0">
          <span class="hidden sm:inline-flex px-3 py-1 rounded-lg bg-amber-50 text-amber-800 text-[11px] font-black tracking-wide border border-amber-200">
            Team & Räume
          </span>
          <span class="text-slate-400 text-sm font-bold transition-transform duration-300 w-6 text-center" :class="{ 'rotate-180': openPanels.praxisfuhrung }">▼</span>
        </div>
      </button>

      <div v-show="openPanels.praxisfuhrung" class="p-6 pl-8 border-t border-slate-100 bg-slate-50/40 space-y-8">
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