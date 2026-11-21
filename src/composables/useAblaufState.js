// ==============================================================================
// DATEI: src/composables/useAblaufState.js
// ABLAUF-ASSISTENT - GEHÄRTETE & FEHLERFREIE ZENTRALE STATE-ENGINE
// ==============================================================================

import { ref, reactive, computed, onMounted, onBeforeUnmount, watch, unref, nextTick } from 'vue';
import { io } from "socket.io-client";
import { defaultEmployees } from '../employeeDefaults';
import { defaultFunctionAssignments, defaultAllowedRoles, defaultWeeklyAttendance } from '../dienstplanDefaults';
import { defaultSchedules } from '../rollenDefaults';

// ==============================================================================
// 1. GLOBALER ZUSTAND (STATE & REFS)
// ==============================================================================
const state = reactive({
  isSetupComplete: false,
  practiceName: "Praxis Rodriguez",
  overtimeBeepInterval: 30,
  roomsConfig: {},
  failCategories: [],
  holidays: [],
  handoverRules: [],
  handoverNotificationsSent: {},
  rotatableRoles: {},
  rotationFrequency: "monthly", // 'monthly' | 'weekly' | 'daily'
  rotationMode: "auto",         // 'auto' | 'manual'
  rotationAnchorAssignments: {},
  rotationAnchorDate: "",
  rotationOverrides: {},
  sickToday: {},
  sickLeaves: [], // [{ id, mfa, startDate, endDate, substituteMfa }]
  extraTaskRules: [],
  specialTasks: [],
  employeeData: {},
  functionAssignments: {},
  allowedRoles: {},
  weeklyAttendance: {},
  earlyFeierabend: {},
  customizableSchedules: {},
  employeeDaySchedules: {},
  userCheckedStates: {},
  taskTimestamps: {},
  taskDelays: {},
  failedTasks: {},
  takenOverTasks: {},
  taskNotes: {},
  customTasks: {},
  phaseStates: {},
  dailyArchive: {},
  lastResetDate: "",
  lastRotationMonth: "",
  lastRotationPeriodKey: "",
  hasSeenConfettiToday: {}
});

const getLocalTodayStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

// Befüllt leere Zustände mit Standard-Dummies (nur als Fallback)
const enforceSystemTemplates = () => {
  if (state.isSetupComplete === undefined) state.isSetupComplete = false;
  if (state.overtimeBeepInterval === undefined) state.overtimeBeepInterval = 30;
  if (!state.employeeDaySchedules) state.employeeDaySchedules = {};
  if (!state.handoverRules) state.handoverRules = [];
  if (!state.extraTaskRules) state.extraTaskRules = [];
  if (!state.specialTasks) state.specialTasks = [];
  if (!state.customTasks) state.customTasks = {};
  if (!state.takenOverTasks) state.takenOverTasks = {};
  if (!state.earlyFeierabend) state.earlyFeierabend = {};
  if (!state.dailyArchive) state.dailyArchive = {};
  if (!Array.isArray(state.sickLeaves)) state.sickLeaves = [];

  // Altlasten aus sickToday einmalig in sickLeaves überführen
  if (state.sickToday && Object.keys(state.sickToday).length > 0) {
    const todayStr = getLocalTodayStr();
    Object.keys(state.sickToday).forEach(mfa => {
      if (state.sickToday[mfa] && !state.sickLeaves.some(s => s.mfa === mfa && s.startDate <= todayStr && s.endDate >= todayStr)) {
        state.sickLeaves.push({
          id: Date.now() + Math.random().toString(36).slice(2, 6),
          mfa,
          startDate: todayStr,
          endDate: todayStr,
          substituteMfa: ""
        });
      }
    });
    state.sickToday = {};
  }

  if (!state.employeeData || Object.keys(state.employeeData).length === 0) {
    state.employeeData = { ...defaultEmployees };
  }
  if (!state.functionAssignments || Object.keys(state.functionAssignments).length === 0) {
    state.functionAssignments = { ...defaultFunctionAssignments };
  }
  if (!state.allowedRoles || Object.keys(state.allowedRoles).length === 0) {
    state.allowedRoles = { ...defaultAllowedRoles };
  }
  if (!state.weeklyAttendance || Object.keys(state.weeklyAttendance).length === 0) {
    state.weeklyAttendance = { ...defaultWeeklyAttendance };
  }
  if (!state.customizableSchedules || Object.keys(state.customizableSchedules).length === 0) {
    state.customizableSchedules = JSON.parse(JSON.stringify(defaultSchedules));
  }

  if (Object.keys(state.roomsConfig).length === 0) {
    state.roomsConfig = {
      "Labor": { color: "bg-emerald-50 text-emerald-800 border-emerald-200", badge: "bg-emerald-600 text-white", emoji: "🧪" }
    };
  }

  state.extraTaskRules.forEach(rule => {
    if (!rule.days) rule.days = { Mo: true, Di: true, Mi: true, Do: true, Fr: true, Sa: false, So: false };
  });

  state.handoverRules.forEach(rule => {
    if (rule.takeoverMfa) {
      rule.takeoverMfas = [rule.takeoverMfa];
      delete rule.takeoverMfa;
    }
    if (!rule.takeoverMfas) {
      if (rule.toMfas) rule.takeoverMfas = [...rule.toMfas];
      else if (rule.receivers) rule.takeoverMfas = [...rule.receivers];
      else rule.takeoverMfas = [];
    }
  });

  if (!state.handoverNotificationsSent) state.handoverNotificationsSent = {};
  if (!state.rotatableRoles) state.rotatableRoles = {};
  if (!state.rotationOverrides) state.rotationOverrides = {};

  // Migration vom alten 'paused'-Zustand auf das neue zweistufige Modell
  if (state.rotationFrequency === 'paused') {
    state.rotationFrequency = 'monthly';
    state.rotationMode = 'manual';
  }
  if (!['monthly', 'weekly', 'daily'].includes(state.rotationFrequency)) {
    state.rotationFrequency = 'monthly';
  }
  if (!['auto', 'manual'].includes(state.rotationMode)) {
    state.rotationMode = 'auto';
  }

  Object.keys(state.customizableSchedules).forEach(role => {
    if (state.rotatableRoles[role] === undefined) {
      state.rotatableRoles[role] = true;
    }
  });

  if (!state.rotationAnchorAssignments || Object.keys(state.rotationAnchorAssignments).length === 0) {
    state.rotationAnchorAssignments = { ...state.functionAssignments };
  }
  if (!state.rotationAnchorDate) {
    state.rotationAnchorDate = getLocalTodayStr();
  }

  if (!state.failCategories || state.failCategories.length === 0) {
    state.failCategories = [
      { name: "👥 Hohes Patientenaufkommen", requiresText: false },
      { name: "📞 Hohes Telefonaufkommen", requiresText: false },
      { name: "⏱️ Nicht vollständig geschafft", requiresText: false },
      { name: "💻 Andere Aufgabe als die aus der Liste erledigt", requiresText: true },
      { name: "❓ Sonstiger Grund", requiresText: true }
    ];
  }

  if (!state.holidays) state.holidays = [];
  if (!state.hasSeenConfettiToday) state.hasSeenConfettiToday = {};
};

const isSpringerRole = (roleName) => {
  if (!roleName) return false;
  return roleName.toLowerCase().includes('springer');
};

// UI STATI & REFS
const isTestMode = ref(localStorage.getItem('mfa_sim_active') === 'true');
const simulatedDay = ref(localStorage.getItem('mfa_sim_day') || "Mo");
const simulatedTime = ref(localStorage.getItem('mfa_sim_time') || "08:15");
const loggedInUser = ref(localStorage.getItem('mfa_logged_in_user') || null);
const activeMfa = ref(localStorage.getItem('mfa_active_user') || null);
const activeBlockIndex = ref(0);
const activeView = ref(loggedInUser.value && state.employeeData[loggedInUser.value]?.role === 'admin' ? 'admin_radar' : 'phase');
const realTime = ref(new Date());
const adminSelectedFunction = ref("");
const toasts = ref([]);

// ROTATIONS-ANSICHTS-REFS (JAHR / MONAT / WOCHEN-FENSTER)
const rotationViewYear = ref(new Date().getFullYear());
const rotationViewMonth = ref(new Date().getMonth());
const rotationWeekOffset = ref(0);

// KRANKMELDUNG FORMULAR-REF
const newSickLeave = reactive({
  mfa: "",
  startDate: getLocalTodayStr(),
  endDate: getLocalTodayStr(),
  substituteMfa: ""
});

// REPORTING REFS
const reportModalOpen = ref(false);
const reportViewMode = ref("month");
const selectedReportYear = ref(new Date().getFullYear());
const selectedReportMonth = ref(new Date().toISOString().slice(0, 7));
const selectedReportQuarter = ref("Q3");
const selectedCustomStart = ref(new Date().toISOString().slice(0, 10));
const selectedCustomEnd = ref(new Date().toISOString().slice(0, 10));
const selectedReportDate = ref(new Date().toISOString().slice(0, 10));
const selectedReportMfa = ref("Alle");

// FORM- & MODAL-REFS
const newEmp = reactive({ id: "", firstName: "", lastName: "", role: "mfa", password: "" });
const newPhase = reactive({ time: "", room: "Labor", firstTask: "" });
const newStandardTasks = reactive({});
const newRoom = reactive({ name: "", emoji: "" });
const newFailCategory = reactive({ name: "", requiresText: false });
const newHoliday = reactive({ startDate: "", endDate: "", name: "" });
const editingTaskKey = ref(null);
const editingTaskValue = ref("");
const editingTimeKey = ref(null);
const editingTimeValue = ref("");
const editingRoomKey = ref(null);
const editingRoomValue = ref("");
const quickTasks = reactive({});
const newCustomTask = reactive({ recipient: "", time: "", task: "" });
const newRoleName = ref("");
const confirmModal = reactive({ show: false, title: "", text: "", onConfirm: () => {} });
const noteModal = reactive({ show: false, uid: "", taskName: "", value: "" });
const renameRoleModal = reactive({ show: false, value: "" });
const failModal = reactive({
  show: false, uid: "", taskName: "", value: "", category: "",
  get categories() { return state.failCategories; }, mfa: "", bIdx: -1, tIdx: -1
});

let socket = null;
let syncActive = false;
const syncStatusText = ref("Suche Praxisserver...");
const syncStatusDotClass = ref("bg-emerald-500");
let audioCtx = null;
let clockInterval = null;
let isSetupComplete = false;
let lastOvertimeBeep = 0;

// ==============================================================================
// 2. TOAST-, AUDIO- & BENACHRICHTIGUNGS-SYSTEM
// ==============================================================================
const removeToast = (id) => {
  toasts.value = toasts.value.filter(t => t.id !== id);
};

const addToast = (text) => {
  const id = Date.now();
  toasts.value.push({ id, text });
  setTimeout(() => removeToast(id), 4000);
};

let originalDocumentTitle = document.title;
let blinkIntervalId = null;
let isBlinking = false;

const startTabBlinking = () => {
  if (isBlinking) return;
  isBlinking = true;
  let showWarning = true;
  blinkIntervalId = setInterval(() => {
    document.title = showWarning ? "⚠️ Aufgaben offen!" : originalDocumentTitle;
    showWarning = !showWarning;
  }, 1000);
};

const stopTabBlinking = () => {
  if (!isBlinking) return;
  isBlinking = false;
  clearInterval(blinkIntervalId);
  document.title = originalDocumentTitle;
};

const sendDesktopNotification = () => {
  if (!("Notification" in window)) return;
  if (Notification.permission === "granted") {
    new Notification("Ablauf-Assistent", {
      body: "Du hast noch unerledigte Aufgaben in diesem Zeitraum. Bitte abhaken!",
      icon: "/favicon.ico"
    });
  }
};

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

const motivationalQuotes = [
  "Klasse gemacht!", "Wieder ein Block geschafft!", "Du bist on fire!",
  "Hervorragende Arbeit!", "Weiter so!", "Perfekt! Zeit für den nächsten Schritt.",
  "Super durchgezogen!"
];
const currentMotivation = ref(motivationalQuotes[0]);

// ==============================================================================
// 3. PERSISTENZ, SYNC & DATENBANK
// ==============================================================================
const saveState = async () => {
  const currentScroll = window.scrollY;
  localStorage.setItem('mfa_sim_active', isTestMode.value);
  localStorage.setItem('mfa_sim_day', simulatedDay.value);
  localStorage.setItem('mfa_sim_time', simulatedTime.value);
  if (socket && syncActive) {
    socket.emit('update-state', state);
  } else {
    localStorage.setItem('mfa_v62_vue_states', JSON.stringify(state));
  }
  await nextTick();
  window.scrollTo({ top: currentScroll, behavior: 'instant' });
};

const login = (userId, pwd) => {
  if (!userId) return false;
  const cleanId = userId.trim().toUpperCase();
  const user = state.employeeData[cleanId];

  if (user && !user.password) {
    user.password = user.role === 'admin' ? 'ADMIN' : 'Pass123!';
    saveState();
  }

  if (user && user.password === pwd) {
    loggedInUser.value = cleanId;
    activeMfa.value = cleanId;
    activeView.value = user.role === 'admin' ? 'admin_radar' : 'phase';
    localStorage.setItem('mfa_logged_in_user', cleanId);
    localStorage.setItem('mfa_active_user', cleanId);
    saveState();
    if ("Notification" in window && Notification.permission !== "granted" && Notification.permission !== "denied") {
      Notification.requestPermission();
    }
    return true;
  }
  return false;
};

const logout = () => {
  loggedInUser.value = null;
  activeMfa.value = null;
  localStorage.removeItem('mfa_logged_in_user');
  localStorage.removeItem('mfa_active_user');
  saveState();
};

const finalizeSetup = (setupData) => {
  state.practiceName = setupData.practiceName;
  state.roomsConfig = { ...setupData.rooms };
  state.employeeData = { ...setupData.employees };
  state.functionAssignments = {};
  state.allowedRoles = {};
  state.weeklyAttendance = {};
  state.customizableSchedules = {};
  state.rotatableRoles = {};

  Object.keys(state.employeeData).forEach(mfa => {
    state.weeklyAttendance[mfa] = { Mo: true, Di: true, Mi: true, Do: true, Fr: true };
    state.allowedRoles[mfa] = {};
  });

  setupData.roles.forEach(roleName => {
    state.customizableSchedules[roleName] = [{ time: "08:00 - 09:00", room: Object.keys(setupData.rooms)[0] || "Labor", tasks: ["Tagesvorbereitung"] }];
    state.rotatableRoles[roleName] = true;
    state.functionAssignments[roleName] = "Frei";
    Object.keys(state.employeeData).forEach(mfa => {
      state.allowedRoles[mfa][roleName] = true;
    });
  });

  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  state.rotationFrequency = "monthly";
  state.rotationMode = "auto";
  state.rotationAnchorAssignments = { ...state.functionAssignments };
  state.rotationAnchorDate = todayStr;
  state.rotationOverrides = {};
  state.sickToday = {};
  state.sickLeaves = [];
  state.lastRotationMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  state.lastRotationPeriodKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  state.lastResetDate = todayStr;
  state.isSetupComplete = true;
  adminSelectedFunction.value = setupData.roles[0] || "";

  saveState();
  addToast("Praxis erfolgreich eingerichtet! 🎉");
};

// ==============================================================================
// 4. COMPUTED PROPERTIES (ADMIN-DETEKTOR & REPORT-ENGINE)
// ==============================================================================
const isLoggedIn = computed(() => loggedInUser.value !== null);
const isAdminActive = computed(() => state.employeeData[unref(activeMfa)]?.role === "admin");

const isCurrentAdminViewingMfa = computed(() => {
  const currentLogin = loggedInUser.value || localStorage.getItem('mfa_logged_in_user');
  const active = activeMfa.value;
  if (!currentLogin || !state.employeeData[currentLogin]) return false;
  return (
    state.employeeData[currentLogin].role === 'admin' &&
    !!active &&
    active !== currentLogin &&
    !!state.employeeData[active]
  );
});

