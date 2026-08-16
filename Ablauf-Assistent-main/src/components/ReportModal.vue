// ============================================================
// DATEI: src/components/ReportModal.vue
// ============================================================

<script setup>
import { watch, nextTick, computed, ref } from 'vue';
import Chart from 'chart.js/auto';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  reportModalOpen,
  reportViewMode,
  selectedReportMonth,
  selectedReportDate,
  selectedReportMfa,
  weekdayPerformance,
  dailyReportKPIs,
  reportProblemTasks,
  reportTimeDrainers,
  reportDailyDetailedTasks,
  currentMonthName,
  daysInCurrentMonth,
  getDayName,
  realMfas,
  getArchiveStats,
  getArchiveStatsColor,
  isPracticeClosedDate,
  isMfaOffOnDate,
  printReport,
  exportCSV
} = useAblaufState();

// Funktion zum schnellen Springen aus der Monats- in die Tagesansicht
const jumpToDay = (dayNum, mfa) => {
  const [year, month] = selectedReportMonth.value.split('-');
  selectedReportDate.value = `${year}-${month}-${String(dayNum).padStart(2, '0')}`;
  selectedReportMfa.value = mfa;
  reportViewMode.value = 'day';
};

// ============================================================================
// AKKORDEON-STATUS FÜR DIE TAGESANSICHT
// ============================================================================
const collapsedMfas = ref({});

const toggleMfaCollapse = (mfaName) => {
  collapsedMfas.value[mfaName] = !collapsedMfas.value[mfaName];
};

// ============================================================================
// NEU: ISOLIERTE PAUSEN- & ABLÖSE-ANALYSE (Exakt nach Raum "Pause")
// ============================================================================
// Diese Funktion analysiert die 15-Minuten-Pausenstafette (09:30->09:45->10:00)
const dailyBreakStats = computed(() => {
  if (reportViewMode.value !== 'day' || !reportDailyDetailedTasks.value) return null;

  const breakList = [];

  // 1. Alle MFAs durchlaufen und Pausen exakt über den Raum "Pause" identifizieren
  reportDailyDetailedTasks.value.forEach(mfaData => {
    
    // Wir gruppieren Aufgaben zuerst nach Schichtfenstern (z.B. "09:30 - 09:45")
    const blocksMap = {};
    mfaData.tasks.forEach(t => {
      if (!blocksMap[t.time]) {
        blocksMap[t.time] = { time: t.time, room: t.room, tasks: [], maxDelay: 0 };
      }
      blocksMap[t.time].tasks.push(t);
      if (t.delay > blocksMap[t.time].maxDelay) {
        blocksMap[t.time].maxDelay = t.delay;
      }
    });

    const sortedTimes = Object.keys(blocksMap).sort();

    sortedTimes.forEach((timeStr, idx) => {
      const block = blocksMap[timeStr];
      
      // REGEL 1: Eine Pause liegt exakt dann vor, wenn der Raum "Pause" heißt!
      if (block.room === 'Pause') {
        
        // REGEL 2: Pre-Break-Analyse (Warum startete die Pause spät?)
        // Wir prüfen, ob im Arbeitsblock direkt VOR der Pause eine Verzögerung stattfand
        const prevTimeStr = idx > 0 ? sortedTimes[idx - 1] : null;
        const prevBlock = prevTimeStr ? blocksMap[prevTimeStr] : null;
        const preBreakDelay = prevBlock ? prevBlock.maxDelay : 0;
        
        // Die reale Verzögerung dieser Pausenschicht ergibt sich aus der Verspätung,
        // mit der sie in die Pause ging (preBreakDelay) oder in der Pause blieb (block.maxDelay)
        const breakDelay = block.maxDelay;
        const totalImpact = Math.max(preBreakDelay, breakDelay);

        // Uhrzeiten in Minuten ab Mitternacht umrechnen (z.B. 09:30 Uhr = 570 Min)
        const parts = timeStr.split(' - ');
        let startMin = 0;
        let endMin = 0;
        if (parts.length === 2) {
          const [sh, sm] = parts[0].split(':').map(Number);
          const [eh, em] = parts[1].split(':').map(Number);
          startMin = sh * 60 + sm;
          endMin = eh * 60 + em;
        }

        breakList.push({
          mfa: mfaData.mfa,
          role: mfaData.role,
          time: timeStr,
          startMin,
          endMin,
          preBreakDelay,
          breakDelay,
          totalImpact,
          room: block.room,
          impactsNext: null // Wird im nächsten Schritt gefüllt
        });
      }
    });
  });

  if (breakList.length === 0) {
    return { hasBreaks: false, list: [] };
  }

  // Chronologisch nach Pausen-Startzeit sortieren (09:30 -> 09:45 -> 10:00)
  breakList.sort((a, b) => a.startMin - b.startMin);

  // 3. Kettenreaktionen / Ablöse-Staus in der 15-Minuten-Stafette erkennen
  // Wenn MFA A um 09:45 Uhr verspätet aus der Pause kommt, verzögert sie MFA B (Start 09:45)!
  for (let i = 0; i < breakList.length; i++) {
    const current = breakList[i];
    if (current.totalImpact > 0) {
      for (let j = 0; j < breakList.length; j++) {
        if (i !== j) {
          const next = breakList[j];
          
          // REGEL 3: Die Ablöse findet statt, wenn die geplante Endzeit der aktuellen Pause
          // exakt (oder innerhalb von 5 Min Toleranz) der Startzeit der nächsten Pause entspricht
          const isDirectRelief = Math.abs(current.endMin - next.startMin) <= 5;
          
          if (isDirectRelief) {
            current.impactsNext = {
              mfa: next.mfa,
              time: next.time,
              delayPassed: current.totalImpact
            };
            break; // Die Kettenreaktion trifft die direkt nachfolgende Kollegin!
          }
        }
      }
    }
  }

  const delayedBreaksCount = breakList.filter(b => b.totalImpact > 0).length;
  const chainReactionsCount = breakList.filter(b => b.impactsNext !== null).length;
  const onTimeBreaksCount = breakList.length - delayedBreaksCount;

  return {
    hasBreaks: true,
    list: breakList,
    delayedBreaksCount,
    chainReactionsCount,
    onTimeBreaksCount
  };
});

