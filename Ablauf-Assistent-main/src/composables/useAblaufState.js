import { ref, reactive, computed, onMounted, onBeforeUnmount, watch, unref, nextTick } from 'vue';
import { io } from "socket.io-client";

// ============================================================================
// 1. GLOBALER ZUSTAND (STATE & REFS)
// ============================================================================

const state = reactive({
  practiceName: "Praxis Rodriguez",
  roomsConfig: {
    "Labor": { color: "bg-emerald-50 text-emerald-800 border-emerald-200", badge: "bg-emerald-600 text-white", emoji: "🧪" },
    "Anmeldung 1": { color: "bg-blue-50 text-blue-800 border-blue-200", badge: "bg-blue-600 text-white", emoji: "🛎️" },
    "Anmeldung 2": { color: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200", badge: "bg-fuchsia-600 text-white", emoji: "🖥️" },
    "Büro": { color: "bg-amber-50 text-amber-800 border-amber-200", badge: "bg-amber-500 text-slate-900", emoji: "📂" },
    "Hausbesuch (Unterwegs)": { color: "bg-grau-100 text-grau-800 border-grau-300", badge: "bg-grau-600 text-white", emoji: "🚗" },
    "Pause": { color: "bg-red-50 text-red-800 border-red-200", badge: "bg-red-500 text-white", emoji: "☕" },
    "Feierabend": { color: "bg-grau-100 text-grau-400 border-grau-200", badge: "bg-grau-500 text-white", emoji: "🎉" },
    "Freier Tag": { color: "bg-gold-50 text-gold-800 border-gold-200", badge: "bg-gold-300 text-grau-900", emoji: "🏖️" }
  },
  loggedInUser: null, 
  employeeData: {
    "MC": { firstName: "Maria", lastName: "Carmen", role: "mfa", password: "Pass123!" },
    "CS": { firstName: "Claudia", lastName: "Schmidt", role: "mfa", password: "Pass123!" },
    "HS": { firstName: "Hanna", lastName: "Sommer", role: "mfa", password: "Pass123!" },
    "MT": { firstName: "Mia", lastName: "Taler", role: "mfa", password: "Pass123!" },
    "DRA": { firstName: "System", lastName: "Admin", role: "admin", password: "Admin123!" }
  },
  functionAssignments: { "Labor": "HS", "Anmeldung": "CS", "Büro": "MC", "Springer": "MT" },
  allowedRoles: {
    "MC": { "Labor": true, "Anmeldung": true, "Büro": true, "Springer": true },
    "CS": { "Labor": true, "Anmeldung": true, "Büro": true, "Springer": true },
    "HS": { "Labor": true, "Anmeldung": true, "Büro": true, "Springer": true },
    "MT": { "Labor": true, "Anmeldung": true, "Büro": true, "Springer": true }
  },
  weeklyAttendance: {
    "MC": { "Mo": true, "Di": false, "Mi": true, "Do": true, "Fr": true },
    "CS": { "Mo": true, "Di": true, "Mi": false, "Do": true, "Fr": true },
    "HS": { "Mo": true, "Di": true, "Mi": true, "Do": false, "Fr": true },
    "MT": { "Mo": true, "Di": true, "Mi": true, "Do": true, "Fr": false }
  },
  customizableSchedules: {
    "Labor": [
      { time: "08:00 - 08:20", room: "Labor", tasks: ["Alle Blutröhrchen von heute bekleben", "Laboraufträge für morgen"] },
      { time: "08:20 - 08:55", room: "Labor", tasks: ["Blutentnahmen", "Zentrifugieren"] },
      { time: "08:55 - 09:30", room: "Labor", tasks: ["Blutentnahmen", "Funktion", "IGeL nachmelden falls vorhanden"] },
      { time: "09:30 - 09:45", room: "Pause", tasks: ["10 Min Pause"] },
      { time: "09:45 - 10:00", room: "Anmeldung 2", tasks: ["Für Anmeldung (Pause) einspringen", "Patienten empfangen", "Blutentnahmen & Funktion", "Doccelerate 'MFA VO/AU'"] },
      { time: "10:00 - 10:15", room: "Anmeldung 2", tasks: ["Rest Blutentnahmen & Funktion", "Telefon annehmen", "Rezepte PATMED", "Doccelerate 'MFA To-Do'"] },
      { time: "10:15 - 12:00", room: "Labor", tasks: ["Patienten aufrufen & Check-Ups prüfen", "Nur aufstehen wenn Check-Ups nötig", "T2med 'Nacharbeiten'"] },
      { time: "12:00 - 12:30", room: "Anmeldung 2", tasks: ["Patienten aufrufen & Check-Ups prüfen", "Nur aufstehen wenn Check-Ups nötig", "T2med 'Nacharbeiten'"] },
      { time: "12:30 - 13:00", room: "Labor", tasks: ["T2med 'Nacharbeiten'", "Laboraufträge für morgen & Hausbesuche", "Checkliste Anmeldung", "Doccelerate 'MFA To-Do'"] }
    ],
    "Anmeldung": [
      { time: "08:00 - 08:20", room: "Anmeldung 1", tasks: ["Doccelerate Eingang aufräumen"] },
      { time: "08:20 - 08:55", room: "Anmeldung 1", tasks: ["Patienten empfangen"] },
      { time: "08:55 - 09:30", room: "Anmeldung 1", tasks: ["Telefon annehmen", "Rezepte PATMED freigeben"] },
      { time: "09:30 - 09:45", room: "Anmeldung 1", tasks: ["Für Labor (Pause) einspringen: Blutentnahmen"] },
      { time: "09:45 - 10:00", room: "Anmeldung 1", tasks: ["Telefon annehmen", "☕ 10 Min Pause!"] },
      { time: "10:00 - 10:15", room: "Anmeldung 1", tasks: ["Patienten empfangen", "☕ 10 Min Pause!"] },
      { time: "10:15 - 12:00", room: "Anmeldung 1", tasks: ["Telefon annehmen", "Patienten empfangen"] },
      { time: "12:00 - 12:30", room: "Anmeldung 1", tasks: ["Abrechnung HZV"] },
      { time: "12:30 - 13:00", room: "Anmeldung 1", tasks: ["Rezeptetelefon abhören"] }
    ],
    "Büro": [
      { time: "08:00 - 08:20", room: "Büro", tasks: ["Schubladen auffüllen"] },
      { time: "08:20 - 08:55", room: "Büro", tasks: ["Rezepte PATMED bearbeiten"] },
      { time: "08:55 - 09:30", room: "Büro", tasks: ["T2med 'To-Do MFAs'"] },
      { time: "09:30 - 09:45", room: "Büro", tasks: ["Rezepte PATMED"] },
      { time: "09:45 - 10:00", room: "Anmeldung 2", tasks: ["Anmeldung 2. Platz besetzen"] },
      { time: "10:15 - 12:00", room: "Büro", tasks: ["Doccelerate 'MFA VO/AU'"] },
      { time: "12:00 - 12:30", room: "Büro", tasks: ["Büro-Tätigkeiten"] },
      { time: "12:30 - 13:00", room: "Büro", tasks: ["T2med abarbeiten"] }
    ],
    "Springer": [
      { time: "08:00 - 08:20", room: "Anmeldung 1", tasks: ["Drucker auffüllen"] },
      { time: "08:20 - 08:55", room: "Labor", tasks: ["Drucker Labor auffüllen"] },
      { time: "08:55 - 09:30", room: "Anmeldung 2", tasks: ["T2med 'To-Do MFAs'"] },
      { time: "09:30 - 12:00", room: "Hausbesuch (Unterwegs)", tasks: ["🚗 Hausbesuche: Anfahrt"] },
      { time: "09:45 - 10:00", room: "Anmeldung 1", tasks: ["Tasche fertigmachen"] },
      { time: "12:00 - 12:30", room: "Anmeldung 2", tasks: ["Rezepte PATMED"] },
      { time: "12:30 - 13:00", room: "Anmeldung 2", tasks: ["T2med 'To-Do MFAs'"] }
    ]
  },
  userCheckedStates: {},
  taskNotes: {},
  customTasks: {},
  phaseStates: {},
  dailyArchive: {}, 
  lastResetDate: ""
});

// UI STATI
const isTestMode = ref(localStorage.getItem('mfa_sim_active') === 'true');
const simulatedDay = ref(localStorage.getItem('mfa_sim_day') || "Mo");
const simulatedTime = ref(localStorage.getItem('mfa_sim_time') || "08:15");

const activeMfa = ref(localStorage.getItem('mfa_active_user') || null);
const activeBlockIndex = ref(0);
const activeView = ref("phase");

const realTime = ref(new Date());
const adminSelectedFunction = ref("Labor");
const toasts = ref([]);
const reportModalOpen = ref(false);
const selectedReportMonth = ref(new Date().toISOString().slice(0, 7)); 

// FORMULAR MODALS
const newEmp = reactive({ id: "", firstName: "", lastName: "", role: "mfa", password: "" });
const newPhase = reactive({ time: "", room: "Labor", firstTask: "" });
const newStandardTasks = reactive({});
const newRoom = reactive({ name: "", emoji: "📍" }); 
const editingTaskKey = ref(null);
const editingTaskValue = ref("");
const quickTasks = reactive({});
const newCustomTask = reactive({ recipient: "MC", time: "08:00 - 08:20", task: "" });
const newRoleName = ref("");

const confirmModal = reactive({ show: false, title: "", text: "", onConfirm: () => {} });
const noteModal = reactive({ show: false, uid: "", taskName: "", value: "" });
const renameRoleModal = reactive({ show: false, value: "" });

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

const isLoggedIn = computed(() => state.loggedInUser !== null);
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

// QM DASHBOARD COMPUTEDS
const monthlyKPIs = computed(() => {
  let total = 0, done = 0;
  const [year, month] = selectedReportMonth.value.split('-');
  const prefix = `${year}-${month.padStart(2, '0')}`;
  
  Object.keys(state.dailyArchive).forEach(dateStr => {
    if (dateStr.startsWith(prefix)) {
      Object.values(state.dailyArchive[dateStr]).forEach(mfaStats => {
        if(mfaStats) {
          total += mfaStats.total || 0;
          done += mfaStats.done || 0;
        }
      });
    }
  });
  return { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
});

const monthlyProblemTasks = computed(() => {
  return [
    { name: "Doccelerate 'MFA To-Do'", count: 12 },
    { name: "Rezepte PATMED freigeben", count: 8 },
    { name: "Laboraufträge für morgen", count: 5 }
  ];
});

const monthlyTimeDrainers = computed(() => {
  return [
    { name: "Blutentnahmen & Funktion (08:55 - 09:30)", avgOvertime: 14 },
    { name: "Telefon annehmen (10:15 - 12:00)", avgOvertime: 9 }
  ];
});

const monthlyNotes = computed(() => {
  return [
    { date: "02.07", mfa: "CS", task: "Doccelerate Eingang", text: "Software hat heute Morgen 20 Minuten gehangen." },
    { date: "05.07", mfa: "HS", task: "Blutentnahmen", text: "Drei Patienten sind ohne Termin aufgeschlagen, massive Verzögerung." }
  ];
});

const daysInCurrentMonth = computed(() => {
  const [year, month] = selectedReportMonth.value.split('-');
  return new Date(year, parseInt(month), 0).getDate();
});

const currentMonthName = computed(() => {
  const [year, month] = selectedReportMonth.value.split('-');
  const date = new Date(year, parseInt(month) - 1, 1);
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
  } catch (e) {}
};

const addToast = (text) => {
  const id = Date.now();
  toasts.value.push({ id, text });
  setTimeout(() => removeToast(id), 4000);
};

const removeToast = (id) => {
  toasts.value = toasts.value.filter(t => t.id !== id);
};


// ============================================================================
// 4. DATEN, SYNC & LOKALER SERVER (INKL. ANTI-SPRING-AUTOMATIK)
// ============================================================================

const login = (userId, pwd) => {
  const user = state.employeeData[userId];
  
  if (user && !user.password) {
    user.password = user.role === 'admin' ? 'Admin123!' : 'Pass123!';
    saveState();
  }

  if (user && user.password === pwd) {
    state.loggedInUser = userId;
    activeMfa.value = userId;
    localStorage.setItem('mfa_active_user', userId);
    saveState();
    return true;
  }
  return false;
};

const logout = () => {
  state.loggedInUser = null;
  activeMfa.value = null;
  isAdminActive.value = false;
  localStorage.removeItem('mfa_active_user');
  saveState();
  window.location.reload(); 
};

// Nagelneue, asynchrone Speicher-Funktion verhindert jegliches Hochspringen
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
  
  // Warten bis der PC die gesamte Anzeige im Hintergrund neuberechnet hat
  await nextTick();
  window.scrollTo({ top: currentScroll, behavior: 'instant' });
  setTimeout(() => window.scrollTo({ top: currentScroll, behavior: 'instant' }), 10);
  setTimeout(() => window.scrollTo({ top: currentScroll, behavior: 'instant' }), 30);
};


// ============================================================================
// 5. MITARBEITER & AUFGABEN LOGIK (12:00 UHR CS-BÜRO-AUTOMATIK)
// ============================================================================

const getEmployeeFullName = (mfa) => {
  const resolvedMfa = unref(mfa);
  const emp = state.employeeData[resolvedMfa];
  return emp ? `${emp.firstName} ${emp.lastName}`.trim() : resolvedMfa;
};

const getEmployeeSubRole = (mfa) => {
  const resolvedMfa = unref(mfa);
  if (state.employeeData[resolvedMfa]?.role === 'admin') return 'Admin';
  return Object.keys(state.functionAssignments).find(k => state.functionAssignments[k] === resolvedMfa) || "MFA";
};

const isEmployeeFreeToday = (mfa) => {
  const resolvedMfa = unref(mfa);
  if (state.employeeData[resolvedMfa]?.role === 'admin') return false;
  return state.weeklyAttendance[resolvedMfa]?.[currentDay.value] === false;
};

const getMfaActiveScheduleAndFunction = (mfa) => {
  try {
    const resolvedMfa = unref(mfa);
    
    let baseRole = state.employeeData[resolvedMfa]?.role === 'admin' 
      ? unref(adminSelectedFunction) 
      : Object.keys(state.functionAssignments).find(k => state.functionAssignments[k] === resolvedMfa);
    
    if (!baseRole && resolvedMfa !== 'CS') return { schedule: [], currentFunction: "Pause/Bereitschaft" };

    let displayFunction = baseRole || "MFA";
    let scheduleRaw = [];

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
      if (resolvedMfa === 'CS') {
        const myMorningRole = baseRole || "MFA Anmeldung";
        const morningBlocks = (state.customizableSchedules[myMorningRole] || []).filter(b => getBlockStartMin(blockTime(b)) < 720);
        const afternoonBlocks = (state.customizableSchedules["MFA Büro"] || []).filter(b => getBlockStartMin(blockTime(b)) >= 720);
        
        scheduleRaw = [...morningBlocks, ...afternoonBlocks];
        displayFunction = `${myMorningRole} / ab 12 Uhr Büro`;
      } 
      else if (resolvedMfa === originalBueroMfa) {
        const morningBlocks = (state.customizableSchedules["MFA Büro"] || []).filter(b => getBlockStartMin(blockTime(b)) < 720);
        const middayBlocks = originalCsRole ? (state.customizableSchedules[originalCsRole] || []).filter(b => {
          const start = getBlockStartMin(blockTime(b));
          return start >= 720 && start < 780;
        }) : [];
        const afternoonBlocks = (state.customizableSchedules["MFA Büro"] || []).filter(b => getBlockStartMin(blockTime(b)) >= 780);
        
        scheduleRaw = [...morningBlocks, ...middayBlocks, ...afternoonBlocks];
        displayFunction = `MFA Büro / 12-13 Uhr ${originalCsRole || 'Vertretung'}`;
      }
      else {
        let actualRole = baseRole;
        if (baseRole && baseRole.toLowerCase().includes('springer')) {
          let absentRole = null;
          for (let role of Object.keys(state.functionAssignments)) {
            if (role !== baseRole) {
              let assigned = state.functionAssignments[role];
              if (isEmployeeFreeToday(assigned)) { absentRole = role; break; }
            }
          }
          if (absentRole) {
            actualRole = absentRole;
            displayFunction = `vertritt ${absentRole}`;
          }
        }
        scheduleRaw = state.customizableSchedules[actualRole] || [];
      }
    } else {
      scheduleRaw = state.customizableSchedules[baseRole] || [];
    }

    let schedule = JSON.parse(JSON.stringify(scheduleRaw));
    
    schedule = schedule.map(block => {
        if (!block.tasks) block.tasks = [];
        return block;
    });

    schedule.forEach(block => {
      if(block && blockTime(block)) {
          const key = `${currentDay.value}||${resolvedMfa}||${blockTime(block)}`;
          if (state.customTasks[key]) {
            block.tasks.push(...state.customTasks[key]);
          }
      }
    });

    return { schedule, currentFunction: displayFunction };
  } catch(e) {
    return { schedule: [], currentFunction: "Systemfehler" };
  }
};

