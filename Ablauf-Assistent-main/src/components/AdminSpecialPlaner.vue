// ============================================================
// DATEI: src/components/AdminSpecialPlaner.vue
// ============================================================

<script setup>
import { ref, computed } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  realMfas,
  roomsConfig,
  addEmployeeDayPhase,
  deleteEmployeeDayPhase,
  addEmployeeDayTask,
  deleteEmployeeDayTask,
  getSpringerSubstitution 
} = useAblaufState();

const selectedMfa = ref(realMfas.value.length > 0 ? realMfas.value[0] : 'CS');

const availableRoles = computed(() => {
  if (!state.customizableSchedules) return [];
  return Object.keys(state.customizableSchedules);
});

const selectedRole = ref(availableRoles.value.length > 0 ? availableRoles.value[0] : 'MFA Labor');
const weekdays = ['Mo', 'Di', 'Mi', 'Do', 'Fr'];

const isEditing = ref(false);
const selectedDay = ref('Mo');

const newPhaseTime = ref('');
const newPhaseRoom = ref('Labor');
const newPhaseFirstTask = ref('');
const newTaskTexts = ref({});

const weeklyOverview = computed(() => {
  const overview = {};
  
  weekdays.forEach(day => {
    let type = 'standard';
    let label = '';
    let schedule = [];
    
    const hasWeeklyAttendance = state.weeklyAttendance && state.weeklyAttendance[selectedMfa.value];
    
    // 1. Hat die MFA an diesem Tag regulär frei?
    if (hasWeeklyAttendance && state.weeklyAttendance[selectedMfa.value][day] === false) {
      type = 'off';
      label = '🌴 Freier Tag';
    } 
    // 2. Prüfen: Hat die MFA für diese Rolle & diesen Tag einen AKTIVEN SPEZIALPLAN hinterlegt?
    else if (
      state.employeeDaySchedules &&
      state.employeeDaySchedules[selectedMfa.value] &&
      state.employeeDaySchedules[selectedMfa.value][selectedRole.value] &&
      state.employeeDaySchedules[selectedMfa.value][selectedRole.value][day] &&
      state.employeeDaySchedules[selectedMfa.value][selectedRole.value][day].length > 0
    ) {
      type = 'special';
      label = '🌟 Spezialplan aktiv';
      schedule = state.employeeDaySchedules[selectedMfa.value][selectedRole.value][day];
      
      // Falls es der Springer ist, zeigen wir trotzdem als Info an, wer fehlt.
      if (selectedRole.value.toLowerCase().includes('springer')) {
        const sub = getSpringerSubstitution(day);
        if (sub) {
          label = `🔄 Vertritt: ${sub.targetMfa} [Spezialplan]`;
        }
      }
    } 
    // 3. Wenn es Springer ist, lade dynamisch den Standard-Plan der Zielperson
    else if (selectedRole.value.toLowerCase().includes('springer')) {
      const sub = getSpringerSubstitution(day);
      if (sub) {
        type = 'springer';
        label = `🔄 Vertritt: ${sub.targetMfa} (${sub.targetRole})`;
        // Nur den reinen Standardplan laden!
        schedule = state.customizableSchedules[sub.targetRole] || [];
      } else {
        type = 'standard';
        label = `Standard: Springer (Niemand fehlt)`;
        schedule = state.customizableSchedules[selectedRole.value] || [];
      }
    }
    // 4. Fallback: Alles Standard
    else {
      type = 'standard';
      label = `Standard: ${selectedRole.value}`;
      schedule = state.customizableSchedules[selectedRole.value] || [];
    }
    
    overview[day] = { type, label, schedule };
  });
  
  return overview;
});

const currentSpecialSchedule = computed(() => {
  if (
    state.employeeDaySchedules &&
    state.employeeDaySchedules[selectedMfa.value] &&
    state.employeeDaySchedules[selectedMfa.value][selectedRole.value] &&
    state.employeeDaySchedules[selectedMfa.value][selectedRole.value][selectedDay.value]
  ) {
    return state.employeeDaySchedules[selectedMfa.value][selectedRole.value][selectedDay.value];
  }
  return [];
});

