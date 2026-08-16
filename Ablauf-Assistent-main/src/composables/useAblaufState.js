// ============================================================
// DATEI: src/composables/useAblaufState.js
// ============================================================

import { ref, reactive, computed, onMounted, onBeforeUnmount, watch, unref, nextTick } from 'vue';
import { io } from "socket.io-client";
import { defaultEmployees } from '../employeeDefaults';
import { defaultFunctionAssignments, defaultAllowedRoles, defaultWeeklyAttendance } from '../dienstplanDefaults';
import { defaultSchedules } from '../rollenDefaults';

// ============================================================================
// 1. GLOBALER ZUSTAND (STATE & REFS)
// ============================================================================

const state = reactive({
  practiceName: "Praxis Rodriguez",
  overtimeBeepInterval: 30,
  roomsConfig: {
    "Labor": { color: "bg-emerald-50 text-emerald-800 border-emerald-200", badge: "bg-emerald-600 text-white", emoji: "🧪" },
    "Anmeldung 1": { color: "bg-blue-50 text-blue-800 border-blue-200", badge: "bg-blue-600 text-white", emoji: "🛎️" },
    "Anmeldung 2": { color: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200", badge: "bg-fuchsia-600 text-white", emoji: "🖥️" },
    "Büro": { color: "bg-amber-50 text-amber-800 border-amber-200", badge: "bg-amber-500 text-slate-900", emoji: "📂" },
    "Hausbesuch (Unterwegs)": { color: "bg-grau-100 text-grau-800 border-grau-300", badge: "bg-grau-600 text-white", emoji: "🚗" },
    "Pause": { color: "bg-red-50 text-red-800 border-red-200", badge: "bg-red-500 text-white", emoji: "☕" },
    "Feierabend": { color: "bg-grau-100 text-grau-400 border-grau-200", badge: "bg-grau-500 text-white", emoji: "🎉" },
    "Freier Tag": { color: "bg-gold-50 text-gold-800 border-gold-200", badge: "bg-gold-300 text-grau-900", emoji: "🏖️" },
    "Springer": { color: "bg-teal-50 text-teal-800 border-teal-200", badge: "bg-teal-600 text-white", emoji: "🔄" }
  },
  
  failCategories: [
    { name: "🚨 Notfall / Akutpatient", requiresText: false },
    { name: "👥 Hohes Patientenaufkommen", requiresText: false },
    { name: "💻 Software / IT hing", requiresText: false },
    { name: "📞 Dauertelefonat / Rückrufe", requiresText: false },
    { name: "🧑‍⚕️ Arzt im Gespräch / fehlte", requiresText: false },
    { name: "📦 Material / Vorrat fehlte", requiresText: false },
    { name: "❓ Sonstiger Grund", requiresText: true }
  ],

  holidays: [
    { date: "2026-10-03", name: "Tag der Deutschen Einheit" },
    { date: "2026-12-25", name: "1. Weihnachtstag" },
    { date: "2026-12-26", name: "2. Weihnachtstag" }
  ],

  employeeData: JSON.parse(JSON.stringify(defaultEmployees)),
  functionAssignments: JSON.parse(JSON.stringify(defaultFunctionAssignments)),
  allowedRoles: JSON.parse(JSON.stringify(defaultAllowedRoles)),
  weeklyAttendance: JSON.parse(JSON.stringify(defaultWeeklyAttendance)),
  earlyFeierabend: {},
  customizableSchedules: JSON.parse(JSON.stringify(defaultSchedules)),
  
  employeeDaySchedules: {},

  userCheckedStates: {},
  taskTimestamps: {},
  taskDelays: {},
  failedTasks: {},
  taskNotes: {},
  customTasks: {},
  phaseStates: {},
  dailyArchive: {},
  lastResetDate: "",
  
  hasSeenConfettiToday: {}
});

const enforceSystemTemplates = () => {
  if (state.overtimeBeepInterval === undefined) {
    state.overtimeBeepInterval = 30;
  }
  
  if (state.customizableSchedules["Sonderzeit MC (13-14 Uhr)"]) {
    delete state.customizableSchedules["Sonderzeit MC (13-14 Uhr)"];
  }
  if (state.customizableSchedules["Donnerstag Büro (12-13 Uhr)"]) {
    delete state.customizableSchedules["Donnerstag Büro (12-13 Uhr)"];
  }
  if (state.functionAssignments["Sonderzeit MC (13-14 Uhr)"]) {
    delete state.functionAssignments["Sonderzeit MC (13-14 Uhr)"];
  }
  if (state.functionAssignments["Donnerstag Büro (12-13 Uhr)"]) {
    delete state.functionAssignments["Donnerstag Büro (12-13 Uhr)"];
  }
  
  if (!state.employeeDaySchedules) {
    state.employeeDaySchedules = {};
  }
  
  if (!state.failCategories || state.failCategories.length === 0) {
    state.failCategories = [
      { name: "🚨 Notfall / Akutpatient", requiresText: false },
      { name: "👥 Hohes Patientenaufkommen", requiresText: false },
      { name: "💻 Software / IT hing", requiresText: false },
      { name: "📞 Dauertelefonat / Rückrufe", requiresText: false },
      { name: "🧑‍⚕️ Arzt im Gespräch / fehlte", requiresText: false },
      { name: "📦 Material / Vorrat fehlte", requiresText: false },
      { name: "❓ Sonstiger Grund", requiresText: true }
    ];
  } else if (typeof state.failCategories[0] === 'string') {
    state.failCategories = state.failCategories.map(cat => ({
      name: cat,
      requiresText: cat === "❓ Sonstiger Grund" || cat.toLowerCase().includes("sonstig")
    }));
  }
  if (!state.holidays) {
    state.holidays = [];
  }
  if (!state.hasSeenConfettiToday) {
    state.hasSeenConfettiToday = {};
  }
};

// UI STATI & MODALS
const isTestMode = ref(localStorage.getItem('mfa_sim_active') === 'true');
const simulatedDay = ref(localStorage.getItem('mfa_sim_day') || "Mo");
const simulatedTime = ref(localStorage.getItem('mfa_sim_time') || "08:15");

const loggedInUser = ref(localStorage.getItem('mfa_active_user') || null);
const activeMfa = ref(localStorage.getItem('mfa_active_user') || null);
const activeBlockIndex = ref(0);

const initialUser = localStorage.getItem('mfa_active_user');
const activeView = ref(
  initialUser && state.employeeData[initialUser]?.role === 'admin' ? 'admin_radar' : 'phase'
);

const realTime = ref(new Date());
const adminSelectedFunction = ref(Object.keys(state.customizableSchedules)[0] || "MFA Labor");
const toasts = ref([]);

// REPORTING REFS
const reportModalOpen = ref(false);
const reportViewMode = ref("month"); 
const selectedReportMonth = ref(new Date().toISOString().slice(0, 7));
const selectedReportDate = ref(new Date().toISOString().slice(0, 10));
const selectedReportMfa = ref("Alle");

const newEmp = reactive({ id: "", firstName: "", lastName: "", role: "mfa", password: "" });
const newPhase = reactive({ time: "", room: "Labor", firstTask: "" });
const newStandardTasks = reactive({});
const newRoom = reactive({ name: "", emoji: "📍" });
const newFailCategory = reactive({ name: "", requiresText: false });
const newHoliday = reactive({ startDate: "", endDate: "", name: "" });
const editingTaskKey = ref(null);
const editingTaskValue = ref("");
const quickTasks = reactive({});
const newCustomTask = reactive({ recipient: "MC", time: "08:00 - 08:20", task: "" });
const newRoleName = ref("");

const confirmModal = reactive({ show: false, title: "", text: "", onConfirm: () => {} });
const noteModal = reactive({ show: false, uid: "", taskName: "", value: "" });
const renameRoleModal = reactive({ show: false, value: "" });
const exportCodeModal = reactive({ show: false, code: "" });

const failModal = reactive({ 
  show: false, 
  uid: "", 
  taskName: "", 
  value: "", 
  category: "", 
  get categories() { return state.failCategories; },
  mfa: "", 
  bIdx: -1, 
  tIdx: -1 
});

// SYSTEM & NETZWERK
const syncStatusText = ref("Suche Praxisserver...");
const syncStatusDotClass = ref("bg-amber-500");
let socket = null;
let syncActive = false;
let audioCtx = null;
let clockInterval = null;
let isSetupComplete = false;
let lastOvertimeBeep = 0;

// ============================================================================
// 2. COMPUTED PROPERTIES (GETTER)
// ============================================================================

const isLoggedIn = computed(() => loggedInUser.value !== null);
const isAdminActive = computed(() => state.employeeData[unref(activeMfa)]?.role === "admin");

const sortedEmployeeList = computed(() => {
  return Object.keys(state.employeeData).sort((a, b) => {
    return state.employeeData[b].role.localeCompare(state.employeeData[a].role);
  });
});
const realMfas = computed(() => sortedEmployeeList.value.filter(m => state.employeeData[m].role !== 'admin'));

const currentDay = computed(() => {
  if (isTestMode.value) return unref(simulatedDay);
  return ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][realTime.value.getDay()] || "Mo";
});

