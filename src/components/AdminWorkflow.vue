<!-- ============================================================ -->
<!-- DATEI: src/components/AdminWorkflow.vue                      -->
<!-- ============================================================ -->

<script setup>
import { computed, reactive, ref, watch, nextTick, onMounted, onBeforeUnmount } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  adminSelectedFunction,
  newPhase,
  newStandardTasks,
  editingTaskKey,
  editingTaskValue,
  editingTimeKey,
  editingTimeValue,
  editingRoomKey,
  editingRoomValue,
  startInlineEditTime,
  saveInlineTime,
  startInlineEditRoom,
  saveInlineRoom,
  roomsConfig,
  newRoleName,
  addPhase,
  deletePhase,
  addStandardTask,
  deleteStandardTask,
  startInlineEdit,
  saveInlineTask,
  triggerRenameRole,
  deleteRole,
  addNewRole,
  reorderPhases,
  reorderStandardTasks,
  isSpringerRole
} = useAblaufState();

// Alle Unterreiter starten standardmäßig zugeklappt
const openSections = reactive({
  neueRolle: false,
  ablaufBearbeiten: false,
  neuerZeitraum: false
});

// Sicherstellen, dass immer eine gültige Rolle ausgewählt ist
watch(
  () => Object.keys(state.customizableSchedules || {}),
  (roles) => {
    if (roles.length > 0 && (!adminSelectedFunction.value || !roles.includes(adminSelectedFunction.value))) {
      adminSelectedFunction.value = roles[0];
    }
  },
  { immediate: true }
);

const selectedSchedule = computed(() => {
  return state.customizableSchedules[adminSelectedFunction.value] || [];
});

const isCurrentSpringer = computed(() => {
  return isSpringerRole(adminSelectedFunction.value);
});

// ==========================================
// DRAG & DROP LOGIK FÜR ZEITRÄUME & AUFGABEN
// ==========================================
const draggedPhaseIndex = ref(null);
const dragOverPhaseIndex = ref(null);

const onPhaseDragStart = (e, bIdx) => {
  draggedPhaseIndex.value = bIdx;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', `phase_${bIdx}`);
};

const onPhaseDragOver = (e, bIdx) => {
  e.preventDefault();
  if (draggedPhaseIndex.value === null || draggedPhaseIndex.value === bIdx) return;
  dragOverPhaseIndex.value = bIdx;
};

const onPhaseDragLeave = (bIdx) => {
  if (dragOverPhaseIndex.value === bIdx) {
    dragOverPhaseIndex.value = null;
  }
};

const onPhaseDrop = (targetIdx) => {
  const sourceIdx = draggedPhaseIndex.value;
  if (sourceIdx !== null && sourceIdx !== targetIdx) {
    reorderPhases(adminSelectedFunction.value, sourceIdx, targetIdx);
  }
  onPhaseDragEnd();
};

const onPhaseDragEnd = () => {
  draggedPhaseIndex.value = null;
  dragOverPhaseIndex.value = null;
};

const draggedTask = ref(null);
const dragOverTask = ref(null);

const onTaskDragStart = (e, bIdx, tIdx) => {
  e.stopPropagation();
  draggedTask.value = { bIdx, tIdx };
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', `task_${bIdx}_${tIdx}`);
};

const onTaskDragOver = (e, bIdx, tIdx) => {
  e.preventDefault();
  e.stopPropagation();
  if (!draggedTask.value) return;
  if (draggedTask.value.bIdx === bIdx && draggedTask.value.tIdx === tIdx) return;
  dragOverTask.value = { bIdx, tIdx };
};

const onTaskDragLeave = (bIdx, tIdx) => {
  if (dragOverTask.value && dragOverTask.value.bIdx === bIdx && dragOverTask.value.tIdx === tIdx) {
    dragOverTask.value = null;
  }
};

const onTaskDrop = (targetBIdx, targetTIdx) => {
  if (!draggedTask.value) return;
  const { bIdx: sourceBIdx, tIdx: sourceTIdx } = draggedTask.value;
  reorderStandardTasks(adminSelectedFunction.value, sourceBIdx, sourceTIdx, targetBIdx, targetTIdx);
  onTaskDragEnd();
};