const returnToAdmin = () => {
  let adminId = loggedInUser.value || localStorage.getItem('mfa_logged_in_user');
  if (!adminId || state.employeeData[adminId]?.role !== 'admin') {
    adminId = Object.keys(state.employeeData).find(k => state.employeeData[k].role === 'admin') || 'DRA';
  }
  setActiveMfa(adminId);
};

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
  return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const formatDateDe = (isoStr, includeYear = true) => {
  if (!isoStr || !isoStr.includes('-')) return isoStr || '';
  const [y, m, d] = isoStr.split('-');
  return includeYear ? `${d}.${m}.${y}` : `${d}.${m}.`;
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

const getActiveSickLeave = (mfa, dateStr = null) => {
  const resolvedMfa = unref(mfa);
  const checkDate = dateStr || getTodayDateString();
  if (!resolvedMfa || !Array.isArray(state.sickLeaves)) return null;
  return state.sickLeaves.find(s => s.mfa === resolvedMfa && checkDate >= s.startDate && checkDate <= s.endDate) || null;
};

const isMfaSickToday = (mfa, dateStr = null) => {
  return !!getActiveSickLeave(mfa, dateStr);
};

const isMfaOffOnDate = (dateStr, mfa) => {
  const resolvedMfa = unref(mfa);
  if (state.employeeData[resolvedMfa]?.role === 'admin') return false;
  if (getActiveSickLeave(resolvedMfa, dateStr)) return true;
  const [year, month, day] = dateStr.split('-');
  const dateObj = new Date(year, parseInt(month, 10) - 1, day);
  const dayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dateObj.getDay()];
  return state.weeklyAttendance[resolvedMfa]?.[dayShort] === false;
};

// ==============================================================================
// 5. ZEITRÄUME & AUSWERTUNGS-BERECHNUNGEN
// ==============================================================================
const availableArchiveMonths = computed(() => {
  const dates = Object.keys(state.dailyArchive || {});
  const yearsSet = new Set(dates.map(d => d.slice(0, 4)));
  yearsSet.add(String(new Date().getFullYear()));
  
  const result = [];
  const sortedYears = Array.from(yearsSet).sort().reverse();
  sortedYears.forEach(yr => {
    for (let m = 12; m >= 1; m--) {
      result.push(`${yr}-${String(m).padStart(2, '0')}`);
    }
  });
  return result;
});

const currentReportDateRange = computed(() => {
  if (reportViewMode.value === 'day') {
    return { start: selectedReportDate.value, end: selectedReportDate.value };
  }
  if (reportViewMode.value === 'month') {
    const [y, m] = selectedReportMonth.value.split('-');
    const lastDay = new Date(parseInt(y, 10), parseInt(m, 10), 0).getDate();
    return {
      start: `${selectedReportMonth.value}-01`,
      end: `${selectedReportMonth.value}-${String(lastDay).padStart(2, '0')}`
    };
  }
  if (reportViewMode.value === 'quarter') {
    const y = selectedReportYear.value;
    const q = selectedReportQuarter.value;
    if (q === 'Q1') return { start: `${y}-01-01`, end: `${y}-03-31` };
    if (q === 'Q2') return { start: `${y}-04-01`, end: `${y}-06-30` };
    if (q === 'Q3') return { start: `${y}-07-01`, end: `${y}-09-30` };
    if (q === 'Q4') return { start: `${y}-10-01`, end: `${y}-12-31` };
  }
  if (reportViewMode.value === 'custom') {
    return { start: selectedCustomStart.value, end: selectedCustomEnd.value };
  }
  return { start: getTodayDateString(), end: getTodayDateString() };
});

const periodKPIs = computed(() => {
  let total = 0, done = 0;
  const { start, end } = currentReportDateRange.value;
  const mfaFilter = selectedReportMfa.value;
  const todayStr = getTodayDateString();

  Object.keys(state.dailyArchive || {}).forEach(dateStr => {
    if (dateStr >= start && dateStr <= end) {
      Object.keys(state.dailyArchive[dateStr]).forEach(key => {
        if (key !== 'notes' && key !== 'failed' && key !== 'delays' && key !== 'checked') {
          if (mfaFilter === "Alle" || key === mfaFilter) {
            const mfaStats = state.dailyArchive[dateStr][key];
            if (mfaStats && typeof mfaStats === 'object' && mfaStats.total !== undefined) {
              total += mfaStats.total || 0;
              done += mfaStats.done || 0;
            }
          }
        }
      });
    }
  });

  if (todayStr >= start && todayStr <= end && !isPracticeClosedToday.value.closed) {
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

  return { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
});

const monthlyKPIs = computed(() => periodKPIs.value);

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
    const archiveDay = state.dailyArchive?.[targetDate];
    if (archiveDay) {
      Object.keys(archiveDay).forEach(key => {
        if (key !== 'notes' && key !== 'failed' && key !== 'delays' && key !== 'checked') {
          if (mfaFilter === "Alle" || key === mfaFilter) {
            const mfaStats = archiveDay[key];
            if (mfaStats && typeof mfaStats === 'object' && mfaStats.total !== undefined) {
              total += mfaStats.total || 0;
              done += mfaStats.done || 0;
            }
          }
        }
      });
    }
  }
  return { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
});

const weekdayPerformance = computed(() => {
  const { start, end } = currentReportDateRange.value;
  const mfaFilter = selectedReportMfa.value;
  const todayStr = getTodayDateString();

  const statsByDay = {
    Mo: { total: 0, done: 0 },
    Di: { total: 0, done: 0 },
    Mi: { total: 0, done: 0 },
    Do: { total: 0, done: 0 },
    Fr: { total: 0, done: 0 }
  };

  Object.keys(state.dailyArchive || {}).forEach(dateStr => {
    if (dateStr >= start && dateStr <= end) {
      const dateObj = new Date(dateStr);
      const dayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dateObj.getDay()];
      if (statsByDay[dayShort]) {
        Object.keys(state.dailyArchive[dateStr]).forEach(key => {
          if (key !== 'notes' && key !== 'failed' && key !== 'delays' && key !== 'checked') {
            if (mfaFilter === "Alle" || key === mfaFilter) {
              const st = state.dailyArchive[dateStr][key];
              if (st && st.total !== undefined) {
                statsByDay[dayShort].total += st.total || 0;
                statsByDay[dayShort].done += st.done || 0;
              }
            }
          }
        });
      }
    }
  });

  if (todayStr >= start && todayStr <= end && !isPracticeClosedToday.value.closed) {
    const todayShort = currentDay.value;
    if (statsByDay[todayShort]) {
      realMfas.value.forEach(mfa => {
        if (mfaFilter === "Alle" || mfa === mfaFilter) {
          if (!isMfaOffOnDate(todayStr, mfa)) {
            const st = getMfaCompletionStats(mfa);
            statsByDay[todayShort].total += st.total;
            statsByDay[todayShort].done += st.done;
          }
        }
      });
    }
  }

  return Object.keys(statsByDay).map(day => {
    const t = statsByDay[day].total;
    const d = statsByDay[day].done;
    return { day, total: t, done: d, percent: t > 0 ? Math.round((d / t) * 100) : 0 };
  });
});

const reportProblemTasks = computed(() => {
  const counts = {};
  const reasons = {};
  const { start, end } = currentReportDateRange.value;
  const todayStr = getTodayDateString();

  const addFails = (failsObj) => {
    Object.keys(failsObj || {}).forEach(key => {
      const f = failsObj[key];
      if (f && f.taskName && f.mfa) {
        if (selectedReportMfa.value === "Alle" || f.mfa === selectedReportMfa.value) {
          const name = `${f.taskName} (${f.mfa})`;
          counts[name] = (counts[name] || 0) + 1;
          if (f.reason) reasons[name] = f.reason;
        }
      }
    });
  };

  Object.keys(state.dailyArchive || {}).forEach(dateKey => {
    if (dateKey >= start && dateKey <= end && state.dailyArchive[dateKey].failed) {
      addFails(state.dailyArchive[dateKey].failed);
    }
  });

  if (todayStr >= start && todayStr <= end) {
    addFails(state.failedTasks);
  }

  return Object.keys(counts)
    .map(name => ({ name, count: counts[name], lastReason: reasons[name] || "" }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);
});

const reportTimeDrainers = computed(() => {
  const list = [];
  const { start, end } = currentReportDateRange.value;
  const todayStr = getTodayDateString();

  const addDelays = (delaysObj) => {
    Object.keys(delaysObj || {}).forEach(key => {
      const d = delaysObj[key];
      if (d && d.min > 0 && d.mfa) {
        if (selectedReportMfa.value === "Alle" || d.mfa === selectedReportMfa.value) {
          list.push({ name: `${d.taskName} (${d.mfa}, Schicht: ${d.time})`, avgOvertime: d.min });
        }
      }
    });
  };

  Object.keys(state.dailyArchive || {}).forEach(dateKey => {
    if (dateKey >= start && dateKey <= end && state.dailyArchive[dateKey].delays) {
      addDelays(state.dailyArchive[dateKey].delays);
    }
  });

  if (todayStr >= start && todayStr <= end) {
    addDelays(state.taskDelays);
  }

  return list.sort((a, b) => b.avgOvertime - a.avgOvertime).slice(0, 10);
});

const reportDailyDetailedTasks = computed(() => {
  if (reportViewMode.value !== 'day') return [];
  const targetDate = selectedReportDate.value;
  const todayStr = getTodayDateString();
  const mfaFilter = selectedReportMfa.value;
  const isToday = targetDate === todayStr;

  const archiveData = state.dailyArchive?.[targetDate] || {};
  const checkedData = isToday ? state.userCheckedStates : (archiveData.checked || {});
  const notesData = isToday ? state.taskNotes : (archiveData.notes || {});
  const failsData = isToday ? state.failedTasks : (archiveData.failed || {});
  const delaysData = isToday ? state.taskDelays : (archiveData.delays || {});

  const result = [];

  realMfas.value.forEach(mfa => {
    if (mfaFilter !== "Alle" && mfa !== mfaFilter) return;

    const dateObj = new Date(targetDate);
    const dayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dateObj.getDay()];

    const { schedule, currentFunction } = getMfaActiveScheduleAndFunction(mfa, dayShort, targetDate);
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
        stats: { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 },
        tasks: mfaTasks
      });
    }
  });

  return result;
});

const daysInCurrentMonth = computed(() => {
  const [year, month] = selectedReportMonth.value.split('-');
  return new Date(parseInt(year, 10), parseInt(month, 10), 0).getDate();
});

const currentMonthName = computed(() => {
  const [year, month] = selectedReportMonth.value.split('-');
  const date = new Date(parseInt(year, 10), parseInt(month, 10) - 1, 1);
  return date.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });
});

const openReport = () => {
  const dates = Object.keys(state.dailyArchive || {}).sort().reverse();
  const currentM = new Date().toISOString().slice(0, 7);

  if (!dates.some(d => d.startsWith(currentM)) && dates.length > 0) {
    selectedReportMonth.value = dates[0].slice(0, 7);
    selectedReportDate.value = dates[0];
  }

  reportModalOpen.value = true;
};

const printReport = () => { window.print(); };

const getDayName = (dayNum) => {
  const [year, month] = selectedReportMonth.value.split('-');
  return new Date(parseInt(year, 10), parseInt(month, 10) - 1, dayNum).toLocaleDateString('de-DE', { weekday: 'short' });
};