const formattedRealTime = computed(() => {
  const h = String(realTime.value.getHours()).padStart(2, '0');
  const m = String(realTime.value.getMinutes()).padStart(2, '0');
  const s = String(realTime.value.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
});

const currentTimeMinutes = computed(() => {
  if (isTestMode.value) {
    const [h, m] = unref(simulatedTime).split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  }
  return realTime.value.getHours() * 60 + realTime.value.getMinutes();
});

const getTodayDateString = () => {
  const now = realTime.value;
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
};

const isPracticeClosedDate = (dateStr, dayOfWeekStr) => {
  if (dayOfWeekStr === "Sa" || dayOfWeekStr === "So") return { closed: true, reason: "Wochenende" };
  const holiday = state.holidays?.find(h => h.date === dateStr);
  if (holiday) return { closed: true, reason: holiday.name };
  return { closed: false, reason: "" };
};

const isPracticeClosedToday = computed(() => {
  if (isTestMode.value) {
    if (simulatedDay.value === "Sa" || simulatedDay.value === "So") return { closed: true, reason: "Wochenende (Simulation)" };
    return { closed: false, reason: "" };
  }
  return isPracticeClosedDate(getTodayDateString(), currentDay.value);
});

const isMfaOffOnDate = (dateStr, mfa) => {
  const resolvedMfa = unref(mfa);
  if (state.employeeData[resolvedMfa]?.role === 'admin') return false;
  const [year, month, day] = dateStr.split('-');
  const dateObj = new Date(year, parseInt(month, 10) - 1, parseInt(day, 10));
  const dayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dateObj.getDay()];
  return state.weeklyAttendance[resolvedMfa]?.[dayShort] === false;
};

const archivedDaysList = computed(() => {
  const dates = Object.keys(state.dailyArchive || {}).sort().reverse();
  return dates.map(dateStr => {
    const dayObj = state.dailyArchive[dateStr];
    let total = 0, done = 0;
    realMfas.value.forEach(mfa => {
      if (dayObj?.[mfa]) {
        total += dayObj[mfa].total || 0;
        done += dayObj[mfa].done || 0;
      }
    });
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    return { dateStr, total, done, percent };
  });
});