const onTaskDragEnd = () => {
  draggedTask.value = null;
  dragOverTask.value = null;
};

// ==========================================
// DRUCK-LOGIK
// ==========================================
const isPrinting = ref(false);
const printSchedule = async () => {
  isPrinting.value = true;
  await nextTick();
  setTimeout(() => {
    window.print();
  }, 300);
};

const handleAfterPrint = () => {
  isPrinting.value = false;
};

onMounted(() => {
  window.addEventListener('afterprint', handleAfterPrint);
});

onBeforeUnmount(() => {
  window.removeEventListener('afterprint', handleAfterPrint);
});

// ==============================================================================
// ZEITRAUM-LOGIK (15-MINUTEN DROPDOWNS)
// ==============================================================================
const timeOptions = [];
for (let h = 6; h <= 22; h++) {
  for (const m of ['00', '15', '30', '45']) {
    timeOptions.push(`${String(h).padStart(2, '0')}:${m}`);
  }
}

const newPhaseStart = ref('08:00');
const newPhaseEnd = ref('09:00');
const inlineEditStart = ref('');
const inlineEditEnd = ref('');

const handleAddPhase = () => {
  if (newPhaseStart.value >= newPhaseEnd.value) {
    alert("⚠️ Die Endzeit muss nach der Startzeit liegen!");
    return;
  }
  newPhase.time = `${newPhaseStart.value} - ${newPhaseEnd.value}`;
  addPhase();
};

const beginTimeEdit = (bIdx, timeStr) => {
  const parts = timeStr.split(' - ');
  inlineEditStart.value = parts[0] || '08:00';
  inlineEditEnd.value = parts[1] || '09:00';
  startInlineEditTime(bIdx, timeStr);
};

const submitTimeEdit = (bIdx) => {
  if (inlineEditStart.value >= inlineEditEnd.value) {
    alert("⚠️ Die Endzeit muss nach der Startzeit liegen!");
    return;
  }
  editingTimeValue.value = `${inlineEditStart.value} - ${inlineEditEnd.value}`;
  saveInlineTime(bIdx);
};
</script>

