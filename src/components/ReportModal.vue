<!-- ============================================================ -->
<!-- DATEI: src/components/ReportModal.vue                       -->
<!-- ============================================================ -->

<script setup>
import { computed } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  reportModalOpen,
  reportViewMode,
  selectedReportYear,
  selectedReportMonth,
  selectedReportQuarter,
  selectedCustomStart,
  selectedCustomEnd,
  selectedReportDate,
  selectedReportMfa,
  availableArchiveMonths,
  currentReportDateRange,
  realMfas,
  periodKPIs,
  dailyReportKPIs,
  weekdayPerformance,
  reportProblemTasks,
  reportTimeDrainers,
  reportDailyDetailedTasks,
  currentMonthName,
  daysInCurrentMonth,
  getArchiveStats,
  getArchiveStatsColor,
  getDayName,
  getEmployeeFullName,
  printReport,
  exportCSV
} = useAblaufState();

const closeReport = () => {
  reportModalOpen.value = false;
};

// Formatiert Datumsstrings (YYYY-MM-DD -> DD.MM.YYYY)
const formatDateDisplay = (dateStr) => {
  if (!dateStr || !dateStr.includes('-')) return dateStr || '';
  return dateStr.split('-').reverse().join('.');
};

// Berechnet Monatsnamen für das Dropdown
const formatMonthOption = (mStr) => {
  if (!mStr || !mStr.includes('-')) return mStr;
  const [year, month] = mStr.split('-');
  const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
  return date.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
};

// Ermittelt dynamisch die Titelbezeichnung des Auswertungszeitraums
const displayPeriodTitle = computed(() => {
  if (reportViewMode.value === 'month') return currentMonthName.value;
  if (reportViewMode.value === 'quarter') return `${selectedReportQuarter.value} ${selectedReportYear.value} (${formatDateDisplay(currentReportDateRange.value.start)} - ${formatDateDisplay(currentReportDateRange.value.end)})`;
  if (reportViewMode.value === 'custom') return `${formatDateDisplay(selectedCustomStart.value)} bis ${formatDateDisplay(selectedCustomEnd.value)}`;
  if (reportViewMode.value === 'day') return formatDateDisplay(selectedReportDate.value);
  return 'Zeitraum';
});

// Schnellwahltasten für das Tagesdetail
const setDayPreset = (type) => {
  const now = new Date();
  if (type === 'today') {
    selectedReportDate.value = now.toISOString().slice(0, 10);
  } else if (type === 'yesterday') {
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    selectedReportDate.value = yest.toISOString().slice(0, 10);
  } else if (type === 'latest') {
    const dates = Object.keys(state.dailyArchive || {}).sort().reverse();
    if (dates.length > 0) selectedReportDate.value = dates[0];
  }
};
</script>