const dailyReportKPIs = computed(() => {
  let total = 0, done = 0;
  const targetDate = selectedReportDate.value;
  const todayStr = getTodayDateString();
  const mfaFilter = selectedReportMfa.value;

  if (targetDate === todayStr) {
    if (!isPracticeClosedToday.value.closed) {
      realMfas.value.forEach(mfa => {
        if (mfaFilter === "Alle" || mfa === mfaFilter) {
          if (!isMfaOffOnDate(todayStr, mfa)) {
            const stats = getMfaCompletionStats(mfa);
            total += stats.total;
            done += stats.done;
          }
        }
      });
    }
  } else {
    const archiveDay = state.dailyArchive[targetDate];
    if (archiveDay) {
      Object.keys(archiveDay).forEach(key => {
        if (key !== 'notes' && key !== 'failed' && key !== 'delays' && key !== 'checked') {
          if (mfaFilter === "Alle" || key === mfaFilter) {
            if (!isMfaOffOnDate(targetDate, key)) {
              const mfaStats = archiveDay[key];
              if (mfaStats && typeof mfaStats === 'object' && mfaStats.total !== undefined) {
                total += mfaStats.total || 0;
                done += mfaStats.done || 0;
              }
            }
          }
        }
      });
    }
  }
  return { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
});

const weekdayPerformance = computed(() => {
  const [year, month] = selectedReportMonth.value.split('-');
  const daysInMonth = new Date(year, parseInt(month, 10), 0).getDate();
  const mfaFilter = selectedReportMfa.value;
  const todayStr = getTodayDateString();

  const statsByDay = {
    Mo: { total: 0, done: 0 },
    Di: { total: 0, done: 0 },
    Mi: { total: 0, done: 0 },
    Do: { total: 0, done: 0 },
    Fr: { total: 0, done: 0 }
  };

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${month}-${String(d).padStart(2, '0')}`;
    const dateObj = new Date(year, parseInt(month, 10) - 1, d);
    const dayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dateObj.getDay()];

    if (!statsByDay[dayShort]) continue;
    if (isPracticeClosedDate(dateStr, dayShort).closed) continue;

    if (dateStr === todayStr && !isPracticeClosedToday.value.closed) {
      realMfas.value.forEach(mfa => {
        if (mfaFilter === "Alle" || mfa === mfaFilter) {
          if (!isMfaOffOnDate(dateStr, mfa)) {
            const st = getMfaCompletionStats(mfa);
            statsByDay[dayShort].total += st.total;
            statsByDay[dayShort].done += st.done;
          }
        }
      });
    } else {
      const archDay = state.dailyArchive[dateStr];
      if (archDay) {
        Object.keys(archDay).forEach(key => {
          if (key !== 'notes' && key !== 'failed' && key !== 'delays' && key !== 'checked') {
            if (mfaFilter === "Alle" || key === mfaFilter) {
              if (!isMfaOffOnDate(dateStr, key)) {
                const st = archDay[key];
                if (st && st.total !== undefined) {
                  statsByDay[dayShort].total += st.total || 0;
                  statsByDay[dayShort].done += st.done || 0;
                }
              }
            }
          }
        });
      }
    }
  }

  return Object.keys(statsByDay).map(day => {
    const t = statsByDay[day].total;
    const d = statsByDay[day].done;
    return {
      day,
      total: t,
      done: d,
      percent: t > 0 ? Math.round((d / t) * 100) : 0
    };
  });
});

const monthlyKPIs = computed(() => {
  let total = 0, done = 0;
  const [year, month] = selectedReportMonth.value.split('-');
  const prefix = `${year}-${month.padStart(2, '0')}`;
  const mfaFilter = selectedReportMfa.value;

  Object.keys(state.dailyArchive).forEach(dateStr => {
    if (dateStr.startsWith(prefix)) {
      Object.keys(state.dailyArchive[dateStr]).forEach(key => {
        if (key !== 'notes' && key !== 'failed' && key !== 'delays' && key !== 'checked') {
          if (mfaFilter === "Alle" || key === mfaFilter) {
            if (!isMfaOffOnDate(dateStr, key)) {
              const mfaStats = state.dailyArchive[dateStr][key];
              if(mfaStats && typeof mfaStats === 'object' && mfaStats.total !== undefined) {
                total += mfaStats.total || 0; 
                done += mfaStats.done || 0;
              }
            }
          }
        }
      });
    }
  });

  const now = realTime.value || new Date();
  if (year === String(now.getFullYear()) && month === String(now.getMonth() + 1).padStart(2, '0')) {
    if (!isPracticeClosedToday.value.closed) {
      const todayStr = getTodayDateString();
      realMfas.value.forEach(mfa => {
        if (mfaFilter === "Alle" || mfa === mfaFilter) {
          if (!isMfaOffOnDate(todayStr, mfa)) {
            const stats = getMfaCompletionStats(mfa);
            total += stats.total;
            done += stats.done;
          }
        }
      });
    }
  }

  return { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
});

const reportProblemTasks = computed(() => {
  const counts = {};
  const reasons = {};
  const isDay = reportViewMode.value === 'day';
  const targetPrefix = isDay ? selectedReportDate.value : selectedReportMonth.value;
  const todayStr = getTodayDateString();

  const addFails = (failsObj, dateStr) => {
    Object.keys(failsObj || {}).forEach(key => {
      const f = failsObj[key];
      if (f && f.taskName && f.mfa) { 
        if (selectedReportMfa.value === "Alle" || f.mfa === selectedReportMfa.value) {
          if (!isMfaOffOnDate(dateStr, f.mfa)) {
            const name = `${f.taskName} (${f.mfa})`; 
            counts[name] = (counts[name] || 0) + 1;
            if (f.reason) reasons[name] = f.reason;
          }
        }
      }
    });
  };

  Object.keys(state.dailyArchive).forEach(dateKey => {
    if (dateKey.startsWith(targetPrefix) && state.dailyArchive[dateKey].failed) {
      addFails(state.dailyArchive[dateKey].failed, dateKey);
    }
  });

  if ((isDay && selectedReportDate.value === todayStr) || (!isDay && targetPrefix === todayStr.slice(0, 7))) {
    addFails(state.failedTasks, todayStr);
  }

  return Object.keys(counts)
    .map(name => ({ name, count: counts[name], lastReason: reasons[name] || '' }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
});

const reportTimeDrainers = computed(() => {
  const list = [];
  const isDay = reportViewMode.value === 'day';
  const targetPrefix = isDay ? selectedReportDate.value : selectedReportMonth.value;
  const todayStr = getTodayDateString();

  const addDelays = (delaysObj, dateStr) => {
    Object.keys(delaysObj || {}).forEach(key => {
      const d = delaysObj[key];
      if (d && d.min > 0 && d.mfa) {
        if (selectedReportMfa.value === "Alle" || d.mfa === selectedReportMfa.value) {
          if (!isMfaOffOnDate(dateStr, d.mfa)) {
            list.push({ name: `${d.taskName} (${d.mfa}, Schicht: ${d.time})`, avgOvertime: d.min });
          }
        }
      }
    });
  };

  Object.keys(state.dailyArchive).forEach(dateKey => {
    if (dateKey.startsWith(targetPrefix) && state.dailyArchive[dateKey].delays) {
      addDelays(state.dailyArchive[dateKey].delays, dateKey);
    }
  });

  if ((isDay && selectedReportDate.value === todayStr) || (!isDay && targetPrefix === todayStr.slice(0, 7))) {
    addDelays(state.taskDelays, todayStr);
  }

  return list.sort((a, b) => b.avgOvertime - a.avgOvertime).slice(0, 10);
});

const reportDailyDetailedTasks = computed(() => {
  if (reportViewMode.value !== 'day') return [];
  
  const targetDate = selectedReportDate.value;
  const todayStr = getTodayDateString();
  const mfaFilter = selectedReportMfa.value;

  const isToday = targetDate === todayStr;
  const archiveData = state.dailyArchive[targetDate] || {};
  const checkedData = isToday ? state.userCheckedStates : (archiveData.checked || {});
  const notesData = isToday ? state.taskNotes : (archiveData.notes || {});
  const failsData = isToday ? state.failedTasks : (archiveData.failed || {});
  const delaysData = isToday ? state.taskDelays : (archiveData.delays || {});

  const result = [];

  realMfas.value.forEach(mfa => {
    if (mfaFilter !== "Alle" && mfa !== mfaFilter) return;

    const dateObj = new Date(targetDate);
    const dayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dateObj.getDay()];
    
    if (isPracticeClosedDate(targetDate, dayShort).closed) return;
    if (isMfaOffOnDate(targetDate, mfa)) return; 

    const { schedule, currentFunction } = getMfaActiveScheduleAndFunction(mfa, dayShort);
    const mfaTasks = [];
    let total = 0, done = 0;

    schedule.forEach((phase, bIdx) => {
      if (!phase.tasks) return;
      phase.tasks.forEach((taskName, tIdx) => {
         total++;
         const key = `${dayShort}_${mfa}_${bIdx}_${tIdx}`;
         const status = checkedData[key] || 'pending';
         if (['done', 'failed', 'skipped'].includes(status)) done++;

         const noteRaw = notesData[key] || "";
         const failReasonRaw = failsData[key]?.reason || "";
         
         const failReason = failReasonRaw;
         const note = (noteRaw === failReasonRaw) ? "" : noteRaw;

         const delay = delaysData[key]?.min || 0;

         mfaTasks.push({
           time: phase.time || 'Unbekannt',
           room: phase.room || '',
           name: taskName,
           status,
           note,
           failReason,
           delay
         });
      });
    });

    if (mfaTasks.length > 0) {
      result.push({
        mfa,
        role: currentFunction,
        stats: { total, done, percent: total > 0 ? Math.round((done/total)*100) : 0 },
        tasks: mfaTasks
      });
    }
  });

  return result;
});

const daysInCurrentMonth = computed(() => {
  const [year, month] = selectedReportMonth.value.split('-');
  return new Date(year, parseInt(month, 10), 0).getDate();
});

const currentMonthName = computed(() => {
  const [year, month] = selectedReportMonth.value.split('-');
  const date = new Date(year, parseInt(month, 10) - 1, 1);
  return date.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
});

// ============================================================================
// 3. SOUND & UI UTILITIES
// ============================================================================

const playSound = (type) => {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'done') {
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
      osc.start(); osc.stop(audioCtx.currentTime + 0.3);
    } else if (type === 'overtime') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      gain.gain.setValueAtTime(0.03, audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
      osc.start(); osc.stop(audioCtx.currentTime + 0.25);
    }
  } catch (e) { /* ignore */ }
};

const addToast = (text) => {
  const id = Date.now();
  toasts.value.push({ id, text });
  setTimeout(() => removeToast(id), 4000);
};

const removeToast = (id) => { toasts.value = toasts.value.filter(t => t.id !== id); };

const generateSchedulesCode = () => {
  const jsonStr = JSON.stringify(state.customizableSchedules, null, 2);
  exportCodeModal.code = `// Hier legst du einmalig die Werkseinstellungen für alle Arbeitsabläufe fest.\n// Das ist der unzerstörbare Standard, falls die Datenbank je gelöscht wird.\n\nexport const defaultSchedules = ${jsonStr};\n`;
  exportCodeModal.show = true;
};

const copyExportCode = () => {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(exportCodeModal.code).then(() => { addToast("📋 Code erfolgreich kopiert!"); });
  } else {
    const textArea = document.createElement("textarea");
    textArea.value = exportCodeModal.code;
    document.body.appendChild(textArea);
    textArea.focus(); textArea.select();
    try { 
      document.execCommand('copy'); 
      addToast("📋 Code erfolgreich kopiert!"); 
    } catch (err) { 
      addToast("⚠️ Bitte Text manuell kopieren."); 
    }
    document.body.removeChild(textArea);
  }
};

// ============================================================================
// 4. DATEN, SYNC & LOKALER SERVER
// ============================================================================

const login = (userId, pwd) => {
  const user = state.employeeData[userId];
  if (user && !user.password) { user.password = user.role === 'admin' ? 'ADMIN' : 'Pass123!'; saveState(); }
  if (user && user.password === pwd) {
    loggedInUser.value = userId; 
    activeMfa.value = userId;
    activeView.value = user.role === 'admin' ? 'admin_radar' : 'phase';
    localStorage.setItem('mfa_active_user', userId); 
    saveState(); 
    return true;
  }
  return false;
};

const logout = () => {
  loggedInUser.value = null; activeMfa.value = null;
  localStorage.removeItem('mfa_active_user'); saveState(); window.location.reload();
};

const saveState = async () => {
  const currentScroll = window.scrollY;
  localStorage.setItem('mfa_sim_active', isTestMode.value); localStorage.setItem('mfa_sim_day', simulatedDay.value); localStorage.setItem('mfa_sim_time', simulatedTime.value);
  if (socket && syncActive) { socket.emit('update-state', state); }
  else { localStorage.setItem('mfa_v62_vue_states', JSON.stringify(state)); }
  await nextTick(); window.scrollTo({ top: currentScroll, behavior: 'instant' });
};

// ============================================================================
// 5. MITARBEITER & AUFGABEN LOGIK
// ============================================================================

const getEmployeeFullName = (mfa) => {
  const resolvedMfa = unref(mfa); const emp = state.employeeData[resolvedMfa];
  return emp ? `${emp.firstName} ${emp.lastName}`.trim() : resolvedMfa;
};

const getEmployeeSubRole = (mfa) => {
  const resolvedMfa = unref(mfa);
  if (state.employeeData[resolvedMfa]?.role === 'admin') return 'Admin';
  return Object.keys(state.functionAssignments).find(k => state.functionAssignments[k] === resolvedMfa) || "MFA";
};

const isEmployeeFreeToday = (mfa) => {
  if (isPracticeClosedToday.value.closed) return true;
  const resolvedMfa = unref(mfa);
  if (state.employeeData[resolvedMfa]?.role === 'admin') return false;
  return state.weeklyAttendance[resolvedMfa]?.[currentDay.value] === false;
};

// ============================================================================
// DIE ÜBERARBEITETE SPRINGER- & DIENSTPLANLOGIK
// ============================================================================

const getSpringerSubstitution = (dayKey) => {
  // 1. Zuerst prüfen wir, wer im regulären Dienstplan fehlt
  for (let role of Object.keys(state.functionAssignments)) {
    if (!role.toLowerCase().includes('springer')) {
      let assignedMfa = state.functionAssignments[role];
      if (assignedMfa && assignedMfa !== 'Frei' && state.employeeData[assignedMfa]?.role !== 'admin') {
        if (state.weeklyAttendance[assignedMfa]?.[dayKey] === false) {
          return { targetRole: role, targetMfa: assignedMfa };
        }
      }
    }
  }

  // 2. Erweitert: Suche nach JEDER Haupt-MFA, die heute fehlt 
  const realMfas = Object.keys(state.employeeData).filter(m => state.employeeData[m].role !== 'admin');
  for (let mfa of realMfas) {
    if (state.weeklyAttendance[mfa]?.[dayKey] === false) {
       let usualRole = Object.keys(state.functionAssignments).find(k => state.functionAssignments[k] === mfa) || "MFA Anmeldung";
       return { targetRole: usualRole, targetMfa: mfa };
    }
  }

  return null; // Niemand fehlt heute!
};

const getMfaActiveScheduleAndFunction = (mfa, customDayStr = null) => {
  try {
    enforceSystemTemplates();
    const resolvedMfa = unref(mfa);
    const dayKey = customDayStr || currentDay.value;
    
    let baseRole = state.employeeData[resolvedMfa]?.role === 'admin'
      ? unref(adminSelectedFunction)
      : Object.keys(state.functionAssignments).find(k => state.functionAssignments[k] === resolvedMfa);

    if (!baseRole && resolvedMfa !== 'CS') {
      return { schedule: [], currentFunction: "Pause/Bereitschaft" };
    }

    let displayFunction = baseRole || "MFA";
    let scheduleRaw = [];
    let targetRole = baseRole;
    let targetEmp = resolvedMfa;

    const getBlockStartMin = (timeStr) => {
      if (!timeStr || !timeStr.includes(' - ')) return 0;
      const parts = timeStr.split(' - ');
      const [sh, sm] = parts[0].split(':').map(Number);
      return (sh || 0) * 60 + (sm || 0);
    };

    function blockTime(b) { return b ? (b.time || b.zeit) : ''; }

    const originalCsRole = Object.keys(state.functionAssignments).find(k => state.functionAssignments[k] === 'CS');
    const originalBueroMfa = state.functionAssignments["MFA Büro"] || "MC";

    if (state.employeeData[resolvedMfa]?.role !== 'admin') {
      
      // 1. Hat die MFA für DIESE Basis-Rolle (z.B. Springer) einen eigenen Spezialplan?
      const specialScheduleList = state.employeeDaySchedules?.[resolvedMfa]?.[baseRole]?.[dayKey];
      const hasSpecialSchedule = specialScheduleList && specialScheduleList.length > 0;

      if (hasSpecialSchedule) {
        scheduleRaw = specialScheduleList;
        
        // Anzeige-Text anpassen
        if (baseRole && baseRole.toLowerCase().includes('springer')) {
          const sub = getSpringerSubstitution(dayKey);
          if (sub) {
            displayFunction = `Springer (vertritt ${sub.targetMfa} / Spezialplan)`;
          } else {
            displayFunction = `${baseRole} (Spezialplan ${dayKey})`;
          }
        } else {
          displayFunction = `${baseRole} (Spezialplan ${dayKey})`;
        }
      } 
      else {
        // 2. Kein Spezialplan -> Standard-Logik & Vertretung laden
        if (baseRole && baseRole.toLowerCase().includes('springer')) {
          const substitution = getSpringerSubstitution(dayKey);
          if (substitution) {
            targetRole = substitution.targetRole;
            targetEmp = substitution.targetMfa;
            displayFunction = `Springer (vertritt ${substitution.targetMfa})`;
          }
        }

        if (targetEmp === 'CS') {
          const myMorningRole = targetRole || "MFA Anmeldung";
          const morningBlocks = (state.customizableSchedules[myMorningRole] || []).filter(b => getBlockStartMin(blockTime(b)) < 720);
          const afternoonBlocks = (state.customizableSchedules["MFA Büro"] || []).filter(b => getBlockStartMin(blockTime(b)) >= 720);
          scheduleRaw = [...morningBlocks, ...afternoonBlocks];
          if (!displayFunction.includes('vertritt')) displayFunction = `${myMorningRole} / ab 12 Uhr Büro`;
        }
        else if (targetEmp === originalBueroMfa && !baseRole.toLowerCase().includes('springer')) {
          const morningBlocks = (state.customizableSchedules["MFA Büro"] || []).filter(b => getBlockStartMin(blockTime(b)) < 720);
          let middayBlocks = [];
          
          middayBlocks = originalCsRole ? (state.customizableSchedules[originalCsRole] || []).filter(b => {
            const start = getBlockStartMin(blockTime(b));
            return start >= 720 && start < 780;
          }) : [];

          const afternoonBlocks = (state.customizableSchedules["MFA Büro"] || []).filter(b => getBlockStartMin(blockTime(b)) >= 780);
          scheduleRaw = [...morningBlocks, ...middayBlocks, ...afternoonBlocks];

          if (!displayFunction.includes('vertritt')) {
            displayFunction = `MFA Büro / 12-13 Uhr ${originalCsRole || 'Vertretung'}`;
          }
        }
        else {
          scheduleRaw = state.customizableSchedules[targetRole] || [];
        }
      }
    } else {
      scheduleRaw = state.customizableSchedules[baseRole] || [];
    }

    let schedule = JSON.parse(JSON.stringify(scheduleRaw));

    if (state.earlyFeierabend?.[resolvedMfa]) {
      schedule = schedule.filter(b => getBlockStartMin(blockTime(b)) < 720);
    }

    schedule = schedule.map(block => { if (!block.tasks) block.tasks = []; return block; });

    schedule.forEach(block => {
      if (block && blockTime(block)) {
        const key = `${dayKey}||${resolvedMfa}||${blockTime(block)}`;
        if (state.customTasks[key]) block.tasks.push(...state.customTasks[key]);
      }
    });

    return { schedule, currentFunction: displayFunction };
  } catch (e) { 
    return { schedule: [], currentFunction: "Systemfehler" }; 
  }
};

const getMfaCurrentStatus = (mfa) => {
  try {
    const resolvedMfa = unref(mfa);
    if (isPracticeClosedToday.value.closed) return { room: isPracticeClosedToday.value.reason, time: "", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] };
    const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa);
    if (isEmployeeFreeToday(resolvedMfa)) return { room: "Freier Tag", time: "", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] };

    const curMin = currentTimeMinutes.value;
    let activeBlock = null;
    let blockIdx = -1;

    for (let i = 0; i < schedule.length; i++) {
      if (!schedule[i]?.time || !schedule[i].time.includes(' - ')) continue;
      const parts = schedule[i].time.split(' - ');
      const [sh, sm] = parts[0].split(':').map(Number);
      const [eh, em] = parts[1].split(':').map(Number);

      const startMin = sh * 60 + sm;
      const endMin = eh * 60 + em;

      if (curMin >= startMin && curMin < endMin) {
        activeBlock = schedule[i]; blockIdx = i;
        const pKey = `${currentDay.value}_${resolvedMfa}_${i}`;
        if (!state.phaseStates[pKey]) state.phaseStates[pKey] = {};
        if (!state.phaseStates[pKey].start) state.phaseStates[pKey].start = Date.now();
        break;
      }
    }

    if (!activeBlock) return { room: "Feierabend", time: "", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] };

    let nextInfo = "Danach: Feierabend 🎉";
    if (blockIdx + 1 < schedule.length && schedule[blockIdx + 1]?.time) {
      const next = schedule[blockIdx + 1];
      nextInfo = `🔜 Danach: ${next.room || 'Unbekannt'} (${next.time.split(' - ')[0]} Uhr)`;
    }

    return { room: activeBlock.room || "Unbekannt", time: activeBlock.time || "", tasks: activeBlock.tasks || [], nextInfo, blockIndex: blockIdx, activeBlockTasks: activeBlock.tasks || [] };
  } catch (e) { 
    return { room: "Fehler", time: "", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] }; 
  }
};

