<!-- ============================================================ -->
<!-- DATEI: src/components/AdminDaySchedules.vue                 -->
<!-- ============================================================ -->

<script setup>
import { ref, computed, watch } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  realMfas,
  roomsConfig,
  addEmployeeDayPhase,
  deleteEmployeeDayPhase,
  addEmployeeDayTask,
  deleteEmployeeDayTask,
  copyStandardTemplateToDay,
  resetDayScheduleToDefault,
  saveState
} = useAblaufState();

// ==============================================================================
// 1. FILTER & AUSWAHL (MITARBEITER, WOCHENTAG, ROLLE)
// ==============================================================================
const selectedMfa = ref(realMfas.value[0] || '');
const selectedDay = ref('Mo');
const selectedRole = ref('');

const days = [
  { key: 'Mo', label: 'Montag' },
  { key: 'Di', label: 'Dienstag' },
  { key: 'Mi', label: 'Mittwoch' },
  { key: 'Do', label: 'Donnerstag' },
  { key: 'Fr', label: 'Freitag' }
];

// Automatische Ermittlung der primären Rolle der gewählten MFA
const updateRoleForMfa = () => {
  if (!selectedMfa.value) return;
  const assigned = Object.keys(state.functionAssignments).find(
    r => state.functionAssignments[r] === selectedMfa.value
  );
  selectedRole.value = assigned || Object.keys(state.customizableSchedules)[0] || '';
};

watch(selectedMfa, () => {
  updateRoleForMfa();
}, { immediate: true });

// Name & Kürzel-Helfer
const getMfaDisplayName = (id) => {
  const emp = state.employeeData[id];
  return emp ? `${emp.firstName} ${emp.lastName} (${id})` : id;
};

// ==============================================================================
// 2. ZEIT-RASTER & REAKTIVE DROPDOWN-VARIABLEN (15-MINUTEN-TAKT)
// ==============================================================================
const timeOptions = [];
for (let h = 6; h <= 22; h++) {
  for (const m of ['00', '15', '30', '45']) {
    timeOptions.push(`${String(h).padStart(2, '0')}:${m}`);
  }
}

// Variablen für neuen Zeitraum
const newPhaseStart = ref('08:00');
const newPhaseEnd = ref('09:00');
const newPhaseRoom = ref('Labor');
const newPhaseFirstTask = ref('');

// Variablen für Inline-Bearbeitung
const editingTimeKey = ref(null);
const inlineEditStart = ref('08:00');
const inlineEditEnd = ref('09:00');

const editingRoomKey = ref(null);
const editingRoomValue = ref('Labor');

const editingTaskKey = ref(null);
const editingTaskValue = ref('');

const newTaskInputs = ref({});

// ==============================================================================
// 3. COMPUTED DATENSTRUKTUREN
// ==============================================================================
const currentSpecialSchedule = computed(() => {
  if (!selectedMfa.value || !selectedRole.value || !selectedDay.value) return [];
  return state.employeeDaySchedules?.[selectedMfa.value]?.[selectedRole.value]?.[selectedDay.value] || [];
});

const hasSpecialSchedule = computed(() => {
  return currentSpecialSchedule.value && currentSpecialSchedule.value.length > 0;
});

const standardTemplateSchedule = computed(() => {
  if (!selectedRole.value) return [];
  return state.customizableSchedules?.[selectedRole.value] || [];
});

// ==============================================================================
// 4. ZEITRAUM- & AUFGABEN-LOGIK MIT DROPDOWNS
// ==============================================================================
const handleAddPhase = () => {
  if (newPhaseStart.value >= newPhaseEnd.value) {
    alert("⚠️ Die Endzeit muss zwingend nach der Startzeit liegen!");
    return;
  }
  if (!newPhaseFirstTask.value.trim()) {
    alert("⚠️ Bitte gib eine erste Aufgabe für diesen Zeitraum ein!");
    return;
  }

  const timeStr = `${newPhaseStart.value} - ${newPhaseEnd.value}`;
  addEmployeeDayPhase(
    selectedMfa.value,
    selectedRole.value,
    selectedDay.value,
    timeStr,
    newPhaseRoom.value,
    newPhaseFirstTask.value.trim()
  );
  newPhaseFirstTask.value = '';
};

