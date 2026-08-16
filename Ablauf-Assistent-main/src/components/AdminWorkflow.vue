// ============================================================
// DATEI: src/components/AdminWorkflow.vue
// ============================================================

<script setup>
import { useAblaufState } from '../composables/useAblaufState';

const {
  state, adminSelectedFunction, saveState,
  newPhase, newStandardTasks, editingTaskKey, editingTaskValue, newRoleName, roomsConfig,
  addPhase, deletePhase, addStandardTask, deleteStandardTask,
  startInlineEdit, saveInlineTask, triggerRenameRole, deleteRole, addNewRole,
  generateSchedulesCode
} = useAblaufState();
</script>

<template>
  <div class="space-y-4">
    
    <div class="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl">
      <span class="text-[10px] font-black text-emerald-800 uppercase block mb-2">➕ Neue Dienstrolle erstellen</span>
      <div class="flex flex-col sm:flex-row gap-2">
        <input type="text" v-model="newRoleName" @keydown.enter.prevent="addNewRole" placeholder="Name der neuen Rolle (z.B. Impfzimmer)" class="flex-grow text-xs px-3 py-2 border border-emerald-200 rounded-xl outline-none focus:ring-2 focus:ring-emerald-500 bg-white">
        <button type="button" @click.prevent="addNewRole" class="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 px-4 rounded-xl shadow shrink-0 transition">Erstellen</button>
      </div>
    </div>

    <div class="pt-2">
      <label class="block text-[10px] font-bold text-emerald-800 uppercase mb-1.5">Dienstrolle auswählen & bearbeiten:</label>
      <select v-model="adminSelectedFunction" class="w-full text-xs font-bold bg-emerald-50/50 border border-emerald-200 rounded-xl p-3 outline-none">
        <option v-for="role in Object.keys(state.customizableSchedules)" :key="role" :value="role">{{ role }}</option>
      </select>
    </div>

    <div v-if="adminSelectedFunction !== 'Springer' && adminSelectedFunction !== 'Sonderzeit MC (13-14 Uhr)' && adminSelectedFunction !== 'Donnerstag Büro (12-13 Uhr)'" class="flex gap-2">
      <button type="button" @click.prevent="triggerRenameRole" class="flex-1 bg-white hover:bg-emerald-50 text-emerald-800 py-2 px-3 rounded-xl border text-xs font-bold transition">Umbenennen</button>
      <button type="button" @click.prevent="deleteRole" class="flex-1 bg-red-50 hover:bg-red-100 text-red-600 py-2 px-3 rounded-xl border text-xs font-bold transition">Löschen</button>
    </div>
    <div v-else class="p-3 bg-amber-100/60 rounded-xl text-[10px] text-amber-900 font-bold">
      🔒 Diese Vorlage ist eine fest verknüpfte Systemrolle. Du kannst die Aufgaben darin unten bearbeiten!
    </div>

    <div class="pt-4 border-t border-emerald-200 space-y-3">
      <h3 class="text-xs font-bold text-emerald-950">⏱️ Phasen bearbeiten</h3>
      <div v-for="(phase, bIdx) in state.customizableSchedules[adminSelectedFunction]" :key="bIdx" class="border border-emerald-200 rounded-xl p-2 bg-white shadow-3xs relative">
        <div class="flex justify-between items-center bg-emerald-50/60 px-2 py-1 rounded mb-2 flex-wrap gap-2">
          <div class="flex items-center gap-1.5 flex-wrap">
            <input type="text" v-model="phase.time" @change="saveState" class="text-[10px] font-mono font-bold w-24 p-0.5 border rounded">
            <select v-model="phase.room" @change="saveState" class="text-[10px] font-bold p-0.5 border rounded">
              <option v-for="(cfg, name) in roomsConfig" :key="name" :value="name">{{ cfg.emoji }} {{ name }}</option>
            </select>
          </div>
          <button type="button" @click.prevent="deletePhase(bIdx)" class="text-red-500 hover:bg-red-50 p-1 rounded transition">✕</button>
        </div>

        <div class="space-y-1 pl-1">
          <div v-for="(task, tIdx) in phase.tasks" :key="tIdx" class="flex items-center justify-between gap-2 text-[11px] group">
            <span v-if="editingTaskKey !== `${bIdx}_${tIdx}`" class="font-medium text-grau-700 break-words flex-grow">{{ task }}</span>
            <input v-else type="text" v-model="editingTaskValue" @keydown.enter.prevent="saveInlineTask(bIdx, tIdx)" class="flex-grow p-0.5 text-xs border rounded">

            <div class="flex gap-1 opacity-0 group-hover:opacity-100 transition shrink-0">
              <button type="button" v-if="editingTaskKey !== `${bIdx}_${tIdx}`" @click.prevent="startInlineEdit(bIdx, tIdx, task)" class="text-emerald-600 hover:underline">✏️</button>
              <button type="button" v-else @click.prevent="saveInlineTask(bIdx, tIdx)" class="text-emerald-600 font-bold">✓</button>
              <button type="button" @click.prevent="deleteStandardTask(bIdx, tIdx)" class="text-red-500">✕</button>
            </div>
          </div>
        </div>
        <div class="mt-2 pt-2 border-t border-dashed flex gap-1">
          <input type="text" v-model="newStandardTasks[bIdx]" @keydown.enter.prevent="addStandardTask(bIdx)" placeholder="Neue Standardaufgabe..." class="flex-grow text-[10px] p-1 border rounded">
          <button type="button" @click.prevent="addStandardTask(bIdx)" class="bg-emerald-600 hover:bg-emerald-700 transition text-white text-[10px] font-bold px-2 py-1 rounded shrink-0">Add</button>
        </div>
      </div>

      <div class="mt-4 p-3 bg-emerald-50 border border-dashed border-emerald-300 rounded-xl">
        <span class="text-[10px] font-black text-emerald-800 uppercase block mb-1">⏱️ Neue Phase anhängen</span>
        <div class="flex flex-col sm:flex-row gap-1 mb-1">
          <input type="text" v-model="newPhase.time" @keydown.enter.prevent="addPhase" placeholder="Zeit (z.B. 13:00 - 13:30)" class="w-full sm:w-1/2 p-1 text-[10px] border rounded">
          <select v-model="newPhase.room" class="w-full sm:w-1/2 p-1 text-[10px] border rounded">
            <option v-for="(cfg, name) in roomsConfig" :key="name" :value="name">{{ cfg.emoji }} {{ name }}</option>
          </select>
        </div>
        <div class="flex flex-col sm:flex-row gap-1">
          <input type="text" v-model="newPhase.firstTask" @keydown.enter.prevent="addPhase" placeholder="Erste Aufgabe..." class="flex-grow p-1 text-[10px] border rounded">
          <button type="button" @click.prevent="addPhase" class="w-full sm:w-auto bg-emerald-700 hover:bg-emerald-800 transition text-white text-[10px] font-bold px-3 py-1 rounded shrink-0">Anhängen</button>
        </div>
      </div>
    </div>

    <div class="pt-5 mt-2 border-t border-emerald-200">
      <button type="button" @click.prevent="generateSchedulesCode" class="w-full bg-emerald-800 hover:bg-emerald-900 text-emerald-100 text-xs font-black tracking-wider py-3 rounded-xl shadow-lg transition flex items-center justify-center gap-2">
        <span class="text-base">💾</span> Als neuen Standard-Code sichern
      </button>
    </div>

  </div>
</template>