<script setup>
import { onMounted, unref } from 'vue';
import { useAblaufState } from './composables/useAblaufState';

import LoginScreen from './components/LoginScreen.vue';
import HeaderSection from './components/HeaderSection.vue';
import TeamRadar from './components/TeamRadar.vue';
import AdminPanel from './components/AdminPanel.vue';
import TaskChecklist from './components/TaskChecklist.vue';

const {
  state,
  isLoggedIn,
  activeMfa,
  isAdminActive,
  toasts,
  removeToast,
  confirmModal,
  noteModal,
  reportModalOpen,
  renameRoleModal,
  daysInCurrentMonth,
  currentMonthName,
  getDayName,
  getArchiveStats,
  getArchiveStatsColor,
  getEmployeeFullName,
  realMfas,
  printReport,
  saveTaskNote,
  deleteTaskNote,
  saveRenameRole,
  
  // QM Dashboard
  selectedReportMonth,
  monthlyKPIs,
  monthlyProblemTasks,
  monthlyTimeDrainers,
  monthlyNotes
} = useAblaufState();
</script>

<template>
  <LoginScreen v-if="!isLoggedIn" />

  <div v-else class="flex flex-col min-h-screen bg-grau-50 text-grau-800">
    <div class="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none print:hidden">
      <transition-group name="toast-fade">
        <div v-for="toast in toasts" :key="toast.id" class="pointer-events-auto bg-grau-900 border-l-4 border-gold-300 text-white p-4 rounded-xl shadow-xl flex justify-between items-center animate-fade-in">
          <span class="text-xs font-semibold">{{ toast.text }}</span>
          <button type="button" @click.prevent="removeToast(toast.id)" class="text-gold-300 hover:text-white ml-3 text-xs font-bold">✕</button>
        </div>
      </transition-group>
    </div>

    <HeaderSection class="print:hidden" />

    <main class="flex-grow max-w-[1600px] w-full mx-auto px-4 py-6 sm:px-6 lg:px-8 print:hidden" :class="isAdminActive ? 'flex flex-col gap-8' : 'grid grid-cols-1 lg:grid-cols-12 gap-6'">
      <template v-if="isAdminActive">
        <div class="flex flex-col gap-6">
           <TaskChecklist />
        </div>
        <AdminPanel />
      </template>
      <template v-else>
        <div class="lg:col-span-7 flex flex-col gap-6">
          <TaskChecklist />
        </div>
        <div class="lg:col-span-5 flex flex-col gap-6">
          <TeamRadar />
        </div>
      </template>
    </main>

    <!-- GLOBALE DIALOG POPUPS -->
    <div v-if="confirmModal.show" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-grau-900/60 backdrop-blur-xs animate-fade-in print:hidden">
      <div class="bg-white rounded-2xl border border-grau-200 shadow-xl max-w-sm w-full p-6">
        <div class="flex items-center gap-3 text-red-600 mb-3"><span class="text-2xl">⚠️</span><h3 class="text-lg font-bold">{{ confirmModal.title }}</h3></div>
        <p class="text-xs text-grau-500 mb-5 leading-relaxed">{{ confirmModal.text }}</p>
        <div class="flex justify-end gap-2">
          <button type="button" @click.prevent="confirmModal.show = false" class="px-4 py-2 text-xs font-bold text-grau-600 hover:bg-grau-50 border rounded-xl">Abbrechen</button>
          <button type="button" @click.prevent="confirmModal.onConfirm" class="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 rounded-xl">Ja, fortfahren</button>
        </div>
      </div>
    </div>

    <div v-if="noteModal.show" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-grau-900/60 backdrop-blur-xs animate-fade-in print:hidden">
      <div class="bg-white rounded-2xl border border-grau-200 shadow-xl max-w-sm w-full p-6">
        <div class="flex items-center gap-3 text-gold-600 mb-3"><span class="text-2xl">💬</span><h3 class="text-lg font-bold">Notiz eintragen</h3></div>
        <p class="text-[11px] text-grau-500 mb-4 bg-grau-50 p-2 rounded border border-grau-200 font-semibold">{{ noteModal.taskName }}</p>
        <textarea v-model="noteModal.value" rows="3" placeholder="Notieren..." class="w-full text-xs p-3 border rounded-xl outline-none focus:ring-2 focus:ring-gold-500 mb-5 resize-none font-medium"></textarea>
        <div class="flex justify-between gap-2">
          <button type="button" @click.prevent="deleteTaskNote" class="px-3 py-2 text-[10px] font-bold text-red-600 hover:bg-red-50 border border-transparent rounded-xl">Löschen</button>
          <div class="flex gap-2 justify-end flex-grow">
            <button type="button" @click.prevent="noteModal.show = false" class="px-4 py-2 text-xs font-bold text-grau-600 hover:bg-grau-50 border rounded-xl">Abbrechen</button>
            <button type="button" @click.prevent="saveTaskNote" class="px-4 py-2 text-xs font-bold text-white bg-gold-500 hover:bg-gold-600 rounded-xl">Speichern</button>
          </div>
        </div>
      </div>
    </div>

    <div v-if="renameRoleModal.show" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-grau-900/60 backdrop-blur-xs animate-fade-in print:hidden">
      <div class="bg-white rounded-2xl border border-grau-200 shadow-xl max-w-sm w-full p-6">
        <div class="flex items-center gap-3 text-amber-800 mb-3"><span class="text-2xl">✏️</span><h3 class="text-lg font-bold">Rolle umbenennen</h3></div>
        <input type="text" v-model="renameRoleModal.value" class="w-full text-xs px-3 py-2.5 bg-grau-50 border rounded-xl outline-none focus:ring-2 focus:ring-amber-500 mb-5 font-bold">
        <div class="flex justify-end gap-2">
          <button type="button" @click.prevent="renameRoleModal.show = false" class="px-4 py-2 text-xs font-bold text-grau-600 hover:bg-grau-50 border rounded-xl">Abbrechen</button>
          <button type="button" @click.prevent="saveRenameRole" class="px-4 py-2 text-xs font-bold text-white bg-amber-700 hover:bg-amber-800 rounded-xl">Speichern</button>
        </div>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- QM-DASHBOARD / REPORT MODAL (DRUCKBAR)                    -->
    <!-- ========================================================= -->
    <div v-if="reportModalOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-grau-900/80 backdrop-blur-sm animate-fade-in print:relative print:inset-auto print:bg-white print:p-0 print:block">
      
      <div class="bg-white rounded-3xl border border-grau-200 shadow-2xl w-full max-w-7xl max-h-[95vh] flex flex-col overflow-hidden print:shadow-none print:border-none print:max-h-none print:rounded-none">
        
        <!-- Header -->
        <div class="p-6 border-b flex justify-between items-center bg-grau-50 print:bg-white print:border-b-2 print:border-grau-900 print:pb-4 print:px-0">
          <div class="flex items-center gap-4">
            <div class="bg-blue-600 text-white p-3 rounded-2xl print:bg-white print:text-blue-700 print:p-0 print:border-none">
              <span class="text-3xl leading-none block">📊</span>
            </div>
            <div>
              <h3 class="text-2xl font-black text-grau-900 tracking-tight">Qualitätsmanagement-Report</h3>
              <div class="flex items-center gap-3 mt-2">
                <input type="month" v-model="selectedReportMonth" class="text-sm font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1 cursor-pointer outline-none focus:ring-2 focus:ring-blue-500 print:hidden transition shadow-sm" title="Auswertungsmonat wählen">
                <span class="text-sm text-grau-500 font-bold uppercase tracking-wider hidden print:inline">{{ currentMonthName }}</span>
                <span class="text-sm text-grau-500 font-bold uppercase tracking-wider">| {{ state.practiceName }}</span>
              </div>
            </div>
          </div>
          <div class="flex gap-3 print:hidden">
            <button type="button" @click.prevent="reportModalOpen = false" class="px-5 py-2.5 text-sm font-bold text-grau-600 hover:bg-grau-200 bg-grau-100 border border-grau-200 rounded-xl transition">Schließen</button>
            <button type="button" @click.prevent="printReport" class="px-5 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md rounded-xl flex items-center gap-2 transition">🖨️ PDF-Export</button>
          </div>
        </div>

        <!-- Dashboard Content -->
        <div class="p-6 sm:p-8 overflow-y-auto flex-grow bg-grau-50/50 print:p-0 print:bg-white space-y-8" id="reportModalPrintable">
          
          <!-- KPI Row (3 Spalten) -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-6 print:grid-cols-3">
            
            <!-- KPI 1: Gesamt-Score -->
            <div class="bg-white rounded-2xl p-6 border border-grau-200 shadow-sm flex flex-col print:border-grau-300">
              <span class="text-xs font-black text-grau-400 uppercase tracking-widest mb-4">Praxis-Performance</span>
              <div class="flex items-end gap-3 mb-2">
                <span class="text-5xl font-black" :class="(monthlyKPIs?.percent || 0) >= 90 ? 'text-emerald-500' : 'text-amber-500'">{{ monthlyKPIs?.percent || 0 }}%</span>
              </div>
              <p class="text-sm font-semibold text-grau-600 mt-auto">{{ monthlyKPIs?.done || 0 }} von {{ monthlyKPIs?.total || 0 }} Praxis-Aufgaben wurden diesen Monat erfolgreich abgeschlossen.</p>
            </div>

            <!-- KPI 2: Liegenbleiber (Problem Tasks) -->
            <div class="bg-white rounded-2xl p-6 border border-red-200 shadow-sm print:border-grau-300">
              <div class="flex items-center gap-2 mb-4">
                <span class="text-red-500">❌</span>
                <span class="text-xs font-black text-red-800 uppercase tracking-widest">Häufigste Ausfälle</span>
              </div>
              <div v-if="monthlyProblemTasks?.length > 0" class="space-y-3">
                <div v-for="task in monthlyProblemTasks" :key="task.name" class="flex justify-between items-start gap-2 border-b border-grau-100 pb-2 last:border-0 last:pb-0">
                  <span class="text-xs font-semibold text-grau-800">{{ task.name }}</span>
                  <span class="text-xs font-black text-red-600 bg-red-50 px-2 py-0.5 rounded">{{ task.count }}x</span>
                </div>
              </div>
              <div v-else class="text-sm text-grau-400 font-medium italic mt-4">Keine unfertigen Aufgaben im Archiv! 🎉</div>
            </div>

            <!-- KPI 3: Zeitfresser -->
            <div class="bg-white rounded-2xl p-6 border border-amber-200 shadow-sm print:border-grau-300">
               <div class="flex items-center gap-2 mb-4">
                <span class="text-amber-500">⏱️</span>
                <span class="text-xs font-black text-amber-800 uppercase tracking-widest">Größte Zeitfresser</span>
              </div>
              <div v-if="monthlyTimeDrainers?.length > 0" class="space-y-3">
                <div v-for="phase in monthlyTimeDrainers" :key="phase.name" class="flex justify-between items-start gap-2 border-b border-grau-100 pb-2 last:border-0 last:pb-0">
                  <span class="text-xs font-semibold text-grau-800">{{ phase.name }}</span>
                  <span class="text-xs font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded">+{{ phase.avgOvertime }} Min</span>
                </div>
              </div>
              <div v-else class="text-sm text-grau-400 font-medium italic mt-4">Perfektes Zeitmanagement! 🚀</div>
            </div>

          </div>

          <!-- Unterer Bereich: Notizen & Protokoll -->
          <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 print:block print:space-y-8">
            
            <!-- Notizen (7 Spalten) -->
            <div class="lg:col-span-7 print:break-inside-avoid">
               <div class="flex items-center gap-2 mb-4">
                <span class="text-lg">💬</span>
                <h4 class="text-sm font-black text-grau-800 uppercase tracking-widest">Notizen & Vorkommnisse</h4>
              </div>
              <div class="bg-white rounded-2xl border border-grau-200 overflow-hidden shadow-sm print:border-grau-300">
                <div v-if="monthlyNotes?.length > 0" class="max-h-[400px] overflow-y-auto print:max-h-none print:overflow-visible divide-y divide-grau-100">
                  <div v-for="(note, idx) in monthlyNotes" :key="idx" class="p-4 hover:bg-grau-50 transition">
                    <div class="flex items-center gap-2 mb-2">
                      <span class="text-[10px] font-mono font-black text-grau-500 bg-grau-100 px-2 py-0.5 rounded">{{ note.date }}</span>
                      <span class="text-[10px] font-black text-blue-800 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded">{{ note.mfa }}</span>
                      <span class="text-[10px] font-semibold text-grau-500 truncate">Betrifft: {{ note.task }}</span>
                    </div>
                    <p class="text-sm text-grau-800 font-medium leading-relaxed">"{{ note.text }}"</p>
                  </div>
                </div>
                <div v-else class="p-8 text-center text-sm font-medium text-grau-400">Keine Notizen in diesem Monat hinterlegt.</div>
              </div>
            </div>

            <!-- Tagesprotokoll (5 Spalten) -->
            <div class="lg:col-span-5 print:break-before-page">
              <div class="flex items-center gap-2 mb-4">
                <span class="text-lg">📅</span>
                <h4 class="text-sm font-black text-grau-800 uppercase tracking-widest">Tagesprotokoll</h4>
              </div>
              <div class="bg-white rounded-2xl border border-grau-200 overflow-hidden shadow-sm print:border-grau-300">
                 <div class="overflow-x-auto">
                    <table class="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr class="bg-grau-100 border-b border-grau-200 print:bg-grau-50">
                          <th class="p-3 font-black text-grau-800">Datum</th>
                          <th v-for="mfa in realMfas" :key="mfa" class="p-3 font-black text-grau-800 border-l text-center">{{ mfa }}</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr v-for="dayNum in daysInCurrentMonth" :key="dayNum" class="border-b border-grau-100 last:border-0 hover:bg-blue-50/30 transition-colors">
                          <td class="p-3 font-mono font-bold text-grau-700 whitespace-nowrap">
                            {{ String(dayNum).padStart(2,'0') }}.{{ selectedReportMonth.split('-')[1] }}
                            <span class="text-[9px] ml-1 opacity-60 uppercase">{{ getDayName(dayNum) }}</span>
                          </td>
                          <td v-for="mfa in realMfas" :key="mfa" class="p-3 border-l text-center align-middle">
                            <div v-if="getArchiveStats(dayNum, mfa)" class="font-bold text-xs" :class="getArchiveStatsColor(dayNum, mfa)">
                              {{ Math.round((getArchiveStats(dayNum, mfa).done / getArchiveStats(dayNum, mfa).total) * 100) }}%
                            </div>
                            <span v-else class="text-grau-300 italic text-[10px]">-</span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                 </div>
              </div>
            </div>

          </div>

        </div>
      </div>
    </div>

  </div>
</template>

<style>
/* CSS für das Ausblenden beim Drucken */
@media print {
  body * {
    visibility: hidden;
  }
  #reportModalPrintable, #reportModalPrintable * {
    visibility: visible;
  }
  #reportModalPrintable {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
  }
  
  /* Erzwingt das Drucken der Hintergrundfarben (Tailwind-Farben) */
  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}
</style>