const getMfaCurrentStatus = (mfa) => {
  try {
    const resolvedMfa = unref(mfa);
    const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa);
    if (isEmployeeFreeToday(resolvedMfa)) return { room: "Freier Tag", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] };
    
    const curMin = currentTimeMinutes.value;
    let activeBlock = null;
    let blockIdx = -1;

    for (let i = 0; i < schedule.length; i++) {
      if (!schedule[i] || !schedule[i].time || typeof schedule[i].time !== 'string') continue; 
      
      const timeStr = schedule[i].time;
      if (!timeStr.includes(' - ')) continue;

      const parts = timeStr.split(' - ');
      if (parts.length >= 2) {
        const [sh, sm] = parts[0].split(':').map(Number);
        const [eh, em] = parts[1].split(':').map(Number);
        
        if (!isNaN(sh) && !isNaN(sm) && !isNaN(eh) && !isNaN(em)) {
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
      }
    }

    if (!activeBlock) return { room: "Feierabend", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] };

    let nextInfo = "Danach: Feierabend 🎉";
    if (blockIdx + 1 < schedule.length && schedule[blockIdx + 1]?.time) {
      const next = schedule[blockIdx + 1];
      const nextTimeParts = String(next.time).split(' - ');
      nextInfo = `🔜 Danach: ${next.room || 'Unbekannt'} (${nextTimeParts.length > 0 ? nextTimeParts[0] : '?'} Uhr)`;
    }

    return {
      room: activeBlock.room || "Unbekannt",
      tasks: activeBlock.tasks || [],
      nextInfo,
      blockIndex: blockIdx,
      activeBlockTasks: activeBlock.tasks || []
    };
  } catch(e) {
      return { room: "Fehler", tasks: [], nextInfo: "", blockIndex: -1, activeBlockTasks: [] };
  }
};