// ============================================================================
// BERECHNUNG DER TAGES-ENGPASS-STATISTIKEN (Block-Max-Logik)
// ============================================================================
const dailyBottleneckStats = computed(() => {
  if (reportViewMode.value !== 'day' || !reportDailyDetailedTasks.value) return null;

  let criticalTasksCount = 0;
  let minorTasksCount = 0;
  const allDelayedTasks = [];
  const delaysBySlot = {};

  reportDailyDetailedTasks.value.forEach(mfaData => {
    mfaData.tasks.forEach(task => {
      if (task.delay > 0) {
        
        if (task.delay >= 15) {
          criticalTasksCount++;
        } else {
          minorTasksCount++;
        }

        const slotKey = `${mfaData.mfa}_${task.time}`;
        const startSlotLabel = task.time.split(' - ')[0].trim() + ' Uhr';
        
        if (!delaysBySlot[slotKey] || task.delay > delaysBySlot[slotKey].delay) {
          delaysBySlot[slotKey] = {
            delay: task.delay,
            label: `${startSlotLabel} (${mfaData.mfa})`,
            rawTime: task.time,
            timeLabel: startSlotLabel
          };
        }

        allDelayedTasks.push({
          name: task.name,
          mfa: mfaData.mfa,
          delay: task.delay,
          time: task.time,
          role: mfaData.role
        });
      }
    });
  });

  const slotEntries = Object.values(delaysBySlot);
  if (slotEntries.length === 0) {
    return {
      hasDelay: false,
      totalDelayMin: 0,
      criticalTasksCount: 0,
      minorTasksCount: 0,
      delayedTasks: [],
      chartData: { labels: [], values: [] }
    };
  }

  let totalDelayMin = 0;
  slotEntries.forEach(slot => {
    totalDelayMin += slot.delay;
  });

  const timeMap = {};
  slotEntries.forEach(slot => {
    timeMap[slot.timeLabel] = (timeMap[slot.timeLabel] || 0) + slot.delay;
  });
  
  const sortedTimes = Object.keys(timeMap).sort();
  const chartValues = sortedTimes.map(t => timeMap[t]);
  const shortLabels = sortedTimes.map(t => t.replace(' Uhr', '').trim());

  allDelayedTasks.sort((a, b) => b.delay - a.delay);

  return {
    hasDelay: true,
    totalDelayMin,
    criticalTasksCount,
    minorTasksCount,
    delayedTasks: allDelayedTasks,
    chartData: {
      labels: shortLabels,
      values: chartValues
    }
  };
});

// ============================================================================
// CHART.JS LOGIK (Monats- und Tagesansicht)
// ============================================================================
let trendChartObj = null;
let problemChartObj = null;
let bottleneckChartObj = null;
let dailyDelayChartObj = null;