<template>
  <div
    v-if="reportModalOpen"
    class="fixed inset-0 z-50 overflow-y-auto bg-slate-900/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 print:p-0 print:bg-white print:static select-none"
  >
    <div class="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden print:max-h-none print:shadow-none print:border-none print:rounded-none">
      
      <!-- ========================================================= -->
      <!-- KOPFZEILE: TITEL, STEUERUNG & BUTTONS                     -->
      <!-- ========================================================= -->
      <div class="bg-slate-900 text-white p-6 sm:p-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0 print:bg-white print:text-slate-900 print:border-b-2 print:border-slate-800 print:p-4">
        <div>
          <div class="flex items-center gap-3">
            <span class="text-3xl print:hidden">📊</span>
            <div>
              <h2 class="text-2xl font-black tracking-tight leading-none text-white print:text-slate-900">
                Qualitätsmanagement & Auswertung
              </h2>
              <p class="text-xs font-semibold text-slate-400 mt-1 print:text-slate-600">
                Praxis Rodriguez | Auswertungszeitraum: 
                <strong class="text-sky-400 print:text-slate-900">
                  {{ displayPeriodTitle }}
                </strong>
              </p>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 flex-wrap print:hidden">
          <button
            type="button"
            @click="exportCSV"
            class="bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold px-4 py-2.5 rounded-xl border border-slate-700 shadow-sm transition flex items-center gap-1.5 cursor-pointer"
            title="Monats- oder Quartalsbericht als CSV exportieren"
          >
            <span>📥</span> CSV-Export
          </button>
          
          <button
            type="button"
            @click="printReport"
            class="bg-sky-600 hover:bg-sky-500 text-white text-xs font-black px-4 py-2.5 rounded-xl shadow-md transition flex items-center gap-1.5 cursor-pointer"
            title="Drucken oder als PDF speichern"
          >
            <span>🖨️</span> PDF drucken
          </button>

          <button
            type="button"
            @click="closeReport"
            class="w-9 h-9 rounded-xl bg-slate-800 hover:bg-rose-600 text-white flex items-center justify-center font-bold text-sm transition cursor-pointer ml-1"
            title="Schließen"
          >
            ✕
          </button>
        </div>
      </div>

      <!-- ========================================================= -->
      <!-- FILTER-LEISTE: ALLE ZEITRÄUME LÜCKENLOS WÄHLBAR          -->
      <!-- ========================================================= -->
      <div class="bg-slate-50 border-b border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-4 shrink-0 print:hidden">
        
        <!-- MODUS-TABS -->
        <div class="flex bg-slate-200/80 p-1 rounded-xl flex-wrap gap-1">
          <button
            type="button"
            @click="reportViewMode = 'month'"
            :class="reportViewMode === 'month' ? 'bg-white text-slate-800 shadow-xs font-black' : 'text-slate-600 font-bold hover:text-slate-900'"
            class="px-3.5 py-1.5 rounded-lg text-xs transition cursor-pointer"
          >
            📅 Monat
          </button>
          <button
            type="button"
            @click="reportViewMode = 'quarter'"
            :class="reportViewMode === 'quarter' ? 'bg-white text-slate-800 shadow-xs font-black' : 'text-slate-600 font-bold hover:text-slate-900'"
            class="px-3.5 py-1.5 rounded-lg text-xs transition cursor-pointer"
          >
            🏢 Quartal
          </button>
          <button
            type="button"
            @click="reportViewMode = 'custom'"
            :class="reportViewMode === 'custom' ? 'bg-white text-slate-800 shadow-xs font-black' : 'text-slate-600 font-bold hover:text-slate-900'"
            class="px-3.5 py-1.5 rounded-lg text-xs transition cursor-pointer"
          >
            🗓️ Frei (Von-Bis)
          </button>
          <button
            type="button"
            @click="reportViewMode = 'day'"
            :class="reportViewMode === 'day' ? 'bg-white text-slate-800 shadow-xs font-black' : 'text-slate-600 font-bold hover:text-slate-900'"
            class="px-3.5 py-1.5 rounded-lg text-xs transition cursor-pointer"
          >
            🔍 Tagesdetail
          </button>
        </div>

        <!-- DYNAMISCHE STEUERUNG JE NACH MODUS -->
        <div class="flex flex-wrap items-center gap-3">
          
          <!-- 1. MONATSAUSWAHL (LÜCKENLOS JANUAR BIS DEZEMBER) -->
          <div v-if="reportViewMode === 'month'" class="flex items-center gap-2">
            <label class="text-[10px] font-black uppercase text-slate-400">Monat:</label>
            <select
              v-model="selectedReportMonth"
              class="text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-sky-500 shadow-xs cursor-pointer"
            >
              <option v-for="mStr in availableArchiveMonths" :key="mStr" :value="mStr">
                {{ formatMonthOption(mStr) }}
              </option>
            </select>
          </div>

          <!-- 2. QUARTALSAUSWAHL (Q1 BIS Q4) -->
          <div v-if="reportViewMode === 'quarter'" class="flex items-center gap-2">
            <label class="text-[10px] font-black uppercase text-slate-400">Quartal:</label>
            <select
              v-model="selectedReportQuarter"
              class="text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-sky-500 shadow-xs cursor-pointer"
            >
              <option value="Q1">Q1 (Januar – März)</option>
              <option value="Q2">Q2 (April – Juni)</option>
              <option value="Q3">Q3 (Juli – September)</option>
              <option value="Q4">Q4 (Oktober – Dezember)</option>
            </select>
            <select
              v-model="selectedReportYear"
              class="text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-sky-500 shadow-xs cursor-pointer font-mono"
            >
              <option :value="2026">2026</option>
              <option :value="2025">2025</option>
            </select>
          </div>

          <!-- 3. FREIE DATUMSSPANNE (VON - BIS) -->
          <div v-if="reportViewMode === 'custom'" class="flex items-center gap-2">
            <input
              type="date"
              v-model="selectedCustomStart"
              class="text-xs font-bold bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 outline-none font-mono shadow-xs"
            />
            <span class="text-xs font-bold text-slate-400">bis</span>
            <input
              type="date"
              v-model="selectedCustomEnd"
              class="text-xs font-bold bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 outline-none font-mono shadow-xs"
            />
          </div>

          <!-- 4. TAGESDETAIL MIT ECHTEM DATEPICKER & SCHNELLWAHL -->
          <div v-if="reportViewMode === 'day'" class="flex items-center gap-2">
            <input
              type="date"
              v-model="selectedReportDate"
              class="text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-1.5 outline-none focus:ring-2 focus:ring-sky-500 shadow-xs font-mono"
            />
            <div class="flex gap-1">
              <button
                type="button"
                @click="setDayPreset('today')"
                class="px-2 py-1 text-[11px] font-bold bg-white hover:bg-slate-100 border border-slate-300 rounded-lg cursor-pointer"
              >
                Heute
              </button>
              <button
                type="button"
                @click="setDayPreset('latest')"
                class="px-2 py-1 text-[11px] font-bold bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer"
              >
                Letzter Eintrag
              </button>
            </div>
          </div>

          <!-- MITARBEITERIN FILTER -->
          <div class="flex items-center gap-2">
            <label class="text-[10px] font-black uppercase text-slate-400">MFA:</label>
            <select
              v-model="selectedReportMfa"
              class="text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-sky-500 shadow-xs cursor-pointer"
            >
              <option value="Alle">👥 Alle Mitarbeiterinnen</option>
              <option v-for="emp in realMfas" :key="emp" :value="emp">
                {{ emp }} ({{ getEmployeeFullName(emp) }})
              </option>
            </select>
          </div>

        </div>

      </div>

      <!-- ========================================================= -->
      <!-- REPORT-INHALT                                             -->
      <!-- ========================================================= -->
      <div class="p-6 sm:p-8 overflow-y-auto space-y-8 flex-grow custom-scrollbar">

        <!-- 1. KPI-ÜBERSICHTSKARTEN -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          
          <!-- ERLEDIGUNGSQUOTE -->
          <div class="bg-gradient-to-br from-emerald-500 to-teal-600 rounded-2xl p-6 text-white shadow-md">
            <span class="text-xs uppercase tracking-widest font-black opacity-80 block mb-1">Erledigungsquote</span>
            <div class="text-4xl font-black tracking-tight mb-2">
              {{ (reportViewMode === 'day' ? dailyReportKPIs.percent : periodKPIs.percent) || 0 }}%
            </div>
            <p class="text-xs font-medium opacity-90">
              {{ reportViewMode === 'day' ? 'Quote am ausgewählten Tag' : 'Durchschnitt im gewählten Zeitraum' }}
            </p>
          </div>

          <!-- GESAMTE AUFGABEN -->
          <div class="bg-slate-900 rounded-2xl p-6 text-white shadow-md">
            <span class="text-xs uppercase tracking-widest font-black text-slate-400 block mb-1">Erledigte Aufgaben</span>
            <div class="text-4xl font-black tracking-tight mb-2 text-sky-400">
              {{ (reportViewMode === 'day' ? dailyReportKPIs.done : periodKPIs.done) || 0 }}
              <span class="text-xl text-slate-400 font-semibold">/ {{ (reportViewMode === 'day' ? dailyReportKPIs.total : periodKPIs.total) || 0 }}</span>
            </div>
            <p class="text-xs font-medium text-slate-400">
              Erfolgreich bearbeitete Arbeitspakete
            </p>
          </div>

          <!-- AUSFALL-EREIGNISSE -->
          <div class="bg-white border-2 border-slate-200 rounded-2xl p-6 shadow-xs">
            <span class="text-xs uppercase tracking-widest font-black text-slate-400 block mb-1">Ausfall-Ereignisse</span>
            <div class="text-4xl font-black tracking-tight mb-2 text-rose-600">
              {{ reportProblemTasks.length }}
            </div>
            <p class="text-xs font-medium text-slate-500">
              Erfasste Sonderfälle mit Begründung
            </p>
          </div>

        </div>

        <!-- ========================================================= -->
        <!-- MONATS- & QUARTALSANSICHT: WOCHENTAGE & TABELLE           -->
        <!-- ========================================================= -->
        <div v-if="reportViewMode !== 'day'" class="space-y-8 animate-fade-in">
          
          <!-- WOCHENTAGS-VERTEILUNG -->
          <div class="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 class="text-xs font-black uppercase tracking-widest text-slate-800 flex items-center gap-2">
                <span>📈</span> Performance nach Wochentagen ({{ displayPeriodTitle }})
              </h3>
            </div>

            <div class="grid grid-cols-5 gap-3 pt-2">
              <div v-for="wd in weekdayPerformance" :key="wd.day" class="flex flex-col items-center bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <span class="text-xs font-black text-slate-700 mb-1">{{ wd.day }}</span>
                <span class="text-xl font-black" :class="wd.percent >= 90 ? 'text-emerald-600' : (wd.percent >= 70 ? 'text-amber-600' : 'text-rose-600')">
                  {{ wd.percent }}%
                </span>
                <span class="text-[10px] font-bold text-slate-400 mt-1">{{ wd.done }}/{{ wd.total }}</span>
              </div>
            </div>
          </div>

          <!-- KALENDER-ARCHIVTABELLE FÜR MONATE (MIT NaN-SCHUTZ) -->
          <div v-if="reportViewMode === 'month'" class="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
            <div class="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 class="text-xs font-black uppercase tracking-widest text-slate-800 flex items-center gap-2">
                <span>📋</span> Monatstage im Detail ({{ currentMonthName }})
              </h3>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs border-collapse">
                <thead>
                  <tr class="border-b border-slate-200 text-slate-400 font-bold uppercase text-[10px]">
                    <th class="py-2.5 px-3">Tag</th>
                    <th v-for="mfa in realMfas" :key="mfa" class="py-2.5 px-3 text-center">
                      {{ mfa }} ({{ getEmployeeFullName(mfa) }})
                    </th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100 font-medium text-slate-700">
                  <tr v-for="dayNum in daysInCurrentMonth" :key="dayNum" class="hover:bg-slate-50 transition-colors">
                    <td class="py-2.5 px-3 font-bold">
                      <span class="font-mono">{{ String(dayNum).padStart(2, '0') }}.{{ selectedReportMonth.split('-')[1] }}.</span>
                      <span class="text-slate-400 text-[10px] ml-1.5 uppercase font-semibold">({{ getDayName(dayNum) }})</span>
                    </td>
                    <td v-for="mfa in realMfas" :key="mfa" class="py-2.5 px-3 text-center">
                      <!-- Exakter NaN%-Schutz: Nur berechnen wenn total > 0 -->
                      <template v-if="getArchiveStats(dayNum, mfa) && getArchiveStats(dayNum, mfa).total > 0">
                        <span class="font-bold font-mono px-2 py-0.5 rounded-md text-[11px]" :class="getArchiveStatsColor(dayNum, mfa)">
                          {{ Math.round((getArchiveStats(dayNum, mfa).done / getArchiveStats(dayNum, mfa).total) * 100) }}%
                        </span>
                      </template>
                      <template v-else>
                        <span class="text-slate-300">-</span>
                      </template>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

        </div>

        <!-- ========================================================= -->
        <!-- TAGESDETAIL: GENAUE CHECKLISTEN-EINTRÄGE                   -->
        <!-- ========================================================= -->
        <div v-if="reportViewMode === 'day'" class="space-y-6 animate-fade-in">
          
          <div v-if="reportDailyDetailedTasks.length === 0" class="text-center py-12 bg-slate-50 rounded-3xl border-2 border-dashed border-slate-200">
            <span class="text-4xl block mb-2">🏖️</span>
            <h4 class="text-base font-black text-slate-700">Keine Aufzeichnungen für den {{ formatDateDisplay(selectedReportDate) }}</h4>
            <p class="text-xs text-slate-400 mt-1">An diesem Tag war die Praxis geschlossen oder es wurden keine Aufgaben erfasst.</p>
          </div>

          <div v-for="mfaBlock in reportDailyDetailedTasks" :key="mfaBlock.mfa" class="bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
            
            <div class="flex items-center justify-between pb-3 border-b border-slate-100 flex-wrap gap-2">
              <div class="flex items-center gap-3">
                <span class="w-9 h-9 rounded-xl bg-slate-900 text-white font-black flex items-center justify-center text-xs shadow-sm">
                  {{ mfaBlock.mfa }}
                </span>
                <div>
                  <h4 class="text-sm font-black text-slate-800">{{ getEmployeeFullName(mfaBlock.mfa) }}</h4>
                  <span class="text-[11px] font-bold text-slate-400">Rolle: {{ mfaBlock.role }}</span>
                </div>
              </div>

              <div class="flex items-center gap-2">
                <span class="text-xs font-bold text-slate-500 font-mono">{{ mfaBlock.stats.done }}/{{ mfaBlock.stats.total }} erledigt</span>
                <span class="text-xs font-black px-2.5 py-1 rounded-lg" :class="mfaBlock.stats.percent >= 90 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'">
                  {{ mfaBlock.stats.percent }}%
                </span>
              </div>
            </div>

            <div class="divide-y divide-slate-100">
              <div v-for="(task, idx) in mfaBlock.tasks" :key="idx" class="py-2.5 flex items-start justify-between gap-4 text-xs">
                <div class="flex items-start gap-2.5">
                  <span class="shrink-0 mt-0.5">
                    <span v-if="task.status === 'done'">✅</span>
                    <span v-else-if="task.status === 'failed'">❌</span>
                    <span v-else-if="task.status === 'skipped'">⏭️</span>
                    <span v-else>⭕</span>
                  </span>
                  <div>
                    <span class="font-bold text-slate-800" :class="task.status !== 'pending' ? 'line-through opacity-70' : ''">{{ task.name }}</span>
                    <span class="text-[10px] font-mono font-bold text-slate-400 ml-2">({{ task.time }} Uhr | {{ task.room }})</span>
                    
                    <div v-if="task.failReason || task.note" class="mt-1 flex gap-2 flex-wrap">
                      <span v-if="task.failReason" class="text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 px-2 py-0.5 rounded-md">
                        Grund: {{ task.failReason }}
                      </span>
                      <span v-if="task.note" class="text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200 px-2 py-0.5 rounded-md">
                        Notiz: {{ task.note }}
                      </span>
                    </div>
                  </div>
                </div>

                <div v-if="task.delay > 0" class="text-[10px] font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 shrink-0">
                  +{{ task.delay }} Min Verspätung
                </div>
              </div>
            </div>

          </div>

        </div>

        <!-- ========================================================= -->
        <!-- PROBLEM-TASKS & ZEITFRESSER                               -->
        <!-- ========================================================= -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
          
          <!-- HÄUFIGSTE ABBRÜCHE / PROBLEME -->
          <div class="bg-slate-50 border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
            <h3 class="text-xs font-black uppercase tracking-widest text-slate-800 flex items-center gap-2">
              <span>⚠️</span> Häufigste Nicht-Erledigungen
            </h3>

            <div v-if="reportProblemTasks.length === 0" class="text-xs font-semibold text-slate-400 py-4 text-center">
              Keine abgebrochenen Aufgaben in diesem Zeitraum verzeichnet! 🎉
            </div>

            <div v-else class="space-y-2">
              <div v-for="prob in reportProblemTasks" :key="prob.name" class="bg-white p-3 rounded-xl border border-slate-200 flex justify-between items-start gap-3 text-xs">
                <div>
                  <span class="font-bold text-slate-800 block">{{ prob.name }}</span>
                  <span v-if="prob.lastReason" class="text-[10px] text-slate-500 mt-0.5 block italic">
                    Letzter Grund: {{ prob.lastReason }}
                  </span>
                </div>
                <span class="bg-rose-100 text-rose-700 font-black px-2 py-0.5 rounded-md text-[11px] shrink-0 font-mono">
                  {{ prob.count }}x
                </span>
              </div>
            </div>
          </div>

          <!-- GRÖSSTE ZEITFRESSER -->
          <div class="bg-slate-50 border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
            <h3 class="text-xs font-black uppercase tracking-widest text-slate-800 flex items-center gap-2">
              <span>⏳</span> Aufgaben mit Überziehung
            </h3>

            <div v-if="reportTimeDrainers.length === 0" class="text-xs font-semibold text-slate-400 py-4 text-center">
              Alle Aufgaben wurden innerhalb des Zeitfensters abgeschlossen! ⏱️
            </div>

            <div v-else class="space-y-2">
              <div v-for="drain in reportTimeDrainers" :key="drain.name" class="bg-white p-3 rounded-xl border border-slate-200 flex justify-between items-center gap-3 text-xs">
                <span class="font-bold text-slate-800">{{ drain.name }}</span>
                <span class="bg-amber-100 text-amber-800 font-black px-2 py-0.5 rounded-md text-[11px] shrink-0 font-mono">
                  +{{ drain.avgOvertime }} Min
                </span>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  </div>
</template>

<style scoped>
.custom-scrollbar::-webkit-scrollbar {
  width: 6px;
}
.custom-scrollbar::-webkit-scrollbar-track {
  background: transparent;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background-color: #cbd5e1;
  border-radius: 10px;
}

@media print {
  body {
    background: white !important;
    color: black !important;
  }
}
</style>