const getMfaCompletionStats = (mfa) => {
  try {
    const resolvedMfa = unref(mfa);
    const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa);
    let total = 0, done = 0;
    schedule.forEach((phase, pIdx) => {
      if(phase && phase.tasks) {
        phase.tasks.forEach((_, tIdx) => {
          total++;
          if (state.userCheckedStates[`${currentDay.value}_${resolvedMfa}_${pIdx}_${tIdx}`] === 'done') done++;
        });
      }
    });
    return { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 };
  } catch(e) { return { total: 0, done: 0, percent: 0 }; }
};

const getActiveBlock = (mfa) => {
  const resolvedMfa = unref(mfa);
  const { schedule } = getMfaActiveScheduleAndFunction(resolvedMfa);
  if (!schedule || schedule.length === 0) return null;
  return schedule[unref(activeBlockIndex)] || schedule[0];
};

const getActivePhaseTimer = (mfa, bIdx) => {
  try {
    const resolvedMfa = unref(mfa);
    const status = getPhaseBadgeText(resolvedMfa, bIdx);
    if (status !== 'Aktiv') return null;

    const key = `${currentDay.value}_${resolvedMfa}_${bIdx}`;
    const pState = state.phaseStates[key];
    if (!pState?.start) return null;

    const curSecs = isTestMode.value 
      ? (currentTimeMinutes.value * 60) + realTime.value.getSeconds() 
      : Math.floor(Date.now() / 1000);
      
    const startSecs = isTestMode.value 
      ? (pState.simStartSecs || (pState.simStartSecs = curSecs))
      : Math.floor(pState.start / 1000);

    const diffSecs = Math.max(0, curSecs - startSecs);
    const m = Math.floor(diffSecs / 60);
    const s = diffSecs % 60;

    const block = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[bIdx];
    let isOvertime = false;
    
    if (block && block.time && typeof block.time === 'string' && block.time.includes(' - ')) {
      const parts = block.time.split(' - ');
      if (parts.length >= 2) {
        const [eh, em] = parts[1].split(':').map(Number);
        if (!isNaN(eh) && !isNaN(em)) {
          const endMin = eh * 60 + em;
          if (currentTimeMinutes.value >= endMin) {
            isOvertime = true;
          }
        }
      }
    }

    return { text: `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')} Min`, isOvertime };
  } catch(e) { return null; }
};