const exportCSV = () => {
  const separator = ';';
  const mfas = realMfas.value;
  const { start, end } = currentReportDateRange.value;
  let csvContent = `Datum${separator}` + mfas.join(separator) + '\n';

  let cur = new Date(start);
  const endD = new Date(end);

  while (cur <= endD) {
    const dateStr = cur.toISOString().slice(0, 10);
    const dateDisplay = dateStr.split('-').reverse().join('.');
    const dayName = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][cur.getDay()];
    const checkClosed = isPracticeClosedDate(dateStr, dayName);
    const row = [dateDisplay];

    mfas.forEach(mfa => {
      if (checkClosed.closed) {
        row.push('Geschlossen');
      } else {
        const stats = state.dailyArchive?.[dateStr]?.[mfa];
        if (stats && stats.total > 0) {
          row.push(`${Math.round((stats.done / stats.total) * 100)}%`);
        } else {
          row.push('-');
        }
      }
    });

    csvContent += row.join(separator) + '\n';
    cur.setDate(cur.getDate() + 1);
  }

  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv; charset=utf-8;' });
  const link = document.createElement("a");
  const url = URL.createObjectURL(blob);
  link.setAttribute("href", url);
  const cleanPracticeName = (state.practiceName || "Praxis").replace(/[^a-z0-9]/gi, '_');
  link.setAttribute("download", `QM_Report_${cleanPracticeName}_${start}_bis_${end}.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const getArchiveStats = (dayNum, mfa) => {
  const [year, month] = selectedReportMonth.value.split('-');
  const dateStr = `${year}-${month}-${String(dayNum).padStart(2, '0')}`;
  return state.dailyArchive?.[dateStr]?.[unref(mfa)] || null;
};

const getArchiveStatsColor = (dayNum, mfa) => {
  const stats = getArchiveStats(dayNum, mfa);
  if (!stats || !stats.total || stats.total === 0) return '';
  const pct = Math.round((stats.done / stats.total) * 100);
  return pct === 100 ? 'text-emerald-600' : (pct >= 70 ? 'text-amber-600' : 'text-rose-600');
};

// ==============================================================================
// 6. BACKUP-, RESTORE- & DEMO-ENGINE
// ==============================================================================
const generateOctoberDemoArchive = () => {
  confirmModal.title = "Oktober 2026 Testdaten erzeugen?";
  confirmModal.text = "Möchten Sie für alle Werktage im Oktober 2026 realistische Testdaten im Archiv anlegen? Damit können Sie Auswertungen, Grafiken und PDF-Exporte sofort testen.";
  confirmModal.onConfirm = () => {
    if (!state.dailyArchive) state.dailyArchive = {};
    const daysInOct = 31;
    let addedDays = 0;

    for (let d = 1; d <= daysInOct; d++) {
      const dateStr = `2026-10-${String(d).padStart(2, '0')}`;
      const dateObj = new Date(2026, 9, d);
      const dayOfWeek = dateObj.getDay();

      if (dayOfWeek === 0 || dayOfWeek === 6 || d === 3) continue;

      const dayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][dayOfWeek];
      state.dailyArchive[dateStr] = { notes: {}, failed: {}, delays: {}, checked: {} };

      realMfas.value.forEach(mfa => {
        if (state.weeklyAttendance[mfa]?.[dayShort] === false) {
          state.dailyArchive[dateStr][mfa] = { total: 0, done: 0, percent: 0 };
          return;
        }

        const totalTasks = mfa === 'MC' ? 24 : (mfa === 'CS' ? 21 : (mfa === 'MT' ? 22 : 16));
        const failedCount = (d % 3 === 0 && mfa === 'MC') ? 2 : ((d % 4 === 0 && mfa === 'CS') ? 1 : 0);
        const doneTasks = totalTasks - failedCount;
        const percent = Math.round((doneTasks / totalTasks) * 100);

        state.dailyArchive[dateStr][mfa] = { total: totalTasks, done: doneTasks, percent };

        if (failedCount > 0) {
          const failKey = `${dayShort}_${mfa}_0_0`;
          state.dailyArchive[dateStr].failed[failKey] = {
            taskName: "Ablage 'dringlich' Anmeldung",
            mfa,
            reason: "👥 Hohes Patientenaufkommen"
          };
        }
      });

      addedDays++;
    }

    saveState();
    confirmModal.show = false;
    addToast(`${addedDays} Praxistage für Oktober 2026 im Archiv generiert! 🎉`);
  };
  confirmModal.show = true;
};

const deleteOctoberDemoArchive = () => {
  confirmModal.title = "Oktober-Daten bereinigen?";
  confirmModal.text = "Möchten Sie alle archivierten Einträge für Oktober 2026 wieder entfernen?";
  confirmModal.onConfirm = () => {
    Object.keys(state.dailyArchive || {}).forEach(k => {
      if (k.startsWith('2026-10')) {
        delete state.dailyArchive[k];
      }
    });
    saveState();
    confirmModal.show = false;
    addToast("Oktober-Daten aus dem Archiv entfernt!");
  };
  confirmModal.show = true;
};

const exportSystemBackup = () => {
  try {
    const backupData = {
      app: "Ablauf-Assistent",
      version: "2.4",
      exportDate: new Date().toISOString(),
      practiceName: state.practiceName || "Praxis",
      payload: {
        isSetupComplete: state.isSetupComplete,
        practiceName: state.practiceName,
        overtimeBeepInterval: state.overtimeBeepInterval,
        roomsConfig: state.roomsConfig,
        failCategories: state.failCategories,
        holidays: state.holidays,
        handoverRules: state.handoverRules,
        rotatableRoles: state.rotatableRoles,
        rotationFrequency: state.rotationFrequency,
        rotationMode: state.rotationMode,
        rotationAnchorAssignments: state.rotationAnchorAssignments,
        rotationAnchorDate: state.rotationAnchorDate,
        rotationOverrides: state.rotationOverrides,
        sickLeaves: state.sickLeaves || [],
        extraTaskRules: state.extraTaskRules || [],
        specialTasks: state.specialTasks || [],
        customTasks: state.customTasks || {},
        employeeData: state.employeeData,
        functionAssignments: state.functionAssignments,
        allowedRoles: state.allowedRoles,
        weeklyAttendance: state.weeklyAttendance,
        earlyFeierabend: state.earlyFeierabend || {},
        customizableSchedules: state.customizableSchedules,
        employeeDaySchedules: state.employeeDaySchedules || {},
        dailyArchive: state.dailyArchive || {},
        lastRotationMonth: state.lastRotationMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
        lastRotationPeriodKey: state.lastRotationPeriodKey || "",
        lastResetDate: state.lastResetDate || getTodayDateString()
      }
    };

    const jsonStr = JSON.stringify(backupData, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const cleanName = (state.practiceName || "Praxis").replace(/[^a-zA-Z0-9_-]/g, "_");
    const dateStr = getTodayDateString();

    link.setAttribute("href", url);
    link.setAttribute("download", `AblaufAssistent_Backup_${cleanName}_${dateStr}.json`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    addToast("Backup erfolgreich heruntergeladen! 💾");
  } catch (err) {
    addToast("Fehler beim Erstellen der Backup-Datei.");
  }
};

const importSystemBackup = (event) => {
  const file = event?.target?.files?.[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed || (parsed.app !== "Ablauf-Assistent" && !parsed.payload && !parsed.customizableSchedules)) {
        addToast("Ungültiges Dateiformat! Bitte eine gültige Ablauf-Assistent Sicherung wählen.");
        return;
      }

      const sourceData = parsed.payload || parsed;
      const targetPracticeName = sourceData.practiceName || parsed.practiceName || "die Praxis";

      confirmModal.title = "Backup wiederherstellen?";
      confirmModal.text = `Möchten Sie die Sicherung für "${targetPracticeName}" einspielen? Bestehende Dienstpläne und Einstellungen werden aktualisiert, während das historische QM-Archiv sicher zusammengeführt wird.`;
      confirmModal.onConfirm = () => {
        const keysToRestore = [
          'isSetupComplete', 'practiceName', 'overtimeBeepInterval', 'roomsConfig', 'failCategories',
          'holidays', 'handoverRules', 'rotatableRoles', 'rotationFrequency', 'rotationMode',
          'rotationAnchorAssignments', 'rotationAnchorDate', 'rotationOverrides', 'sickLeaves',
          'extraTaskRules', 'specialTasks', 'customTasks', 'employeeData', 'functionAssignments', 'allowedRoles',
          'weeklyAttendance', 'earlyFeierabend', 'customizableSchedules', 'employeeDaySchedules'
        ];

        keysToRestore.forEach(key => {
          if (sourceData[key] !== undefined) {
            state[key] = JSON.parse(JSON.stringify(sourceData[key]));
          }
        });

        if (sourceData.dailyArchive) {
          state.dailyArchive = {
            ...sourceData.dailyArchive,
            ...(state.dailyArchive || {})
          };
        }

        const now = new Date();
        state.lastRotationMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        state.lastResetDate = getTodayDateString();
        state.sickToday = {};

        enforceSystemTemplates();
        saveState();
        confirmModal.show = false;
        addToast("Backup erfolgreich eingespielt! Pläne und Archiv sind geschützt. 🎉");
      };
      confirmModal.show = true;
    } catch (err) {
      addToast("Fehler beim Lesen der Datei: Keine lesbare JSON-Sicherung.");
    } finally {
      if (event.target) event.target.value = "";
    }
  };
  reader.readAsText(file);
};

// ==============================================================================
// 7. MITARBEITER-, ROLLEN-, KRANKMELDUNGS- & ABLAUF-LOGIK
// ==============================================================================
const getEmployeeFullName = (mfa) => {
  const resolvedMfa = unref(mfa);
  const emp = state.employeeData[resolvedMfa];
  return emp ? `${emp.firstName} ${emp.lastName}`.trim() : (resolvedMfa || '');
};

const getEmployeeSubRole = (mfa) => {
  const resolvedMfa = unref(mfa);
  if (state.employeeData[resolvedMfa]?.role === 'admin') return 'Admin';
  return Object.keys(state.functionAssignments).find(k => state.functionAssignments[k] === resolvedMfa) || "MFA";
};

const formatRoleChips = (roleStr) => {
  if (!roleStr) return [];
  const normalized = String(roleStr).replace(/->/g, '→');
  const parts = normalized.split(/\s*\/\s*|\s+(?=\((?:ab|bis|übernimmt|vertritt)\b)/i);
  const result = [];
  parts.forEach(raw => {
    let p = raw.trim();
    if (p.startsWith('(') && p.endsWith(')') && p.indexOf('(', 1) === -1) {
      p = p.slice(1, -1).trim();
    }
    if (p && !result.includes(p)) {
      result.push(p);
    }
  });
  return result;
};

const addSickLeave = () => {
  const mfa = newSickLeave.mfa || realMfas.value[0];
  if (!mfa) return addToast("Bitte eine Mitarbeiterin auswählen!");

  const start = newSickLeave.startDate || getTodayDateString();
  const end = newSickLeave.endDate && newSickLeave.endDate >= start ? newSickLeave.endDate : start;
  const sub = newSickLeave.substituteMfa && newSickLeave.substituteMfa !== mfa ? newSickLeave.substituteMfa : "";

  if (!Array.isArray(state.sickLeaves)) state.sickLeaves = [];

  state.sickLeaves = state.sickLeaves.filter(s => !(s.mfa === mfa && s.startDate <= end && s.endDate >= start));

  state.sickLeaves.push({
    id: Date.now() + Math.random().toString(36).slice(2, 6),
    mfa,
    startDate: start,
    endDate: end,
    substituteMfa: sub
  });

  state.sickLeaves.sort((a, b) => a.startDate.localeCompare(b.startDate));
  newSickLeave.substituteMfa = "";
  saveState();

  const rangeText = start === end ? `am ${formatDateDe(start)}` : `vom ${formatDateDe(start)} bis ${formatDateDe(end)}`;
  if (sub) {
    addToast(`Krankmeldung für ${mfa} (${rangeText}) gespeichert – Aufgaben an ${sub} übertragen.`);
  } else {
    addToast(`Krankmeldung für ${mfa} (${rangeText}) gespeichert – Aufgaben offen im Team-Monitor.`);
  }
};

const updateSickLeaveSubstitute = (id, substituteMfa) => {
  const item = (state.sickLeaves || []).find(s => s.id === id);
  if (!item) return;
  item.substituteMfa = substituteMfa && substituteMfa !== item.mfa ? substituteMfa : "";
  saveState();
  addToast(item.substituteMfa ? `Vertretung auf ${item.substituteMfa} geändert.` : "Aufgaben zur Selbstübernahme im Team-Monitor freigegeben.");
};

const deleteSickLeave = (id) => {
  if (!Array.isArray(state.sickLeaves)) return;
  state.sickLeaves = state.sickLeaves.filter(s => s.id !== id);
  saveState();
  addToast("Krankmeldung beendet / entfernt.");
};

const toggleSickToday = (mfa) => {
  const resolvedMfa = unref(mfa);
  const existing = getActiveSickLeave(resolvedMfa);
  if (existing) {
    deleteSickLeave(existing.id);
  } else {
    newSickLeave.mfa = resolvedMfa;
    newSickLeave.startDate = getTodayDateString();
    newSickLeave.endDate = getTodayDateString();
    newSickLeave.substituteMfa = "";
    addSickLeave();
  }
};

const isEmployeeFreeToday = (mfa) => {
  if (isPracticeClosedToday.value.closed) return true;
  const resolvedMfa = unref(mfa);
  if (state.employeeData[resolvedMfa]?.role === 'admin') return false;
  if (getActiveSickLeave(resolvedMfa)) return true;
  return state.weeklyAttendance[resolvedMfa]?.[currentDay.value] === false;
};

const isMfaAbsentOnDay = (mfa, dayKey) => {
  if (!mfa || mfa === 'Frei' || state.employeeData[mfa]?.role === 'admin') return false;
  if (state.weeklyAttendance[mfa]?.[dayKey] === false) return true;
  return false;
};

const getSpringerSubstitution = (dayKey) => {
  const springerRole = Object.keys(state.functionAssignments).find(r => isSpringerRole(r));
  const springerMfa = springerRole ? state.functionAssignments[springerRole] : null;
  if (springerMfa && springerMfa !== 'Frei' && (isMfaAbsentOnDay(springerMfa, dayKey) || getActiveSickLeave(springerMfa))) {
    return null;
  }

  for (let role of Object.keys(state.functionAssignments)) {
    if (!isSpringerRole(role)) {
      let assignedMfa = state.functionAssignments[role];
      if (assignedMfa && assignedMfa !== 'Frei' && state.employeeData[assignedMfa]?.role !== 'admin') {
        if (isMfaAbsentOnDay(assignedMfa, dayKey)) {
          return { targetRole: role, targetMfa: assignedMfa };
        }
      }
    }
  }

  const realMfasList = Object.keys(state.employeeData).filter(m => state.employeeData[m].role !== 'admin');
  for (let mfa of realMfasList) {
    if (isMfaAbsentOnDay(mfa, dayKey)) {
      let usualRole = Object.keys(state.functionAssignments).find(k => state.functionAssignments[k] === mfa) || "MFA Labor";
      return { targetRole: usualRole, targetMfa: mfa };
    }
  }
  return null;
};

const timeStrToMin = (str) => {
  if (!str) return 0;
  const cleanStr = String(str).trim();
  const parts = cleanStr.split(':');
  if (parts.length < 2) return 0;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
};

const getBlockStartMin = (timeStr) => {
  if (!timeStr) return 0;
  const clean = String(timeStr).trim();
  if (clean.includes('-')) {
    return timeStrToMin(clean.split('-')[0].trim());
  }
  return timeStrToMin(clean);
};

const getBlockEndMin = (timeStr) => {
  if (!timeStr) return 0;
  const clean = String(timeStr).trim();
  if (clean.includes('-')) {
    return timeStrToMin(clean.split('-')[1].trim());
  }
  return timeStrToMin(clean) + 60;
};

function blockTime(b) { return b ? (b.time || b.zeit || '') : ''; }

const getMfaActiveScheduleAndFunction = (mfa, customDayStr = null, customDateStr = null, options = {}) => {
  try {
    enforceSystemTemplates();
    const resolvedMfa = unref(mfa);
    const dayKey = customDayStr || currentDay.value;
    const targetDateStr = customDateStr || getTodayDateString();

    if (!options.ignoreSick && state.employeeData[resolvedMfa]?.role !== 'admin') {
      const ownSick = getActiveSickLeave(resolvedMfa, targetDateStr);
      if (ownSick) {
        return {
          schedule: [],
          currentFunction: ownSick.substituteMfa
            ? `Krankmeldung (Vertretung: ${ownSick.substituteMfa})`
            : "Krankmeldung (offen im Team-Monitor)"
        };
      }
    }

    let baseRole = state.employeeData[resolvedMfa]?.role === 'admin'
      ? unref(adminSelectedFunction)
      : Object.keys(state.functionAssignments).find(k => state.functionAssignments[k] === resolvedMfa);

    if (!baseRole) return { schedule: [], currentFunction: "Pause/Bereitschaft" };

    let displayFunction = baseRole || "MFA";
    let scheduleRaw = [];
    let activeRoleForBlocks = baseRole;

    if (state.employeeData[resolvedMfa]?.role !== 'admin') {
      const specialScheduleList = state.employeeDaySchedules?.[resolvedMfa]?.[baseRole]?.[dayKey];
      const hasOwnSpecialSchedule = specialScheduleList && specialScheduleList.length > 0;

      if (isSpringerRole(baseRole)) {
        const substitution = getSpringerSubstitution(dayKey);
        if (substitution) {
          const targetRole = substitution.targetRole;
          const targetMfa = substitution.targetMfa;
          const targetSpecialSchedule = state.employeeDaySchedules?.[targetMfa]?.[targetRole]?.[dayKey];
          const hasTargetSpecial = targetSpecialSchedule && targetSpecialSchedule.length > 0;

          if (hasTargetSpecial) {
            scheduleRaw = targetSpecialSchedule;
          } else {
            scheduleRaw = state.customizableSchedules[targetRole] || [];
          }

          displayFunction = `Springer (vertritt ${targetMfa})`;
          activeRoleForBlocks = targetRole;
        } else {
          scheduleRaw = hasOwnSpecialSchedule ? specialScheduleList : (state.customizableSchedules[baseRole] || []);
          activeRoleForBlocks = baseRole;
        }
      } else {
        scheduleRaw = hasOwnSpecialSchedule ? specialScheduleList : (state.customizableSchedules[baseRole] || []);
        activeRoleForBlocks = baseRole;
      }

      let dynamicSchedule = scheduleRaw.map(b => ({
        ...JSON.parse(JSON.stringify(b)),
        sourceRole: activeRoleForBlocks
      }));

      // ========================================================================
      // HANDOVER REGELN (MIT PRÄZISEM ZEITWÄCHTER)
      // ========================================================================
      if (state.handoverRules && state.handoverRules.length > 0) {
        state.handoverRules.forEach(rule => {
          const isRuleActive = rule.active !== false && rule.enabled !== false;
          if (!isRuleActive) return;

          const giverMfa = rule.sourceMfa || rule.fromMfa || rule.giver || rule.mfa;
          if (getActiveSickLeave(giverMfa, targetDateStr)) return;

          const ruleDays = rule.days || rule.weekdays;
          const isDayActive = Array.isArray(ruleDays)
            ? ruleDays.includes(dayKey)
            : (ruleDays ? ruleDays[dayKey] !== false : true);
          if (!isDayActive) return;

          const ruleTimeStr = rule.timeStr || rule.time || rule.abUhrzeit || rule.startTime || rule.fromTime || '12:00';
          const timeThreshold = timeStrToMin(ruleTimeStr);

          const isLiveToday = (!customDayStr || customDayStr === currentDay.value);
          const currentMin = currentTimeMinutes.value;
          const isHandoverActive = !isLiveToday || (currentMin >= timeThreshold);

          const targetRole = rule.targetRoleForSource || rule.targetRole || rule.newRole || rule.newStatus || 'Feierabend';
          const takeoverMfas = Array.isArray(rule.takeoverMfas) && rule.takeoverMfas.length > 0
            ? rule.takeoverMfas
            : (Array.isArray(rule.toMfas) && rule.toMfas.length > 0
              ? rule.toMfas
              : (Array.isArray(rule.receivers) && rule.receivers.length > 0
                ? rule.receivers
                : (rule.takeoverMfa ? [rule.takeoverMfa] : [])));

          if (resolvedMfa === giverMfa) {
            if (isHandoverActive) {
              dynamicSchedule = dynamicSchedule.filter(b => getBlockStartMin(blockTime(b)) < timeThreshold);
              if (targetRole !== 'Feierabend') {
                const newRoleBlocks = (state.customizableSchedules[targetRole] || [])
                  .filter(b => getBlockStartMin(blockTime(b)) >= timeThreshold)
                  .map(b => JSON.parse(JSON.stringify(b)));
                
                newRoleBlocks.forEach(nb => {
                  const nbStart = getBlockStartMin(nb.time);
                  const nbEnd = getBlockEndMin(nb.time);
                  let merged = false;
                  for (let db of dynamicSchedule) {
                    const dbStart = getBlockStartMin(db.time);
                    const dbEnd = getBlockEndMin(db.time);
                    const hasTimeRange = nb.time.includes('-') && db.time.includes('-');
                    const isOverlapping = hasTimeRange && (dbStart < nbEnd && dbEnd > nbStart);
                    if (isOverlapping || db.time === nb.time) {
                      db.tasks.push(...nb.tasks);
                      merged = true;
                      break;
                    }
                  }
                  if (!merged) {
                    nb.sourceRole = targetRole;
                    dynamicSchedule.push(nb);
                  }
                });
                dynamicSchedule.sort((a,b) => getBlockStartMin(blockTime(a)) - getBlockStartMin(blockTime(b)));
                displayFunction = `${displayFunction} / ab ${ruleTimeStr} -> ${targetRole}`;
              } else {
                displayFunction = `${displayFunction} (bis ${ruleTimeStr})`;
              }
            } else {
              displayFunction = `${displayFunction} (ab ${ruleTimeStr}: ${targetRole})`;
            }
          }
          else if (takeoverMfas.includes(resolvedMfa)) {
            if (isEmployeeFreeToday(resolvedMfa)) return;

            if (isHandoverActive) {
              let hatSchonFeierabend = false;
              if (dynamicSchedule.length > 0) {
                const lastBlock = dynamicSchedule[dynamicSchedule.length - 1];
                if (blockTime(lastBlock).includes('-')) {
                  const myEndMin = timeStrToMin(blockTime(lastBlock).split('-')[1]);
                  if (myEndMin <= timeThreshold) {
                    hatSchonFeierabend = true;
                  }
                }
              }

              if (!hatSchonFeierabend) {
                const sourceOriginalRole = Object.keys(state.functionAssignments).find(k => state.functionAssignments[k] === giverMfa);
                if (sourceOriginalRole) {
                  const takeoverBlocks = (state.customizableSchedules[sourceOriginalRole] || [])
                    .filter(b => getBlockStartMin(blockTime(b)) >= timeThreshold)
                    .map(b => JSON.parse(JSON.stringify(b)));

                  takeoverBlocks.forEach(tb => {
                    const prefixedTasks = tb.tasks.map(t => `🤝 [Von ${giverMfa}] ${t}`);
                    const tbStart = getBlockStartMin(tb.time);
                    const tbEnd = getBlockEndMin(tb.time);
                    let merged = false;

                    for (let db of dynamicSchedule) {
                      const dbStart = getBlockStartMin(db.time);
                      const dbEnd = getBlockEndMin(db.time);
                      if (dbStart < timeThreshold) continue;

                      const hasTimeRange = tb.time.includes('-') && db.time.includes('-');
                      const isOverlapping = hasTimeRange && (dbStart < tbEnd && dbEnd > tbStart);
                      if (isOverlapping || db.time === tb.time) {
                        db.tasks.push(...prefixedTasks);
                        merged = true;
                        break;
                      }
                    }
                    if (!merged) {
                      tb.tasks = prefixedTasks;
                      tb.sourceRole = sourceOriginalRole;
                      dynamicSchedule.push(tb);
                    }
                  });
                  dynamicSchedule.sort((a,b) => getBlockStartMin(blockTime(a)) - getBlockStartMin(blockTime(b)));
                  if (!displayFunction.includes('übernimmt')) {
                    displayFunction = `${displayFunction} / übernimmt ab ${ruleTimeStr}`;
                  }
                }
              }
            } else {
              if (!displayFunction.includes('übernimmt')) {
                displayFunction = `${displayFunction} (übernimmt ab ${ruleTimeStr})`;
              }
            }
          }
        });
      }
      scheduleRaw = dynamicSchedule;
    } else {
      scheduleRaw = (state.customizableSchedules[baseRole] || []).map(b => ({
        ...JSON.parse(JSON.stringify(b)),
        sourceRole: baseRole
      }));
    }

    let schedule = JSON.parse(JSON.stringify(scheduleRaw));
    schedule = schedule.map(block => {
      if (!block.tasks) block.tasks = [];
      return block;
    });

    schedule.forEach(block => {
      if (block && blockTime(block)) {
        const key = `${dayKey}||${resolvedMfa}||${blockTime(block)}`;
        if (state.customTasks[key]) block.tasks.push(...state.customTasks[key]);
      }
    });

    // EXTRA-AUFGABEN REGELN
    const extraRules = state.extraTaskRules || state.specialTasks || [];
    if (extraRules.length > 0 && schedule.length > 0) {
      extraRules.forEach(rule => {
        if (targetDateStr < rule.startDate || targetDateStr > rule.endDate) return;
        if (rule.days && rule.days[dayKey] === false) return;

        const checkKeyOnce = `extra_once_${rule.id}`;
        const checkKeyDaily = `${dayKey}_${resolvedMfa}_extra_${rule.id}`;
        const isDoneOnce = !!state.userCheckedStates[checkKeyOnce];
        const isDoneToday = !!state.userCheckedStates[checkKeyDaily];

        if (rule.mode === 'once' && isDoneOnce && rule.behavior === 'hide') return;
        if (rule.mode === 'daily' && isDoneToday && rule.behavior === 'hide') return;

        if (rule.assigneeType === 'mfa') {
          if (rule.assigneeTarget !== resolvedMfa) return;
          let targetBlockIndex = 0;
          if (rule.timeSlot && rule.timeSlot !== 'Ganztägig') {
            const foundIdx = schedule.findIndex(b => b.time === rule.timeSlot);
            if (foundIdx !== -1) targetBlockIndex = foundIdx;
          }
          if (schedule[targetBlockIndex]) {
            const taskLabel = `📌 [Extra] ${rule.title}`;
            if (!schedule[targetBlockIndex].tasks.includes(taskLabel)) {
              schedule[targetBlockIndex].tasks.push(taskLabel);
            }
          }
        } 
        else if (rule.assigneeType === 'role') {
          schedule.forEach((block) => {
            const blockRole = block.sourceRole || activeRoleForBlocks;
            const matchesRole = (blockRole === rule.assigneeTarget);
            if (matchesRole) {
              const matchesTime = (!rule.timeSlot || rule.timeSlot === 'Ganztägig' || block.time === rule.timeSlot);
              if (matchesTime) {
                const taskLabel = `📌 [Extra] ${rule.title}`;
                if (!block.tasks.includes(taskLabel)) {
                  block.tasks.push(taskLabel);
                }
              }
            }
          });
        }
      });
    }

    // GEZIELTE KRANKHEITSVERTRETUNG
    if (!options.skipSubstituteExpansion && state.employeeData[resolvedMfa]?.role !== 'admin') {
      const assignedSickLeaves = (state.sickLeaves || []).filter(
        s => s.substituteMfa === resolvedMfa && s.mfa !== resolvedMfa && targetDateStr >= s.startDate && targetDateStr <= s.endDate
      );

      assignedSickLeaves.forEach(sickEntry => {
        const sickSchedObj = getMfaActiveScheduleAndFunction(sickEntry.mfa, dayKey, targetDateStr, {
          ignoreSick: true,
          skipSubstituteExpansion: true
        });
        const sickBlocks = sickSchedObj?.schedule || [];

        sickBlocks.forEach(sb => {
          const prefixedTasks = (sb.tasks || []).map(t =>
            t.startsWith('🤝 [Von ') ? t : `🤝 [Von ${sickEntry.mfa}] ${t}`
          );
          if (prefixedTasks.length === 0) return;

          const sbStart = getBlockStartMin(sb.time);
          const sbEnd = getBlockEndMin(sb.time);
          let merged = false;

          for (let db of schedule) {
            const dbStart = getBlockStartMin(db.time);
            const dbEnd = getBlockEndMin(db.time);
            const hasTimeRange = sb.time?.includes('-') && db.time?.includes('-');
            const isOverlapping = hasTimeRange && (dbStart < sbEnd && dbEnd > sbStart);
            if (isOverlapping || db.time === sb.time) {
              db.tasks.push(...prefixedTasks);
              merged = true;
              break;
            }
          }

          if (!merged) {
            const clonedBlock = JSON.parse(JSON.stringify(sb));
            clonedBlock.tasks = prefixedTasks;
            schedule.push(clonedBlock);
          }
        });

        schedule.sort((a, b) => getBlockStartMin(blockTime(a)) - getBlockStartMin(blockTime(b)));
        if (!displayFunction.includes(`vertritt ${sickEntry.mfa}`)) {
          displayFunction = `${displayFunction} / vertritt ${sickEntry.mfa}`;
        }
      });
    }

    return { schedule, currentFunction: displayFunction };
  } catch (e) {
    return { schedule: [], currentFunction: "Systemfehler" };
  }
};

const getEmployeeButtonClass = (mfa) => {
  const resolvedMfa = unref(mfa);
  const isSel = resolvedMfa === unref(activeMfa);
  const isFree = isEmployeeFreeToday(resolvedMfa);
  const isAdmin = state.employeeData[resolvedMfa]?.role === 'admin';

  if (isSel) {
    return isAdmin
      ? 'bg-emerald-500 text-white border-emerald-600 ring-4 ring-emerald-100 shadow-md transform scale-105 transition-all'
      : 'bg-sky-600 text-white border-sky-700 ring-4 ring-sky-100 shadow-md transform scale-105 transition-all';
  }
  return isFree
    ? 'bg-slate-100 border-slate-200 text-slate-400 opacity-70 hover:bg-slate-200 transition-colors'
    : 'bg-white border-slate-300 text-slate-700 hover:bg-sky-50 hover:text-sky-700 hover:border-sky-300 shadow-sm transition-colors';
};

const getMfaCurrentStatus = (mfa) => {
  try {
    const resolvedMfa = unref(mfa);
    if (isPracticeClosedToday.value.closed) return { room: isPracticeClosedToday.value.reason, time: "", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] };
    if (getActiveSickLeave(resolvedMfa)) return { room: "Krankmeldung", time: "", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] };

    const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa);
    if (isEmployeeFreeToday(resolvedMfa)) return { room: "Freier Tag", time: "", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] };

    const curMin = currentTimeMinutes.value;
    let activeBlock = null;
    let blockIdx = -1;

    for (let i = 0; i < schedule.length; i++) {
      if (!schedule[i]?.time || !schedule[i].time.includes('-')) continue;
      const parts = schedule[i].time.split('-');
      const [sh, sm] = parts[0].split(':').map(Number);
      const [eh, em] = parts[1].split(':').map(Number);
      const startMin = sh * 60 + sm;
      const endMin = eh * 60 + em;

      if (curMin >= startMin && curMin < endMin) {
        activeBlock = schedule[i];
        blockIdx = i;
        const pKey = `${currentDay.value}_${resolvedMfa}_${i}`;
        if (!state.phaseStates[pKey]) state.phaseStates[pKey] = {};
        if (!state.phaseStates[pKey].start) state.phaseStates[pKey].start = Date.now();
        break;
      }
    }

    if (!activeBlock) return { room: "Feierabend", time: "", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] };

    let nextInfo = "Danach: Feierabend";
    if (blockIdx + 1 < schedule.length && schedule[blockIdx + 1]?.time) {
      const next = schedule[blockIdx + 1];
      nextInfo = `Danach: ${next.room || 'Unbekannt'} (${next.time.split('-')[0]} Uhr)`;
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

    const activeSick = getActiveSickLeave(resolvedMfa);

    if (activeSick && activeSick.substituteMfa) {
      return {
        isFree: true,
        isSick: true,
        hasSubstitute: true,
        substituteMfa: activeSick.substituteMfa,
        sickStartDate: activeSick.startDate,
        sickEndDate: activeSick.endDate
      };
    }

    if (!activeSick && isEmployeeFreeToday(resolvedMfa)) return { isFree: true };

    const { schedule } = getMfaActiveScheduleAndFunction(
      resolvedMfa,
      null,
      null,
      activeSick ? { ignoreSick: true, skipSubstituteExpansion: true } : {}
    );

    const curMin = currentTimeMinutes.value;
    let targetBlock = null;
    let blockIdx = -1;
    let isDelayed = false;

    for (let i = 0; i < schedule.length; i++) {
      if (!schedule[i]?.time || !schedule[i].time.includes('-')) continue;
      const parts = schedule[i].time.split('-');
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
          isDelayed = activeSick ? false : (endMin <= curMin);
          break;
        }
      }
    }

    if (!targetBlock) {
      for (let i = 0; i < schedule.length; i++) {
        if (!schedule[i]?.time || !schedule[i].time.includes('-')) continue;
        const parts = schedule[i].time.split('-');
        const [sh, sm] = parts[0].split(':').map(Number);
        const [eh, em] = parts[1].split(':').map(Number);
        if (curMin < (eh * 60 + em)) {
          targetBlock = schedule[i];
          blockIdx = i;
          isDelayed = false;
          break;
        }
      }
    }

    if (!targetBlock) {
      if (activeSick) {
        return {
          isFree: true,
          isSick: true,
          hasSubstitute: false,
          allTakenOver: true,
          sickStartDate: activeSick.startDate,
          sickEndDate: activeSick.endDate
        };
      }
      return { isFeierabend: true };
    }

    let nextInfo = "Danach: Feierabend";
    if (blockIdx + 1 < schedule.length && schedule[blockIdx + 1]?.time) {
      const next = schedule[blockIdx + 1];
      nextInfo = `Danach: ${next.room || 'Unbekannt'} (${next.time.split('-')[0]} Uhr)`;
    }

    return {
      room: targetBlock.room || "Unbekannt",
      time: targetBlock.time || "",
      tasks: targetBlock.tasks || [],
      nextInfo,
      blockIndex: blockIdx,
      isDelayed,
      isSick: !!activeSick,
      hasSubstitute: false,
      sickStartDate: activeSick?.startDate || "",
      sickEndDate: activeSick?.endDate || ""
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
      if (!customDayStr && getActiveSickLeave(resolvedMfa)) {
        return { total: 0, done: 0, percent: 0 };
      }
      if (state.weeklyAttendance[resolvedMfa]?.[dayKey] === false) {
        return { total: 0, done: 0, percent: 0 };
      }
    }

    const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa, dayKey);
    let total = 0, done = 0;

    schedule.forEach((phase, pIdx) => {
      if (phase?.tasks) {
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

const getBlockCompletionStats = (mfa, bIdx) => {
  try {
    const resolvedMfa = unref(mfa);
    const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa);
    const block = schedule?.[bIdx];
    if (!block || !block.tasks) return { total: 0, done: 0, open: 0, percent: 0 };
    const total = block.tasks.length;
    let done = 0;
    block.tasks.forEach((_, tIdx) => {
      const st = state.userCheckedStates[`${currentDay.value}_${resolvedMfa}_${bIdx}_${tIdx}`];
      if (['done', 'failed', 'skipped'].includes(st)) done++;
    });
    const open = Math.max(0, total - done);
    return { total, done, open, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
  } catch (e) {
    return { total: 0, done: 0, open: 0, percent: 0 };
  }
};

const getActiveBlock = (mfa) => {
  const resolvedMfa = unref(mfa);
  const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa);
  if (!schedule || schedule.length === 0) return null;
  return schedule[unref(activeBlockIndex)] || schedule[0];
};

// ==============================================================================
// EINTÄGIGE AUFGABEN-ÜBERNAHME AUS DEM LIVE-TEAM-MONITOR
// ==============================================================================
const takeOverColleagueTask = (sourceMfa, sourceBlockIdx, sourceTaskIdx) => {
  try {
    const targetMfa = unref(activeMfa);
    if (!targetMfa || isAdminActive.value || targetMfa === sourceMfa) return;

    const sourceIsSick = !!getActiveSickLeave(sourceMfa);
    const sourceSchedule = getMfaActiveScheduleAndFunction(
      sourceMfa,
      null,
      null,
      sourceIsSick ? { ignoreSick: true, skipSubstituteExpansion: true } : {}
    )?.schedule || [];

    const sourceBlock = sourceSchedule[sourceBlockIdx];
    const rawTaskName = sourceBlock?.tasks?.[sourceTaskIdx];
    if (!rawTaskName) return;

    const cleanTaskName = rawTaskName.replace(/^🤝\s*\[Von [^\]]+\]\s*/, '').trim();
    const sourceKey = `${currentDay.value}_${sourceMfa}_${sourceBlockIdx}_${sourceTaskIdx}`;

    if (['done', 'failed', 'skipped'].includes(state.userCheckedStates[sourceKey])) {
      addToast("Diese Aufgabe wurde bereits erledigt oder übernommen.");
      return;
    }

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} Uhr`;

    state.userCheckedStates[sourceKey] = 'skipped';
    state.taskTimestamps[sourceKey] = timeStr;
    state.taskNotes[sourceKey] = `↪ Übernommen durch ${targetMfa}`;
    if (!state.takenOverTasks) state.takenOverTasks = {};
    state.takenOverTasks[sourceKey] = {
      by: targetMfa,
      from: sourceMfa,
      taskName: cleanTaskName,
      time: timeStr
    };

    const sourcePKey = `${currentDay.value}_${sourceMfa}_${sourceBlockIdx}`;
    if (!state.phaseStates[sourcePKey]) state.phaseStates[sourcePKey] = {};
    if (sourceBlock.tasks) {
      const allSourceDone = sourceBlock.tasks.every((_, idx) =>
        ['done', 'failed', 'skipped'].includes(state.userCheckedStates[`${currentDay.value}_${sourceMfa}_${sourceBlockIdx}_${idx}`])
      );
      if (allSourceDone) {
        state.phaseStates[sourcePKey].stop = Date.now();
      }
    }

    const targetSchedule = getMfaActiveScheduleAndFunction(targetMfa)?.schedule || [];
    if (targetSchedule.length === 0) {
      addToast("Du hast heute keinen aktiven Dienstplan.");
      return;
    }

    const targetBlockIdx = (activeView.value === 'phase' && targetSchedule[activeBlockIndex.value])
      ? activeBlockIndex.value
      : (getMfaCurrentStatus(targetMfa).blockIndex >= 0 ? getMfaCurrentStatus(targetMfa).blockIndex : 0);

    const targetBlock = targetSchedule[targetBlockIdx] || targetSchedule[0];
    const targetCustomKey = `${currentDay.value}||${targetMfa}||${blockTime(targetBlock)}`;

    if (!state.customTasks[targetCustomKey]) state.customTasks[targetCustomKey] = [];
    state.customTasks[targetCustomKey].push(`🤝 [Von ${sourceMfa}] ${cleanTaskName}`);

    const targetPKey = `${currentDay.value}_${targetMfa}_${targetBlockIdx}`;
    if (state.phaseStates[targetPKey]?.stop) {
      delete state.phaseStates[targetPKey].stop;
    }

    playSound('done');
    saveState();
    addToast(`Aufgabe von ${sourceMfa} für heute übernommen! 🤝`);
  } catch (e) {
    addToast("Fehler beim Übernehmen der Aufgabe.");
  }
};