const getMfaRadarStatus = (mfa) => {
  try {
    const resolvedMfa = unref(mfa);
    if (isPracticeClosedToday.value.closed) return { isFree: true, closedReason: isPracticeClosedToday.value.reason };
    if (isEmployeeFreeToday(resolvedMfa)) return { isFree: true };

    const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa);
    const curMin = currentTimeMinutes.value;
    let targetBlock = null;
    let blockIdx = -1;
    let isDelayed = false;

    for (let i = 0; i < schedule.length; i++) {
      if (!schedule[i]?.time || !schedule[i].time.includes(' - ')) continue;
      const parts = schedule[i].time.split(' - ');
      const [sh, sm] = parts[0].split(':').map(Number);
      const [eh, em] = parts[1].split(':').map(Number);
      const startMin = sh * 60 + sm;
      const endMin = eh * 60 + em;

      if (startMin <= curMin) {
        const block = schedule[i];
        let allDone = true;
        if (block.tasks && block.tasks.length > 0) {
          allDone = block.tasks.every((_, tIdx) => {
            const stateStr = state.userCheckedStates[`${currentDay.value}_${resolvedMfa}_${i}_${tIdx}`];
            return ['done', 'failed', 'skipped'].includes(stateStr);
          });
        }

        if (!allDone) {
          targetBlock = block;
          blockIdx = i;
          isDelayed = endMin <= curMin; 
          break;
        }
      }
    }

    if (!targetBlock) {
      for (let i = 0; i < schedule.length; i++) {
        if (!schedule[i]?.time || !schedule[i].time.includes(' - ')) continue;
        const parts = schedule[i].time.split(' - ');
        const [sh, sm] = parts[0].split(':').map(Number);
        const [eh, em] = parts[1].split(':').map(Number);
        if (curMin < (eh * 60 + em)) {
          targetBlock = schedule[i]; blockIdx = i; isDelayed = false; break;
        }
      }
    }

    if (!targetBlock) return { isFeierabend: true };

    let nextInfo = "Danach: Feierabend 🎉";
    if (blockIdx + 1 < schedule.length && schedule[blockIdx + 1]?.time) {
      const next = schedule[blockIdx + 1];
      nextInfo = `🔜 Danach: ${next.room || 'Unbekannt'} (${next.time.split(' - ')[0]} Uhr)`;
    }

    return {
      room: targetBlock.room || "Unbekannt",
      time: targetBlock.time || "",
      tasks: targetBlock.tasks || [],
      nextInfo,
      blockIndex: blockIdx,
      isDelayed
    };
  } catch (e) { 
    return { isFeierabend: true }; 
  }
};


const getMfaCompletionStats = (mfa, customDayStr = null) => {
  try {
    const resolvedMfa = unref(mfa);
    const dayKey = customDayStr || currentDay.value;

    if (isPracticeClosedToday.value.closed && !customDayStr) return { total: 0, done: 0, percent: 0 };
    
    if (state.employeeData[resolvedMfa]?.role !== 'admin') {
      if (state.weeklyAttendance[resolvedMfa]?.[dayKey] === false) {
        return { total: 0, done: 0, percent: 0 };
      }
    }

    const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa, dayKey);
    let total = 0, done = 0;
    schedule.forEach((phase, pIdx) => {
      if(phase?.tasks) {
        phase.tasks.forEach((_, tIdx) => {
          total++;
          if (['done', 'failed', 'skipped'].includes(state.userCheckedStates[`${dayKey}_${resolvedMfa}_${pIdx}_${tIdx}`])) done++;
        });
      }
    });
    return { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
  } catch (e) { 
    return { total: 0, done: 0, percent: 0 }; 
  }
};

const getActiveBlock = (mfa) => {
  const resolvedMfa = unref(mfa);
  const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa);
  if (!schedule || schedule.length === 0) return null;
  return schedule[unref(activeBlockIndex)] || schedule[0];
};