const beginTimeEdit = (bIdx, timeStr) => {
  const parts = timeStr.split(' - ');
  inlineEditStart.value = parts[0] || '08:00';
  inlineEditEnd.value = parts[1] || '09:00';
  editingTimeKey.value = bIdx;
};

const submitTimeEdit = (bIdx) => {
  if (inlineEditStart.value >= inlineEditEnd.value) {
    alert("⚠️ Die Endzeit muss zwingend nach der Startzeit liegen!");
    return;
  }
  const sched = state.employeeDaySchedules?.[selectedMfa.value]?.[selectedRole.value]?.[selectedDay.value];
  if (sched && sched[bIdx]) {
    sched[bIdx].time = `${inlineEditStart.value} - ${inlineEditEnd.value}`;
    saveState();
  }
  editingTimeKey.value = null;
};

const beginRoomEdit = (bIdx, room) => {
  editingRoomValue.value = room;
  editingRoomKey.value = bIdx;
};

const submitRoomEdit = (bIdx) => {
  const sched = state.employeeDaySchedules?.[selectedMfa.value]?.[selectedRole.value]?.[selectedDay.value];
  if (sched && sched[bIdx]) {
    sched[bIdx].room = editingRoomValue.value;
    saveState();
  }
  editingRoomKey.value = null;
};

const beginTaskEdit = (bIdx, tIdx, taskText) => {
  editingTaskKey.value = `${bIdx}_${tIdx}`;
  editingTaskValue.value = taskText;
};

const submitTaskEdit = (bIdx, tIdx) => {
  const sched = state.employeeDaySchedules?.[selectedMfa.value]?.[selectedRole.value]?.[selectedDay.value];
  if (sched && sched[bIdx]?.tasks && editingTaskValue.value.trim()) {
    sched[bIdx].tasks[tIdx] = editingTaskValue.value.trim();
    saveState();
  }
  editingTaskKey.value = null;
};

const handleAddTask = (bIdx) => {
  const text = newTaskInputs.value[bIdx]?.trim();
  if (!text) return;
  addEmployeeDayTask(selectedMfa.value, selectedRole.value, selectedDay.value, bIdx, text);
  newTaskInputs.value[bIdx] = '';
};

// Phasen & Aufgaben sortieren (Hoch / Runter)
const movePhase = (bIdx, direction) => {
  const sched = state.employeeDaySchedules?.[selectedMfa.value]?.[selectedRole.value]?.[selectedDay.value];
  if (!sched) return;
  const targetIdx = bIdx + direction;
  if (targetIdx < 0 || targetIdx >= sched.length) return;
  const [moved] = sched.splice(bIdx, 1);
  sched.splice(targetIdx, 0, moved);
  saveState();
};

const moveTask = (bIdx, tIdx, direction) => {
  const tasks = state.employeeDaySchedules?.[selectedMfa.value]?.[selectedRole.value]?.[selectedDay.value]?.[bIdx]?.tasks;
  if (!tasks) return;
  const targetIdx = tIdx + direction;
  if (targetIdx < 0 || targetIdx >= tasks.length) return;
  const [moved] = tasks.splice(tIdx, 1);
  tasks.splice(targetIdx, 0, moved);
  saveState();
};
</script>