const getPhaseBadgeText = (mfa, bIdx) => {
  const key = `${currentDay.value}_${unref(mfa)}_${bIdx}`;
  if (state.phaseStates[key]?.stop) return "Erledigt";
  if (state.phaseStates[key]?.start) return "Aktiv";
  return "Wartet";
};

const getPhaseBadgeClass = (mfa, bIdx) => {
  const status = getPhaseBadgeText(mfa, bIdx);
  if (status === 'Erledigt') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  if (status === 'Aktiv') return 'bg-gold-100 text-gold-800 border-gold-300 shadow-lg ring-2 ring-gold-300/30';
  return 'bg-grau-100 text-grau-500 border-grau-200';
};

const toggleTaskChecked = (mfa, bIdx, tIdx, targetState) => {
  try {
      const resolvedMfa = unref(mfa);
      const key = `${currentDay.value}_${resolvedMfa}_${bIdx}_${tIdx}`;
      if (state.userCheckedStates[key] === targetState) delete state.userCheckedStates[key];
      else state.userCheckedStates[key] = targetState;
      
      const pKey = `${currentDay.value}_${resolvedMfa}_${bIdx}`;
      if (!state.phaseStates[pKey]) state.phaseStates[pKey] = {};
      
      const block = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[bIdx];
      if (block && block.tasks) {
        const allDone = block.tasks.every((_, idx) => state.userCheckedStates[`${currentDay.value}_${resolvedMfa}_${bIdx}_${idx}`] === 'done');
        if (allDone) {
          state.phaseStates[pKey].stop = Date.now();
          playSound('done');
        } else delete state.phaseStates[pKey].stop;
        if (!state.phaseStates[pKey].start) state.phaseStates[pKey].start = Date.now();
      }
      saveState();
  } catch(e) {}
};