const toggleTaskChecked = (mfa, bIdx, tIdx, targetState, reasonText = null) => {
  try {
    const resolvedMfa = unref(mfa);
    const key = `${currentDay.value}_${resolvedMfa}_${bIdx}_${tIdx}`;

    if (state.userCheckedStates[key] === targetState && !reasonText) {
      delete state.userCheckedStates[key];
      delete state.taskTimestamps[key];
      delete state.taskDelays[key];
      delete state.failedTasks[key];
    } else {
      state.userCheckedStates[key] = targetState;
      const block = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[bIdx];
      const taskName = block?.tasks?.[tIdx] || "Aufgabe";

      const now = new Date();
      state.taskTimestamps[key] = `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')} Uhr`;

      if (block?.time?.includes(' - ')) {
        const [eh, em] = block.time.split(' - ')[1].split(':').map(Number);
        if (!isNaN(eh) && !isNaN(em)) {
          const plannedEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), eh, em).getTime();
          const nowMs = now.getTime();
          if (nowMs > plannedEnd) {
            const delayMin = Math.round((nowMs - plannedEnd) / 60000);
            if (delayMin > 0) {
              state.taskDelays[key] = { min: delayMin, taskName, mfa: resolvedMfa, time: block.time };
            }
          } else {
            delete state.taskDelays[key];
          }
        }
      }

      if (targetState === 'failed') {
        state.failedTasks[key] = { taskName, mfa: resolvedMfa, reason: reasonText || state.taskNotes[key] || "" };
      } else {
        delete state.failedTasks[key];
      }
    }

    const pKey = `${currentDay.value}_${resolvedMfa}_${bIdx}`;
    if (!state.phaseStates[pKey]) state.phaseStates[pKey] = {};

    const blockSched = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[bIdx];
    if (blockSched && blockSched.tasks) {
      const allDone = blockSched.tasks.every((_, idx) => ['done', 'failed', 'skipped'].includes(state.userCheckedStates[`${currentDay.value}_${resolvedMfa}_${bIdx}_${idx}`]));
      if (allDone) {
        state.phaseStates[pKey].stop = Date.now();
        if(targetState === 'done') playSound('done');
      } else {
        delete state.phaseStates[pKey].stop;
      }
      if (!state.phaseStates[pKey].start) state.phaseStates[pKey].start = Date.now();
    }
    saveState();
  } catch (e) { /* ignore */ }
};

const triggerFailTask = (mfa, bIdx, tIdx, taskName) => {
  const resolvedMfa = unref(mfa);
  const key = `${currentDay.value}_${resolvedMfa}_${bIdx}_${tIdx}`;

  if (state.userCheckedStates[key] === 'failed') {
    toggleTaskChecked(resolvedMfa, bIdx, tIdx, 'failed');
  } else {
    failModal.mfa = resolvedMfa;
    failModal.bIdx = bIdx;
    failModal.tIdx = tIdx;
    failModal.taskName = taskName;
    failModal.uid = key;
    failModal.category = "";
    failModal.value = "";
    failModal.show = true;
  }
};

const saveFailTask = () => {
  if (!failModal.category) {
    return addToast("⚠️ Bitte wähle zwingend einen Grund aus!");
  }

  const selectedCatObj = state.failCategories.find(c => c.name === failModal.category);
  const isRequired = selectedCatObj ? selectedCatObj.requiresText : false;

  if (isRequired && !failModal.value.trim()) {
    return addToast("⚠️ Bitte bei diesem Grund zwingend eine Beschreibung eintragen!");
  }

  let combinedReason = "";
  if (failModal.category) {
    combinedReason = failModal.value.trim() ? `${failModal.category}: ${failModal.value.trim()}` : failModal.category;
  } else {
    combinedReason = failModal.value.trim();
  }

  state.taskNotes[failModal.uid] = combinedReason;
  toggleTaskChecked(failModal.mfa, failModal.bIdx, failModal.tIdx, 'failed', combinedReason);
  failModal.show = false;
  saveState();
};

const getTaskTimestamp = (mfa, bIdx, tIdx) => state.taskTimestamps[`${currentDay.value}_${unref(mfa)}_${bIdx}_${tIdx}`] || "";
const getTaskDelay = (mfa, bIdx, tIdx) => state.taskDelays[`${currentDay.value}_${unref(mfa)}_${bIdx}_${tIdx}`]?.min || 0;
const getPhaseOverdue = (mfa, bIdx) => state.phaseStates[`${currentDay.value}_${unref(mfa)}_${bIdx}`]?.overdueMin || 0;

const getTaskCheckedState = (mfa, bIdx, tIdx) => state.userCheckedStates[`${currentDay.value}_${unref(mfa)}_${bIdx}_${tIdx}`] || 'pending';
const getTaskTextClass = (mfa, bIdx, tIdx) => {
  const s = getTaskCheckedState(mfa, bIdx, tIdx);
  if (s === 'done') return 'line-through text-grau-400';
  if (s === 'failed') return 'line-through text-red-500';
  if (s === 'skipped') return 'line-through text-grau-400';
  return 'text-grau-700';
};
const getTaskContainerClass = (mfa, bIdx, tIdx) => {
  const s = getTaskCheckedState(mfa, bIdx, tIdx);
  if (s === 'done') return 'bg-emerald-50 border-emerald-200 opacity-80';
  if (s === 'failed') return 'bg-red-50 border-red-200 opacity-90';
  if (s === 'skipped') return 'bg-grau-50 border-grau-200 opacity-80';
  return 'bg-white border-gold-300 shadow-xs ring-1 ring-gold-200/50';
};

const getTaskNote = (mfa, bIdx, tIdx) => state.taskNotes[`${currentDay.value}_${unref(mfa)}_${bIdx}_${tIdx}`] || "";
const navigateBlock = (dir) => {
  const { schedule } = getMfaActiveScheduleAndFunction(activeMfa.value);
  let idx = activeBlockIndex.value + dir;
  if (idx >= 0 && idx < schedule.length) activeBlockIndex.value = idx;
};

const getPhaseBadgeText = (mfa, bIdx) => {
  const resolvedMfa = unref(mfa);
  const key = `${currentDay.value}_${resolvedMfa}_${bIdx}`;
  if (state.phaseStates[key]?.stop) return "Erledigt";

  const block = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[bIdx];
  if (block?.time?.includes(' - ')) {
    const [sh, sm] = block.time.split(' - ')[0].split(':').map(Number);
    if (!isNaN(sh) && !isNaN(sm)) {
      if (currentTimeMinutes.value >= (sh * 60 + sm)) return "Aktiv";
    }
  }

  if (state.phaseStates[key]?.start) return "Aktiv";
  return "Wartet";
};

const getActivePhaseTimer = (mfa, bIdx) => {
  try {
    const resolvedMfa = unref(mfa);
    if (getPhaseBadgeText(resolvedMfa, bIdx) !== 'Aktiv') return null;

    const block = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[bIdx];
    if (!block?.time?.includes(' - ')) return null;

    const parts = block.time.split(' - ');
    const [sh, sm] = parts[0].split(':').map(Number);
    const [eh, em] = parts[1].split(':').map(Number);

    if (isNaN(sh) || isNaN(sm) || isNaN(eh) || isNaN(em)) return null;

    const curMin = currentTimeMinutes.value;
    const curSec = realTime.value.getSeconds();
    const nowSecs = curMin * 60 + curSec;

    const startSecs = (sh * 60 + sm) * 60;
    const endSecs = (eh * 60 + em) * 60;

    let isOvertime = false;
    let displaySecs = 0;

    if (nowSecs > endSecs) {
      isOvertime = true;
      displaySecs = nowSecs - endSecs;
    } else {
      isOvertime = false;
      displaySecs = Math.max(0, nowSecs - startSecs);
    }

    const m = Math.floor(displaySecs / 60);
    const s = displaySecs % 60;

    return {
      text: `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} Min`,
      isOvertime
    };
  } catch (e) { 
    return null; 
  }
};

const getPhaseBadgeClass = (mfa, bIdx) => {
  const status = getPhaseBadgeText(mfa, bIdx);
  if (status === 'Erledigt') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (status === 'Aktiv') return 'bg-gold-100 text-gold-800 border-gold-300 shadow-lg ring-2 ring-gold-300/30';
  return 'bg-grau-100 text-grau-500 border-grau-200';
};

// ============================================================================
// 6. ADMIN & MODALS (+ NEUE FUNKTIONEN FÜR SPEZIFISCHE TAGESPLÄNE)
// ============================================================================

const addEmployeeDayPhase = (mfa, role, day, time, room, firstTask) => {
  if (!time || !firstTask) {
    return addToast("⚠️ Zeit und erste Aufgabe erforderlich!");
  }
  if (!state.employeeDaySchedules[mfa]) {
    state.employeeDaySchedules[mfa] = {};
  }
  if (!state.employeeDaySchedules[mfa][role]) {
    state.employeeDaySchedules[mfa][role] = {};
  }
  if (!state.employeeDaySchedules[mfa][role][day]) {
    state.employeeDaySchedules[mfa][role][day] = [];
  }
  
  state.employeeDaySchedules[mfa][role][day].push({ 
    time: time.trim(), 
    room: room || "Labor", 
    tasks: [firstTask.trim()] 
  });
  
  saveState(); 
  addToast(`Spezifischer Zeitraum hinzugefügt!`);
};