const getTaskTakenOverInfo = (mfa, bIdx, tIdx) => {
  return state.takenOverTasks?.[`${currentDay.value}_${unref(mfa)}_${bIdx}_${tIdx}`] || null;
};

const toggleTaskChecked = (mfa, bIdx, tIdx, targetState, reasonText = null) => {
  try {
    const resolvedMfa = unref(mfa);
    const key = `${currentDay.value}_${resolvedMfa}_${bIdx}_${tIdx}`;

    const block = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[bIdx];
    const taskName = block?.tasks?.[tIdx] || "Aufgabe";

    if (taskName.startsWith('📌 [Extra]')) {
      const cleanTitle = taskName.replace('📌 [Extra] ', '').trim();
      const extraRules = state.extraTaskRules || state.specialTasks || [];
      const matchingRule = extraRules.find(r => r.title === cleanTitle);
      if (matchingRule) {
        const checkKeyOnce = `extra_once_${matchingRule.id}`;
        const checkKeyDaily = `${currentDay.value}_${resolvedMfa}_extra_${matchingRule.id}`;

        if (matchingRule.mode === 'once') {
          if (state.userCheckedStates[checkKeyOnce]) delete state.userCheckedStates[checkKeyOnce];
          else state.userCheckedStates[checkKeyOnce] = targetState;
        } else {
          if (state.userCheckedStates[checkKeyDaily]) delete state.userCheckedStates[checkKeyDaily];
          else state.userCheckedStates[checkKeyDaily] = targetState;
        }
      }
    }

    if (state.userCheckedStates[key] === targetState && !reasonText) {
      delete state.userCheckedStates[key];
      delete state.taskTimestamps[key];
      delete state.taskDelays[key];
      delete state.failedTasks[key];
      if (state.takenOverTasks?.[key]) delete state.takenOverTasks[key];
    } else {
      state.userCheckedStates[key] = targetState;
      if (targetState !== 'skipped' && state.takenOverTasks?.[key]) {
        delete state.takenOverTasks[key];
      }
      const now = new Date();
      state.taskTimestamps[key] = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} Uhr`;

      if (block?.time?.includes('-')) {
        const [eh, em] = block.time.split('-')[1].split(':').map(Number);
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
        currentMotivation.value = motivationalQuotes[Math.floor(Math.random() * motivationalQuotes.length)];
        if (targetState === 'done') playSound('done');
      } else {
        delete state.phaseStates[pKey].stop;
      }
      if (!state.phaseStates[pKey].start) state.phaseStates[pKey].start = Date.now();
      saveState();
    }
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
    return addToast("Bitte wähle zwingend einen Grund aus!");
  }
  const selectedCatObj = state.failCategories.find(c => c.name === failModal.category);
  const isRequired = selectedCatObj ? selectedCatObj.requiresText : false;
  if (isRequired && !failModal.value.trim()) {
    return addToast("Bitte bei diesem Grund zwingend eine Beschreibung eintragen!");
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
  if (s === 'done') return 'line-through text-slate-400';
  if (s === 'failed') return 'line-through text-rose-500';
  if (s === 'skipped') return 'line-through text-slate-400';
  return 'text-slate-700';
};

const getTaskContainerClass = (mfa, bIdx, tIdx) => {
  const s = getTaskCheckedState(mfa, bIdx, tIdx);
  if (s === 'done') return 'bg-emerald-50 border-emerald-200 opacity-80';
  if (s === 'failed') return 'bg-rose-50 border-rose-200 opacity-90';
  if (s === 'skipped') return 'bg-slate-50 border-slate-200 opacity-80';
  return 'bg-white border-amber-300 shadow-xs ring-1 ring-amber-200/50';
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
  if (block?.time?.includes('-')) {
    const [sh, sm] = block.time.split('-')[0].split(':').map(Number);
    if (!isNaN(sh) && !isNaN(sm)) {
      if (currentTimeMinutes.value >= (sh * 60 + sm)) return "Aktiv";
    }
  }
  if (state.phaseStates[key]?.start) return "Aktiv";
  return "Wartet";
};

const isActiveBlockCompleted = computed(() => {
  if (!activeMfa.value || isAdminActive.value) return false;
  const key = `${currentDay.value}_${activeMfa.value}_${activeBlockIndex.value}`;
  return !!state.phaseStates[key]?.stop;
});

const isLastBlock = computed(() => {
  if (!activeMfa.value || isAdminActive.value) return false;
  const { schedule } = getMfaActiveScheduleAndFunction(activeMfa.value);
  return activeBlockIndex.value >= schedule.length - 1;
});

const getActivePhaseTimer = (mfa, bIdx) => {
  try {
    const resolvedMfa = unref(mfa);
    if (getPhaseBadgeText(resolvedMfa, bIdx) !== 'Aktiv') return null;
    const block = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[bIdx];
    if (!block?.time?.includes('-')) return null;

    const parts = block.time.split('-');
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

    let formattedText = '';
    if (displaySecs >= 3600) {
      const hrs = Math.floor(displaySecs / 3600);
      const mins = Math.floor((displaySecs % 3600) / 60);
      formattedText = isOvertime
        ? `${hrs} Std. ${mins} Min. überfällig`
        : `${hrs} Std. ${mins} Min.`;
    } else {
      const m = Math.floor(displaySecs / 60);
      const s = displaySecs % 60;
      formattedText = isOvertime
        ? `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} Min überfällig`
        : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} Min`;
    }

    return {
      text: formattedText,
      isOvertime
    };
  } catch (e) {
    return null;
  }
};