const getTaskCheckedState = (mfa, bIdx, tIdx) => state.userCheckedStates[`${currentDay.value}_${unref(mfa)}_${bIdx}_${tIdx}`] || 'pending';
const getTaskTextClass = (mfa, bIdx, tIdx) => {
  const s = getTaskCheckedState(mfa, bIdx, tIdx);
  return s === 'done' ? 'line-through text-grau-400' : s === 'failed' ? 'line-through text-red-500' : 'text-grau-700';
};
const getTaskContainerClass = (mfa, bIdx, tIdx) => {
  const s = getTaskCheckedState(mfa, bIdx, tIdx);
  return s === 'done' ? 'bg-emerald-50 border-emerald-200 opacity-70' : s === 'failed' ? 'bg-red-50 border-red-200 opacity-80' : 'bg-white border-gold-300 shadow-xs';
};

const getTaskNote = (mfa, bIdx, tIdx) => state.taskNotes[`${currentDay.value}_${unref(mfa)}_${bIdx}_${tIdx}`] || "";
const navigateBlock = (dir) => {
  const { schedule } = getMfaActiveScheduleAndFunction(activeMfa.value);
  let idx = activeBlockIndex.value + dir;
  if (idx >= 0 && idx < schedule.length) activeBlockIndex.value = idx;
};

// ============================================================================
// 6. ADMIN, KONFIGURATION & MODALS
// ============================================================================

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
  saveState();
  addToast("Mitarbeiter angelegt!");
};

const updateEmployee = (oldId) => {
  const item = state.employeeData[oldId];
  const newId = (item.tempId || oldId).toUpperCase();
  if (!item.firstName) return addToast("⚠️ Vorname darf nicht leer sein!");
  if (newId !== oldId) {
    if (state.employeeData[newId]) return addToast("⚠️ Kürzel vergeben!");
    state.employeeData[newId] = { ...item };
    delete state.employeeData[oldId];
    state.allowedRoles[newId] = state.allowedRoles[oldId] || {};
    delete state.allowedRoles[oldId];
    state.weeklyAttendance[newId] = state.weeklyAttendance[oldId] || { Mo: true, Di: true, Mi: true, Do: true, Fr: true };
    delete state.weeklyAttendance[oldId];
    Object.keys(state.functionAssignments).forEach(r => {
      if (state.functionAssignments[r] === oldId) state.functionAssignments[r] = newId;
    });
    if (activeMfa.value === oldId) activeMfa.value = newId;
  }
  saveState();
  addToast("Mitarbeiter aktualisiert!");
};

const deleteEmployee = (id) => {
  confirmModal.title = "Mitarbeiter löschen?";
  confirmModal.text = `Möchten Sie ${id} dauerhaft löschen?`;
  confirmModal.onConfirm = () => {
    delete state.employeeData[id];
    delete state.allowedRoles[id];
    delete state.weeklyAttendance[id];
    Object.keys(state.functionAssignments).forEach(r => {
      if (state.functionAssignments[r] === id) state.functionAssignments[r] = "Frei";
    });
    if (activeMfa.value === id) activeMfa.value = realMfas.value[0] || Object.keys(state.employeeData)[0];
    confirmModal.show = false;
    saveState();
    addToast("Mitarbeiter gelöscht!");
  };
  confirmModal.show = true;
};

const addRoom = () => {
  if (!newRoom.name || !newRoom.emoji) return addToast("⚠️ Name und Icon erforderlich!");
  if (state.roomsConfig[newRoom.name]) return addToast("⚠️ Raum existiert bereits!");
  state.roomsConfig[newRoom.name] = {
    color: "bg-grau-100 text-grau-800 border-grau-300",
    badge: "bg-grau-600 text-white",
    emoji: newRoom.emoji
  };
  newRoom.name = ""; newRoom.emoji = "📍";
  saveState();
  addToast("Raum hinzugefügt!");
};

const deleteRoom = (name) => {
  if (Object.keys(state.roomsConfig).length <= 1) return addToast("⚠️ Mindestens ein Raum muss bleiben!");
  delete state.roomsConfig[name];
  saveState();
  addToast("Raum gelöscht!");
};

const triggerResetProgress = () => {
  confirmModal.title = "Daten zurücksetzen?";
  confirmModal.text = "Alle Tagesfortschritte praxisweit löschen?";
  confirmModal.onConfirm = () => {
    state.userCheckedStates = {};
    state.customTasks = {};
    state.phaseStates = {};
    state.taskNotes = {};
    confirmModal.show = false;
    saveState();
    addToast("Dienstplan zurückgesetzt!");
  };
  confirmModal.show = true;
};