const deleteEmployeeDayPhase = (mfa, role, day, bIdx) => {
  if (state.employeeDaySchedules[mfa]?.[role]?.[day]) {
    state.employeeDaySchedules[mfa][role][day].splice(bIdx, 1);
    saveState(); 
    addToast("Zeitraum im Spezialplan gelöscht!");
  }
};

const addEmployeeDayTask = (mfa, role, day, bIdx, taskText) => {
  const task = taskText?.trim(); 
  if (!task) return;
  
  if (!state.employeeDaySchedules[mfa]?.[role]?.[day]?.[bIdx]) return;
  
  if (!state.employeeDaySchedules[mfa][role][day][bIdx].tasks) {
    state.employeeDaySchedules[mfa][role][day][bIdx].tasks = [];
  }
  state.employeeDaySchedules[mfa][role][day][bIdx].tasks.push(task);
  saveState();
};

const deleteEmployeeDayTask = (mfa, role, day, bIdx, tIdx) => {
  if (state.employeeDaySchedules[mfa]?.[role]?.[day]?.[bIdx]?.tasks) {
    state.employeeDaySchedules[mfa][role][day][bIdx].tasks.splice(tIdx, 1);
    saveState();
  }
};

const toggleAllowedRole = (mfa, role) => {
  if (!state.allowedRoles[mfa]) state.allowedRoles[mfa] = {};
  state.allowedRoles[mfa][role] = state.allowedRoles[mfa][role] === false ? true : false;
  saveState();
};

const toggleWeeklyPresence = (mfa, day) => {
  if (!state.weeklyAttendance[mfa]) state.weeklyAttendance[mfa] = {};
  state.weeklyAttendance[mfa][day] = state.weeklyAttendance[mfa][day] === false ? true : false;
  saveState();
};

const toggleEarlyFeierabend = (mfa) => {
  if (!state.earlyFeierabend) state.earlyFeierabend = {};
  state.earlyFeierabend[mfa] = !state.earlyFeierabend[mfa];
  saveState();
  addToast(state.earlyFeierabend[mfa] ? `⏱️ Schicht von ${mfa} dauerhaft auf 12 Uhr verkürzt!` : `🟢 Schicht von ${mfa} wieder normal lang.`);
};

const isAllowedRoleConflict = (mfa, role) => state.allowedRoles[unref(mfa)]?.[role] === false;

const addEmployee = () => {
  if (!newEmp.id || !newEmp.firstName) return addToast("⚠️ Kürzel & Vorname erforderlich!");
  const upperId = newEmp.id.toUpperCase();
  if (state.employeeData[upperId]) return addToast("⚠️ Dieses Kürzel existiert bereits!");

  state.employeeData[upperId] = { firstName: newEmp.firstName, lastName: newEmp.lastName, role: newEmp.role, password: newEmp.password || "Pass123!" };
  state.allowedRoles[upperId] = {};
  Object.keys(state.customizableSchedules).forEach(r => state.allowedRoles[upperId][r] = true);
  state.weeklyAttendance[upperId] = { Mo: true, Di: true, Mi: true, Do: true, Fr: true };

  newEmp.id = ""; newEmp.firstName = ""; newEmp.lastName = ""; newEmp.role = "mfa"; newEmp.password = "";
  saveState(); addToast("Mitarbeiter angelegt!");
};

const updateEmployee = (oldId) => {
  const item = state.employeeData[oldId];
  const newId = (item.tempId || oldId).toUpperCase();
  if (!item.firstName) return addToast("⚠️ Vorname darf nicht leer sein!");
  if (newId !== oldId) {
    if (state.employeeData[newId]) return addToast("⚠️ Kürzel vergeben!");
    state.employeeData[newId] = { ...item }; delete state.employeeData[oldId];
    state.allowedRoles[newId] = state.allowedRoles[oldId] || {}; delete state.allowedRoles[oldId];
    state.weeklyAttendance[newId] = state.weeklyAttendance[oldId] || { Mo: true, Di: true, Mi: true, Do: true, Fr: true }; delete state.weeklyAttendance[oldId];
    Object.keys(state.functionAssignments).forEach(r => { if (state.functionAssignments[r] === oldId) state.functionAssignments[r] = newId; });
    if (activeMfa.value === oldId) activeMfa.value = newId;
  }
  saveState(); addToast("Mitarbeiter aktualisiert!");
};

const deleteEmployee = (id) => {
  confirmModal.title = "Mitarbeiter löschen?"; confirmModal.text = `Möchten Sie ${id} löschen?`;
  confirmModal.onConfirm = () => {
    delete state.employeeData[id]; delete state.allowedRoles[id]; delete state.weeklyAttendance[id];
    Object.keys(state.functionAssignments).forEach(r => { if (state.functionAssignments[r] === id) state.functionAssignments[r] = "Frei"; });
    if (activeMfa.value === id) activeMfa.value = realMfas.value[0] || Object.keys(state.employeeData)[0];
    confirmModal.show = false; saveState(); addToast("Mitarbeiter gelöscht!");
  };
  confirmModal.show = true;
};

const addRoom = () => {
  if (!newRoom.name || !newRoom.emoji) return addToast("⚠️ Name und Icon erforderlich!");
  if (state.roomsConfig[newRoom.name]) return addToast("⚠️ Raum existiert!");
  state.roomsConfig[newRoom.name] = { color: "bg-grau-100 text-grau-800 border-grau-300", badge: "bg-grau-600 text-white", emoji: newRoom.emoji };
  newRoom.name = ""; newRoom.emoji = "📍"; saveState(); addToast("Raum hinzugefügt!");
};

const deleteRoom = (name) => {
  if (Object.keys(state.roomsConfig).length <= 1) return addToast("⚠️ Ein Raum muss bleiben!");
  delete state.roomsConfig[name]; saveState(); addToast("Raum gelöscht!");
};

const updateFailCategory = (oldName, newName, requiresText) => {
  const trimmedName = newName.trim();
  if (!trimmedName) return addToast("⚠️ Bitte einen Text eingeben!");
  
  if (oldName !== trimmedName && state.failCategories.some(c => c.name === trimmedName)) {
    return addToast("⚠️ Grund existiert bereits!");
  }

  const index = state.failCategories.findIndex(c => c.name === oldName);
  if (index !== -1) {
    state.failCategories[index].name = trimmedName;
    state.failCategories[index].requiresText = requiresText;
    saveState();
    addToast("Grund aktualisiert!");
  }
};

const addFailCategory = () => {
  const val = newFailCategory.name.trim();
  if (!val) return addToast("⚠️ Bitte einen Text eingeben!");
  if (state.failCategories.some(c => c.name === val)) return addToast("⚠️ Grund existiert bereits!");
  state.failCategories.push({ name: val, requiresText: newFailCategory.requiresText });
  newFailCategory.name = "";
  newFailCategory.requiresText = false;
  saveState();
  addToast("Grund hinzugefügt!");
};

const deleteFailCategory = (catName) => {
  if (state.failCategories.length <= 1) return addToast("⚠️ Ein Grund muss bleiben!");
  state.failCategories = state.failCategories.filter(c => c.name !== catName);
  saveState();
  addToast("Grund gelöscht!");
};

const addHoliday = () => {
  if (!newHoliday.startDate || !newHoliday.name.trim()) {
    return addToast("⚠️ Startdatum & Bezeichnung erforderlich!");
  }
  
  const start = new Date(newHoliday.startDate);
  const end = newHoliday.endDate ? new Date(newHoliday.endDate) : new Date(newHoliday.startDate);

  if (end < start) {
    return addToast("⚠️ Das Enddatum darf nicht vor dem Startdatum liegen!");
  }

  let addedCount = 0;
  let current = new Date(start);

  while (current <= end) {
    const dateStr = `${current.getFullYear()}-${String(current.getMonth() + 1).padStart(2, '0')}-${String(current.getDate()).padStart(2, '0')}`;
    
    if (!state.holidays.some(h => h.date === dateStr)) {
      state.holidays.push({ date: dateStr, name: newHoliday.name.trim() });
      addedCount++;
    }
    current.setDate(current.getDate() + 1);
  }

  state.holidays.sort((a, b) => a.date.localeCompare(b.date));
  newHoliday.startDate = "";
  newHoliday.endDate = "";
  newHoliday.name = "";
  saveState();
  
  if (addedCount > 1) {
    addToast(`${addedCount} Schließtage hinzugefügt!`);
  } else if (addedCount === 1) {
    addToast("Schließtag hinzugefügt!");
  } else {
    addToast("⚠️ Zeitraum war bereits eingetragen!");
  }
};

const deleteHoliday = (dateStr) => {
  state.holidays = state.holidays.filter(h => h.date !== dateStr);
  saveState();
  addToast("Feiertag gelöscht!");
};

const deleteArchivedDay = (dateStr) => {
  if (state.dailyArchive[dateStr]) {
    delete state.dailyArchive[dateStr];
    saveState();
    addToast(`Eintrag für den ${dateStr.split('-').reverse().join('.')} gelöscht!`);
  }
};

const triggerResetProgress = () => {
  confirmModal.title = "Daten zurücksetzen?"; confirmModal.text = "Alle Tagesfortschritte löschen?";
  confirmModal.onConfirm = () => {
    state.userCheckedStates = {}; state.taskTimestamps = {}; state.taskDelays = {}; state.failedTasks = {}; state.customTasks = {}; state.phaseStates = {};
    state.taskNotes = {};
    confirmModal.show = false; saveState(); addToast("Dienstplan zurückgesetzt!");
  };
  confirmModal.show = true;
};