const getPhaseBadgeClass = (mfa, bIdx) => {
  const status = getPhaseBadgeText(mfa, bIdx);
  if (status === 'Erledigt') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (status === 'Aktiv') return 'bg-amber-100 text-amber-800 border-amber-300 shadow-lg ring-2 ring-amber-300/30';
  return 'bg-slate-100 text-slate-500 border-slate-200';
};

const addExtraTaskRule = (ruleData) => {
  if (!state.extraTaskRules) state.extraTaskRules = [];
  const newRule = {
    id: Date.now() + Math.random().toString(36).substr(2, 4),
    title: ruleData.title.trim(),
    assigneeType: ruleData.assigneeType || 'mfa', 
    assigneeTarget: ruleData.assigneeTarget,     
    timeSlot: ruleData.timeSlot || 'Ganztägig',
    startDate: ruleData.startDate || getTodayDateString(),
    endDate: ruleData.endDate || getTodayDateString(),
    days: ruleData.days || { Mo: true, Di: true, Mi: true, Do: true, Fr: true, Sa: false, So: false },
    mode: ruleData.mode || 'daily',               
    behavior: ruleData.behavior || 'hide'         
  };
  state.extraTaskRules.push(newRule);
  saveState();
  addToast("Extra-Aufgabe erfolgreich angelegt!");
};

const deleteExtraTaskRule = (id) => {
  if (state.extraTaskRules) {
    state.extraTaskRules = state.extraTaskRules.filter(r => r.id !== id);
    saveState();
    addToast("Extra-Aufgabe gelöscht!");
  }
};

const startInlineEditTime = (bIdx, val) => {
  editingTimeKey.value = bIdx;
  editingTimeValue.value = val;
};

const saveInlineTime = (bIdx) => {
  if (editingTimeValue.value.trim()) {
    state.customizableSchedules[adminSelectedFunction.value][bIdx].time = editingTimeValue.value.trim();
  }
  editingTimeKey.value = null;
  saveState();
};

const startInlineEditRoom = (bIdx, val) => {
  editingRoomKey.value = bIdx;
  editingRoomValue.value = val;
};

const saveInlineRoom = (bIdx) => {
  if (editingRoomValue.value.trim()) {
    state.customizableSchedules[adminSelectedFunction.value][bIdx].room = editingRoomValue.value.trim();
  }
  editingRoomKey.value = null;
  saveState();
};

const reorderPhases = (role, fromIndex, toIndex) => {
  const sched = state.customizableSchedules[role];
  if (!sched || fromIndex < 0 || toIndex < 0 || fromIndex >= sched.length || toIndex >= sched.length) return;
  const [movedPhase] = sched.splice(fromIndex, 1);
  sched.splice(toIndex, 0, movedPhase);
  saveState();
  addToast("Zeitraum-Reihenfolge aktualisiert!");
};

const reorderStandardTasks = (role, fromBIdx, fromTIdx, toBIdx, toTIdx) => {
  const sched = state.customizableSchedules[role];
  if (!sched || !sched[fromBIdx] || !sched[toBIdx]) return;
  const sourceTasks = sched[fromBIdx].tasks;
  if (!sourceTasks || fromTIdx < 0 || fromTIdx >= sourceTasks.length) return;

  const [movedTask] = sourceTasks.splice(fromTIdx, 1);
  if (!sched[toBIdx].tasks) sched[toBIdx].tasks = [];
  sched[toBIdx].tasks.splice(toTIdx, 0, movedTask);
  saveState();
  addToast("Aufgaben-Reihenfolge aktualisiert!");
};

const copyStandardTemplateToDay = (mfa, role, day) => {
  const template = state.customizableSchedules[role];
  if (!template || template.length === 0) {
    return addToast("Keine Standard-Vorlage für diese Rolle gefunden!");
  }
  if (!state.employeeDaySchedules[mfa]) state.employeeDaySchedules[mfa] = {};
  if (!state.employeeDaySchedules[mfa][role]) state.employeeDaySchedules[mfa][role] = {};
  state.employeeDaySchedules[mfa][role][day] = JSON.parse(JSON.stringify(template));
  saveState();
  addToast(`Vorlage für ${mfa} (${day}) übernommen!`);
};

const resetDayScheduleToDefault = (mfa, role, day) => {
  if (state.employeeDaySchedules[mfa]?.[role]?.[day]) {
    delete state.employeeDaySchedules[mfa][role][day];
    saveState();
    addToast("Spezialplan gelöscht. Es gilt wieder die Standard-Vorlage!");
  }
};

const addEmployeeDayPhase = (mfa, role, day, time, room, firstTask) => {
  if (!time || !firstTask) {
    return addToast("Zeit und erste Aufgabe erforderlich!");
  }
  if (!state.employeeDaySchedules[mfa]) state.employeeDaySchedules[mfa] = {};
  if (!state.employeeDaySchedules[mfa][role]) state.employeeDaySchedules[mfa][role] = {};
  if (!state.employeeDaySchedules[mfa][role][day]) state.employeeDaySchedules[mfa][role][day] = [];

  state.employeeDaySchedules[mfa][role][day].push({
    time: time.trim(),
    room: room || "Labor",
    tasks: [firstTask.trim()]
  });
  saveState();
  addToast("Spezifischer Zeitraum hinzugefügt!");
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
  state.allowedRoles[mfa][role] = state.allowedRoles[mfa][role] === false;
  saveState();
};

const toggleWeeklyPresence = (mfa, day) => {
  if (!state.weeklyAttendance[mfa]) state.weeklyAttendance[mfa] = {};
  state.weeklyAttendance[mfa][day] = state.weeklyAttendance[mfa][day] === false;
  saveState();
};

const isAllowedRoleConflict = (mfa, role) => state.allowedRoles[unref(mfa)]?.[role] === false;