const rotateFunctions = () => {
  const roles = Object.keys(state.functionAssignments);
  const currentMfas = roles.map(r => state.functionAssignments[r] || "Frei");
  
  let shiftAmount = 1;
  let validShiftFound = false;
  let shifted = [];
  
  while(shiftAmount < currentMfas.length && !validShiftFound) {
     shifted = [...currentMfas.slice(-shiftAmount), ...currentMfas.slice(0, -shiftAmount)];
     const isValid = shifted.every((m, idx) => m === "Frei" || state.allowedRoles[m]?.[roles[idx]] !== false);
     if (isValid) validShiftFound = true;
     else shiftAmount++;
  }
  
  if (validShiftFound) {
    roles.forEach((r, i) => state.functionAssignments[r] = shifted[i]);
    saveState();
    addToast("Rotiert! Sperren wurden übersprungen.");
  } else {
    addToast("⚠️ Keine konfliktfreie Rotation möglich!");
  }
};

const addPhase = () => {
  try {
    if (!newPhase.time || !newPhase.firstTask) return addToast("⚠️ Felder ausfüllen!");
    if (!state.customizableSchedules[adminSelectedFunction.value]) {
       state.customizableSchedules[adminSelectedFunction.value] = [];
    }
    state.customizableSchedules[adminSelectedFunction.value].push({
      time: newPhase.time.trim(), 
      room: newPhase.room || "Labor", 
      tasks: [newPhase.firstTask.trim()]
    });
    newPhase.time = ""; newPhase.firstTask = "";
    saveState();
    addToast("Zeitraum hinzugefügt!");
  } catch(e) {
    addToast("⚠️ Fehler beim Anlegen. Bitte neuladen.");
  }
};

const deletePhase = (bIdx) => {
  const sched = state.customizableSchedules[adminSelectedFunction.value];
  if (sched && sched.length <= 1) return addToast("⚠️ Mindestens ein Zeitraum muss bleiben!");
  if (sched) sched.splice(bIdx, 1);
  saveState();
};

const addStandardTask = (bIdx) => {
  const task = newStandardTasks[bIdx]?.trim();
  if (!task) return;
  if (!state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks) {
      state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks = [];
  }
  state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks.push(task);
  newStandardTasks[bIdx] = "";
  saveState();
};

const deleteStandardTask = (bIdx, tIdx) => {
  const phase = state.customizableSchedules[adminSelectedFunction.value]?.[bIdx];
  if (phase && phase.tasks) {
      phase.tasks.splice(tIdx, 1);
      saveState();
  }
};

const startInlineEdit = (bIdx, tIdx, val) => {
  editingTaskKey.value = `${bIdx}_${tIdx}`;
  editingTaskValue.value = val;
};

const saveInlineTask = (bIdx, tIdx) => {
  if (editingTaskValue.value.trim()) {
    if(!state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks) {
        state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks = [];
    }
    state.customizableSchedules[adminSelectedFunction.value][bIdx].tasks[tIdx] = editingTaskValue.value.trim();
    saveState();
  }
  editingTaskKey.value = null;
};

const triggerRenameRole = () => {
  renameRoleModal.value = adminSelectedFunction.value;
  renameRoleModal.show = true;
};

const saveRenameRole = () => {
  const oldR = adminSelectedFunction.value;
  const newR = renameRoleModal.value.trim();
  if (!newR || oldR === newR) { renameRoleModal.show = false; return; }
  if (state.customizableSchedules[newR]) return addToast("⚠️ Rolle existiert!");

  state.customizableSchedules[newR] = state.customizableSchedules[oldR];
  delete state.customizableSchedules[oldR];

  if (state.functionAssignments[oldR] !== undefined) {
    state.functionAssignments[newR] = state.functionAssignments[oldR];
    delete state.functionAssignments[oldR];
  }
  realMfas.value.forEach(m => {
    if (state.allowedRoles[m]?.[oldR] !== undefined) {
      state.allowedRoles[m][newR] = state.allowedRoles[m][oldR];
      delete state.allowedRoles[m][oldR];
    }
  });
  adminSelectedFunction.value = newR;
  renameRoleModal.show = false;
  saveState();
};

const deleteRole = () => {
  const oldR = adminSelectedFunction.value;
  if (Object.keys(state.customizableSchedules).length <= 1) return addToast("⚠️ Letzte verbleibende Rolle kann nicht gelöscht werden!");

  confirmModal.title = "Dienstrolle löschen?";
  confirmModal.text = `Soll die Dienstrolle ${oldR} unwiderruflich gelöscht werden?`;
  confirmModal.onConfirm = () => {
    delete state.customizableSchedules[oldR];
    delete state.functionAssignments[oldR];
    adminSelectedFunction.value = Object.keys(state.customizableSchedules)[0];
    confirmModal.show = false;
    saveState();
    addToast("Dienstrolle gelöscht!");
  };
  confirmModal.show = true;
};

const addNewRole = () => {
  const name = newRoleName.value.trim();
  if (!name) return addToast("⚠️ Bitte einen Namen für die neue Rolle eingeben!");
  if (state.customizableSchedules[name]) return addToast("⚠️ Eine Dienstrolle mit diesem Namen existiert bereits!");

  state.customizableSchedules[name] = [{ time: "08:00 - 09:00", room: "Labor", tasks: ["Neue Aufgabe"] }];
  state.functionAssignments[name] = "Frei";
  
  realMfas.value.forEach(mfa => {
    if (!state.allowedRoles[mfa]) state.allowedRoles[mfa] = {};
    state.allowedRoles[mfa][name] = true;
  });

  adminSelectedFunction.value = name;
  newRoleName.value = "";
  saveState();
  addToast("Neue Dienstrolle erfolgreich erstellt!");
};