<template>
  <div class="relative">
    <!-- NORMALE APP-ANSICHT -->
    <div v-if="!isPrinting" class="space-y-4 animate-fade-in">

      <!-- 1. NEUE DIENSTROLLE HINZUFÜGEN -->
      <div class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden relative transition-all">
        <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-emerald-500"></div>

        <button
          type="button"
          @click.prevent="openSections.neueRolle = !openSections.neueRolle"
          class="w-full pl-6 pr-5 py-4 flex items-center justify-between gap-4 text-left bg-white hover:bg-slate-50/80 transition-colors cursor-pointer group"
        >
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center text-lg shadow-inner shrink-0">
              ➕
            </div>
            <div class="min-w-0">
              <span class="block text-sm font-black text-slate-800 uppercase tracking-widest leading-snug">Neue Dienstrolle hinzufügen</span>
              <span class="block text-xs font-medium text-slate-500 mt-0.5 truncate">Einen neuen Arbeitsbereich oder eine weitere Rolle im Team anlegen</span>
            </div>
          </div>

          <div class="flex items-center gap-3 shrink-0">
            <span class="hidden sm:inline-flex text-[11px] font-black bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-lg">
              + Neu anlegen
            </span>
            <span class="text-slate-400 text-xs font-bold transition-transform duration-300 w-5 text-center" :class="{ 'rotate-180': openSections.neueRolle }">▼</span>
          </div>
        </button>

        <div v-show="openSections.neueRolle" class="p-6 pl-7 border-t border-slate-100 bg-slate-50/40">
          <label class="text-[11px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Name der neuen Dienstrolle</label>
          <div class="flex flex-col sm:flex-row gap-3">
            <input
              v-model="newRoleName"
              @keyup.enter="addNewRole"
              type="text"
              placeholder="Name für neue Dienstrolle (z. B. MFA Labor oder Springer)..."
              class="flex-1 text-sm bg-white border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:border-transparent focus:ring-emerald-500 transition shadow-2xs"
            >
            <button
              type="button"
              @click="addNewRole"
              class="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl text-sm font-black shadow-sm transition shrink-0 cursor-pointer"
            >
              + Neu anlegen
            </button>
          </div>
        </div>
      </div>

      <!-- 2. STANDARDABLAUF DER DIENSTROLLE BEARBEITEN -->
      <div class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden relative transition-all">
        <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-teal-500"></div>

        <button
          type="button"
          @click.prevent="openSections.ablaufBearbeiten = !openSections.ablaufBearbeiten"
          class="w-full pl-6 pr-5 py-4 flex items-center justify-between gap-4 text-left bg-white hover:bg-slate-50/80 transition-colors cursor-pointer group"
        >
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center text-lg shadow-inner shrink-0">
              📋
            </div>
            <div class="min-w-0">
              <span class="block text-sm font-black text-slate-800 uppercase tracking-widest leading-snug">Standardablauf bearbeiten</span>
              <span class="block text-xs font-medium text-slate-500 mt-0.5 truncate">Zeiträume, Räume und Aufgaben sortieren, bearbeiten oder als PDF drucken</span>
            </div>
          </div>

          <div class="flex items-center gap-3 shrink-0">
            <span class="text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200 px-2.5 py-1 rounded-lg">
              {{ adminSelectedFunction || 'Rolle' }} ({{ selectedSchedule.length }} Blöcke)
            </span>
            <span class="text-slate-400 text-xs font-bold transition-transform duration-300 w-5 text-center" :class="{ 'rotate-180': openSections.ablaufBearbeiten }">▼</span>
          </div>
        </button>

        <div v-show="openSections.ablaufBearbeiten" class="p-6 pl-7 border-t border-slate-100 bg-slate-50/40 space-y-6">
          <!-- Rollenauswahl & Export -->
          <div class="bg-white border border-slate-200 p-5 rounded-2xl shadow-2xs">
            <div class="flex flex-col lg:flex-row gap-4 items-end justify-between">
              <div class="flex-grow w-full lg:w-auto">
                <label class="text-[11px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Aktuelle Dienstrolle bearbeiten</label>
                <select
                  v-model="adminSelectedFunction"
                  class="w-full text-sm sm:text-base font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:border-transparent focus:ring-emerald-500 shadow-2xs cursor-pointer transition hover:bg-slate-100"
                >
                  <option v-for="(sched, roleName) in state.customizableSchedules" :key="roleName" :value="roleName">
                    {{ roleName }} {{ isSpringerRole(roleName) ? '🔄 (Springer-Automatik)' : '' }}
                  </option>
                </select>
              </div>

              <div class="flex flex-wrap gap-2.5 w-full lg:w-auto justify-end">
                <button
                  type="button"
                  @click="printSchedule"
                  class="flex-1 sm:flex-none bg-sky-600 hover:bg-sky-700 text-white px-5 py-3 rounded-xl text-xs sm:text-sm font-black shadow-sm transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>🖨️</span> PDF / Drucken
                </button>
                <button
                  type="button"
                  @click="triggerRenameRole"
                  class="flex-1 sm:flex-none bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 px-4 py-3 rounded-xl text-xs sm:text-sm font-bold shadow-2xs transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>✏️</span> Umbenennen
                </button>
                <button
                  type="button"
                  @click="deleteRole"
                  class="flex-1 sm:flex-none bg-white border border-slate-200 hover:border-rose-200 hover:bg-rose-50 text-rose-600 px-4 py-3 rounded-xl text-xs sm:text-sm font-bold shadow-2xs transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>🗑️</span> Löschen
                </button>
              </div>
            </div>
          </div>

          <!-- Hinweis-Banner für Springer-Rollen -->
          <div v-if="isCurrentSpringer" class="bg-teal-50 border-2 border-teal-200 p-5 rounded-2xl shadow-2xs flex gap-4 items-start relative overflow-hidden">
            <div class="w-11 h-11 rounded-xl bg-teal-600 text-white flex items-center justify-center text-xl shadow-sm shrink-0">
              🔄
            </div>
            <div class="flex-grow">
              <div class="flex items-center gap-2.5 mb-1 flex-wrap">
                <h4 class="text-teal-950 font-black text-base">Springer-Automatik aktiv</h4>
                <span class="px-2 py-0.5 text-[10px] font-black bg-teal-600 text-white rounded-md uppercase tracking-wider">
                  Sonderfunktion
                </span>
              </div>
              <p class="text-xs sm:text-sm font-semibold text-teal-900 leading-relaxed mb-2.5">
                Diese Rolle besitzt die automatische Vertretungsfunktion. An Tagen, an denen eine Kollegin frei hat, übernimmt die Mitarbeiterin in dieser Rolle <strong>automatisch den vollständigen Tagesablauf</strong> der abwesenden MFA.
              </p>
              <div class="text-xs bg-white px-3 py-1.5 rounded-xl border border-teal-200 font-bold text-teal-800 inline-block">
                💡 Der hier bearbeitbare Plan dient als <strong>Fallback</strong>, wenn an diesem Tag <strong>keine Kollegin im Team frei hat</strong>.
              </div>
            </div>
          </div>

          <!-- Ablaufplan der Rolle bearbeiten -->
          <div class="space-y-4">
            <div
              v-for="(phase, bIdx) in selectedSchedule"
              :key="bIdx"
              draggable="true"
              @dragstart="onPhaseDragStart($event, bIdx)"
              @dragover="onPhaseDragOver($event, bIdx)"
              @dragleave="onPhaseDragLeave(bIdx)"
              @drop="onPhaseDrop(bIdx)"
              @dragend="onPhaseDragEnd"
              class="bg-white border rounded-2xl shadow-2xs overflow-hidden group/phase relative transition-all duration-200"
              :class="[
                draggedPhaseIndex === bIdx ? 'opacity-40 border-dashed border-sky-400 scale-[0.99]' : 'border-slate-200',
                dragOverPhaseIndex === bIdx ? 'ring-2 ring-emerald-500 border-emerald-500 bg-emerald-50/30' : ''
              ]"
            >
              <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-emerald-400"></div>

              <!-- Phase Header (Zeit & Raum) -->
              <div class="bg-slate-50/60 px-5 py-3.5 border-b border-slate-100 flex justify-between items-center pl-6">
                <div class="flex items-center gap-3 flex-wrap">
                  <span
                    class="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-600 px-1 py-1 text-base select-none transition-colors"
                    title="Zeitraum anpacken & verschieben"
                    @dragstart.stop
                  >
                    ⠿
                  </span>

                  <!-- Inline Uhrzeit Bearbeiten mit Dropdowns -->
                  <div v-if="editingTimeKey === bIdx" class="flex items-center gap-2 bg-emerald-50 p-1.5 rounded-xl border border-emerald-200 shadow-inner">
                    <select v-model="inlineEditStart" class="text-sm font-mono font-black text-slate-800 bg-white px-2 py-1.5 rounded-lg border-2 border-emerald-400 outline-none focus:ring-emerald-500 w-24 cursor-pointer shadow-2xs">
                      <option v-for="t in timeOptions" :key="t" :value="t">{{ t }}</option>
                    </select>
                    <span class="font-black text-emerald-800/50">-</span>
                    <select v-model="inlineEditEnd" class="text-sm font-mono font-black text-slate-800 bg-white px-2 py-1.5 rounded-lg border-2 border-emerald-400 outline-none focus:ring-emerald-500 w-24 cursor-pointer shadow-2xs">
                      <option v-for="t in timeOptions" :key="t" :value="t">{{ t }}</option>
                    </select>
                    <button @click="submitTimeEdit(bIdx)" class="ml-1 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-black shadow-2xs transition cursor-pointer">OK</button>
                  </div>
                  <span
                    v-else
                    @click="beginTimeEdit(bIdx, phase.time)"
                    class="font-mono font-black text-sm text-slate-700 bg-white hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 px-3 py-1.5 rounded-lg shadow-2xs border border-slate-200 cursor-pointer transition-colors"
                    title="Uhrzeit bearbeiten"
                  >
                    {{ phase.time }}
                  </span>

                  <!-- Raum Bearbeiten -->
                  <div v-if="editingRoomKey === bIdx" class="flex items-center gap-2">
                    <select
                      v-model="editingRoomValue"
                      @change="saveInlineRoom(bIdx)"
                      class="text-xs font-bold text-slate-800 bg-white px-3 py-1.5 rounded-lg shadow-inner border-2 border-emerald-400 outline-none focus:ring-emerald-500 transition cursor-pointer"
                    >
                      <option v-for="(config, rName) in roomsConfig" :key="rName" :value="rName">
                        {{ config.emoji }} {{ rName }}
                      </option>
                    </select>
                    <button @click="saveInlineRoom(bIdx)" class="bg-emerald-600 hover:bg-emerald-700 text-white px-2 py-1.5 rounded-lg text-xs font-black shadow-2xs transition cursor-pointer">OK</button>
                  </div>
                  <span
                    v-else
                    @click="startInlineEditRoom(bIdx, phase.room)"
                    class="text-xs font-bold px-3 py-1.5 rounded-lg border shadow-2xs cursor-pointer transition-colors hover:border-emerald-300"
                    :class="roomsConfig[phase.room]?.color || 'bg-slate-100 text-slate-700 border-slate-200'"
                    title="Raum bearbeiten"
                  >
                    {{ roomsConfig[phase.room]?.emoji || '' }} {{ phase.room }}
                  </span>
                </div>

                <button
                  @click="deletePhase(bIdx)"
                  class="text-slate-400 hover:text-rose-600 hover:bg-rose-50 p-2 rounded-xl transition shrink-0 cursor-pointer"
                  title="Zeitraum löschen"
                >
                  🗑️
                </button>
              </div>

              <!-- Aufgaben-Liste mit Drag & Drop -->
              <div class="p-5 space-y-2.5 pl-6">
                <div
                  v-for="(task, tIdx) in phase.tasks"
                  :key="tIdx"
                  draggable="true"
                  @dragstart="onTaskDragStart($event, bIdx, tIdx)"
                  @dragover="onTaskDragOver($event, bIdx, tIdx)"
                  @dragleave="onTaskDragLeave(bIdx, tIdx)"
                  @drop="onTaskDrop(bIdx, tIdx)"
                  @dragend="onTaskDragEnd"
                  class="flex justify-between items-center group/task bg-slate-50/70 border rounded-xl p-3 transition-all duration-150"
                  :class="[
                    draggedTask?.bIdx === bIdx && draggedTask?.tIdx === tIdx ? 'opacity-30 border-dashed border-sky-400' : 'border-slate-200/70 hover:border-emerald-200 hover:bg-white',
                    dragOverTask?.bIdx === bIdx && dragOverTask?.tIdx === tIdx ? 'ring-2 ring-emerald-400 border-emerald-400 bg-emerald-50/50' : ''
                  ]"
                >
                  <div class="flex items-center gap-3 flex-grow pr-2">
                    <span
                      class="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-600 text-sm select-none transition-colors"
                      title="Aufgabe anpacken & verschieben"
                      @dragstart.stop
                    >
                      ⋮⋮
                    </span>

                    <div v-if="editingTaskKey === `${bIdx}_${tIdx}`" class="flex-grow flex gap-3">
                      <input
                        v-model="editingTaskValue"
                        @keyup.enter="saveInlineTask(bIdx, tIdx)"
                        type="text"
                        class="flex-grow text-sm bg-white border border-emerald-400 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-emerald-500 shadow-inner"
                        autofocus
                      >
                      <button @click="saveInlineTask(bIdx, tIdx)" class="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-black shadow-2xs transition cursor-pointer">OK</button>
                    </div>
                    <span
                      v-else
                      @click="startInlineEdit(bIdx, tIdx, task)"
                      class="text-sm font-semibold text-slate-700 cursor-text w-full hover:text-emerald-700"
                      title="Klicken zum Bearbeiten"
                    >
                      {{ task }}
                    </span>
                  </div>

                  <button
                    v-if="editingTaskKey !== `${bIdx}_${tIdx}`"
                    @click="deleteStandardTask(bIdx, tIdx)"
                    class="opacity-0 group-hover/task:opacity-100 text-slate-400 hover:text-rose-500 transition px-2 cursor-pointer"
                    title="Aufgabe löschen"
                  >
                    ✕
                  </button>
                </div>

                <!-- Neue Aufgabe hinzufügen -->
                <div class="flex gap-3 mt-4 pt-3 border-t border-slate-100">
                  <input
                    v-model="newStandardTasks[bIdx]"
                    @keyup.enter="addStandardTask(bIdx)"
                    type="text"
                    placeholder="Weitere Aufgabe hinzufügen..."
                    class="flex-1 text-sm bg-white border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:border-transparent focus:ring-emerald-500 transition"
                  >
                  <button
                    @click="addStandardTask(bIdx)"
                    class="bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 hover:border-emerald-200 px-5 py-2.5 rounded-xl text-sm font-black transition shadow-2xs cursor-pointer"
                  >
                    Hinzufügen
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 3. NEUEN ZEITRAUM ANLEGEN -->
      <div class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden relative transition-all">
        <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-sky-500"></div>

        <button
          type="button"
          @click.prevent="openSections.neuerZeitraum = !openSections.neuerZeitraum"
          class="w-full pl-6 pr-5 py-4 flex items-center justify-between gap-4 text-left bg-white hover:bg-slate-50/80 transition-colors cursor-pointer group"
        >
          <div class="flex items-center gap-3.5 min-w-0">
            <div class="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 border border-sky-100 flex items-center justify-center text-lg shadow-inner shrink-0">
              ⏰
            </div>
            <div class="min-w-0">
              <span class="block text-sm font-black text-slate-800 uppercase tracking-widest leading-snug">Neuen Zeitraum anlegen</span>
              <span class="block text-xs font-medium text-slate-500 mt-0.5 truncate">Einen zusätzlichen Zeitblock mit Raum und erster Aufgabe zur gewählten Rolle hinzufügen</span>
            </div>
          </div>

          <div class="flex items-center gap-3 shrink-0">
            <span class="text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-1 rounded-lg">
              {{ adminSelectedFunction || 'Rolle' }}
            </span>
            <span class="text-slate-400 text-xs font-bold transition-transform duration-300 w-5 text-center" :class="{ 'rotate-180': openSections.neuerZeitraum }">▼</span>
          </div>
        </button>

        <div v-show="openSections.neuerZeitraum" class="p-6 pl-7 border-t border-slate-100 bg-slate-50/40 space-y-4">
          <div class="grid grid-cols-1 md:grid-cols-5 gap-3 items-center">
            <!-- Rolle wählen -->
            <select
              v-model="adminSelectedFunction"
              class="col-span-1 text-sm font-bold text-slate-800 bg-white border border-slate-200 rounded-xl px-3.5 h-[46px] outline-none focus:ring-2 focus:border-transparent focus:ring-emerald-500 transition cursor-pointer"
            >
              <option v-for="(sched, roleName) in state.customizableSchedules" :key="'add_phase_' + roleName" :value="roleName">
                {{ roleName }}
              </option>
            </select>

            <!-- 15-Minuten Dropdowns für Start und Ende -->
            <div class="col-span-1 flex items-center justify-between bg-white border border-slate-200 rounded-xl px-2 py-2 focus-within:ring-2 focus-within:ring-emerald-500 transition shadow-2xs h-[46px]">
              <select v-model="newPhaseStart" class="bg-transparent text-sm font-bold text-slate-800 outline-none cursor-pointer w-full text-center">
                <option v-for="t in timeOptions" :key="t" :value="t">{{ t }}</option>
              </select>
              <span class="text-slate-400 font-black px-1">-</span>
              <select v-model="newPhaseEnd" class="bg-transparent text-sm font-bold text-slate-800 outline-none cursor-pointer w-full text-center">
                <option v-for="t in timeOptions" :key="t" :value="t">{{ t }}</option>
              </select>
            </div>

            <!-- Raum -->
            <select
              v-model="newPhase.room"
              class="col-span-1 text-sm bg-white border border-slate-200 rounded-xl px-3.5 h-[46px] outline-none focus:ring-2 focus:border-transparent focus:ring-emerald-500 transition cursor-pointer"
            >
              <option v-for="(config, rName) in roomsConfig" :key="rName" :value="rName">
                {{ config.emoji }} {{ rName }}
              </option>
            </select>

            <!-- Erste Aufgabe -->
            <input
              v-model="newPhase.firstTask"
              @keyup.enter="handleAddPhase"
              type="text"
              placeholder="Erste Aufgabe (z.B. EKG vorbereiten)..."
              class="col-span-1 md:col-span-2 text-sm bg-white border border-slate-200 rounded-xl px-4 h-[46px] outline-none focus:ring-2 focus:border-transparent focus:ring-emerald-500 transition"
            >
          </div>

          <button
            type="button"
            @click="handleAddPhase"
            class="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-sm font-black shadow-sm transition cursor-pointer"
          >
            + Zeitraum & Aufgabe speichern
          </button>
        </div>
      </div>

    </div>

    <!-- DRUCK-ANSICHT -->
    <Teleport to="body">
      <div id="workflow-print-section" v-if="isPrinting" class="bg-white text-black min-h-screen pb-10">
        <div class="print:hidden p-4 text-center bg-slate-100 border-b border-slate-300 mb-8">
          <p class="text-rose-600 font-bold mb-3 animate-pulse">Dokument wird für den Druck vorbereitet...</p>
          <button @click="isPrinting = false" class="bg-slate-800 hover:bg-slate-900 text-white px-6 py-2.5 rounded-xl font-bold shadow-md transition-colors">
            Abbrechen & Zurück zur App
          </button>
        </div>

        <div class="p-8 max-w-4xl mx-auto font-sans">
          <div class="mb-10 border-b-2 border-slate-800 pb-5 flex justify-between items-end">
            <div>
              <h1 class="text-4xl font-black text-slate-900 tracking-tight">Dienstrolle: {{ adminSelectedFunction }}</h1>
              <p class="text-base font-bold text-slate-500 mt-2">Standard-Tagesablauf | {{ state.practiceName }}</p>
            </div>
            <div class="text-right pb-1">
              <p class="text-xs font-bold text-slate-400 uppercase tracking-widest">Stand: {{ new Date().toLocaleDateString('de-DE') }}</p>
            </div>
          </div>

          <div class="space-y-6">
            <div v-for="(phase, bIdx) in selectedSchedule" :key="bIdx" class="break-inside-avoid mb-6">
              <div class="flex items-center gap-4 bg-slate-100 p-3 rounded-xl border border-slate-300 mb-4">
                <span class="font-mono font-black text-slate-800 text-sm bg-white px-3 py-1.5 rounded-lg shadow-sm border border-slate-200">{{ phase.time }}</span>
                <span class="font-bold text-slate-800 text-base flex items-center gap-2">
                  <span class="text-xl grayscale">{{ roomsConfig[phase.room]?.emoji || '📍' }}</span> {{ phase.room }}
                </span>
              </div>
              <ul class="list-none space-y-4 pl-3 mb-8">
                <li v-for="(task, tIdx) in phase.tasks" :key="tIdx" class="flex items-start gap-4 text-sm font-semibold text-slate-800">
                  <div class="w-5 h-5 rounded border-2 border-slate-400 flex-shrink-0 mt-0.5 bg-white shadow-sm"></div>
                  <span class="leading-relaxed">{{ task }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
@media print {
  body > *:not(#workflow-print-section) {
    display: none !important;
  }
  html, body {
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
    background-color: white !important;
    margin: 0 !important;
    padding: 0 !important;
  }
  #workflow-print-section {
    display: block !important;
    position: static !important;
    height: auto !important;
    overflow: visible !important;
    visibility: visible !important;
    opacity: 1 !important;
    background-color: white !important;
  }
  #workflow-print-section * {
    visibility: visible !important;
    opacity: 1 !important;
  }
  @page {
    margin: 1.5cm;
  }
  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}
</style>