const addEmployee = () => {
  if (!newEmp.id || !newEmp.firstName) return addToast("Kürzel & Vorname erforderlich!");
  const upperId = newEmp.id.toUpperCase();
  if (state.employeeData[upperId]) return addToast("Dieses Kürzel existiert bereits!");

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
  if (!item.firstName) return addToast("Vorname darf nicht leer sein!");

  if (newId !== oldId) {
    if (state.employeeData[newId]) return addToast("Kürzel vergeben!");
    state.employeeData[newId] = { ...item }; delete state.employeeData[oldId];
    state.allowedRoles[newId] = state.allowedRoles[oldId] || {}; delete state.allowedRoles[oldId];
    state.weeklyAttendance[newId] = state.weeklyAttendance[oldId] || { Mo: true, Di: true, Mi: true, Do: true, Fr: true }; delete state.weeklyAttendance[oldId];
    Object.keys(state.functionAssignments).forEach(r => { if (state.functionAssignments[r] === oldId) state.functionAssignments[r] = newId; });
    if (state.rotationAnchorAssignments) {
      Object.keys(state.rotationAnchorAssignments).forEach(r => { if (state.rotationAnchorAssignments[r] === oldId) state.rotationAnchorAssignments[r] = newId; });
    }
    if (Array.isArray(state.sickLeaves)) {
      state.sickLeaves.forEach(s => {
        if (s.mfa === oldId) s.mfa = newId;
        if (s.substituteMfa === oldId) s.substituteMfa = newId;
      });
    }
  }
  if (activeMfa.value === oldId) activeMfa.value = newId;
  saveState(); addToast("Mitarbeiter aktualisiert!");
};

const deleteEmployee = (id) => {
  confirmModal.title = "Mitarbeiter löschen?";
  confirmModal.text = `Möchten Sie ${id} löschen?`;
  confirmModal.onConfirm = () => {
    delete state.employeeData[id]; delete state.allowedRoles[id]; delete state.weeklyAttendance[id];
    if (Array.isArray(state.sickLeaves)) {
      state.sickLeaves = state.sickLeaves.filter(s => s.mfa !== id);
      state.sickLeaves.forEach(s => { if (s.substituteMfa === id) s.substituteMfa = ""; });
    }
    Object.keys(state.functionAssignments).forEach(r => { if (state.functionAssignments[r] === id) state.functionAssignments[r] = "Frei"; });
    if (state.rotationAnchorAssignments) {
      Object.keys(state.rotationAnchorAssignments).forEach(r => { if (state.rotationAnchorAssignments[r] === id) state.rotationAnchorAssignments[r] = "Frei"; });
    }
    if (activeMfa.value === id) activeMfa.value = realMfas.value[0] || Object.keys(state.employeeData)[0];
    confirmModal.show = false; saveState(); addToast("Mitarbeiter gelöscht!");
  };
  confirmModal.show = true;
};

const addRoom = () => {
  if (!newRoom.name || !newRoom.emoji) return addToast("Name und Icon erforderlich!");
  if (state.roomsConfig[newRoom.name]) return addToast("Raum existiert!");
  state.roomsConfig[newRoom.name] = { color: "bg-slate-100 text-slate-800 border-slate-300", badge: "bg-slate-600 text-white", emoji: newRoom.emoji };
  newRoom.name = ""; newRoom.emoji = ""; saveState(); addToast("Raum hinzugefügt!");
};

const deleteRoom = (name) => {
  if (Object.keys(state.roomsConfig).length <= 1) return addToast("Ein Raum muss bleiben!");
  delete state.roomsConfig[name]; saveState(); addToast("Raum gelöscht!");
};

const updateFailCategory = (oldName, newName, requiresText) => {
  const trimmedName = newName.trim();
  if (!trimmedName) return addToast("Bitte einen Text eingeben!");
  if (oldName !== trimmedName && state.failCategories.some(c => c.name === trimmedName)) {
    return addToast("Grund existiert bereits!");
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
  if (!val) return addToast("Bitte einen Text eingeben!");
  if (state.failCategories.some(c => c.name === val)) return addToast("Grund existiert bereits!");
  state.failCategories.push({ name: val, requiresText: newFailCategory.requiresText });
  newFailCategory.name = "";
  newFailCategory.requiresText = false;
  saveState();
  addToast("Grund hinzugefügt!");
};

const deleteFailCategory = (catName) => {
  if (state.failCategories.length <= 1) return addToast("Ein Grund muss bleiben!");
  state.failCategories = state.failCategories.filter(c => c.name !== catName);
  saveState();
  addToast("Grund gelöscht!");
};

const addHoliday = () => {
  if (!newHoliday.startDate || !newHoliday.name.trim()) {
    return addToast("Startdatum & Bezeichnung erforderlich!");
  }
  const parseSafeDate = (dateStr) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
  };
  const start = parseSafeDate(newHoliday.startDate);
  const end = newHoliday.endDate ? parseSafeDate(newHoliday.endDate) : parseSafeDate(newHoliday.startDate);

  if (end < start) {
    return addToast("Das Enddatum darf nicht vor dem Startdatum liegen!");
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
    addToast("Zeitraum war bereits eingetragen!");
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
  confirmModal.title = "Daten zurücksetzen?";
  confirmModal.text = "Möchten Sie wirklich alle Haken, Notizen und Fortschritte des aktuellen Tages sofort zurücksetzen?";
  confirmModal.onConfirm = () => {
    state.userCheckedStates = {}; state.taskTimestamps = {}; state.taskDelays = {};
    state.failedTasks = {}; state.takenOverTasks = {}; state.customTasks = {};
    state.phaseStates = {}; state.taskNotes = {};
    confirmModal.show = false; saveState(); addToast("Dienstplan für heute zurückgesetzt!");
  };
  confirmModal.show = true;
};

const triggerSetupWizard = () => {
  confirmModal.title = "Setup-Assistent starten?";
  confirmModal.text = "Möchten Sie die Ersteinrichtung erneut starten? Bestehende Räume und Mitarbeiter bleiben erhalten, aber Sie durchlaufen alle Einrichtungsschritte noch einmal.";
  confirmModal.onConfirm = () => {
    state.isSetupComplete = false;
    saveState();
    confirmModal.show = false;
    addToast("Setup-Assistent wird gestartet...");
  };
  confirmModal.show = true;
};

// ==============================================================================
// DETERMINISTISCHE ZYKLUS-ROTATIONS-ENGINE (MONATS-, WOCHEN- & TAGESWEISE)
// ==============================================================================
const parseIsoDate = (dateStr) => {
  if (!dateStr || !dateStr.includes('-')) return new Date();
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
};

const formatIsoDate = (dateObj) => {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
};

const getIsoWeekInfo = (dateObj) => {
  const d = new Date(Date.UTC(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  const monday = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate() - ((dateObj.getDay() + 6) % 7), 12, 0, 0);
  const friday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 4, 12, 0, 0);
  return {
    year: d.getUTCFullYear(),
    week: weekNo,
    key: `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`,
    monday,
    friday
  };
};

const countWorkingDaysBetween = (startDateObj, endDateObj) => {
  const s = new Date(startDateObj.getFullYear(), startDateObj.getMonth(), startDateObj.getDate(), 12, 0, 0);
  const e = new Date(endDateObj.getFullYear(), endDateObj.getMonth(), endDateObj.getDate(), 12, 0, 0);
  if (s.getTime() === e.getTime()) return 0;

  const forward = e > s;
  const cur = new Date(s);
  let count = 0;
  let guard = 0;
  while ((forward ? cur < e : cur > e) && guard < 2000) {
    cur.setDate(cur.getDate() + (forward ? 1 : -1));
    const dayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][cur.getDay()];
    const closedCheck = isPracticeClosedDate(formatIsoDate(cur), dayShort);
    if (!closedCheck.closed) {
      count += forward ? 1 : -1;
    }
    guard++;
  }
  return count;
};

// Erzeugt den vollständigen, fairen Rotations-Zyklus ab einem Ausgangsstand,
// sodass jede MFA ALLE für sie freigegebenen Rollen durchläuft.
const buildRotationCycle = (customAnchorMap = null) => {
  const allRoles = Object.keys(state.functionAssignments);
  const base = {};
  allRoles.forEach(r => {
    base[r] = customAnchorMap?.[r] ?? state.rotationAnchorAssignments?.[r] ?? state.functionAssignments[r] ?? "Frei";
  });

  const rotatableRoles = allRoles.filter(r => state.rotatableRoles[r] !== false);
  const n = rotatableRoles.length;
  if (n <= 1) return [base];

  const startTuple = rotatableRoles.map(r => base[r]);
  const uniqueMfas = [...new Set(startTuple)].filter(m => m && m !== "Frei");

  const isTupleValid = (tuple) => {
    for (let i = 0; i < n; i++) {
      const m = tuple[i];
      if (m && m !== "Frei" && state.allowedRoles[m]?.[rotatableRoles[i]] === false) {
        return false;
      }
    }
    return true;
  };

  const toFullAssignment = (tuple) => {
    const obj = { ...base };
    rotatableRoles.forEach((r, i) => { obj[r] = tuple[i]; });
    return obj;
  };

  // 1. Schneller Pfad: Reine zyklische Verschiebung, wenn keine Sperre verletzt wird
  const cyclic = [startTuple];
  let okCyclic = true;
  for (let s = 1; s < n; s++) {
    const shifted = [...startTuple.slice(-s), ...startTuple.slice(0, -s)];
    if (isTupleValid(shifted)) {
      cyclic.push(shifted);
    } else {
      okCyclic = false;
      break;
    }
  }
  if (okCyclic) {
    return cyclic.map(toFullAssignment);
  }

  // 2. Alle gültigen Permutationen für n <= 6 ermitteln
  let validStates = [];
  if (n <= 6) {
    const seen = new Set();
    const used = new Array(n).fill(false);
    const cur = new Array(n);

    const genPerms = (depth) => {
      if (depth === n) {
        const key = cur.join("||");
        if (!seen.has(key)) {
          seen.add(key);
          validStates.push([...cur]);
        }
        return;
      }
      const role = rotatableRoles[depth];
      for (let i = 0; i < n; i++) {
        if (used[i]) continue;
        const cand = startTuple[i];
        if (cand && cand !== "Frei" && state.allowedRoles[cand]?.[role] === false) continue;
        used[i] = true;
        cur[depth] = cand;
        genPerms(depth + 1);
        used[i] = false;
      }
    };
    genPerms(0);

    const startKey = startTuple.join("||");
    if (!seen.has(startKey)) {
      validStates.unshift([...startTuple]);
    }
  }

  const reachablePairs = new Set();
  if (validStates.length > 0) {
    validStates.forEach(st => {
      for (let i = 0; i < n; i++) {
        if (st[i] && st[i] !== "Frei") {
          reachablePairs.add(`${st[i]}||${rotatableRoles[i]}`);
        }
      }
    });
  } else {
    uniqueMfas.forEach(m => {
      rotatableRoles.forEach(r => {
        if (state.allowedRoles[m]?.[r] !== false) {
          reachablePairs.add(`${m}||${r}`);
        }
      });
    });
  }

  // 3. Ausbalancierte Zyklus-Suche
  if (n <= 6 && validStates.length > 1) {
    const canAvoidRepeats = uniqueMfas.every(m => {
      const allowedCount = rotatableRoles.filter(r => state.allowedRoles[m]?.[r] !== false).length;
      return allowedCount >= 2;
    });

    const rankCandidates = (prev) => {
      return [...validStates].sort((a, b) => {
        let shiftA = 0;
        let shiftB = 0;
        for (let i = 0; i < n; i++) {
          if (a[(i + 1) % n] === prev[i]) shiftA++;
          if (b[(i + 1) % n] === prev[i]) shiftB++;
        }
        return shiftB - shiftA;
      });
    };

    if (canAvoidRepeats) {
      const maxTargetLen = Math.min(12, Math.max(n * 2, 6));
      for (let targetLen = n; targetLen <= maxTargetLen; targetLen++) {
        let bestPath = null;
        let bestSpread = null;
        let nodes = 0;

        const dfs = (path, visitedKeys) => {
          nodes++;
          if (nodes > 8000) return;

          if (path.length === targetLen) {
            const last = path[path.length - 1];
            for (let i = 0; i < n; i++) {
              if (last[i] && last[i] !== "Frei" && last[i] === startTuple[i]) return;
            }

            const counts = {};
            reachablePairs.forEach(p => { counts[p] = 0; });
            path.forEach(st => {
              for (let i = 0; i < n; i++) {
                if (st[i] && st[i] !== "Frei") {
                  const pk = `${st[i]}||${rotatableRoles[i]}`;
                  counts[pk] = (counts[pk] || 0) + 1;
                }
              }
            });

            const vals = Object.values(counts);
            if (vals.some(v => v === 0)) return;
            const spread = vals.length > 0 ? (Math.max(...vals) - Math.min(...vals)) : 0;

            if (bestSpread === null || spread < bestSpread) {
              bestSpread = spread;
              bestPath = path.map(st => [...st]);
            }
            return;
          }

          const prev = path[path.length - 1];
          const ranked = rankCandidates(prev);
          for (const cand of ranked) {
            const ck = cand.join("||");
            if (visitedKeys.has(ck)) continue;

            let hasRepeat = false;
            for (let i = 0; i < n; i++) {
              if (cand[i] && cand[i] !== "Frei" && cand[i] === prev[i]) {
                hasRepeat = true;
                break;
              }
            }
            if (hasRepeat) continue;

            visitedKeys.add(ck);
            path.push(cand);
            dfs(path, visitedKeys);
            path.pop();
            visitedKeys.delete(ck);

            if (bestSpread !== null && bestSpread <= 1) return;
          }
        };

        const initialKeys = new Set([startTuple.join("||")]);
        dfs([startTuple], initialKeys);
        if (bestPath) {
          return bestPath.map(toFullAssignment);
        }
      }
    }
  }

  // 4. Allgemeiner Mehr-Schritt-Builder (Fallback)
  const cycle = [startTuple];
  const visited = new Set([startTuple.join("||")]);
  const covered = new Set();
  const counts = {};
  reachablePairs.forEach(p => { counts[p] = 0; });

  for (let i = 0; i < n; i++) {
    if (startTuple[i] && startTuple[i] !== "Frei") {
      const pk = `${startTuple[i]}||${rotatableRoles[i]}`;
      covered.add(pk);
      counts[pk] = (counts[pk] || 0) + 1;
    }
  }

  const startKey = startTuple.join("||");
  for (let step = 0; step < 12; step++) {
    if (covered.size >= reachablePairs.size && cycle.length >= n) break;
    const prev = cycle[cycle.length - 1];

    let candidates = validStates;
    if (candidates.length === 0) {
      candidates = [];
      for (let s = 1; s < n; s++) {
        const sh = [...prev.slice(-s), ...prev.slice(0, -s)];
        if (isTupleValid(sh)) candidates.push(sh);
      }
    }

    let bestCand = null;
    let bestScore = null;

    for (const cand of candidates) {
      const ck = cand.join("||");
      if (ck === startKey && covered.size < reachablePairs.size) continue;

      let repeats = 0;
      let newPairs = 0;
      let maxUse = 0;
      let sumUse = 0;
      let shiftMatches = 0;

      for (let i = 0; i < n; i++) {
        if (cand[(i + 1) % n] === prev[i]) shiftMatches++;
        if (cand[i] && cand[i] !== "Frei") {
          if (cand[i] === prev[i]) repeats++;
          const pk = `${cand[i]}||${rotatableRoles[i]}`;
          if (!covered.has(pk)) newPairs++;
          const u = counts[pk] || 0;
          if (u > maxUse) maxUse = u;
          sumUse += u;
        }
      }

      const vis = visited.has(ck) ? 1 : 0;
      const score = [repeats, -newPairs, vis, maxUse, sumUse, -shiftMatches];

      if (!bestScore || score.some((v, idx) => v !== bestScore[idx] && v < bestScore[idx] && score.slice(0, idx).every((sv, sIdx) => sv === bestScore[sIdx]))) {
        bestScore = score;
        bestCand = cand;
      }
    }

    if (!bestCand || bestCand.join("||") === startKey) break;

    cycle.push(bestCand);
    visited.add(bestCand.join("||"));
    for (let i = 0; i < n; i++) {
      if (bestCand[i] && bestCand[i] !== "Frei") {
        const pk = `${bestCand[i]}||${rotatableRoles[i]}`;
        covered.add(pk);
        counts[pk] = (counts[pk] || 0) + 1;
      }
    }
  }

  return cycle.map(toFullAssignment);
};