const rotateFunctions = () => {
  const roles = Object.keys(state.functionAssignments);
  const currentMfas = roles.map(r => state.functionAssignments[r] || "Frei");
  let shiftAmount = 1, validShiftFound = false, shifted = [];
  while (shiftAmount < currentMfas.length && !validShiftFound) {
    shifted = [...currentMfas.slice(-shiftAmount), ...currentMfas.slice(0, -shiftAmount)];
    if (shifted.every((m, idx) => m === "Frei" || state.allowedRoles[m]?.[roles[idx]] !== false)) validShiftFound = true;
    else shiftAmount++;
  }
  if (validShiftFound) { 
    roles.forEach((r, i) => state.functionAssignments[r] = shifted[i]); 
    saveState(); 
    addToast("Rotiert!"); 
  } else {
    addToast("⚠️ Keine konfliktfreie Rotation möglich!");
  }
};

const addPhase = () => {
  if (!newPhase.time || !newPhase.firstTask) return addToast("⚠️ Felder ausfüllen!");
  if (!state.customizableSchedules[adminSelectedFunction.value]) state.customizableSchedules[adminSelectedFunction.value] = [];
  state.customizableSchedules[adminSelectedFunction.value].push({ time: newPhase.time.trim(), room: newPhase.room || "Labor", tasks: [newPhase.firstTask.trim()] });
  newPhase.time = ""; newPhase.firstTask = ""; saveState(); addToast("Zeitraum hinzugefügt!");
};

const deletePhase = (bIdx) => {
  const sched = state.customizableSchedules[adminSelectedFunction.value];
  if (sched && sched.length <= 1) return addToast("⚠️ Ein Zeitraum muss bleiben!");
  sched.splice(bIdx, 1); saveState();
};

const addStandardTask = (bIdx) => {
  const task = newStandardTasks[bIdx]?.trim(); if (!task) return;
  if (!state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks) state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks = [];
  state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks.push(task); newStandardTasks[bIdx] = ""; saveState();
};

const deleteStandardTask = (bIdx, tIdx) => { state.customizableSchedules[adminSelectedFunction.value]?.[bIdx]?.tasks?.splice(tIdx, 1); saveState(); };
const startInlineEdit = (bIdx, tIdx, val) => { editingTaskKey.value = `${bIdx}_${tIdx}`; editingTaskValue.value = val; };
const saveInlineTask = (bIdx, tIdx) => {
  if (editingTaskValue.value.trim()) state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks[tIdx] = editingTaskValue.value.trim();
  editingTaskKey.value = null; saveState();
};

const triggerRenameRole = () => { renameRoleModal.value = adminSelectedFunction.value; renameRoleModal.show = true; };
const saveRenameRole = () => {
  const oldR = adminSelectedFunction.value, newR = renameRoleModal.value.trim();
  if (!newR || oldR === newR) { renameRoleModal.show = false; return; }
  if (state.customizableSchedules[newR]) return addToast("⚠️ Rolle existiert!");
  state.customizableSchedules[newR] = state.customizableSchedules[oldR]; delete state.customizableSchedules[oldR];
  if (state.functionAssignments[oldR] !== undefined) { state.functionAssignments[newR] = state.functionAssignments[oldR]; delete state.functionAssignments[oldR]; }
  realMfas.value.forEach(m => { if (state.allowedRoles[m]?.[oldR] !== undefined) { state.allowedRoles[m][newR] = state.allowedRoles[m][oldR]; delete state.allowedRoles[m][oldR]; } });
  adminSelectedFunction.value = newR; renameRoleModal.show = false; saveState();
};

const deleteRole = () => {
  const oldR = adminSelectedFunction.value;
  if (Object.keys(state.customizableSchedules).length <= 1) return addToast("⚠️ Letzte Rolle bleibt!");
  confirmModal.title = "Dienstrolle löschen?"; confirmModal.text = `Rolle ${oldR} löschen?`;
  confirmModal.onConfirm = () => {
    delete state.customizableSchedules[oldR]; delete state.functionAssignments[oldR];
    adminSelectedFunction.value = Object.keys(state.customizableSchedules)[0];
    confirmModal.show = false; saveState(); addToast("Gelöscht!");
  };
  confirmModal.show = true;
};

const addNewRole = () => {
  const name = newRoleName.value.trim(); if (!name) return addToast("⚠️ Name eingeben!");
  if (state.customizableSchedules[name]) return addToast("⚠️ Existiert bereits!");
  state.customizableSchedules[name] = [{ time: "08:00 - 09:00", room: "Labor", tasks: ["Neue Aufgabe"] }];
  state.functionAssignments[name] = "Frei";
  realMfas.value.forEach(mfa => { if (!state.allowedRoles[mfa]) state.allowedRoles[mfa] = {}; state.allowedRoles[mfa][name] = true; });
  adminSelectedFunction.value = name; newRoleName.value = ""; saveState(); addToast("Erstellt!");
};

const openNoteEditor = (mfa, bIdx, tIdx, taskName) => {
  noteModal.uid = `${currentDay.value}_${unref(mfa)}_${bIdx}_${tIdx}`; noteModal.taskName = taskName;
  noteModal.value = state.taskNotes[noteModal.uid] || ""; noteModal.show = true;
};
const saveTaskNote = () => { if (noteModal.value.trim()) state.taskNotes[noteModal.uid] = noteModal.value.trim(); else delete state.taskNotes[noteModal.uid]; noteModal.show = false; saveState(); };
const deleteTaskNote = () => { delete state.taskNotes[noteModal.uid]; noteModal.show = false; saveState(); };
const addCustomTask = () => {
  const targetMfa = isAdminActive.value ? newCustomTask.recipient : activeMfa.value;
  const key = `${currentDay.value}||${targetMfa}||${newCustomTask.time}`;
  if (!state.customTasks[key]) state.customTasks[key] = [];
  state.customTasks[key].push(`⚡ ${newCustomTask.task.trim()}`);
  newCustomTask.task = ""; saveState(); addToast("Eingetragen!");
};
const sendQuickTask = (mfa) => {
  const resolvedMfa = unref(mfa), cur = getMfaCurrentStatus(resolvedMfa);
  if (cur.blockIndex === -1) return;
  const block = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[cur.blockIndex];
  if (block && quickTasks[resolvedMfa]?.trim()) {
    const key = `${currentDay.value}||${resolvedMfa}||${block.time}`;
    if (!state.customTasks[key]) state.customTasks[key] = [];
    state.customTasks[key].push(`⚡ ${quickTasks[resolvedMfa].trim()}`);
    quickTasks[resolvedMfa] = ""; saveState(); addToast("Gesendet!");
  }
};

const getDayName = (dayNum) => new Date(selectedReportMonth.value.split('-')[0], parseInt(selectedReportMonth.value.split('-')[1], 10) - 1, dayNum).toLocaleDateString('de-DE', { weekday: 'short' });
const openReport = () => { reportModalOpen.value = true; };
const printReport = () => { window.print(); };

