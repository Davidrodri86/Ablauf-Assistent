// ============================================================
// DATEI: src/components/AdminEmployees.vue
// ============================================================

<script setup>
import { ref } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  newEmp,
  saveState,
  addEmployee,
  updateEmployee,
  deleteEmployee
} = useAblaufState();

const editingCredentialsId = ref(null);
const toggleCredentialsEdit = (id) => {
  if (editingCredentialsId.value === id) editingCredentialsId.value = null;
  else { 
    editingCredentialsId.value = id; 
    if (!state.employeeData[id].tempId) state.employeeData[id].tempId = id; 
  }
};
</script>

<template>
  <div>
    <h2 class="text-xs font-black text-red-800 uppercase tracking-wider mb-3">🧑‍⚕️ Mitarbeiter verwalten</h2>
    
    <div class="space-y-3 mt-3">
      <div v-for="(emp, id) in state.employeeData" :key="id" class="flex flex-col gap-2 p-3 border border-red-200 rounded-xl bg-white shadow-3xs">
        <div class="flex flex-col sm:flex-row flex-wrap gap-2 items-center w-full">
          <span class="w-full sm:w-12 text-xs font-black text-red-900 bg-red-100 text-center rounded-lg py-1.5">{{ id }}</span>
          <input type="text" v-model="state.employeeData[id].firstName" class="flex-grow w-full sm:w-auto min-w-[80px] text-xs px-2 py-1.5 border border-grau-300 rounded outline-none" placeholder="Vorname">
          <input type="text" v-model="state.employeeData[id].lastName" class="flex-grow w-full sm:w-auto min-w-[80px] text-xs px-2 py-1.5 border border-grau-300 rounded outline-none" placeholder="Nachname">
          <select v-model="state.employeeData[id].role" class="text-xs px-2 py-1.5 border border-grau-300 rounded font-semibold">
            <option value="mfa">MFA</option>
            <option value="admin">Admin</option>
          </select>
          <div class="flex gap-1 w-full sm:w-auto mt-1 sm:mt-0">
            <button type="button" @click.prevent="toggleCredentialsEdit(id)" :class="editingCredentialsId === id ? 'bg-red-300 text-red-950' : 'bg-red-100 hover:bg-red-200 text-red-800'" class="flex-1 sm:flex-none p-1.5 font-bold text-[10px] rounded-lg transition">🔑 Zugang</button>
            <button type="button" @click.prevent="updateEmployee(id); editingCredentialsId = null" class="flex-1 sm:flex-none p-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold text-[10px] rounded-lg transition">Sichern</button>
            <button type="button" @click.prevent="deleteEmployee(id)" class="flex-1 sm:flex-none p-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-[10px] rounded-lg transition">Löschen</button>
          </div>
        </div>

        <div v-if="editingCredentialsId === id" class="flex flex-col sm:flex-row flex-wrap gap-3 items-center bg-red-50 p-3 rounded-lg border border-red-200 mt-1 animate-fade-in">
          <div class="flex flex-col w-full sm:w-auto">
            <label class="text-[9px] font-black text-red-800 uppercase mb-0.5">Kürzel (Login-Name):</label>
            <input type="text" v-model="state.employeeData[id].tempId" :placeholder="id" class="w-full sm:w-32 text-xs font-black uppercase px-2 py-1.5 border border-red-300 rounded outline-none focus:ring-2 focus:ring-red-400 bg-white">
          </div>
          <div class="flex flex-col w-full sm:w-auto">
            <label class="text-[9px] font-black text-red-800 uppercase mb-0.5">Neues Passwort:</label>
            <input type="password" v-model="state.employeeData[id].password" placeholder="••••••••" class="w-full sm:w-40 text-xs font-bold px-2 py-1.5 border border-red-300 bg-white rounded outline-none focus:ring-2 focus:ring-red-400">
          </div>
          <div class="text-[10px] text-red-700 font-bold italic w-full sm:w-auto sm:ml-auto pt-2 sm:pt-0 text-center sm:text-right">
            ⚠️ Änderungen mit "Sichern" bestätigen.
          </div>
        </div>
      </div>
    </div>

    <div class="mt-4 p-4 bg-red-50/50 rounded-xl border border-red-200">
      <span class="text-[10px] font-black text-red-800 uppercase tracking-wider block mb-3">➕ Neue Mitarbeiterin anlegen:</span>
      <div class="flex flex-row flex-wrap gap-2">
        <input type="text" v-model="newEmp.id" placeholder="Kürzel" maxlength="3" @keydown.enter.prevent="addEmployee" class="min-w-[70px] w-full sm:w-16 text-xs font-black text-center uppercase p-2 border border-red-300 rounded outline-none focus:border-red-400 bg-white">
        <input type="text" v-model="newEmp.firstName" placeholder="Vorname" @keydown.enter.prevent="addEmployee" class="flex-grow w-full sm:w-auto min-w-[100px] p-2 text-xs border border-grau-300 rounded outline-none focus:border-red-400 bg-white">
        <input type="text" v-model="newEmp.lastName" placeholder="Nachname" @keydown.enter.prevent="addEmployee" class="flex-grow w-full sm:w-auto min-w-[100px] p-2 text-xs border border-grau-300 rounded outline-none focus:border-red-400 bg-white">
        <input type="password" v-model="newEmp.password" placeholder="Passwort" @keydown.enter.prevent="addEmployee" class="min-w-[100px] w-full sm:w-28 p-2 text-xs font-bold border border-red-400 bg-white rounded outline-none focus:border-red-500">
        <select v-model="newEmp.role" class="p-2 text-xs border border-grau-300 rounded font-semibold w-full sm:w-auto outline-none min-w-[80px] bg-white">
          <option value="mfa">MFA</option>
          <option value="admin">Admin</option>
        </select>
        <button type="button" @click.prevent="addEmployee" class="p-2 bg-red-600 hover:bg-red-700 transition text-white rounded font-bold text-xs w-full sm:w-auto shadow-sm min-w-[80px]">Anlegen</button>
      </div>
    </div>

  </div>
</template>