const getAssignmentsAtStep = (stepDelta) => {
  if (state.rotationMode === 'manual') {
    return { ...state.functionAssignments };
  }

  const base = {};
  Object.keys(state.functionAssignments).forEach(role => {
    base[role] = state.rotationAnchorAssignments?.[role] ?? state.functionAssignments[role] ?? "Frei";
  });

  if (stepDelta === 0) return base;

  const cycle = buildRotationCycle(base);
  if (!cycle || cycle.length === 0) return base;

  const idx = ((stepDelta % cycle.length) + cycle.length) % cycle.length;
  return { ...cycle[idx] };
};

const rotateFunctions = (isAuto = false) => {
  const rotatableRoleNames = Object.keys(state.functionAssignments).filter(r => state.rotatableRoles[r] !== false);
  if (rotatableRoleNames.length <= 1) {
    if (!isAuto) addToast("Zu wenige Rollen für eine Rotation ausgewählt!");
    return;
  }

  let cycle = buildRotationCycle(state.rotationAnchorAssignments);
  let curIdx = cycle.findIndex(stepObj =>
    rotatableRoleNames.every(r => stepObj[r] === state.functionAssignments[r])
  );

  if (curIdx === -1) {
    cycle = buildRotationCycle(state.functionAssignments);
    curIdx = 0;
  }

  const nextAssignments = cycle.length > 1 ? cycle[(curIdx + 1) % cycle.length] : cycle[0];
  const changed = rotatableRoleNames.some(r => nextAssignments[r] !== state.functionAssignments[r]);

  if (changed) {
    rotatableRoleNames.forEach(r => { state.functionAssignments[r] = nextAssignments[r]; });
    saveState();
    if (!isAuto) addToast("Dienstrollen um einen Schritt rotiert! 🔄");
  } else {
    if (!isAuto) addToast("Keine konfliktfreie Rotation möglich!");
  }
};

const setRotationFrequency = (freq) => {
  if (!['monthly', 'weekly', 'daily'].includes(freq)) return;
  state.rotationFrequency = freq;
  const now = new Date();
  if (state.rotationMode === 'auto') {
    state.rotationAnchorAssignments = { ...state.functionAssignments };
    state.rotationAnchorDate = formatIsoDate(now);
    state.rotationOverrides = {};
  }
  rotationViewYear.value = now.getFullYear();
  rotationViewMonth.value = now.getMonth();
  rotationWeekOffset.value = 0;
  saveState();

  const labels = {
    monthly: "Intervall auf Monatlich gesetzt",
    weekly: "Intervall auf Wöchentlich gesetzt",
    daily: "Intervall auf Täglich gesetzt"
  };
  addToast(labels[freq]);
};

const setRotationMode = (mode) => {
  if (!['auto', 'manual'].includes(mode)) return;
  state.rotationMode = mode;
  const now = new Date();
  if (mode === 'auto') {
    state.rotationAnchorAssignments = { ...state.functionAssignments };
    state.rotationAnchorDate = formatIsoDate(now);
    state.rotationOverrides = {};
    addToast("Automatische Zuordnung aktiviert ✨");
  } else {
    addToast("Manuelle Zuordnung aktiviert – Rollen können jetzt pro Zeitraum frei verteilt werden ✍️");
  }
  saveState();
};

const recalculateRotationFromCurrent = () => {
  const now = new Date();
  state.rotationAnchorAssignments = { ...state.functionAssignments };
  state.rotationAnchorDate = formatIsoDate(now);
  state.rotationOverrides = {};
  saveState();
  addToast("Rotation ab aktuellem Stand für alle Folgeperioden neu berechnet! ✨");
};

const resetRotationViewToCurrent = () => {
  const now = new Date();
  rotationViewYear.value = now.getFullYear();
  rotationViewMonth.value = now.getMonth();
  rotationWeekOffset.value = 0;
};

const rotationMatrixData = computed(() => {
  try {
    const freq = state.rotationFrequency || 'monthly';
    const mode = state.rotationMode || 'auto';
    const now = realTime.value;
    const todayStr = getTodayDateString();
    const anchorDate = parseIsoDate(state.rotationAnchorDate || todayStr);
    const allRoles = Object.keys(state.functionAssignments);
    const columns = [];

    if (freq === 'monthly') {
      const monthNames = ["JAN", "FEB", "MRZ", "APR", "MAI", "JUN", "JUL", "AUG", "SEP", "OKT", "NOV", "DEZ"];
      const year = rotationViewYear.value;

      for (let m = 0; m < 12; m++) {
        const overrideKey = `${year}-${String(m + 1).padStart(2, '0')}`;
        const stepDelta = (year - anchorDate.getFullYear()) * 12 + (m - anchorDate.getMonth());
        const isCurrent = year === now.getFullYear() && m === now.getMonth();
        const isPast = year < now.getFullYear() || (year === now.getFullYear() && m < now.getMonth());

        const computedAssignments = getAssignmentsAtStep(stepDelta);
        const overriddenRoles = {};

        if (state.rotationOverrides?.[overrideKey]) {
          Object.keys(state.rotationOverrides[overrideKey]).forEach(role => {
            if (computedAssignments[role] !== undefined) {
              computedAssignments[role] = state.rotationOverrides[overrideKey][role];
              overriddenRoles[role] = true;
            }
          });
        }

        columns.push({
          key: overrideKey,
          label: monthNames[m],
          subLabel: String(year),
          isCurrent,
          isPast,
          isClosed: false,
          assignments: computedAssignments,
          overriddenRoles
        });
      }
    } else if (freq === 'weekly') {
      const currentWeek = getIsoWeekInfo(now);
      const anchorWeek = getIsoWeekInfo(anchorDate);
      const startMonday = new Date(
        currentWeek.monday.getFullYear(),
        currentWeek.monday.getMonth(),
        currentWeek.monday.getDate() + (rotationWeekOffset.value - 1) * 7,
        12, 0, 0
      );

      for (let i = 0; i < 12; i++) {
        const weekMonday = new Date(startMonday.getFullYear(), startMonday.getMonth(), startMonday.getDate() + i * 7, 12, 0, 0);
        const wInfo = getIsoWeekInfo(weekMonday);
        const stepDelta = Math.round((wInfo.monday.getTime() - anchorWeek.monday.getTime()) / (7 * 86400000));
        const isCurrent = wInfo.key === currentWeek.key;
        const isPast = wInfo.monday.getTime() < currentWeek.monday.getTime();

        const computedAssignments = getAssignmentsAtStep(stepDelta);
        const overriddenRoles = {};

        if (state.rotationOverrides?.[wInfo.key]) {
          Object.keys(state.rotationOverrides[wInfo.key]).forEach(role => {
            if (computedAssignments[role] !== undefined) {
              computedAssignments[role] = state.rotationOverrides[wInfo.key][role];
              overriddenRoles[role] = true;
            }
          });
        }

        const moStr = `${String(wInfo.monday.getDate()).padStart(2, '0')}.${String(wInfo.monday.getMonth() + 1).padStart(2, '0')}.`;
        const frStr = `${String(wInfo.friday.getDate()).padStart(2, '0')}.${String(wInfo.friday.getMonth() + 1).padStart(2, '0')}.`;

        columns.push({
          key: wInfo.key,
          label: `KW ${wInfo.week}`,
          subLabel: `${moStr}–${frStr}`,
          isCurrent,
          isPast,
          isClosed: false,
          assignments: computedAssignments,
          overriddenRoles
        });
      }
    } else if (freq === 'daily') {
      const year = rotationViewYear.value;
      const month = rotationViewMonth.value;
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      const dayLabels = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];

      for (let d = 1; d <= daysInMonth; d++) {
        const dateObj = new Date(year, month, d, 12, 0, 0);
        const dayOfWeek = dateObj.getDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) continue;

        const dateStr = formatIsoDate(dateObj);
        const dayShort = dayLabels[dayOfWeek];
        const closedCheck = isPracticeClosedDate(dateStr, dayShort);
        const stepDelta = countWorkingDaysBetween(anchorDate, dateObj);
        const isCurrent = dateStr === todayStr;
        const isPast = dateStr < todayStr;

        const computedAssignments = getAssignmentsAtStep(stepDelta);
        const overriddenRoles = {};

        if (state.rotationOverrides?.[dateStr]) {
          Object.keys(state.rotationOverrides[dateStr]).forEach(role => {
            if (computedAssignments[role] !== undefined) {
              computedAssignments[role] = state.rotationOverrides[dateStr][role];
              overriddenRoles[role] = true;
            }
          });
        }

        columns.push({
          key: dateStr,
          label: `${dayShort} ${String(d).padStart(2, '0')}.`,
          subLabel: `${String(d).padStart(2, '0')}.${String(month + 1).padStart(2, '0')}.`,
          isCurrent,
          isPast,
          isClosed: closedCheck.closed,
          closedReason: closedCheck.reason,
          assignments: computedAssignments,
          overriddenRoles
        });
      }
    }

    return {
      frequency: freq,
      mode,
      roles: allRoles,
      columns
    };
  } catch (e) {
    return { frequency: 'monthly', mode: 'auto', roles: [], columns: [] };
  }
});

const rotationProjections = computed(() => {
  return rotationMatrixData.value.columns
    .filter(col => !col.isPast)
    .slice(0, 3)
    .map(col => ({
      month: col.label,
      overrideKey: col.key,
      assignments: col.assignments
    }));
});

const updateRotationOverride = (overrideKey, role, mfa) => {
  if (!state.rotationOverrides) state.rotationOverrides = {};
  if (!state.rotationOverrides[overrideKey]) state.rotationOverrides[overrideKey] = {};
  state.rotationOverrides[overrideKey][role] = mfa;

  const currentCol = rotationMatrixData.value.columns.find(c => c.isCurrent);
  if (currentCol && currentCol.key === overrideKey) {
    state.functionAssignments[role] = mfa;
  }

  saveState();
  addToast(state.rotationMode === 'manual' ? "Manuelle Zuweisung gespeichert!" : "Einzel-Ausnahme gespeichert!");
};

const clearRotationOverride = (overrideKey, role) => {
  if (state.rotationOverrides?.[overrideKey]?.[role] !== undefined) {
    delete state.rotationOverrides[overrideKey][role];
    if (Object.keys(state.rotationOverrides[overrideKey]).length === 0) {
      delete state.rotationOverrides[overrideKey];
    }
    saveState();
    addToast("Ausnahme entfernt – Regel-Rotation wiederhergestellt.");
  }
};

const addPhase = () => {
  if (!newPhase.time || !newPhase.firstTask) return addToast("Felder ausfüllen!");
  if (!state.customizableSchedules[adminSelectedFunction.value]) state.customizableSchedules[adminSelectedFunction.value] = [];
  state.customizableSchedules[adminSelectedFunction.value].push({
    time: newPhase.time.trim(),
    room: newPhase.room || "Labor",
    tasks: [newPhase.firstTask.trim()]
  });
  newPhase.time = ""; newPhase.firstTask = ""; saveState(); addToast("Zeitraum hinzugefügt!");
};

const deletePhase = (bIdx) => {
  const sched = state.customizableSchedules[adminSelectedFunction.value];
  if (sched && sched.length <= 1) return addToast("Ein Zeitraum muss bleiben!");
  sched.splice(bIdx, 1); saveState();
};

const addStandardTask = (bIdx) => {
  const task = newStandardTasks[bIdx]?.trim(); if (!task) return;
  if (!state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks) {
    state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks = [];
  }
  state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks.push(task);
  newStandardTasks[bIdx] = ""; saveState();
};

const deleteStandardTask = (bIdx, tIdx) => {
  state.customizableSchedules[adminSelectedFunction.value]?.[bIdx]?.tasks?.splice(tIdx, 1);
  saveState();
};

const startInlineEdit = (bIdx, tIdx, val) => {
  editingTaskKey.value = `${bIdx}_${tIdx}`;
  editingTaskValue.value = val;
};

const saveInlineTask = (bIdx, tIdx) => {
  if (editingTaskValue.value.trim()) {
    state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks[tIdx] = editingTaskValue.value.trim();
  }
  editingTaskKey.value = null; saveState();
};

const triggerRenameRole = () => {
  renameRoleModal.value = adminSelectedFunction.value;
  renameRoleModal.show = true;
};

const saveRenameRole = () => {
  const oldR = adminSelectedFunction.value, newR = renameRoleModal.value.trim();
  if (!newR || oldR === newR) { renameRoleModal.show = false; return; }
  if (state.customizableSchedules[newR]) return addToast("Rolle existiert bereits!");

  state.customizableSchedules[newR] = state.customizableSchedules[oldR]; delete state.customizableSchedules[oldR];
  if (state.functionAssignments[oldR] !== undefined) { state.functionAssignments[newR] = state.functionAssignments[oldR]; delete state.functionAssignments[oldR]; }
  if (state.rotationAnchorAssignments?.[oldR] !== undefined) { state.rotationAnchorAssignments[newR] = state.rotationAnchorAssignments[oldR]; delete state.rotationAnchorAssignments[oldR]; }
  if (state.rotatableRoles[oldR] !== undefined) { state.rotatableRoles[newR] = state.rotatableRoles[oldR]; delete state.rotatableRoles[oldR]; }

  realMfas.value.forEach(m => {
    if (state.allowedRoles[m]?.[oldR] !== undefined) {
      state.allowedRoles[m][newR] = state.allowedRoles[m][oldR];
      delete state.allowedRoles[m][oldR];
    }
  });

  adminSelectedFunction.value = newR; renameRoleModal.show = false; saveState();
};

const deleteRole = () => {
  const oldR = adminSelectedFunction.value;
  if (Object.keys(state.customizableSchedules).length <= 1) return addToast("Mindestens eine Rolle muss bestehen bleiben!");
  confirmModal.title = "Dienstrolle löschen?"; confirmModal.text = `Möchten Sie die Rolle "${oldR}" wirklich löschen?`;
  confirmModal.onConfirm = () => {
    delete state.customizableSchedules[oldR];
    delete state.functionAssignments[oldR];
    if (state.rotationAnchorAssignments) delete state.rotationAnchorAssignments[oldR];
    delete state.rotatableRoles[oldR];
    adminSelectedFunction.value = Object.keys(state.customizableSchedules)[0];
    confirmModal.show = false; saveState(); addToast("Rolle gelöscht!");
  };
  confirmModal.show = true;
};

const addNewRole = () => {
  const name = newRoleName.value.trim(); if (!name) return addToast("Bitte Namen eingeben!");
  if (state.customizableSchedules[name]) return addToast("Diese Rolle existiert bereits!");
  state.customizableSchedules[name] = [{ time: "08:00 - 09:00", room: "Labor", tasks: ["Neue Aufgabe"] }];
  state.functionAssignments[name] = "Frei";
  if (state.rotationAnchorAssignments) state.rotationAnchorAssignments[name] = "Frei";
  state.rotatableRoles[name] = true;
  realMfas.value.forEach(mfa => { if (!state.allowedRoles[mfa]) state.allowedRoles[mfa] = {}; state.allowedRoles[mfa][name] = true; });
  adminSelectedFunction.value = name; newRoleName.value = ""; saveState(); addToast("Rolle erstellt!");
};

const openNoteEditor = (mfa, bIdx, tIdx, taskName) => {
  noteModal.uid = `${currentDay.value}_${unref(mfa)}_${bIdx}_${tIdx}`;
  noteModal.taskName = taskName;
  noteModal.value = state.taskNotes[noteModal.uid] || ""; noteModal.show = true;
};

const saveTaskNote = () => {
  if (noteModal.value.trim()) state.taskNotes[noteModal.uid] = noteModal.value.trim();
  else delete state.taskNotes[noteModal.uid];
  noteModal.show = false; saveState();
};

const deleteTaskNote = () => {
  delete state.taskNotes[noteModal.uid]; noteModal.show = false; saveState();
};