const openNoteEditor = (mfa, bIdx, tIdx, taskName) => {
  const resolvedMfa = unref(mfa);
  noteModal.uid = `${currentDay.value}_${resolvedMfa}_${bIdx}_${tIdx}`;
  noteModal.taskName = taskName;
  noteModal.value = state.taskNotes[noteModal.uid] || "";
  noteModal.show = true;
};

const saveTaskNote = () => {
  if (noteModal.value.trim()) {
    state.taskNotes[noteModal.uid] = noteModal.value.trim();
  } else {
    delete state.taskNotes[noteModal.uid];
  }
  noteModal.show = false;
  saveState();
};

const deleteTaskNote = () => {
  delete state.taskNotes[noteModal.uid];
  noteModal.show = false;
  saveState();
};

const addCustomTask = () => {
  const targetMfa = isAdminActive.value ? newCustomTask.recipient : activeMfa.value;
  const key = `${currentDay.value}||${targetMfa}||${newCustomTask.time}`;
  if (!state.customTasks[key]) state.customTasks[key] = [];
  state.customTasks[key].push(`⚡ ${newCustomTask.task.trim()}`);
  newCustomTask.task = "";
  saveState();
  addToast("Zusätzliche Aufgabe eingetragen!");
};

const sendQuickTask = (mfa) => {
  const resolvedMfa = unref(mfa);
  const currentStatus = getMfaCurrentStatus(resolvedMfa);
  if (currentStatus.blockIndex === -1) return addToast("⚠️ Mitarbeiter hat keine aktive Phase!");
  
  const block = getMfaActiveScheduleAndFunction(resolvedMfa).schedule[currentStatus.blockIndex];
  if (block) {
    const taskText = quickTasks[resolvedMfa]?.trim();
    if (!taskText) return;

    const key = `${currentDay.value}||${resolvedMfa}||${block.time}`;
    if (!state.customTasks[key]) state.customTasks[key] = [];
    state.customTasks[key].push(`⚡ ${taskText}`);
    quickTasks[resolvedMfa] = "";
    saveState();
    addToast(`Quick-Task an ${resolvedMfa} gesendet!`);
  }
};

const getDayName = (dayNum) => {
  const [year, month] = selectedReportMonth.value.split('-');
  const date = new Date(year, parseInt(month) - 1, dayNum);
  return date.toLocaleDateString('de-DE', { weekday: 'short' });
};

const openReport = () => { reportModalOpen.value = true; };
const printReport = () => { window.print(); };

const getArchiveStats = (dayNum, mfa) => {
  const [year, month] = selectedReportMonth.value.split('-');
  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
  return state.dailyArchive[dateKey]?.[unref(mfa)] || null;
};

const getArchiveStatsColor = (dayNum, mfa) => {
  const stats = getArchiveStats(dayNum, unref(mfa));
  if (!stats) return '';
  const pct = Math.round((stats.done / stats.total) * 100);
  return pct === 100 ? 'text-emerald-600' : (pct > 50 ? 'text-gold-600' : 'text-red-600');
};

const getRoomEmoji = (room) => state.roomsConfig[room]?.emoji || "📍";
const getRoomBadgeStyle = (room) => state.roomsConfig[room]?.color || "bg-grau-100 text-grau-600";
const isEmployeeActive = (mfa) => {
  const resolvedMfa = unref(mfa);
  return getMfaCurrentStatus(resolvedMfa).room !== "Feierabend" && getMfaCurrentStatus(resolvedMfa).room !== "Freier Tag";
};
const getEmployeeButtonClass = (mfa) => {
  const resolvedMfa = unref(mfa);
  const isSel = resolvedMfa === unref(activeMfa);
  const isFree = isEmployeeFreeToday(resolvedMfa);
  const isAdmin = state.employeeData[resolvedMfa]?.role === 'admin';

  if (isSel) {
    return isAdmin 
      ? 'bg-gradient-to-br from-gold-400 to-gold-600 text-grau-900 border-gold-300 ring-2 ring-gold-300/50 shadow-md transform scale-105'
      : 'bg-white text-grau-900 border-transparent ring-2 ring-white/30 shadow-md transform scale-105';
  }
  return isFree 
    ? 'bg-grau-800 border-grau-700 text-grau-500 opacity-60 hover:bg-grau-700'
    : 'bg-grau-800 border-grau-600 text-grau-300 hover:bg-grau-700 hover:text-white';
};
const setActiveMfa = (mfa) => {
  activeMfa.value = mfa;
  activeBlockIndex.value = 0;
  activeView.value = state.employeeData[mfa]?.role === 'admin' ? 'admin_radar' : 'phase';
};

const rotationProjections = computed(() => {
  try {
      const output = [];
      const months = ["JAN", "FEB", "MRZ", "APR", "MAI", "JUN", "JUL", "AUG", "SEP", "OKT", "NOV", "DEZ"];
      const d = new Date();
      let currentMock = { ...state.functionAssignments };

      for (let i = 1; i <= 3; i++) {
        const fDate = new Date(d.getFullYear(), d.getMonth() + i, 1);
        const roles = Object.keys(currentMock);
        const currentMfas = roles.map(r => currentMock[r] || "Frei");
        
        let shiftAmount = 1;
        let validShiftFound = false;
        let shifted = [];
        
        while(shiftAmount < currentMfas.length && !validShiftFound) {
           shifted = [...currentMfas.slice(-shiftAmount), ...currentMfas.slice(0, -shiftAmount)];
           const isValid = shifted.every((m, idx) => m === "Frei" || state.allowedRoles[m]?.[roles[idx]] !== false);
           if (isValid) validShiftFound = true;
           else shiftAmount++;
        }
        if (validShiftFound) roles.forEach((r, idx) => { currentMock[r] = shifted[idx]; });
        output.push({ month: months[fDate.getMonth()], assignments: { ...currentMock } });
      }
      return output;
  } catch(e) { return []; }
});