<template>
  <div class="space-y-8 animate-fade-in pb-16">
    
    <!-- HEADER -->
    <div class="flex items-center gap-4 mb-2 pb-2">
      <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-2xl shadow-inner">
        📆
      </div>
      <div class="flex-grow">
        <h3 class="text-xl font-black text-slate-800 tracking-tight">Mitarbeiter-Tagespläne (Spezialpläne)</h3>
        <p class="text-sm font-medium text-slate-500 mt-0.5">
          Definiere abweichende Schichten oder Sonderaufgaben für bestimmte Wochentage einer MFA.
        </p>
      </div>
    </div>

    <!-- FILTER-LEISTE: MFA, WOCHENTAG & ROLLE -->
    <div class="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-5">
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        <!-- 1. Mitarbeiterin auswählen -->
        <div class="flex flex-col gap-1.5">
          <label class="text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">Mitarbeiterin</label>
          <select
            v-model="selectedMfa"
            class="text-sm font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-amber-500 shadow-sm cursor-pointer transition"
          >
            <option v-for="mfa in realMfas" :key="mfa" :value="mfa">
              {{ getMfaDisplayName(mfa) }}
            </option>
          </select>
        </div>

        <!-- 2. Wochentag auswählen -->
        <div class="flex flex-col gap-1.5">
          <label class="text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">Wochentag</label>
          <div class="grid grid-cols-5 gap-1.5">
            <button
              v-for="d in days"
              :key="d.key"
              type="button"
              @click="selectedDay = d.key"
              class="py-2.5 rounded-xl text-xs font-black transition text-center shadow-xs"
              :class="selectedDay === d.key 
                ? 'bg-amber-500 text-white shadow-md transform scale-102' 
                : 'bg-slate-50 border border-slate-200 text-slate-600 hover:bg-amber-50 hover:text-amber-700'"
            >
              {{ d.key }}
            </button>
          </div>
        </div>

        <!-- 3. Dienstrolle auswählen -->
        <div class="flex flex-col gap-1.5">
          <label class="text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1">Zugeordnete Dienstrolle</label>
          <select
            v-model="selectedRole"
            class="text-sm font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-amber-500 shadow-sm cursor-pointer transition"
          >
            <option v-for="(sched, roleName) in state.customizableSchedules" :key="roleName" :value="roleName">
              {{ roleName }}
            </option>
          </select>
        </div>

      </div>

      <!-- STATUS-LEISTE & AKTIONEN -->
      <div class="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div class="flex items-center gap-3">
          <span
            class="px-3 py-1 rounded-full text-xs font-black tracking-wide uppercase"
            :class="hasSpecialSchedule ? 'bg-amber-100 text-amber-800 border border-amber-300' : 'bg-slate-100 text-slate-600 border border-slate-200'"
          >
            {{ hasSpecialSchedule ? '⚡ Individueller Spezialplan aktiv' : '📄 Standard-Vorlage aktiv' }}
          </span>
          <span class="text-xs text-slate-500 font-medium hidden md:inline">
            Plan für <strong>{{ selectedMfa }}</strong> am <strong>{{ days.find(d => d.key === selectedDay)?.label }}</strong>
          </span>
        </div>

        <div class="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            v-if="!hasSpecialSchedule"
            @click="copyStandardTemplateToDay(selectedMfa, selectedRole, selectedDay)"
            class="w-full sm:w-auto bg-amber-500 hover:bg-amber-600 text-white px-5 py-2.5 rounded-xl text-xs font-black shadow-md transition transform hover:-translate-y-0.5 flex items-center justify-center gap-2"
          >
            <span>📋</span> Vorlage kopieren & anpassen
          </button>
          <button
            v-else
            @click="resetDayScheduleToDefault(selectedMfa, selectedRole, selectedDay)"
            class="w-full sm:w-auto bg-white border border-rose-200 hover:bg-rose-50 text-rose-600 px-5 py-2.5 rounded-xl text-xs font-bold shadow-sm transition flex items-center justify-center gap-2"
          >
            <span>🗑️</span> Spezialplan verwerfen (Standard)
          </button>
        </div>
      </div>
    </div>

    <!-- ============================================================================== -->
    <!-- FALL A: KEIN SPEZIALPLAN AKTIV (STANDARD-VORLAGE WIRD ANGEZEIGT)                -->
    <!-- ============================================================================== -->
    <div v-if="!hasSpecialSchedule" class="bg-slate-50/70 border-2 border-dashed border-slate-200 rounded-3xl p-8 text-center space-y-4">
      <div class="w-14 h-14 bg-white border border-slate-200 rounded-2xl mx-auto flex items-center justify-center text-2xl shadow-sm text-slate-400">
        📄
      </div>
      <div>
        <h4 class="text-base font-black text-slate-700">Aktuell gilt die unveränderte Standard-Vorlage</h4>
        <p class="text-xs text-slate-500 max-w-md mx-auto mt-1 leading-relaxed">
          Für <strong>{{ selectedMfa }}</strong> am <strong>{{ days.find(d => d.key === selectedDay)?.label }}</strong> existieren keine Abweichungen. Es greift automatisch der Standard-Ablauf von <em>{{ selectedRole }}</em>.
        </p>
      </div>
      <button
        @click="copyStandardTemplateToDay(selectedMfa, selectedRole, selectedDay)"
        class="bg-amber-500 hover:bg-amber-600 text-white font-black px-6 py-3 rounded-xl text-xs shadow-md transition transform hover:-translate-y-0.5"
      >
        Jetzt als individuellen Spezialplan anpassen ➔
      </button>
    </div>

    <!-- ============================================================================== -->
    <!-- FALL B: SPEZIALPLAN AKTIV (VOLL EDITIERBAR MIT DROPDOWNS)                       -->
    <!-- ============================================================================== -->
    <div v-else class="space-y-6">
      
      <!-- PHASEN-LISTE DES SPEZIALPLANS -->
      <div
        v-for="(phase, bIdx) in currentSpecialSchedule"
        :key="bIdx"
        class="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm relative overflow-hidden group/phase"
      >
        <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-amber-400"></div>

        <!-- HEADER DER PHASE (ZEIT, RAUM & AKTIONEN) -->
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-5 pb-5 border-b border-slate-100 pl-3">
          
          <div class="flex flex-wrap items-center gap-3">
            <!-- 1. INLINE-ZEIT MIT 15-MINUTEN DROPDOWNS -->
            <div v-if="editingTimeKey === bIdx" class="flex items-center gap-2 bg-amber-50 p-1.5 rounded-xl border border-amber-200 shadow-inner">
              <select
                v-model="inlineEditStart"
                class="text-sm font-mono font-black text-slate-800 bg-white px-2 py-1.5 rounded-lg border-2 border-amber-400 outline-none focus:ring-amber-500 w-24 cursor-pointer shadow-sm"
              >
                <option v-for="t in timeOptions" :key="t" :value="t">{{ t }}</option>
              </select>
              <span class="font-black text-amber-800/50">-</span>
              <select
                v-model="inlineEditEnd"
                class="text-sm font-mono font-black text-slate-800 bg-white px-2 py-1.5 rounded-lg border-2 border-amber-400 outline-none focus:ring-amber-500 w-24 cursor-pointer shadow-sm"
              >
                <option v-for="t in timeOptions" :key="t" :value="t">{{ t }}</option>
              </select>
              <button
                @click="submitTimeEdit(bIdx)"
                class="ml-1 bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-lg text-xs font-black shadow-sm transition"
              >
                OK
              </button>
            </div>
            <span
              v-else
              @click="beginTimeEdit(bIdx, phase.time)"
              class="font-mono font-black text-sm text-slate-700 bg-slate-50 hover:bg-amber-50 hover:text-amber-800 hover:border-amber-300 px-3 py-1.5 rounded-lg shadow-sm border border-slate-200 cursor-pointer transition-colors"
              title="Uhrzeit bearbeiten"
            >
              🕒 {{ phase.time }} ✏️
            </span>

            <!-- 2. INLINE-RAUM -->
            <div v-if="editingRoomKey === bIdx" class="flex items-center gap-2">
              <select
                v-model="editingRoomValue"
                @change="submitRoomEdit(bIdx)"
                class="text-xs font-bold text-slate-800 bg-white px-3 py-1.5 rounded-lg shadow-inner border-2 border-amber-400 outline-none focus:ring-amber-500 transition cursor-pointer"
              >
                <option v-for="(config, rName) in roomsConfig" :key="rName" :value="rName">
                  {{ config.emoji }} {{ rName }}
                </option>
              </select>
              <button
                @click="submitRoomEdit(bIdx)"
                class="bg-amber-500 hover:bg-amber-600 text-white px-2 py-1.5 rounded-lg text-xs font-black shadow-sm transition"
              >
                OK
              </button>
            </div>
            <span
              v-else
              @click="beginRoomEdit(bIdx, phase.room)"
              class="text-xs font-bold px-3 py-1.5 rounded-lg border shadow-sm cursor-pointer transition-colors hover:border-amber-300"
              :class="roomsConfig[phase.room]?.color || 'bg-slate-100 text-slate-700 border-slate-200'"
              title="Raum bearbeiten"
            >
              {{ roomsConfig[phase.room]?.emoji || '📍' }} {{ phase.room }} ✏️
            </span>
          </div>

          <!-- REIHENFOLGE & LÖSCHEN -->
          <div class="flex items-center gap-2 shrink-0">
            <div class="flex bg-slate-100 rounded-xl p-1 border border-slate-200">
              <button
                v-if="bIdx > 0"
                @click="movePhase(bIdx, -1)"
                class="w-7 h-7 flex items-center justify-center text-slate-500 hover:text-amber-700 hover:bg-white rounded-lg transition text-xs"
                title="Nach oben"
              >
                ▲
              </button>
              <button
                v-if="bIdx < currentSpecialSchedule.length - 1"
                @click="movePhase(bIdx, 1)"
                class="w-7 h-7 flex items-center justify-center text-slate-500 hover:text-amber-700 hover:bg-white rounded-lg transition text-xs"
                title="Nach unten"
              >
                ▼
              </button>
            </div>
            <button
              @click="deleteEmployeeDayPhase(selectedMfa, selectedRole, selectedDay, bIdx)"
              class="text-xs bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-100 px-3 py-2 rounded-xl font-bold transition flex items-center gap-1"
              title="Zeitraum löschen"
            >
              🗑️ Zeitraum löschen
            </button>
          </div>
        </div>

        <!-- AUFGABEN-LISTE DIESER PHASE -->
        <div class="p-2 space-y-2 pl-3">
          <div
            v-for="(task, tIdx) in phase.tasks"
            :key="tIdx"
            class="flex items-center justify-between gap-3 bg-slate-50/60 border border-slate-100 hover:border-amber-200 hover:bg-white rounded-xl p-2.5 transition group/task"
          >
            <!-- Sortier-Pfeile -->
            <div class="flex flex-col gap-0.5 opacity-0 group-hover/task:opacity-100 transition-opacity shrink-0">
              <button
                v-if="tIdx > 0"
                @click="moveTask(bIdx, tIdx, -1)"
                class="text-[9px] text-slate-400 hover:text-amber-600 bg-slate-200 hover:bg-amber-100 w-5 h-3.5 flex items-center justify-center rounded"
              >
                ▲
              </button>
              <button
                v-if="tIdx < phase.tasks.length - 1"
                @click="moveTask(bIdx, tIdx, 1)"
                class="text-[9px] text-slate-400 hover:text-amber-600 bg-slate-200 hover:bg-amber-100 w-5 h-3.5 flex items-center justify-center rounded"
              >
                ▼
              </button>
            </div>

            <!-- Inline-Edit oder Text -->
            <div v-if="editingTaskKey === `${bIdx}_${tIdx}`" class="flex-grow flex gap-2">
              <input
                v-model="editingTaskValue"
                @keyup.enter="submitTaskEdit(bIdx, tIdx)"
                type="text"
                class="flex-grow text-xs bg-white border border-amber-400 rounded-lg px-3 py-1.5 outline-none focus:ring-2 focus:ring-amber-500 shadow-inner font-semibold"
                autofocus
              >
              <button
                @click="submitTaskEdit(bIdx, tIdx)"
                class="bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 rounded-lg text-xs font-black shadow-sm transition"
              >
                OK
              </button>
            </div>
            <span
              v-else
              @click="beginTaskEdit(bIdx, tIdx, task)"
              class="flex-grow text-xs font-bold text-slate-700 cursor-pointer hover:text-amber-700 transition"
              title="Klicken zum Bearbeiten"
            >
              {{ task }}
            </span>

            <button
              v-if="editingTaskKey !== `${bIdx}_${tIdx}`"
              @click="deleteEmployeeDayTask(selectedMfa, selectedRole, selectedDay, bIdx, tIdx)"
              class="opacity-0 group-hover/task:opacity-100 text-slate-400 hover:text-rose-500 px-2 text-xs font-bold transition"
              title="Aufgabe löschen"
            >
              ✕
            </button>
          </div>

          <!-- Neue Aufgabe an diese Phase anhängen -->
          <div class="flex gap-2 pt-2">
            <input
              v-model="newTaskInputs[bIdx]"
              @keyup.enter="handleAddTask(bIdx)"
              type="text"
              placeholder="Weitere Aufgabe zu diesem Zeitraum..."
              class="flex-grow text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-amber-500 transition"
            >
            <button
              @click="handleAddTask(bIdx)"
              class="bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-800 border border-slate-200 hover:border-amber-200 px-4 py-2 rounded-xl text-xs font-black shadow-xs transition"
            >
              + Hinzufügen
            </button>
          </div>
        </div>
      </div>

      <!-- ============================================================================== -->
      <!-- NEUEN ZEITRAUM AN DEN SPEZIALPLAN ANHÄNGEN (MIT 15-MINUTEN DROPDOWNS)         -->
      <!-- ============================================================================== -->
      <div class="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200/80 rounded-3xl p-6 sm:p-8 shadow-sm">
        <h4 class="text-sm font-black text-amber-900 uppercase tracking-widest mb-5 flex items-center gap-2">
          <span class="text-lg">➕</span> Neuen Zeitraum für diesen Wochentag hinzufügen
        </h4>
        
        <div class="grid grid-cols-1 md:grid-cols-4 gap-4 items-center">
          
          <!-- 15-Minuten Dropdowns für Start und Ende -->
          <div class="col-span-1 flex items-center justify-between bg-white border border-amber-200 rounded-xl px-3 py-2 shadow-sm h-[46px]">
            <div class="flex flex-col">
              <span class="text-[9px] font-black text-amber-600 uppercase tracking-wider">Von</span>
              <select v-model="newPhaseStart" class="bg-transparent text-sm font-black text-slate-800 outline-none cursor-pointer">
                <option v-for="t in timeOptions" :key="t" :value="t">{{ t }}</option>
              </select>
            </div>
            <span class="text-amber-400 font-black px-1 mt-3">-</span>
            <div class="flex flex-col">
              <span class="text-[9px] font-black text-amber-600 uppercase tracking-wider">Bis</span>
              <select v-model="newPhaseEnd" class="bg-transparent text-sm font-black text-slate-800 outline-none cursor-pointer">
                <option v-for="t in timeOptions" :key="t" :value="t">{{ t }}</option>
              </select>
            </div>
          </div>

          <!-- Raum-Auswahl -->
          <select
            v-model="newPhaseRoom"
            class="col-span-1 text-sm bg-white border border-amber-200 rounded-xl px-4 h-[46px] font-bold text-slate-700 outline-none focus:ring-2 focus:ring-amber-500 shadow-sm cursor-pointer"
          >
            <option v-for="(config, rName) in roomsConfig" :key="rName" :value="rName">
              {{ config.emoji }} {{ rName }}
            </option>
          </select>

          <!-- Erste Aufgabe & Hinzufügen -->
          <input
            v-model="newPhaseFirstTask"
            @keyup.enter="handleAddPhase"
            type="text"
            placeholder="Erste Aufgabe im neuen Zeitraum..."
            class="col-span-1 md:col-span-2 text-sm bg-white border border-amber-200 rounded-xl px-4 h-[46px] outline-none focus:ring-2 focus:ring-amber-500 shadow-sm"
          >
        </div>

        <button
          @click="handleAddPhase"
          class="mt-5 w-full bg-amber-500 hover:bg-amber-600 text-white py-3.5 rounded-xl text-sm font-black shadow-md hover:shadow-lg transition transform hover:-translate-y-0.5 cursor-pointer"
        >
          + Zeitraum & Aufgabe an Spezialplan anhängen
        </button>
      </div>

    </div>

  </div>
</template>