const exportCSV = () => {
  const separator = ';';
  const mfas = realMfas.value;
  const [year, month] = selectedReportMonth.value.split('-');
  
  let csvContent = `Datum${separator}` + mfas.join(separator) + '\n';
  
  for (let dayNum = 1; dayNum <= daysInCurrentMonth.value; dayNum++) {
    const dateStr = `${year}-${month}-${String(dayNum).padStart(2, '0')}`;
    const dateDisplay = `${String(dayNum).padStart(2, '0')}.${month}.`;
    const dayName = new Date(year, parseInt(month, 10) - 1, dayNum).toLocaleDateString('de-DE', { weekday: 'short' });
    const checkClosed = isPracticeClosedDate(dateStr, dayName.slice(0, 2));

    const row = [dateDisplay];
    
    mfas.forEach(mfa => {
      if (checkClosed.closed) {
        row.push('Geschlossen');
      } else {
        const stats = getArchiveStats(dayNum, mfa);
        if (stats && stats.total > 0) {
          row.push(`${Math.round((stats.done / stats.total) * 100)}%`);
        } else {
          row.push('-');
        }
      }
    });
    csvContent += row.join(separator) + '\n';
  }
  
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  
  const cleanPracticeName = state.practiceName.replace(/[^a-z0-9]/gi, '_');
  link.setAttribute("download", `QM_Report_${cleanPracticeName}_${year}_${month}.csv`);
  
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const getArchiveStats = (dayNum, mfa) => state.dailyArchive[`${selectedReportMonth.value}-${String(dayNum).padStart(2, '0')}`]?.[unref(mfa)] || null;
const getArchiveStatsColor = (dayNum, mfa) => {
  const stats = getArchiveStats(dayNum, unref(mfa)); if (!stats) return '';
  const pct = Math.round((stats.done / stats.total) * 100);
  return pct === 100 ? 'text-emerald-600' : (pct > 50 ? 'text-gold-600' : 'text-red-600');
};

const getRoomEmoji = (room) => state.roomsConfig[room]?.emoji || "📍";
const getRoomBadgeStyle = (room) => state.roomsConfig[room]?.color || "bg-grau-100 text-grau-600";
const isEmployeeActive = (mfa) => getMfaCurrentStatus(unref(mfa)).room !== "Feierabend" && getMfaCurrentStatus(unref(mfa)).room !== "Freier Tag";

const getEmployeeButtonClass = (mfa) => {
  const resolvedMfa = unref(mfa);
  const isSel = resolvedMfa === unref(activeMfa);
  const isFree = isEmployeeFreeToday(resolvedMfa);
  const isAdmin = state.employeeData[resolvedMfa]?.role === 'admin';
  if (isSel) return isAdmin ? 'bg-gradient-to-br from-gold-400 to-gold-600 text-grau-900 border-gold-300 ring-2 ring-gold-300/50 shadow-md transform scale-105' : 'bg-white text-grau-900 border-transparent ring-2 ring-white/30 shadow-md transform scale-105';
  return isFree ? 'bg-grau-800 border-grau-700 text-grau-500 opacity-60 hover:bg-grau-700' : 'bg-grau-800 border-grau-600 text-grau-300 hover:bg-grau-700 hover:text-white';
};

const setActiveMfa = (mfa) => { 
  activeMfa.value = mfa; 
  activeBlockIndex.value = 0; 
  activeView.value = state.employeeData[mfa]?.role === 'admin' ? 'admin_radar' : 'phase'; 
};

const rotationProjections = computed(() => {
  try {
    const output = [], months = ["JAN", "FEB", "MRZ", "APR", "MAI", "JUN", "JUL", "AUG", "SEP", "OKT", "NOV", "DEZ"], d = new Date();
    let currentMock = { ...state.functionAssignments };
    for (let i = 1; i <= 3; i++) {
      const fDate = new Date(d.getFullYear(), d.getMonth() + i, 1);
      const roles = Object.keys(currentMock);
      const currentMfas = roles.map(r => currentMock[r] || "Frei");
      let shiftAmount = 1, validShiftFound = false, shifted = [];
      
      while (shiftAmount < currentMfas.length && !validShiftFound) {
        shifted = [...currentMfas.slice(-shiftAmount), ...currentMfas.slice(0, -shiftAmount)];
        if (shifted.every((m, idx) => m === "Frei" || state.allowedRoles[m]?.[roles[idx]] !== false)) validShiftFound = true;
        else shiftAmount++;
      }
      if (validShiftFound) {
        roles.forEach((r, idx) => { currentMock[r] = shifted[idx]; });
      }
      output.push({ month: months[fDate.getMonth()], assignments: { ...currentMock } });
    }
    return output;
  } catch (e) { 
    return []; 
  }
});

// ============================================================================
// 7. DAS COMPOSABLE
// ============================================================================

export function useAblaufState() {
  if (!isSetupComplete) {
    isSetupComplete = true;
    onMounted(() => {
      try {
        const local = localStorage.getItem('mfa_v62_vue_states');
        if (local) {
          const parsed = JSON.parse(local);
          if (parsed && typeof parsed === 'object') {
            Object.keys(parsed).forEach(k => { 
              if (k !== 'loggedInUser' && state[k] !== undefined) state[k] = parsed[k]; 
            });
          }
        }
      } catch (e) { /* ignore */ }

      enforceSystemTemplates();

      try {
        socket = io(`http://${window.location.hostname}:3000`);
        socket.on('connect', () => { syncStatusText.value = "Live"; syncStatusDotClass.value = "bg-emerald-400 animate-pulse"; syncActive = true; });
        socket.on('state-update', (srv) => {
          if (srv && typeof srv === 'object') {
            Object.keys(srv).forEach(k => { 
              if (k !== 'loggedInUser' && state[k] !== undefined) state[k] = srv[k]; 
            });
            enforceSystemTemplates();
          }
        });
        socket.on('disconnect', () => { syncStatusText.value = "Getrennt"; syncStatusDotClass.value = "bg-red-500"; syncActive = false; });
      } catch (err) { /* ignore */ }

      clockInterval = setInterval(() => {
        realTime.value = new Date();
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
        
        if (state.lastResetDate && state.lastResetDate !== dateStr) {
          const resetDateObj = new Date(state.lastResetDate);
          const resetDayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][resetDateObj.getDay()];
          const yesterdayCheck = isPracticeClosedDate(state.lastResetDate, resetDayShort.slice(0, 2));
          
          if (!yesterdayCheck.closed) {
            if (!state.dailyArchive[state.lastResetDate]) {
              state.dailyArchive[state.lastResetDate] = {};
            }

            realMfas.value.forEach(mfa => {
              state.dailyArchive[state.lastResetDate][mfa] = getMfaCompletionStats(mfa, resetDayShort);
            });

            state.dailyArchive[state.lastResetDate].notes = { ...state.taskNotes };
            state.dailyArchive[state.lastResetDate].failed = { ...state.failedTasks };
            state.dailyArchive[state.lastResetDate].delays = { ...state.taskDelays };
            state.dailyArchive[state.lastResetDate].checked = { ...state.userCheckedStates };
          }

          state.userCheckedStates = {}; 
          state.taskTimestamps = {}; 
          state.taskDelays = {}; 
          state.failedTasks = {}; 
          state.customTasks = {}; 
          state.phaseStates = {};
          state.taskNotes = {}; 
          state.hasSeenConfettiToday = {};
          state.lastResetDate = dateStr; 
          saveState();
        } else if (!state.lastResetDate) {
          state.lastResetDate = dateStr;
          saveState();
        }
      }, 1000);
    });

    onBeforeUnmount(() => { 
      if (clockInterval) clearInterval(clockInterval); 
      if (socket) socket.disconnect(); 
    });

    watch([isTestMode, simulatedDay, simulatedTime], () => {
      saveState();
    });

    watch([currentTimeMinutes, currentDay], () => {
      if (!activeMfa.value || isAdminActive.value || isPracticeClosedToday.value.closed) return;
      try {
        const interval = state.overtimeBeepInterval !== undefined ? Number(state.overtimeBeepInterval) : 30;
        if (interval <= 0) return;

        const { schedule } = getMfaActiveScheduleAndFunction(activeMfa.value);
        const curMin = currentTimeMinutes.value, curSecs = isTestMode.value ? (curMin * 60) + realTime.value.getSeconds() : Math.floor(Date.now() / 1000);
        let overtimeFound = false;
        
        schedule.forEach((phase, idx) => {
          const pState = state.phaseStates[`${currentDay.value}_${activeMfa.value}_${idx}`] || {};
          if (!pState.stop && phase.room !== "Feierabend" && phase?.tasks?.length > 0 && phase?.time?.includes(' - ')) {
            const [eh, em] = phase.time.split(' - ')[1].split(':').map(Number);
            if (curMin >= (eh * 60 + em)) overtimeFound = true;
          }
        });
        
        if (overtimeFound && (curSecs - lastOvertimeBeep >= interval)) { 
          playSound('overtime'); 
          lastOvertimeBeep = curSecs; 
        }
      } catch (e) { /* ignore */ }
    });
  }

  return {
    state, activeMfa, activeBlockIndex, activeView, isTestMode, simulatedDay, simulatedTime, realTime,
    adminSelectedFunction, toasts, reportModalOpen, reportViewMode, selectedReportMonth, selectedReportDate, selectedReportMfa, newEmp, newPhase, newStandardTasks, editingTaskKey,
    editingTaskValue, quickTasks, newCustomTask, newRoleName, newFailCategory, newHoliday, confirmModal, noteModal, renameRoleModal, exportCodeModal,
    failModal, triggerFailTask, saveFailTask, getMfaRadarStatus, isPracticeClosedToday, isPracticeClosedDate, archivedDaysList, deleteArchivedDay,
    syncStatusText, syncStatusDotClass, roomsConfig: computed(() => state.roomsConfig), newRoom,

    isLoggedIn, login, logout, sortedEmployeeList, realMfas, isAdminActive, currentDay, formattedRealTime,
    currentTimeMinutes, daysInCurrentMonth, currentMonthName, rotationProjections,
    monthlyKPIs, weekdayPerformance, dailyReportKPIs, reportProblemTasks, reportTimeDrainers, reportDailyDetailedTasks,

    removeToast, setActiveMfa, navigateBlock, getRoomEmoji, getRoomBadgeStyle, getEmployeeButtonClass,
    addEmployee, updateEmployee, deleteEmployee, triggerResetProgress, rotateFunctions, generateSchedulesCode, copyExportCode,
    toggleAllowedRole, toggleWeeklyPresence, toggleEarlyFeierabend, addPhase, deletePhase, addStandardTask, deleteStandardTask,
    startInlineEdit, saveInlineTask, triggerRenameRole, saveRenameRole, deleteRole, addNewRole, isAllowedRoleConflict,
    addRoom, deleteRoom, updateFailCategory, addFailCategory, deleteFailCategory, addHoliday, deleteHoliday, openNoteEditor, saveTaskNote, deleteTaskNote, addCustomTask, sendQuickTask,

    addEmployeeDayPhase, deleteEmployeeDayPhase, addEmployeeDayTask, deleteEmployeeDayTask,
    getSpringerSubstitution,

    getTaskCheckedState, toggleTaskChecked, getTaskTextClass, getTaskContainerClass, getTaskNote,
    getTaskTimestamp, getTaskDelay, getPhaseOverdue,

    openReport, printReport, exportCSV, getDayName, getArchiveStats, getArchiveStatsColor,
    getEmployeeFullName, getEmployeeSubRole, isEmployeeFreeToday, getMfaActiveScheduleAndFunction,
    getActiveBlock, getMfaCurrentStatus, isEmployeeActive, getMfaCompletionStats,
    getPhaseBadgeText, getPhaseBadgeClass, getActivePhaseTimer, saveState, isMfaOffOnDate
  };
}