// ============================================================================
// 7. DAS COMPOSABLE (VUE LIFECYCLE & EXPORT)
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
              Object.keys(parsed).forEach(k => { if (state[k] !== undefined) state[k] = parsed[k]; });
            }
        }
      } catch (e) {}

      try {
        const serverUrl = `http://${window.location.hostname}:3000`;
        socket = io(serverUrl);
        socket.on('connect', () => {
          syncStatusText.value = "Live (Lokaler Server)";
          syncStatusDotClass.value = "bg-emerald-400 animate-pulse";
          syncActive = true;
        });
        socket.on('state-update', (serverState) => {
          if (serverState && typeof serverState === 'object') {
            Object.keys(serverState).forEach(key => {
              if (state[key] !== undefined) state[key] = serverState[key];
            });
          }
        });
        socket.on('disconnect', () => {
          syncStatusText.value = "Server getrennt";
          syncStatusDotClass.value = "bg-red-500";
          syncActive = false;
        });
        socket.on('connect_error', () => {
          syncStatusText.value = "Offline (Inselmodus)";
          syncStatusDotClass.value = "bg-amber-500";
          syncActive = false;
        });
      } catch (err) {
        syncStatusText.value = "Offline";
        syncStatusDotClass.value = "bg-amber-500";
      }

      clockInterval = setInterval(() => {
        realTime.value = new Date();
        
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;
        
        if (state.lastResetDate && state.lastResetDate !== dateStr) {
          state.userCheckedStates = {};
          state.customTasks = {};
          state.phaseStates = {};
          state.taskNotes = {};
          state.lastResetDate = dateStr;
          saveState();
          addToast("⏰ Tageswechsel-Reset durchgeführt!");
        }
      }, 1000);
    });

    onBeforeUnmount(() => {
      if (clockInterval) clearInterval(clockInterval);
      if (socket) socket.disconnect();
    });

    watch([currentTimeMinutes, currentDay], () => {
      if (!activeMfa.value || isAdminActive.value) return; 
      
      try {
          const { schedule } = getMfaActiveScheduleAndFunction(activeMfa.value);
          const curMin = currentTimeMinutes.value;
          const curSecs = isTestMode.value ? (curMin * 60) + realTime.value.getSeconds() : Math.floor(Date.now() / 1000);
          let overtimeFound = false;

          schedule.forEach((phase, idx) => {
            const key = `${currentDay.value}_${activeMfa.value}_${idx}`;
            const pState = state.phaseStates[key] || {};
            
            if (!pState.stop && phase.room !== "Feierabend" && phase.tasks && phase.tasks.length > 0 && phase.time && typeof phase.time === 'string' && phase.time.includes(' - ')) {
              const parts = phase.time.split(' - ');
              if (parts.length >= 2) {
                const [eh, em] = parts[1].split(':').map(Number);
                if (!isNaN(eh) && !isNaN(em)) {
                  const endMin = eh * 60 + em;
                  if (curMin >= endMin) overtimeFound = true;
                }
              }
            }
          });

          if (overtimeFound && (curSecs - lastOvertimeBeep >= 30)) {
            playSound('overtime');
            lastOvertimeBeep = curSecs;
          }
      } catch(e) {}
    });
  }

  return {
    state, activeMfa, activeBlockIndex, activeView, isTestMode, simulatedDay, simulatedTime, realTime,
    adminSelectedFunction, toasts, reportModalOpen, selectedReportMonth, newEmp, newPhase, newStandardTasks, editingTaskKey,
    editingTaskValue, quickTasks, newCustomTask, newRoleName, confirmModal, noteModal, renameRoleModal, 
    syncStatusText, syncStatusDotClass, roomsConfig: computed(() => state.roomsConfig), newRoom,
    
    isLoggedIn, login, logout,
    sortedEmployeeList, realMfas, isAdminActive, currentDay, formattedRealTime,
    currentTimeMinutes, daysInCurrentMonth, currentMonthName, rotationProjections,
    
    monthlyKPIs, monthlyProblemTasks, monthlyTimeDrainers, monthlyNotes,
    
    removeToast, setActiveMfa, navigateBlock, getRoomEmoji, getRoomBadgeStyle, getEmployeeButtonClass,
    
    addEmployee, updateEmployee, deleteEmployee, triggerResetProgress, rotateFunctions,
    toggleAllowedRole, toggleWeeklyPresence, addPhase, deletePhase, addStandardTask, deleteStandardTask,
    startInlineEdit, saveInlineTask, triggerRenameRole, saveRenameRole, deleteRole, addNewRole, isAllowedRoleConflict,
    addRoom, deleteRoom,
    
    openNoteEditor, saveTaskNote, deleteTaskNote, addCustomTask, sendQuickTask,
    getTaskCheckedState, toggleTaskChecked, getTaskTextClass, getTaskContainerClass, getTaskNote,
    
    openReport, printReport, getDayName, getArchiveStats, getArchiveStatsColor,
    
    getEmployeeFullName, getEmployeeSubRole, isEmployeeFreeToday, getMfaActiveScheduleAndFunction, 
    getActiveBlock, getMfaCurrentStatus, isEmployeeActive, getMfaCompletionStats,
    getPhaseBadgeText, getPhaseBadgeClass, getActivePhaseTimer,
    
    saveState
  };
}