const renderCharts = async () => {
  if (!reportModalOpen.value || reportViewMode.value !== 'month') return;
  
  await nextTick();
  
  const trendCtx = document.getElementById('trendChart');
  const problemCtx = document.getElementById('problemChart');
  const bottleneckCtx = document.getElementById('bottleneckChart');

  if (!trendCtx || !problemCtx || !bottleneckCtx) return;

  if (trendChartObj) trendChartObj.destroy();
  if (problemChartObj) problemChartObj.destroy();
  if (bottleneckChartObj) bottleneckChartObj.destroy();

  // 1. Liniendiagramm (Performance Trend)
  const trendLabels = [];
  const trendData = [];
  const isDayOffMap = [];
  
  for (let d = 1; d <= daysInCurrentMonth.value; d++) {
    trendLabels.push(`${d}.`);
    let t = 0, done = 0;
    
    const dateStr = `${selectedReportMonth.value}-${String(d).padStart(2, '0')}`;
    const dateObj = new Date(selectedReportMonth.value.split('-')[0], parseInt(selectedReportMonth.value.split('-')[1]) - 1, d);
    const dayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dateObj.getDay()];
    
    let dayIsOff = false;

    if (isPracticeClosedDate(dateStr, dayShort).closed || dayShort === 'Sa' || dayShort === 'So') {
      dayIsOff = true;
    } else {
      let allSelectedMfasOff = true;
      realMfas.value.forEach(mfa => {
        if (selectedReportMfa.value !== "Alle" && selectedReportMfa.value !== mfa) return;
        if (!isMfaOffOnDate(dateStr, mfa)) {
          allSelectedMfasOff = false;
          const stats = getArchiveStats(d, mfa);
          if (stats) {
            t += stats.total;
            done += stats.done;
          }
        }
      });
      if (allSelectedMfasOff) dayIsOff = true;
    }

    isDayOffMap.push(dayIsOff);
    trendData.push(dayIsOff ? null : (t > 0 ? Math.round((done / t) * 100) : null));
  }

  const weekendBackgroundPlugin = {
    id: 'weekendBackground',
    beforeDraw: (chart) => {
      const { ctx, chartArea: { top, bottom, left, right }, scales: { x } } = chart;
      ctx.save();
      ctx.fillStyle = 'rgba(243, 244, 246, 0.9)';
      const numTicks = Math.max(1, x.ticks.length - 1);
      const segmentWidth = (right - left) / numTicks;
      
      x.ticks.forEach((tick, index) => {
        if (isDayOffMap[index]) {
          const xPos = x.getPixelForTick(index);
          let rectLeft = xPos - segmentWidth / 2;
          let rectWidth = segmentWidth;
          if (index === 0) { rectLeft = left; rectWidth = segmentWidth / 2; }
          else if (index === x.ticks.length - 1) { rectWidth = segmentWidth / 2; }
          ctx.fillRect(rectLeft, top, rectWidth, bottom - top);
        }
      });
      ctx.restore();
    }
  };

  trendChartObj = new Chart(trendCtx, {
    type: 'line',
    plugins: [weekendBackgroundPlugin],
    data: {
      labels: trendLabels,
      datasets: [{
        label: 'Erfolgsquote in %',
        data: trendData,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        borderWidth: 3,
        pointBackgroundColor: '#10b981',
        pointRadius: 4,
        spanGaps: true,
        fill: false,
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { min: 0, max: 100, ticks: { stepSize: 25 } } }
    }
  });

  // 2. Balkendiagramm (Ausfälle)
  const fullProblemLabels = reportProblemTasks.value.map(t => t.name);
  const problemLabels = fullProblemLabels.map(name => {
    const splitName = name.split(' (')[0];
    return splitName.length > 15 ? splitName.substring(0, 15) + '...' : splitName;
  });
  const problemData = reportProblemTasks.value.map(t => t.count);

  problemChartObj = new Chart(problemCtx, {
    type: 'bar',
    data: {
      labels: problemLabels,
      datasets: [{
        label: 'Häufigkeit',
        data: problemData,
        backgroundColor: '#ef4444',
        borderRadius: 6,
        barPercentage: 0.6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { 
        legend: { display: false },
        tooltip: { callbacks: { title: (context) => fullProblemLabels[context[0].dataIndex] } }
      },
      scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
    }
  });

  // 3. Stau-Radar nach Uhrzeit
  const delayByHour = {};
  const targetPrefix = selectedReportMonth.value;

  const processDelaysForHeatmap = (delaysObj, dateStr) => {
    Object.keys(delaysObj || {}).forEach(key => {
      const d = delaysObj[key];
      if (d && d.min > 0 && d.mfa && d.time) {
        if (selectedReportMfa.value === "Alle" || d.mfa === selectedReportMfa.value) {
          if (!isMfaOffOnDate(dateStr, d.mfa)) {
            const startHour = d.time.split(' - ')[0].trim() + ' Uhr';
            delayByHour[startHour] = (delayByHour[startHour] || 0) + d.min;
          }
        }
      }
    });
  };

  Object.keys(state.dailyArchive).forEach(dateKey => {
    if (dateKey.startsWith(targetPrefix) && state.dailyArchive[dateKey].delays) {
      processDelaysForHeatmap(state.dailyArchive[dateKey].delays, dateKey);
    }
  });

  const todayStr = new Date().toISOString().slice(0, 10);
  if (todayStr.startsWith(targetPrefix)) {
    processDelaysForHeatmap(state.taskDelays, todayStr);
  }

  const sortedHours = Object.keys(delayByHour).sort();
  const delayData = sortedHours.map(hour => delayByHour[hour]);

  bottleneckChartObj = new Chart(bottleneckCtx, {
    type: 'bar',
    data: {
      labels: sortedHours.length > 0 ? sortedHours : ['Keine Staus'],
      datasets: [{
        label: 'Verlorene Minuten im Monat',
        data: sortedHours.length > 0 ? delayData : [0],
        backgroundColor: '#f59e0b',
        borderRadius: 6,
        barPercentage: 0.6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { 
        legend: { display: false },
        tooltip: { callbacks: { label: (context) => ` ${context.raw} Minuten Gesamtaufwand/Stau` } }
      },
      scales: { y: { beginAtZero: true, ticks: { stepSize: 15 } } }
    }
  });
};

const renderDailyChart = async () => {
  if (!reportModalOpen.value || reportViewMode.value !== 'day' || !dailyBottleneckStats.value?.hasDelay) return;
  
  await nextTick();
  const canvas = document.getElementById('dailyDelayChart');
  if (!canvas) return;
  
  if (dailyDelayChartObj) dailyDelayChartObj.destroy();
  
  const { labels, values } = dailyBottleneckStats.value.chartData;
  
  dailyDelayChartObj = new Chart(canvas, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [{
        label: 'Verzögerung in Minuten',
        data: values,
        borderColor: '#f59e0b',
        backgroundColor: 'rgba(245, 158, 11, 0.15)',
        borderWidth: 2.5,
        pointBackgroundColor: '#ef4444',
        pointRadius: 4,
        fill: true,
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { 
        legend: { display: false },
        tooltip: { callbacks: { label: (context) => ` ${context.raw} Minuten Stau in dieser Schicht` } }
      },
      scales: { 
        y: { beginAtZero: true, ticks: { maxTicksLimit: 5 } },
        x: { ticks: { font: { size: 10 } } }
      }
    }
  });
};

watch([reportModalOpen, reportViewMode, selectedReportMonth, selectedReportDate, selectedReportMfa], () => {
  if (reportModalOpen.value) {
    if (reportViewMode.value === 'month') {
      setTimeout(renderCharts, 150);
    } else if (reportViewMode.value === 'day') {
      setTimeout(renderDailyChart, 150);
    }
  } else {
    if (trendChartObj) trendChartObj.destroy();
    if (problemChartObj) problemChartObj.destroy();
    if (bottleneckChartObj) bottleneckChartObj.destroy();
    if (dailyDelayChartObj) dailyDelayChartObj.destroy();
  }
});
</script>

<template>
  <div v-if="reportModalOpen" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-grau-900/80 backdrop-blur-sm animate-fade-in print:relative print:inset-auto print:bg-white print:p-0 print:block">
    <div class="bg-white rounded-3xl border border-grau-200 shadow-2xl w-full max-w-7xl max-h-[95vh] flex flex-col overflow-hidden print:shadow-none print:border-none print:max-h-none print:rounded-none">
      
      <!-- Header -->
      <div class="p-6 border-b flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-grau-50 print:bg-white print:border-b-2 print:border-grau-900 print:pb-4 print:px-0">
        <div class="flex items-center gap-4">
          <div class="bg-blue-600 text-white p-3 rounded-2xl print:bg-white print:text-blue-700 print:p-0 print:border-none">
            <span class="text-3xl leading-none block">📊</span>
          </div>
          <div>
            <div class="flex items-center gap-3">
              <h3 class="text-2xl font-black text-grau-900 tracking-tight">Qualitätsmanagement-Report</h3>
              
              <div class="bg-grau-200 p-1 rounded-xl flex items-center gap-1 print:hidden">
                <button type="button" @click="reportViewMode = 'month'" 
                        :class="reportViewMode === 'month' ? 'bg-white text-blue-700 shadow-sm font-black' : 'text-grau-600 hover:text-grau-900 font-bold'" 
                        class="px-3 py-1 rounded-lg text-xs transition">
                  📅 Monatsansicht
                </button>
                <button type="button" @click="reportViewMode = 'day'" 
                        :class="reportViewMode === 'day' ? 'bg-white text-blue-700 shadow-sm font-black' : 'text-grau-600 hover:text-grau-900 font-bold'" 
                        class="px-3 py-1 rounded-lg text-xs transition">
                  📍 Tagesansicht
                </button>
              </div>
            </div>

            <div class="flex flex-wrap items-center gap-3 mt-2">
              <input v-if="reportViewMode === 'month'" type="month" v-model="selectedReportMonth" class="text-sm font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1 cursor-pointer outline-none focus:ring-2 focus:ring-blue-500 print:hidden transition shadow-sm" title="Auswertungsmonat wählen">
              <input v-else type="date" v-model="selectedReportDate" class="text-sm font-bold text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-1 cursor-pointer outline-none focus:ring-2 focus:ring-blue-500 print:hidden transition shadow-sm" title="Auswertungstag wählen">
              
              <select v-model="selectedReportMfa" class="text-sm font-bold text-grau-700 bg-white border border-grau-300 rounded-lg px-3 py-1 cursor-pointer outline-none focus:ring-2 focus:ring-blue-500 print:hidden transition shadow-sm" title="Nach MFA filtern">
                <option value="Alle">Alle MFAs</option>
                <option v-for="mfa in realMfas" :key="mfa" :value="mfa">{{ mfa }}</option>
              </select>
              
              <span class="text-sm text-grau-500 font-bold uppercase tracking-wider hidden print:inline">
                {{ reportViewMode === 'month' ? currentMonthName : selectedReportDate.split('-').reverse().join('.') }}
              </span>
              <span class="text-sm text-grau-500 font-bold uppercase tracking-wider">| {{ state.practiceName }}</span>
            </div>
          </div>
        </div>

        <div class="flex gap-2 print:hidden self-end sm:self-center">
          <button type="button" @click.prevent="reportModalOpen = false" class="px-4 py-2.5 text-sm font-bold text-grau-600 hover:bg-grau-200 bg-grau-100 border border-grau-200 rounded-xl transition">Schließen</button>
          <button v-if="reportViewMode === 'month'" type="button" @click.prevent="exportCSV" class="px-4 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md rounded-xl flex items-center gap-2 transition">📥 CSV</button>
          <button type="button" @click.prevent="printReport" class="px-4 py-2.5 text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md rounded-xl flex items-center gap-2 transition">🖨️ PDF</button>
        </div>
      </div>

      <!-- Dashboard Content -->
      <div class="p-6 sm:p-8 overflow-y-auto flex-grow bg-grau-50/50 print:p-0 print:bg-white space-y-8" id="reportModalPrintable">

        <div class="grid grid-cols-1 md:grid-cols-3 gap-6 print:grid-cols-3">
          <div class="bg-white rounded-2xl p-6 border border-grau-200 shadow-sm flex flex-col print:border-grau-300">
            <template v-if="reportViewMode === 'month'">
              <span class="text-xs font-black text-grau-400 uppercase tracking-widest mb-3">Wochenperformance (Mo - Fr)</span>
              <div class="grid grid-cols-5 gap-1.5 my-auto py-2">
                <div v-for="wp in weekdayPerformance" :key="wp.day" class="flex flex-col items-center bg-grau-50 p-2 rounded-xl border border-grau-200">
                  <span class="text-[10px] font-black text-grau-500 uppercase">{{ wp.day }}</span>
                  <template v-if="selectedReportMfa !== 'Alle' && state.weeklyAttendance[selectedReportMfa]?.[wp.day] === false">
                    <span class="text-sm font-black my-1 text-grau-400 pt-1">Frei</span>
                    <span class="text-[9px] font-bold text-grau-300">-</span>
                  </template>
                  <template v-else-if="wp.total > 0">
                    <span class="text-base font-black my-1" :class="wp.percent >= 90 ? 'text-emerald-600' : (wp.percent > 50 ? 'text-amber-500' : 'text-red-500')">
                      {{ wp.percent }}%
                    </span>
                    <span class="text-[9px] font-bold text-grau-400 truncate">{{ wp.done }}/{{ wp.total }}</span>
                  </template>
                  <template v-else>
                    <span class="text-sm font-black my-1 text-grau-400 pt-1">-</span>
                    <span class="text-[9px] font-bold text-grau-300">0/0</span>
                  </template>
                </div>
              </div>
              <p class="text-[11px] font-semibold text-grau-500 mt-2">Durchschnittliche Abschlussquote gegliedert nach den Arbeitstagen der Woche im {{ currentMonthName }}.</p>
            </template>
            <template v-else>
              <span class="text-xs font-black text-grau-400 uppercase tracking-widest mb-4">Tages-Performance</span>
              <div class="flex items-end gap-3 mb-2">
                <span class="text-5xl font-black" :class="(dailyReportKPIs?.percent || 0) >= 90 ? 'text-emerald-500' : 'text-amber-500'">{{ dailyReportKPIs?.percent || 0 }}%</span>
              </div>
              <p class="text-sm font-semibold text-grau-600 mt-auto">{{ dailyReportKPIs?.done || 0 }} von {{ dailyReportKPIs?.total || 0 }} Aufgaben wurden am {{ selectedReportDate.split('-').reverse().join('.') }} abgeschlossen.</p>
            </template>
          </div>

          <div class="bg-white rounded-2xl p-6 border-2 border-amber-300 shadow-sm print:border-grau-300 flex flex-col">
            <div class="flex items-center justify-between gap-2 mb-4">
              <div class="flex items-center gap-2">
                <span class="text-amber-500 text-base">⏱️</span>
                <span class="text-xs font-black text-amber-900 uppercase tracking-widest">Größte Zeitfresser (Top 10)</span>
              </div>
            </div>
            <div v-if="reportTimeDrainers?.length > 0" class="space-y-3 overflow-y-auto max-h-[220px] pr-1">
              <div v-for="phase in reportTimeDrainers" :key="phase.name" class="flex justify-between items-start gap-2 border-b border-grau-100 pb-2 last:border-0 last:pb-0">
                <span class="text-xs font-semibold text-grau-800 leading-snug">{{ phase.name }}</span>
                <span class="text-xs font-black text-amber-700 bg-amber-100 px-2 py-0.5 rounded shrink-0 shadow-3xs">+{{ phase.avgOvertime }} Min</span>
              </div>
            </div>
            <div v-else class="text-sm text-grau-400 font-medium italic my-auto py-4">Perfektes Zeitmanagement! Keine Verzögerungen. 🚀</div>
          </div>

          <div class="bg-white rounded-2xl p-6 border border-grau-200 shadow-sm print:border-grau-300 flex flex-col">
            <div class="flex items-center justify-between gap-2 mb-4">
              <div class="flex items-center gap-2">
                <span class="text-red-500">❌</span>
                <span class="text-xs font-black text-grau-700 uppercase tracking-widest">Ausfallgründe (Top 10)</span>
              </div>
            </div>
            <div v-if="reportProblemTasks?.length > 0" class="space-y-3 overflow-y-auto max-h-[220px] pr-1">
              <div v-for="task in reportProblemTasks" :key="task.name" class="flex justify-between items-start gap-2 border-b border-grau-100 pb-2 last:border-0 last:pb-0">
                <div class="flex flex-col">
                  <span class="text-xs font-bold text-grau-800 leading-snug">{{ task.name }}</span>
                  <span v-if="task.lastReason" class="text-[10px] text-red-600 font-semibold mt-0.5 bg-red-50/80 px-1.5 py-0.5 rounded border border-red-100 w-fit">
                    Grund: {{ task.lastReason }}
                  </span>
                </div>
                <span class="text-xs font-black text-red-600 bg-red-50 px-2 py-0.5 rounded shrink-0">{{ task.count }}x</span>
              </div>
            </div>
            <div v-else class="text-sm text-grau-400 font-medium italic my-auto py-4">Keine unfertigen Aufgaben im ausgewählten Zeitraum! 🎉</div>
          </div>
        </div>

        <div>
          <!-- MONATSANSICHT -->
          <div v-if="reportViewMode === 'month'" class="print:break-before-page">
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8 print:hidden animate-fade-in">
              <div class="bg-white rounded-2xl border border-grau-200 p-5 shadow-sm flex flex-col">
                <h4 class="text-xs font-black text-emerald-700 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <span class="text-base">📈</span> Performance-Trend im Monat
                </h4>
                <div class="relative w-full h-[220px] flex-grow">
                  <canvas id="trendChart"></canvas>
                </div>
              </div>

              <div class="bg-white rounded-2xl border border-grau-200 p-5 shadow-sm flex flex-col">
                <h4 class="text-xs font-black text-red-700 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <span class="text-base">❌</span> Häufigste Ausfall-Gründe
                </h4>
                <div class="relative w-full h-[220px] flex-grow">
                  <canvas id="problemChart"></canvas>
                </div>
              </div>

              <div class="bg-white rounded-2xl border border-grau-200 p-5 shadow-sm flex flex-col">
                <h4 class="text-xs font-black text-amber-700 uppercase tracking-widest mb-3 flex items-center gap-2">
                  <span class="text-base">🚦</span> Stau-Radar: Zeitverlust nach Uhrzeit
                </h4>
                <div class="relative w-full h-[220px] flex-grow">
                  <canvas id="bottleneckChart"></canvas>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-2 mb-4">
              <span class="text-lg">📅</span>
              <h4 class="text-sm font-black text-grau-800 uppercase tracking-widest">Monats-Tagesprotokoll</h4>
            </div>
            <div class="bg-white rounded-2xl border border-grau-200 overflow-hidden shadow-sm print:border-grau-300">
              <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr class="bg-grau-100 border-b border-grau-200 print:bg-grau-50">
                      <th class="p-3 font-black text-grau-800">Datum</th>
                      <th v-for="mfa in realMfas" :key="mfa" class="p-3 font-black text-grau-800 border-l text-center" :class="selectedReportMfa !== 'Alle' && selectedReportMfa !== mfa ? 'opacity-30' : ''">{{ mfa }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="dayNum in daysInCurrentMonth" :key="dayNum" class="border-b border-grau-100 last:border-0 hover:bg-blue-50/30 transition-colors">
                      <td class="p-3 font-mono font-bold text-grau-700 whitespace-nowrap">
                        {{ String(dayNum).padStart(2,'0') }}.{{ selectedReportMonth.split('-')[1] }}
                        <span class="text-[9px] ml-1 opacity-60 uppercase">{{ getDayName(dayNum) }}</span>
                      </td>
                      <template v-if="isPracticeClosedDate(`${selectedReportMonth}-${String(dayNum).padStart(2, '0')}`, getDayName(dayNum).slice(0, 2)).closed">
                        <td :colspan="realMfas.length" class="p-3 border-l text-center bg-grau-50/80 text-grau-400 font-semibold italic text-[11px]">
                          🏖️ Geschlossen ({{ isPracticeClosedDate(`${selectedReportMonth}-${String(dayNum).padStart(2, '0')}`, getDayName(dayNum).slice(0, 2)).reason }})
                        </td>
                      </template>
                      <template v-else>
                        <td v-for="mfa in realMfas" :key="mfa" class="p-3 border-l text-center align-middle" :class="selectedReportMfa !== 'Alle' && selectedReportMfa !== mfa ? 'opacity-30' : ''">
                          <template v-if="isMfaOffOnDate(`${selectedReportMonth}-${String(dayNum).padStart(2, '0')}`, mfa)">
                            <span class="text-grau-400 font-medium text-[10px] italic">Frei</span>
                          </template>
                          <template v-else-if="getArchiveStats(dayNum, mfa)">
                            <div class="font-bold text-xs cursor-pointer hover:scale-110 hover:underline transition-transform inline-block" 
                                 :class="getArchiveStatsColor(dayNum, mfa)"
                                 @click.prevent="jumpToDay(dayNum, mfa)">
                              {{ Math.round((getArchiveStats(dayNum, mfa).done / getArchiveStats(dayNum, mfa).total) * 100) }}%
                              <span v-if="Math.round((getArchiveStats(dayNum, mfa).done / getArchiveStats(dayNum, mfa).total) * 100) === 100"> 🏆</span>
                            </div>
                          </template>
                          <template v-else>
                            <span class="text-grau-300 italic text-[10px]">-</span>
                          </template>
                        </td>
                      </template>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <!-- TAGESANSICHT -->
          <div v-else class="print:break-inside-avoid space-y-6">
            
            <div v-if="dailyBottleneckStats && dailyBottleneckStats.hasDelay" 
                 class="bg-gradient-to-br from-amber-50 via-white to-amber-50/30 rounded-3xl p-6 border-2 border-amber-300 shadow-md animate-fade-in">
              <div class="flex items-center justify-between border-b border-amber-200/60 pb-3 mb-5 flex-wrap gap-2">
                <div class="flex items-center gap-2.5">
                  <span class="text-2xl">🚦</span>
                  <div>
                    <h4 class="text-base font-black text-amber-950 uppercase tracking-wider">Tages-Engpass-Cockpit</h4>
                    <p class="text-[11px] font-bold text-amber-800/80">Staubilanz für den {{ selectedReportDate.split('-').reverse().join('.') }} ({{ selectedReportMfa === 'Alle' ? 'Praxisweit' : selectedReportMfa }})</p>
                  </div>
                </div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span v-if="dailyBottleneckStats.criticalTasksCount > 0" class="text-xs bg-red-600 text-white font-black px-3 py-1 rounded-xl uppercase tracking-wider shadow-sm animate-pulse">
                    🔴 {{ dailyBottleneckStats.criticalTasksCount }} kritische Engpässe (≥ 15 Min)
                  </span>
                  <span v-if="dailyBottleneckStats.minorTasksCount > 0" class="text-xs bg-amber-500 text-white font-black px-3 py-1 rounded-xl uppercase tracking-wider shadow-sm">
                    🟡 {{ dailyBottleneckStats.minorTasksCount }} leichte Reibungsverluste (< 15 Min)
                  </span>
                </div>
              </div>

              <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                
                <div class="lg:col-span-5 space-y-4">
                  <div class="grid grid-cols-2 gap-4">
                    <div class="bg-white/80 p-4 rounded-2xl border border-amber-200/80 shadow-3xs flex flex-col justify-center">
                      <span class="text-[10px] font-black text-grau-500 uppercase tracking-widest">Verzögerung insgesamt</span>
                      <span class="text-3xl font-black text-amber-900 mt-1">+{{ dailyBottleneckStats.totalDelayMin }} <span class="text-sm font-bold text-grau-500">Minuten</span></span>
                    </div>
                    <div class="bg-white/80 p-4 rounded-2xl border border-amber-200/80 shadow-3xs flex flex-col justify-center">
                      <span class="text-[10px] font-black text-grau-500 uppercase tracking-widest">Betroffene Aufgaben</span>
                      <span class="text-3xl font-black text-grau-800 mt-1">{{ dailyBottleneckStats.delayedTasks.length }} <span class="text-xs font-bold text-grau-500">im Stau</span></span>
                    </div>
                  </div>

                  <div class="bg-white/90 rounded-2xl p-4 border border-amber-200/80 shadow-3xs">
                    <span class="text-[10px] font-black text-amber-900 uppercase tracking-widest block mb-2.5">📋 Alle Stau-Verursacher heute (Absteigend)</span>
                    <div class="space-y-2 max-h-[160px] overflow-y-auto pr-1">
                      <div v-for="(tTask, tIndex) in dailyBottleneckStats.delayedTasks" :key="tIndex" 
                           class="flex justify-between items-center text-xs p-2.5 rounded-xl border transition-colors"
                           :class="tTask.delay >= 15 ? 'bg-red-50/80 border-red-200 text-red-950 font-semibold' : 'bg-amber-50/40 border-amber-100 text-amber-900'">
                        <div class="flex items-center gap-2 truncate pr-2">
                          <span class="font-mono font-black text-[10px] px-2 py-0.5 rounded border shrink-0"
                                :class="tTask.delay >= 15 ? 'bg-white border-red-300 text-red-800' : 'bg-white border-amber-200 text-amber-800'">
                            {{ tTask.mfa }}
                          </span>
                          <span class="font-bold truncate">{{ tTask.name }}</span>
                        </div>
                        <span class="font-black px-2 py-0.5 rounded text-white shrink-0 shadow-3xs" 
                              :class="tTask.delay >= 15 ? 'bg-red-600 animate-pulse' : 'bg-amber-500'">
                          +{{ tTask.delay }} Min
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="lg:col-span-7 bg-white/90 rounded-2xl p-5 border border-amber-200/80 shadow-3xs flex flex-col">
                  <span class="text-[10px] font-black text-amber-900 uppercase tracking-widest block mb-2">📈 Stau-Verlaufskurve nach Uhrzeit (Wann staut es sich am meisten?)</span>
                  <div class="relative w-full h-[180px]">
                    <canvas id="dailyDelayChart"></canvas>
                  </div>
                </div>

              </div>
            </div>

            <!-- NEU: PAUSEN-ANALYSE & ABLÖSE-RADAR (15-Minuten-Stafette: 09:30->09:45->10:00) -->
            <div v-if="dailyBreakStats && dailyBreakStats.hasBreaks"
                 class="bg-gradient-to-br from-grau-800 via-grau-900 to-grau-850 text-white rounded-3xl p-6 border-2 border-grau-700 shadow-xl animate-fade-in">
              <div class="flex items-center justify-between border-b border-grau-700 pb-3 mb-5 flex-wrap gap-2">
                <div class="flex items-center gap-3">
                  <span class="text-3xl">☕</span>
                  <div>
                    <h4 class="text-base font-black uppercase tracking-wider text-white">Pausen-Analyse & Ablöse-Radar</h4>
                    <p class="text-[11px] font-medium text-grau-400">Pünktlichkeit & gegenseitige Ablöse für den {{ selectedReportDate.split('-').reverse().join('.') }}</p>
                  </div>
                </div>
                <div class="flex items-center gap-2 flex-wrap">
                  <span class="text-xs bg-emerald-600 text-white font-black px-3 py-1 rounded-xl shadow-3xs">
                    ✅ {{ dailyBreakStats.onTimeBreaksCount }} pünktlich
                  </span>
                  <span v-if="dailyBreakStats.delayedBreaksCount > 0" class="text-xs bg-amber-500 text-white font-black px-3 py-1 rounded-xl shadow-3xs">
                    🟡 {{ dailyBreakStats.delayedBreaksCount }} verspätet
                  </span>
                  <span v-if="dailyBreakStats.chainReactionsCount > 0" class="text-xs bg-red-600 text-white font-black px-3 py-1 rounded-xl shadow-3xs animate-pulse">
                    ⚡ {{ dailyBreakStats.chainReactionsCount }} Ablöse-Konflikte
                  </span>
                </div>
              </div>

              <!-- Liste aller MFA Pausen und Auswirkungen -->
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div v-for="(bStat, bIdx) in dailyBreakStats.list" :key="bIdx" 
                     class="bg-grau-800/90 rounded-2xl p-4 border transition-all"
                     :class="bStat.totalImpact > 0 ? 'border-amber-500/60 shadow-lg shadow-amber-500/10' : 'border-grau-700'">
                  <div class="flex justify-between items-start mb-2 border-b border-grau-700/60 pb-2">
                    <div class="flex items-center gap-2">
                      <span class="font-mono font-black text-xs bg-gold-400 text-grau-900 px-2 py-0.5 rounded shadow-3xs">{{ bStat.mfa }}</span>
                      <span class="font-bold text-sm text-grau-200">{{ bStat.role }}</span>
                    </div>
                    <span class="font-mono text-xs font-bold text-grau-400">{{ bStat.time }}</span>
                  </div>

                  <div class="space-y-1.5 text-xs">
                    <div class="flex justify-between items-center">
                      <span class="text-grau-400">Status Pausenbeginn:</span>
                      <span v-if="bStat.totalImpact === 0" class="text-emerald-400 font-bold flex items-center gap-1">
                        <span>✅</span> Pünktlich gestartet
                      </span>
                      <span v-else class="text-amber-400 font-black flex items-center gap-1">
                        <span>⏱️</span> +{{ bStat.totalImpact }} Min zu spät
                      </span>
                    </div>

                    <div v-if="bStat.preBreakDelay > 0" class="text-[11px] text-amber-300/90 bg-amber-950/40 px-2.5 py-1 rounded border border-amber-700/40">
                      ℹ️ Verzögerung entstand im Schichtblock vor der Pause (+{{ bStat.preBreakDelay }} Min)
                    </div>

                    <!-- Kettenreaktions-Warnung -->
                    <div v-if="bStat.impactsNext" class="mt-2 p-2.5 bg-red-950/80 border border-red-500/60 rounded-xl text-red-200 font-medium text-[11px] flex items-start gap-2 shadow-inner">
                      <span class="text-base leading-none">⚡</span>
                      <div>
                        <span class="font-black text-red-400 block uppercase tracking-wider text-[10px]">Ablöse-Kettenreaktion</span>
                        <span>Verzögert die Pause von <strong class="text-white underline">{{ bStat.impactsNext.mfa }}</strong> um ca. {{ bStat.impactsNext.delayPassed }} Minuten!</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div v-else-if="dailyBottleneckStats && !dailyBottleneckStats.hasDelay" 
                 class="bg-gradient-to-r from-emerald-500 to-teal-600 text-white rounded-3xl p-6 shadow-md flex items-center justify-between flex-wrap gap-4 animate-fade-in">
              <div class="flex items-center gap-4">
                <span class="text-4xl leading-none">🚀</span>
                <div>
                  <h4 class="text-lg font-black tracking-tight">Keine Staus an diesem Tag!</h4>
                  <p class="text-xs font-semibold opacity-90 mt-0.5">Alle Aufgaben wurden absolut pünktlich im Zeitfenster abgearbeitet. Perfekter Workflow!</p>
                </div>
              </div>
            </div>

            <div class="flex items-center justify-between mb-2">
              <div class="flex items-center gap-2">
                <span class="text-lg">📋</span>
                <h4 class="text-sm font-black text-grau-800 uppercase tracking-widest">Detaillierter Schichtverlauf nach MFA</h4>
              </div>
              <span class="text-xs font-bold text-amber-800 bg-amber-100 px-3 py-1 rounded-lg border border-amber-300 hidden sm:inline-block">
                💡 Klick auf eine MFA zum Ein-/Ausklappen
              </span>
            </div>

            <div v-if="reportDailyDetailedTasks?.length > 0" class="space-y-6">
              <div v-for="mfaData in reportDailyDetailedTasks" :key="mfaData.mfa" class="bg-white rounded-2xl border border-grau-200 shadow-sm overflow-hidden transition-all">
                
                <div @click="toggleMfaCollapse(mfaData.mfa)" 
                     class="bg-grau-100 px-4 py-3 border-b border-grau-200 flex justify-between items-center cursor-pointer select-none hover:bg-grau-200/70 transition">
                  <div class="flex items-center gap-3">
                    <span class="text-sm font-black text-blue-800 bg-blue-50 px-2 py-0.5 rounded shadow-3xs">{{ mfaData.mfa }}</span>
                    <span class="text-xs font-bold text-grau-600">{{ mfaData.role }}</span>
                  </div>
                  
                  <div class="flex items-center gap-3">
                    <span class="text-xs font-black px-2.5 py-1 rounded bg-white shadow-3xs border" :class="mfaData.stats.percent === 100 ? 'text-emerald-600 border-emerald-200' : (mfaData.stats.percent > 50 ? 'text-amber-500 border-amber-200' : 'text-red-500 border-red-200')">
                      {{ mfaData.stats.done }}/{{ mfaData.stats.total }} ({{ mfaData.stats.percent }}%)
                    </span>
                    <span class="text-xs font-black text-grau-500 w-5 h-5 flex items-center justify-center rounded bg-white/50 border border-grau-200/60">
                      {{ collapsedMfas[mfaData.mfa] ? '▼' : '▲' }}
                    </span>
                  </div>
                </div>

                <div v-show="!collapsedMfas[mfaData.mfa]" class="overflow-x-auto transition-all">
                  <table class="w-full text-left border-collapse text-xs">
                    <tbody>
                      <tr v-for="(task, idx) in mfaData.tasks" :key="idx" 
                          class="border-b border-grau-200 last:border-0 transition duration-150"
                          :class="{
                            'bg-red-50/90 font-semibold border-l-4 border-l-red-600': task.delay >= 15,
                            'bg-amber-50/70 font-semibold border-l-4 border-l-amber-400': task.delay > 0 && task.delay < 15,
                            'bg-emerald-50/50 hover:bg-emerald-100/50': task.status === 'done' && task.delay === 0,
                            'bg-red-50 hover:bg-red-100/50': task.status === 'failed' && task.delay === 0,
                            'bg-grau-100/50 hover:bg-grau-200/50': task.status === 'skipped' && task.delay === 0,
                            'bg-white hover:bg-grau-50': (task.status === 'pending' || !task.status) && task.delay === 0
                          }">
                        <td class="p-4 w-14 text-center border-r" :class="{
                            'border-red-200': task.delay >= 15,
                            'border-amber-200': task.delay > 0 && task.delay < 15,
                            'border-emerald-100': task.status === 'done' && task.delay === 0,
                            'border-red-100': task.status === 'failed' && task.delay === 0,
                            'border-grau-200': task.status === 'skipped' && task.delay === 0,
                            'border-grau-100': (task.status === 'pending' || !task.status) && task.delay === 0
                        }">
                          <span v-if="task.status === 'done'" class="text-2xl drop-shadow-sm" title="Erledigt">✅</span>
                          <span v-else-if="task.status === 'failed'" class="text-2xl drop-shadow-sm" title="Nicht geschafft">❌</span>
                          <span v-else-if="task.status === 'skipped'" class="text-2xl drop-shadow-sm" title="Übersprungen">⏭️</span>
                          <span v-else class="text-2xl opacity-40 grayscale" title="Ausstehend">⏳</span>
                        </td>
                        <td class="p-4 w-32 font-mono text-[11px] font-bold text-grau-500 hidden sm:table-cell align-top pt-5">{{ task.time }}</td>
                        <td class="p-4 align-top">
                          <div class="font-black text-[13px] mb-1 flex items-center justify-between flex-wrap gap-2" 
                               :class="['done', 'skipped'].includes(task.status) ? 'text-grau-400 line-through' : (task.status === 'failed' ? 'text-red-700' : 'text-grau-800')">
                            <span>{{ task.name }}</span>
                            <span v-if="task.delay >= 15" class="text-[10px] bg-red-600 text-white font-black px-2 py-0.5 rounded uppercase tracking-wider shadow-sm">Kritischer Engpass</span>
                            <span v-else-if="task.delay > 0" class="text-[10px] bg-amber-500 text-white font-black px-2 py-0.5 rounded uppercase tracking-wider shadow-sm">Reibungsverlust</span>
                          </div>
                          <div class="flex flex-wrap gap-2 mt-2">
                            <div v-if="task.failReason" class="text-[11px] font-bold text-red-800 bg-white px-2.5 py-1 rounded-lg border border-red-200 inline-flex items-center gap-1.5 shadow-sm">
                              <span>⚠️</span> <span>{{ task.failReason }}</span>
                            </div>
                            <div v-if="task.note" class="text-[11px] font-bold text-amber-900 bg-white px-2.5 py-1 rounded-lg border border-amber-200 inline-flex items-center gap-1.5 shadow-sm">
                              <span>💬</span> <span>{{ task.note }}</span>
                            </div>
                            <div v-if="task.delay > 0" class="text-[11px] font-black px-2.5 py-1 rounded-lg border inline-flex items-center gap-1 shadow-sm transition"
                                 :class="task.delay >= 15 ? 'bg-red-600 text-white border-red-700 animate-pulse scale-105' : 'bg-amber-100 text-amber-900 border-amber-300'">
                              <span>⏱️</span> <span>+{{ task.delay }} Min Verzögerung</span>
                            </div>
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

              </div>
            </div>
            <div v-else class="bg-white rounded-2xl border border-grau-200 p-12 text-center text-sm font-medium text-grau-400">
              Keine Aufgaben für diesen Tag und Filter gefunden. 👍
            </div>
          </div>
        </div>

      </div>
    </div>
  </div>
</template>

<style>
@media print {
  body * { visibility: hidden; }
  #reportModalPrintable, #reportModalPrintable * { visibility: visible; }
  #reportModalPrintable { position: absolute; left: 0; top: 0; width: 100%; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
}
</style>