const addCustomTask = () => {
  const targetMfa = isAdminActive.value ? newCustomTask.recipient : activeMfa.value;
  const key = `${currentDay.value}||${targetMfa}||${newCustomTask.time}`;
  if (!state.customTasks[key]) state.customTasks[key] = [];
  state.customTasks[key].push(`${newCustomTask.task.trim()}`);
  newCustomTask.task = ""; saveState(); addToast("Aufgabe eingetragen!");
};

const sendQuickTask = (mfa) => {
  const resolvedMfa = unref(mfa), cur = getMfaCurrentStatus(resolvedMfa);
  if (cur.blockIndex === -1) return;
  const block = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[cur.blockIndex];
  if (block && quickTasks[resolvedMfa]?.trim()) {
    const key = `${currentDay.value}||${resolvedMfa}||${block.time}`;
    if (!state.customTasks[key]) state.customTasks[key] = [];
    state.customTasks[key].push(`${quickTasks[resolvedMfa].trim()}`);
    quickTasks[resolvedMfa] = ""; saveState(); addToast("Aufgabe gesendet!");
  }
};

const getRoomEmoji = (room) => state.roomsConfig[room]?.emoji || "";
const getRoomBadgeStyle = (room) => state.roomsConfig[room]?.color || "bg-slate-100 text-slate-600";
const isEmployeeActive = (mfa) => {
  const st = getMfaCurrentStatus(unref(mfa)).room;
  return st !== "Feierabend" && st !== "Freier Tag" && st !== "Krankmeldung";
};

const setActiveMfa = (mfa) => {
  activeMfa.value = mfa;
  activeBlockIndex.value = 0;
  activeView.value = state.employeeData[mfa]?.role === 'admin' ? 'admin_radar' : 'phase';
  localStorage.setItem('mfa_active_user', mfa);
};

const addHandoverRule = () => {
  if (!state.handoverRules) state.handoverRules = [];
  state.handoverRules.push({
    id: Date.now(),
    sourceMfa: realMfas.value[0] || '',
    timeStr: '12:00',
    targetRoleForSource: 'Feierabend',
    takeoverMfas: realMfas.value.length > 1 ? [realMfas.value[1]] : [],
    active: true,
    days: { Mo: true, Di: true, Mi: true, Do: true, Fr: true }
  });
  saveState();
};

const deleteHandoverRule = (id) => {
  state.handoverRules = state.handoverRules.filter(r => r.id !== id);
  saveState();
};

// ==============================================================================
// 8. DAS COMPOSABLE (LIFECYCLE-REGISTRIERUNG & VOLLSTÄNDIGER EXPORT)
// ==============================================================================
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

      const savedLoggedIn = localStorage.getItem('mfa_logged_in_user');
      if (savedLoggedIn && state.employeeData[savedLoggedIn]) {
        loggedInUser.value = savedLoggedIn;
        activeMfa.value = localStorage.getItem('mfa_active_user') || savedLoggedIn;
      } else {
        loggedInUser.value = null;
        activeMfa.value = null;
      }

      try {
        socket = io(`http://${window.location.hostname}:3000`);
        socket.on('connect', () => {
          syncStatusText.value = "Live";
          syncStatusDotClass.value = "bg-emerald-400 animate-pulse";
          syncActive = true;
        });
        socket.on('state-update', (srv) => {
          if (srv && typeof srv === 'object') {
            Object.keys(srv).forEach(k => {
              if (k !== 'loggedInUser' && state[k] !== undefined) state[k] = srv[k];
            });
            enforceSystemTemplates();
          }
        });
        socket.on('disconnect', () => {
          syncStatusText.value = "Getrennt";
          syncStatusDotClass.value = "bg-rose-500";
          syncActive = false;
        });
      } catch (err) { /* ignore */ }

      window.addEventListener('focus', stopTabBlinking);

      const nowInit = new Date();
      const currentMonthInit = `${nowInit.getFullYear()}-${String(nowInit.getMonth() + 1).padStart(2, '0')}`;
      if (!state.lastRotationMonth) {
        state.lastRotationMonth = currentMonthInit;
      }
      if (!state.lastRotationPeriodKey) {
        state.lastRotationPeriodKey = currentMonthInit;
        saveState();
      }

      clockInterval = setInterval(() => {
        realTime.value = new Date();
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const monthStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}`;
        const dayShortNow = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][now.getDay()];

        // PERIODENWECHSEL: AUTOMATISCH ODER MANUELL GEPLANTEN STAND AKTIVIEREN
        let periodKey = monthStr;
        if (state.rotationFrequency === 'weekly') {
          periodKey = getIsoWeekInfo(now).key;
        } else if (state.rotationFrequency === 'daily') {
          periodKey = dateStr;
        }

        const isDayOpen = state.rotationFrequency !== 'daily' || !isPracticeClosedDate(dateStr, dayShortNow).closed;

        if (isDayOpen && state.lastRotationPeriodKey && state.lastRotationPeriodKey !== periodKey) {
          if (state.rotationMode === 'manual') {
            if (state.rotationOverrides?.[periodKey]) {
              Object.keys(state.rotationOverrides[periodKey]).forEach(role => {
                if (state.functionAssignments[role] !== undefined) {
                  state.functionAssignments[role] = state.rotationOverrides[periodKey][role];
                }
              });
            }
          } else {
            const anchorDate = parseIsoDate(state.rotationAnchorDate || dateStr);
            let stepDelta = 0;
            if (state.rotationFrequency === 'monthly') {
              stepDelta = (now.getFullYear() - anchorDate.getFullYear()) * 12 + (now.getMonth() - anchorDate.getMonth());
            } else if (state.rotationFrequency === 'weekly') {
              const curW = getIsoWeekInfo(now);
              const ancW = getIsoWeekInfo(anchorDate);
              stepDelta = Math.round((curW.monday.getTime() - ancW.monday.getTime()) / (7 * 86400000));
            } else if (state.rotationFrequency === 'daily') {
              stepDelta = countWorkingDaysBetween(anchorDate, now);
            }

            const computedNext = getAssignmentsAtStep(stepDelta);
            if (state.rotationOverrides?.[periodKey]) {
              Object.keys(state.rotationOverrides[periodKey]).forEach(role => {
                if (computedNext[role] !== undefined) {
                  computedNext[role] = state.rotationOverrides[periodKey][role];
                }
              });
            }

            Object.keys(state.functionAssignments).forEach(role => {
              if (computedNext[role] !== undefined) {
                state.functionAssignments[role] = computedNext[role];
              }
            });
          }

          state.lastRotationPeriodKey = periodKey;
          state.lastRotationMonth = monthStr;
          saveState();
        }

        // LÜCKENLOSER TAGESWECHSEL-ARCHIVIERER
        if (state.lastResetDate && state.lastResetDate !== dateStr) {
          const resetDateObj = new Date(state.lastResetDate);
          const resetDayShort = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][resetDateObj.getDay()];
          const yesterdayCheck = isPracticeClosedDate(state.lastResetDate, resetDayShort.slice(0, 2));

          const hasCheckedTasks = Object.keys(state.userCheckedStates || {}).length > 0;

          if (!yesterdayCheck.closed || hasCheckedTasks) {
            if (!state.dailyArchive[state.lastResetDate]) state.dailyArchive[state.lastResetDate] = {};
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
          state.takenOverTasks = {};
          state.sickToday = {};
          if (Array.isArray(state.sickLeaves)) {
            state.sickLeaves = state.sickLeaves.filter(s => s.endDate >= dateStr);
          }
          state.customTasks = {};
          state.phaseStates = {};
          state.taskNotes = {};
          state.hasSeenConfettiToday = {};
          state.handoverNotificationsSent = {};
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
      window.removeEventListener('focus', stopTabBlinking);
    });

    watch([isTestMode, simulatedDay, simulatedTime], () => { saveState(); });

    watch([currentTimeMinutes, currentDay], () => {
      if (!activeMfa.value || isAdminActive.value || isPracticeClosedToday.value.closed || getActiveSickLeave(activeMfa.value)) return;
      try {
        const curMin = currentTimeMinutes.value, curSecs = (curMin * 60) + realTime.value.getSeconds();
        const interval = state.overtimeBeepInterval !== undefined ? Number(state.overtimeBeepInterval) : 30;

        if (interval > 0) {
          const { schedule } = getMfaActiveScheduleAndFunction(activeMfa.value);
          let overtimeFound = false;
          schedule.forEach((phase, idx) => {
            const pState = state.phaseStates[`${currentDay.value}_${activeMfa.value}_${idx}`] || {};
            if (!pState.stop && phase.room !== "Feierabend" && phase?.tasks?.length > 0 && phase?.time?.includes('-')) {
              const [eh, em] = phase.time.split('-')[1].split(':').map(Number);
              if (curMin >= (eh * 60 + em)) overtimeFound = true;
            }
          });

          if (overtimeFound && (curSecs - lastOvertimeBeep >= interval)) {
            playSound('overtime');
            lastOvertimeBeep = curSecs;
            if (!document.hasFocus()) {
              startTabBlinking();
              sendDesktopNotification();
            }
          }
        }

        if (state.handoverRules && state.handoverRules.length > 0) {
          state.handoverRules.forEach(rule => {
            const isRuleActive = rule.active !== false && rule.enabled !== false;
            const giverMfa = rule.sourceMfa || rule.fromMfa || rule.giver || rule.mfa;
            if (getActiveSickLeave(giverMfa)) return;

            const ruleDays = rule.days || rule.weekdays;
            const isDayActive = Array.isArray(ruleDays)
              ? ruleDays.includes(currentDay.value)
              : (ruleDays ? ruleDays[currentDay.value] !== false : true);

            if (isRuleActive && isDayActive) {
              const ruleTimeStr = rule.timeStr || rule.time || rule.abUhrzeit || '12:00';
              const ruleMin = timeStrToMin(ruleTimeStr);
              const notifKey = `${rule.id || (rule.sourceMfa || rule.fromMfa) + '_' + ruleTimeStr}_${currentDay.value}`;
              const takeoverMfas = Array.isArray(rule.takeoverMfas) && rule.takeoverMfas.length > 0
                ? rule.takeoverMfas
                : (Array.isArray(rule.toMfas) && rule.toMfas.length > 0
                  ? rule.toMfas
                  : (Array.isArray(rule.receivers) && rule.receivers.length > 0
                    ? rule.receivers
                    : (rule.takeoverMfa ? [rule.takeoverMfa] : [])));

              if (curMin >= ruleMin && !state.handoverNotificationsSent[notifKey]) {
                if (takeoverMfas.includes(activeMfa.value)) {
                  const currentStatus = getMfaCurrentStatus(activeMfa.value);
                  if (currentStatus.room !== "Feierabend" && currentStatus.room !== "Freier Tag" && currentStatus.room !== "Krankmeldung") {
                    playSound('done');
                    addToast(`Übergabe: Du hast jetzt die Aufgaben von ${giverMfa} übernommen!`);
                    if (!document.hasFocus()) {
                      startTabBlinking();
                      if ("Notification" in window && Notification.permission === "granted") {
                        new Notification("Ablauf-Assistent", {
                          body: `Übergabe: Du hast die Aufgaben von ${giverMfa} übernommen!`,
                          icon: "/favicon.ico"
                        });
                      }
                    }
                  }
                }
                state.handoverNotificationsSent[notifKey] = true;
                saveState();
              }
            }
          });
        }
      } catch (e) { /* ignore */ }
    });
  }

  return {
    state,
    activeMfa,
    activeBlockIndex,
    activeView,
    isTestMode,
    simulatedDay,
    simulatedTime,
    realTime,
    adminSelectedFunction,
    toasts,
    rotationViewYear,
    rotationViewMonth,
    rotationWeekOffset,
    rotationMatrixData,
    newSickLeave,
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
    periodKPIs,
    newEmp,
    newPhase,
    newStandardTasks,
    editingTaskKey,
    editingTaskValue,
    editingTimeKey,
    editingTimeValue,
    editingRoomKey,
    editingRoomValue,
    quickTasks,
    newCustomTask,
    newRoleName,
    newFailCategory,
    newHoliday,
    confirmModal,
    noteModal,
    renameRoleModal,
    failModal,
    triggerFailTask,
    saveFailTask,
    getMfaRadarStatus,
    isPracticeClosedToday,
    isPracticeClosedDate,
    archivedDaysList: computed(() => Object.keys(state.dailyArchive || {}).sort().reverse()),
    deleteArchivedDay,
    syncStatusText,
    syncStatusDotClass,
    roomsConfig: computed(() => state.roomsConfig),
    newRoom,
    isLoggedIn,
    loggedInUser,
    isCurrentAdminViewingMfa,
    returnToAdmin,
    login,
    logout,
    sortedEmployeeList,
    realMfas,
    isAdminActive,
    currentDay,
    formattedRealTime,
    currentTimeMinutes,
    daysInCurrentMonth,
    currentMonthName,
    rotationProjections,
    monthlyKPIs,
    weekdayPerformance,
    dailyReportKPIs,
    reportProblemTasks,
    reportTimeDrainers,
    reportDailyDetailedTasks,
    addToast,
    removeToast,
    setActiveMfa,
    navigateBlock,
    getRoomEmoji,
    getRoomBadgeStyle,
    getEmployeeButtonClass,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    triggerResetProgress,
    triggerSetupWizard,
    rotateFunctions,
    setRotationFrequency,
    setRotationMode,
    recalculateRotationFromCurrent,
    clearRotationOverride,
    resetRotationViewToCurrent,
    addSickLeave,
    updateSickLeaveSubstitute,
    deleteSickLeave,
    getActiveSickLeave,
    toggleSickToday,
    isMfaSickToday,
    formatDateDe,
    toggleAllowedRole,
    toggleWeeklyPresence,
    addPhase,
    deletePhase,
    addStandardTask,
    deleteStandardTask,
    startInlineEdit,
    saveInlineTask,
    startInlineEditTime,
    saveInlineTime,
    startInlineEditRoom,
    saveInlineRoom,
    triggerRenameRole,
    saveRenameRole,
    deleteRole,
    addNewRole,
    isAllowedRoleConflict,
    addRoom,
    deleteRoom,
    updateFailCategory,
    addFailCategory,
    deleteFailCategory,
    addHoliday,
    deleteHoliday,
    openNoteEditor,
    saveTaskNote,
    deleteTaskNote,
    addCustomTask,
    sendQuickTask,
    addEmployeeDayPhase,
    deleteEmployeeDayPhase,
    addEmployeeDayTask,
    deleteEmployeeDayTask,
    copyStandardTemplateToDay,
    resetDayScheduleToDefault,
    getSpringerSubstitution,
    addHandoverRule,
    deleteHandoverRule,
    updateRotationOverride,
    reorderPhases,
    reorderStandardTasks,
    addExtraTaskRule,
    deleteExtraTaskRule,
    isSpringerRole,
    generateOctoberDemoArchive,
    deleteOctoberDemoArchive,
    exportSystemBackup,
    importSystemBackup,
    finalizeSetup,
    getTaskCheckedState,
    toggleTaskChecked,
    takeOverColleagueTask,
    getTaskTakenOverInfo,
    formatRoleChips,
    getBlockCompletionStats,
    getTaskTextClass,
    getTaskContainerClass,
    getTaskNote,
    getTaskTimestamp,
    getTaskDelay,
    getPhaseOverdue,
    isActiveBlockCompleted,
    isLastBlock,
    currentMotivation,
    openReport,
    printReport,
    exportCSV,
    getDayName,
    getArchiveStats,
    getArchiveStatsColor,
    getEmployeeFullName,
    getEmployeeSubRole,
    isEmployeeFreeToday,
    getMfaActiveScheduleAndFunction,
    getActiveBlock,
    getMfaCurrentStatus,
    isEmployeeActive,
    getMfaCompletionStats,
    getPhaseBadgeText,
    getPhaseBadgeClass,
    getActivePhaseTimer,
    saveState,
    isMfaOffOnDate
  };
}