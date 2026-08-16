// ============================================================
// DATEI: src/components/AdminWorkflow.vue
// ============================================================

<script setup>
import { computed } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  adminSelectedFunction,
  newPhase,
  newStandardTasks,
  editingTaskKey,
  editingTaskValue,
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
  addNewRole
} = useAblaufState();

const selectedSchedule = computed(() => {
  return state.customizableSchedules[adminSelectedFunction.value] || [];
});

const isSpringerRole = computed(() => {
  return adminSelectedFunction.value.toLowerCase().includes('springer');
});
</script>

<template>
  <div class="space-y-8 animate-fade-in">
    
    <!-- 1. ROLLENAUSWAHL -->
    <div class="bg-emerald-50 border border-emerald-200 p-5 rounded-2xl">
      <div class="flex flex-col sm:flex-row gap-4 items-end justify-between">
        <div class="flex-grow w-full sm:w-auto">
          <label class="text-xs font-black text-emerald-800 uppercase tracking-widest block mb-2">Dienstrolle auswählen</label>
          <select v-model="adminSelectedFunction" class="w-full text-base font-bold text-grau-900 bg-white border border-emerald-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm cursor-pointer transition">
            <option v-for="(sched, roleName) in state.customizableSchedules" :key="roleName" :value="roleName">
              {{ roleName }}
            </option>
          </select>
        </div>
        <div class="flex gap-2 w-full sm:w-auto">
          <button @click="triggerRenameRole" class="flex-1 sm:flex-none bg-white border border-emerald-300 hover:bg-emerald-100 text-emerald-800 px-4 py-3 rounded-xl text-sm font-bold shadow-sm transition">
            ✏️ Umbenennen
          </button>
          <button @click="deleteRole" class="flex-1 sm:flex-none bg-white border border-red-300 hover:bg-red-50 text-red-600 px-4 py-3 rounded-xl text-sm font-bold shadow-sm transition">
            🗑️ Löschen
          </button>
        </div>
      </div>
    </div>

    <!-- 2. NEUE ROLLE ANLEGEN -->
    <div class="flex gap-2">
      <input v-model="newRoleName" @keyup.enter="addNewRole" type="text" placeholder="Name für neue Dienstrolle..." class="flex-1 text-sm bg-white border border-grau-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 transition">
      <button @click="addNewRole" class="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-sm font-black shadow-md transition">
        + Neu anlegen
      </button>
    </div>

    <hr class="border-grau-100" />

    <!-- 3. INFO-BANNER FÜR SPRINGER -->
    <div v-if="isSpringerRole" class="bg-blue-50 border-2 border-blue-200 p-5 rounded-2xl shadow-sm flex gap-4 items-start">
      <span class="text-3xl leading-none">🧠</span>
      <div>
        <h4 class="text-blue-900 font-black text-lg mb-1">Intelligente Springer-Automatik aktiv</h4>
        <p class="text-sm font-medium text-blue-800/80 leading-relaxed mb-2">
          Diese Rolle übernimmt an jedem Wochentag <strong>automatisch den Dienstplan einer abwesenden Kollegin</strong>. Das System scannt täglich, wer frei hat, und schiebt den Springer exakt in diese Abläufe.
        </p>
        <p class="text-[11px] bg-white px-3 py-1.5 rounded-lg border border-blue-100 font-bold text-blue-700 inline-block">
          👇 Der Plan hier unten dient als Fallback: Er wird nur geladen, wenn <strong>niemand fehlt</strong>.
        </p>
      </div>
    </div>

    <!-- 4. ABLAUFPLAN DER ROLLE BEARBEITEN -->
    <div class="space-y-4">
      <div v-for="(phase, bIdx) in selectedSchedule" :key="bIdx" class="bg-white border border-grau-200 rounded-2xl shadow-sm overflow-hidden">
        
        <div class="bg-grau-50 px-5 py-3 border-b border-grau-200 flex justify-between items-center">
          <div class="flex items-center gap-3">
            <span class="font-mono font-black text-sm text-grau-800 bg-white px-2 py-1 rounded shadow-3xs border border-grau-200">{{ phase.time }}</span>
            <span class="text-xs font-bold px-2 py-1 rounded-lg" :class="roomsConfig[phase.room]?.color || 'bg-grau-100 text-grau-800'">
              {{ roomsConfig[phase.room]?.emoji || '📍' }} {{ phase.room }}
            </span>
          </div>
          <button @click="deletePhase(bIdx)" class="text-red-500 hover:text-red-700 hover:bg-red-50 p-1.5 rounded-lg transition" title="Zeitraum löschen">
            🗑️
          </button>
        </div>

        <div class="p-5 space-y-3">
          <div v-for="(task, tIdx) in phase.tasks" :key="tIdx" class="flex justify-between items-center group bg-white border border-grau-100 hover:border-emerald-200 p-2.5 rounded-xl transition">
            
            <div v-if="editingTaskKey === `${bIdx}_${tIdx}`" class="flex-grow flex gap-2">
              <input v-model="editingTaskValue" @keyup.enter="saveInlineTask(bIdx, tIdx)" type="text" class="flex-grow text-sm bg-grau-50 border border-emerald-300 rounded-lg px-3 py-1.5 outline-none focus:ring-2 focus:ring-emerald-500" autofocus>
              <button @click="saveInlineTask(bIdx, tIdx)" class="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold shadow-sm">OK</button>
            </div>
            
            <span v-else @click="startInlineEdit(bIdx, tIdx, task)" class="text-sm font-semibold text-grau-700 pl-2 cursor-text w-full">
              {{ task }}
            </span>

            <button v-if="editingTaskKey !== `${bIdx}_${tIdx}`" @click="deleteStandardTask(bIdx, tIdx)" class="opacity-0 group-hover:opacity-100 text-grau-400 hover:text-red-500 transition px-2" title="Aufgabe löschen">
              ✕
            </button>
          </div>

          <div class="flex gap-2 mt-4 pt-2 border-t border-grau-100">
            <input v-model="newStandardTasks[bIdx]" @keyup.enter="addStandardTask(bIdx)" type="text" placeholder="Weitere Aufgabe..." class="flex-1 text-sm bg-grau-50 border border-grau-200 rounded-xl px-4 py-2 outline-none focus:ring-2 focus:ring-emerald-500 transition">
            <button @click="addStandardTask(bIdx)" class="bg-grau-200 hover:bg-emerald-100 text-grau-700 hover:text-emerald-700 px-4 py-2 rounded-xl text-sm font-bold transition">
              + Add
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 5. NEUEN ZEITRAUM HINZUFÜGEN -->
    <div class="mt-8 pt-6 border-t border-grau-200">
      <h4 class="text-sm font-black text-grau-800 uppercase tracking-widest mb-4">Neuen Zeitraum anlegen</h4>
      <div class="grid grid-cols-1 md:grid-cols-4 gap-3">
        <input v-model="newPhase.time" type="text" placeholder="z.B. 08:00 - 10:00" class="col-span-1 text-sm bg-grau-50 border border-grau-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 transition">
        
        <select v-model="newPhase.room" class="col-span-1 text-sm bg-grau-50 border border-grau-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 transition cursor-pointer">
          <option v-for="(config, rName) in roomsConfig" :key="rName" :value="rName">
            {{ config.emoji }} {{ rName }}
          </option>
        </select>
        
        <input v-model="newPhase.firstTask" @keyup.enter="addPhase" type="text" placeholder="Erste Aufgabe..." class="col-span-1 md:col-span-2 text-sm bg-grau-50 border border-grau-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-emerald-500 transition">
      </div>
      <button @click="addPhase" class="mt-4 w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 rounded-xl text-sm font-black shadow-md transition">
        ➕ Zeitraum & Aufgabe speichern
      </button>
    </div>

  </div>
</template>