const openEditor = (day) => {
  selectedDay.value = day;
  isEditing.value = true;
};

const closeEditor = () => {
  isEditing.value = false;
};

const handleAddPhase = () => {
  if (!newPhaseTime.value.trim() || !newPhaseFirstTask.value.trim()) return;
  
  addEmployeeDayPhase(
    selectedMfa.value, 
    selectedRole.value, 
    selectedDay.value, 
    newPhaseTime.value, 
    newPhaseRoom.value, 
    newPhaseFirstTask.value
  );
  
  newPhaseTime.value = '';
  newPhaseFirstTask.value = '';
};

const handleAddTask = (bIdx) => {
  const taskText = newTaskTexts.value[bIdx];
  if (!taskText || !taskText.trim()) return;
  
  addEmployeeDayTask(selectedMfa.value, selectedRole.value, selectedDay.value, bIdx, taskText);
  newTaskTexts.value[bIdx] = ''; 
};
</script>

<template>
  <div class="bg-white rounded-3xl border border-grau-200 shadow-sm p-6 sm:p-8 animate-fade-in">
    
    <!-- HEADER -->
    <div class="flex items-center gap-4 mb-8 border-b border-grau-100 pb-4">
      <div class="bg-fuchsia-100 text-fuchsia-600 p-3 rounded-2xl">
        <span class="text-2xl leading-none block">📅</span>
      </div>
      <div class="flex-grow flex justify-between items-center">
        <div>
          <h3 class="text-xl font-black text-grau-900 tracking-tight">Wochenübersicht & Individuelle Anpassung</h3>
          <p class="text-sm font-semibold text-grau-500">Erstelle abweichende Abläufe basierend auf MFA, Rolle und Wochentag.</p>
        </div>
      </div>
    </div>

    <!-- FILTER: MITARBEITER & ROLLE AUSWAHL -->
    <div v-if="!isEditing" class="mb-8 bg-grau-50 p-4 rounded-2xl border border-grau-200 flex flex-wrap gap-4 items-end w-full">
      <div class="flex-1 min-w-[200px]">
        <label class="text-xs font-black text-grau-600 uppercase tracking-widest block mb-1">1. MFA wählen</label>
        <select v-model="selectedMfa" class="w-full text-sm font-bold text-grau-800 bg-white border border-grau-300 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-fuchsia-500 transition shadow-sm cursor-pointer">
          <option v-for="mfa in realMfas" :key="mfa" :value="mfa">{{ mfa }}</option>
        </select>
      </div>
      <div class="flex-1 min-w-[200px]">
        <label class="text-xs font-black text-grau-600 uppercase tracking-widest block mb-1">2. Dienstrolle wählen</label>
        <select v-model="selectedRole" class="w-full text-sm font-bold text-grau-800 bg-white border border-grau-300 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-fuchsia-500 transition shadow-sm cursor-pointer">
          <option v-for="role in availableRoles" :key="role" :value="role">{{ role }}</option>
        </select>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- ANSICHT 1: DIE WOCHENÜBERSICHT (GRID)                     -->
    <!-- ========================================================= -->
    <div v-if="!isEditing" class="grid grid-cols-1 lg:grid-cols-5 gap-4">
      <div v-for="day in weekdays" :key="day" 
           class="flex flex-col bg-white border-2 rounded-2xl overflow-hidden transition hover:shadow-md"
           :class="{
             'border-grau-200 opacity-70': weeklyOverview[day].type === 'off',
             'border-emerald-200': weeklyOverview[day].type === 'standard',
             'border-fuchsia-400 ring-2 ring-fuchsia-100': weeklyOverview[day].type === 'special',
             'border-blue-400 ring-2 ring-blue-100': weeklyOverview[day].type === 'springer'
           }">
        
        <!-- Tages-Kopfzeile -->
        <div class="px-4 py-3 border-b text-center"
             :class="{
               'bg-grau-100 border-grau-200': weeklyOverview[day].type === 'off',
               'bg-emerald-50 border-emerald-100': weeklyOverview[day].type === 'standard',
               'bg-fuchsia-50 border-fuchsia-200': weeklyOverview[day].type === 'special',
               'bg-blue-50 border-blue-200': weeklyOverview[day].type === 'springer'
             }">
          <h4 class="font-black text-lg text-grau-800">{{ day }}</h4>
          <span class="text-[10px] font-bold uppercase tracking-wider block mt-1"
                :class="{
                  'text-grau-500': weeklyOverview[day].type === 'off',
                  'text-emerald-700': weeklyOverview[day].type === 'standard',
                  'text-fuchsia-700': weeklyOverview[day].type === 'special',
                  'text-blue-800': weeklyOverview[day].type === 'springer'
                }">
            {{ weeklyOverview[day].label }}
          </span>
        </div>

        <!-- Tages-Vorschau (Zeiten & Räume) -->
        <div class="p-4 flex-grow flex flex-col gap-2">
          <template v-if="weeklyOverview[day].type === 'off'">
            <div class="text-center text-grau-400 my-auto py-4 text-xs font-semibold">MFA hat frei</div>
          </template>
          
          <template v-else>
            <div v-if="weeklyOverview[day].schedule.length === 0" class="text-center text-grau-400 my-auto text-xs italic">
              Keine Schichten geplant
            </div>
            <div v-for="(phase, idx) in weeklyOverview[day].schedule" :key="idx" 
                 class="flex flex-col bg-grau-50 rounded-lg p-2 border border-grau-100 text-xs">
              <span class="font-mono font-bold text-grau-600 mb-1">{{ phase.time }}</span>
              <div class="flex items-center gap-1 font-semibold text-grau-800">
                <span>{{ roomsConfig[phase.room]?.emoji || '📍' }}</span>
                <span class="truncate">{{ phase.room }}</span>
              </div>
            </div>
          </template>
        </div>

        <!-- Button zum Bearbeiten -->
        <div class="p-3 bg-grau-50 border-t border-grau-100 mt-auto">
          <button @click="openEditor(day)" 
                  class="w-full py-2 rounded-xl text-xs font-black transition text-center"
                  :class="weeklyOverview[day].type === 'special' ? 'bg-fuchsia-100 text-fuchsia-700 hover:bg-fuchsia-200' : 'bg-white border border-grau-300 text-grau-700 hover:bg-grau-200'">
            {{ weeklyOverview[day].type === 'special' ? 'Spezialplan ändern' : 'Ausnahme hinzufügen' }}
          </button>
        </div>
      </div>
    </div>


    <!-- ========================================================= -->
    <!-- ANSICHT 2: DER EDITOR FÜR EINEN SPEZIFISCHEN TAG          -->
    <!-- ========================================================= -->
    <div v-else class="space-y-6 animate-fade-in">
      
      <!-- Editor Header & Zurück Button -->
      <div class="flex flex-wrap items-center justify-between bg-fuchsia-50 border border-fuchsia-200 p-4 rounded-2xl gap-4">
        <div>
          <span class="text-xs font-black text-fuchsia-600 uppercase tracking-widest block mb-1">Editiere Spezialplan für:</span>
          <h4 class="text-lg font-black text-fuchsia-900 mt-1">
            <span class="bg-white px-2 py-0.5 rounded border border-fuchsia-200 shadow-3xs">{{ selectedMfa }}</span> 
            als 
            <span class="bg-white px-2 py-0.5 rounded border border-fuchsia-200 shadow-3xs">{{ selectedRole }}</span> 
            am 
            <span class="bg-white px-2 py-0.5 rounded border border-fuchsia-200 shadow-3xs">{{ selectedDay }}</span>
          </h4>
        </div>
        <button @click="closeEditor" class="bg-white border border-fuchsia-300 text-fuchsia-800 hover:bg-fuchsia-100 px-4 py-2 rounded-xl text-sm font-bold transition shadow-sm">
          ⬅ Zurück zur Wochenübersicht
        </button>
      </div>

      <div v-if="currentSpecialSchedule.length === 0" class="text-center py-10 bg-grau-50/50 rounded-2xl border border-dashed border-grau-300">
        <span class="text-4xl block mb-2">✨</span>
        <p class="text-sm font-bold text-grau-500">Noch keine Ausnahme angelegt.</p>
        <p class="text-xs font-medium text-grau-400 mt-1">Füge unten Zeiträume hinzu, um den Standardplan zu überschreiben.</p>
      </div>
      
      <div v-else class="space-y-4">
        <div class="bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold p-3 rounded-xl flex items-start gap-2">
          <span class="text-base leading-none">💡</span>
          <p>Solange hier Zeiträume stehen, wird der Standard-Ablaufplan für {{ selectedMfa }} in der Rolle "{{ selectedRole }}" an diesem Tag ignoriert.</p>
        </div>

        <div v-for="(phase, bIdx) in currentSpecialSchedule" :key="bIdx" class="bg-white border border-grau-200 rounded-2xl shadow-sm overflow-hidden">
          
          <div class="bg-grau-50 px-5 py-3 border-b border-grau-200 flex justify-between items-center">
            <div class="flex items-center gap-3">
              <span class="font-mono font-black text-sm text-grau-800 bg-white px-2 py-1 rounded shadow-3xs border border-grau-200">{{ phase.time }}</span>
              <span class="text-xs font-bold px-2 py-1 rounded-lg" :class="roomsConfig[phase.room]?.color || 'bg-grau-100 text-grau-800'">
                {{ roomsConfig[phase.room]?.emoji || '📍' }} {{ phase.room }}
              </span>
            </div>
            <button @click="deleteEmployeeDayPhase(selectedMfa, selectedRole, selectedDay, bIdx)" class="text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-lg transition" title="Zeitraum löschen">
              🗑️
            </button>
          </div>

          <div class="p-5 space-y-3">
            <div v-for="(task, tIdx) in phase.tasks" :key="tIdx" class="flex justify-between items-center group bg-white border border-grau-100 hover:border-fuchsia-200 p-2.5 rounded-xl transition">
              <span class="text-sm font-semibold text-grau-700 pl-2">{{ task }}</span>
              <button @click="deleteEmployeeDayTask(selectedMfa, selectedRole, selectedDay, bIdx, tIdx)" class="opacity-0 group-hover:opacity-100 text-grau-400 hover:text-red-500 transition px-2" title="Aufgabe löschen">
                ✕
              </button>
            </div>

            <div class="flex gap-2 mt-4 pt-2 border-t border-grau-100">
              <input v-model="newTaskTexts[bIdx]" @keyup.enter="handleAddTask(bIdx)" type="text" placeholder="Weitere Aufgabe..." class="flex-1 text-sm bg-grau-50 border border-grau-200 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-fuchsia-500 transition">
              <button @click="handleAddTask(bIdx)" class="bg-grau-200 hover:bg-fuchsia-100 text-grau-700 hover:text-fuchsia-700 px-4 py-2 rounded-xl text-sm font-bold transition">
                + Add
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="mt-8 pt-6 border-t border-grau-200">
        <h4 class="text-sm font-black text-grau-800 uppercase tracking-widest mb-4">Neuen Zeitraum anlegen</h4>
        <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input v-model="newPhaseTime" type="text" placeholder="z.B. 08:00 - 10:00" class="col-span-1 text-sm bg-grau-50 border border-grau-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-fuchsia-500 transition">
          <select v-model="newPhaseRoom" class="col-span-1 text-sm bg-grau-50 border border-grau-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-fuchsia-500 transition cursor-pointer">
            <option v-for="(config, rName) in roomsConfig" :key="rName" :value="rName">{{ config.emoji }} {{ rName }}</option>
          </select>
          <input v-model="newPhaseFirstTask" @keyup.enter="handleAddPhase" type="text" placeholder="Erste Aufgabe..." class="col-span-1 md:col-span-2 text-sm bg-grau-50 border border-grau-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-fuchsia-500 transition">
        </div>
        <button @click="handleAddPhase" class="mt-4 w-full bg-fuchsia-600 hover:bg-fuchsia-700 text-white py-3 rounded-xl text-sm font-black shadow-md transition">
          ➕ Zeitraum & Aufgabe speichern
        </button>
      </div>
    </div>

  </div>
</template>