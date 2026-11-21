<!-- ============================================================ -->
<!-- DATEI: src/components/AdminEmployees.vue                     -->
<!-- ============================================================ -->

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

// Standardmäßig zugeklappt
const isOpen = ref(false);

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
  <div class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden relative animate-fade-in">
    <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-teal-500"></div>

    <!-- AUFKLAPPBARE KOPFZEILE -->
    <button
      type="button"
      @click.prevent="isOpen = !isOpen"
      class="w-full pl-6 pr-5 py-4 flex items-center justify-between gap-4 text-left bg-white hover:bg-slate-50/80 transition-colors cursor-pointer group"
    >
      <div class="flex items-center gap-3.5 min-w-0">
        <div class="w-10 h-10 rounded-xl bg-teal-50 text-teal-600 border border-teal-100 flex items-center justify-center text-lg shadow-inner shrink-0">
          🧑‍⚕️
        </div>
        <div class="min-w-0">
          <span class="block text-sm font-black text-slate-800 uppercase tracking-widest leading-snug">Mitarbeiterverwaltung</span>
          <span class="block text-xs font-medium text-slate-500 mt-0.5 truncate">Namen, System-Rechte, Passwörter und neue Teammitglieder verwalten</span>
        </div>
      </div>

      <div class="flex items-center gap-3 shrink-0">
        <span class="text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200 px-2.5 py-1 rounded-lg">
          {{ Object.keys(state.employeeData || {}).length }} Personen
        </span>
        <span class="text-slate-400 text-xs font-bold transition-transform duration-300 w-5 text-center" :class="{ 'rotate-180': isOpen }">▼</span>
      </div>
    </button>

    <!-- INHALT (STANDARDMÄSSIG ZUGEKLAPPT) -->
    <div v-show="isOpen" class="p-6 pl-7 border-t border-slate-100 bg-slate-50/40">
      
      <!-- 1. BESTEHENDE MITARBEITER LISTE -->
      <div class="space-y-4">
        <div v-for="(emp, id) in state.employeeData" :key="id" class="relative bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md transition-shadow overflow-hidden flex flex-col gap-3">
          
          <!-- T2med-Style Seitenindikator (Admins = Rose, MFA = Slate) -->
          <div class="absolute left-0 top-0 bottom-0 w-1.5 transition-colors"
               :class="emp.role === 'admin' ? 'bg-rose-400' : 'bg-slate-300'">
          </div>

          <div class="flex flex-col xl:flex-row flex-wrap gap-4 items-start xl:items-center w-full pl-2">
            
            <!-- Kürzel-Badge -->
            <div class="w-full xl:w-16 shrink-0 flex items-center justify-center bg-slate-100 border border-slate-200 text-slate-700 font-mono font-black text-sm rounded-xl py-2 shadow-inner">
              {{ id }}
            </div>
            
            <!-- Namensfelder -->
            <div class="flex-grow flex flex-col sm:flex-row gap-3 w-full xl:w-auto">
              <input type="text" v-model="state.employeeData[id].firstName" class="flex-1 w-full text-sm font-semibold text-slate-800 bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:border-transparent focus:ring-teal-500 transition" placeholder="Vorname">
              <input type="text" v-model="state.employeeData[id].lastName" class="flex-1 w-full text-sm font-semibold text-slate-800 bg-slate-50 border border-slate-200 px-4 py-2.5 rounded-xl outline-none focus:ring-2 focus:border-transparent focus:ring-teal-500 transition" placeholder="Nachname">
            </div>

            <!-- Rollen-Auswahl -->
            <div class="relative w-full sm:w-auto shrink-0">
              <select v-model="state.employeeData[id].role" class="w-full sm:w-32 text-sm font-black bg-white border border-slate-200 rounded-xl pl-4 pr-8 py-2.5 outline-none appearance-none cursor-pointer shadow-sm transition focus:ring-2 focus:border-transparent focus:ring-teal-500" :class="emp.role === 'admin' ? 'text-rose-600' : 'text-slate-700'">
                <option value="mfa">MFA</option>
                <option value="admin">Admin</option>
              </select>
              <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
                <svg class="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
              </div>
            </div>

            <!-- Aktions-Buttons -->
            <div class="flex gap-2 w-full xl:w-auto mt-2 xl:mt-0 shrink-0">
              <button type="button" @click.prevent="toggleCredentialsEdit(id)" 
                      :class="editingCredentialsId === id ? 'bg-slate-200 text-slate-900 border-slate-300' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-800'" 
                      class="flex-1 xl:flex-none px-4 py-2.5 font-bold text-xs rounded-xl border transition-colors shadow-sm flex justify-center items-center gap-1.5 cursor-pointer">
                <span>🔑</span> <span class="hidden sm:inline">Zugang</span>
              </button>
              <button type="button" @click.prevent="updateEmployee(id); editingCredentialsId = null" 
                      class="flex-1 xl:flex-none px-4 py-2.5 bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 font-black text-xs rounded-xl transition-colors shadow-sm cursor-pointer">
                Sichern
              </button>
              <button type="button" @click.prevent="deleteEmployee(id)" 
                      class="flex-1 xl:flex-none px-4 py-2.5 bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 hover:border-rose-200 font-black text-xs rounded-xl transition-colors shadow-sm cursor-pointer">
                Löschen
              </button>
            </div>

          </div>

          <!-- Zugang / Credentials bearbeiten (klappt nach unten auf) -->
          <div v-if="editingCredentialsId === id" class="ml-2 mr-2 mb-2 flex flex-col sm:flex-row flex-wrap gap-4 items-start sm:items-center bg-slate-50 p-5 rounded-xl border border-slate-200 mt-2 animate-fade-in shadow-inner">
            <div class="flex flex-col w-full sm:w-auto">
              <label class="text-[10px] font-black text-slate-500 uppercase mb-1.5 tracking-wider">Kürzel (Login-Name):</label>
              <input type="text" v-model="state.employeeData[id].tempId" :placeholder="id" class="w-full sm:w-32 text-sm font-black uppercase px-4 py-2.5 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:border-transparent focus:ring-teal-500 bg-white shadow-sm">
            </div>
            <div class="flex flex-col w-full sm:w-auto">
              <label class="text-[10px] font-black text-slate-500 uppercase mb-1.5 tracking-wider">Neues Passwort:</label>
              <input type="password" v-model="state.employeeData[id].password" placeholder="••••••••" class="w-full sm:w-48 text-sm font-bold px-4 py-2.5 border border-slate-300 bg-white rounded-xl outline-none focus:ring-2 focus:border-transparent focus:ring-teal-500 shadow-sm">
            </div>
            <div class="text-xs text-slate-500 font-semibold w-full sm:w-auto sm:ml-auto pt-2 sm:pt-0 text-left sm:text-right flex items-center gap-2 sm:justify-end">
              <span class="text-lg">💡</span> Bitte Änderungen rechts auf "Sichern" bestätigen.
            </div>
          </div>

        </div>
      </div>

      <!-- ========================================================= -->
      <!-- 2. NEUEN MITARBEITER ANLEGEN                              -->
      <!-- ========================================================= -->
      <div class="mt-6 p-6 bg-teal-50/70 rounded-2xl border border-teal-200/80 shadow-sm">
        <span class="text-[11px] font-black text-teal-800 uppercase tracking-widest block mb-4 flex items-center gap-2">
          <span class="text-base">➕</span> Neuen Mitarbeiter anlegen
        </span>
        
        <div class="flex flex-col lg:flex-row flex-wrap gap-3">
          <input type="text" v-model="newEmp.id" placeholder="Kürzel" maxlength="3" @keydown.enter.prevent="addEmployee" 
                 class="w-full lg:w-20 text-sm font-black text-center uppercase px-4 py-3 border border-teal-200 rounded-xl outline-none focus:ring-2 focus:border-transparent focus:ring-teal-500 bg-white shadow-sm placeholder:text-slate-400 placeholder:font-normal">
          
          <input type="text" v-model="newEmp.firstName" placeholder="Vorname" @keydown.enter.prevent="addEmployee" 
                 class="flex-1 w-full min-w-[120px] px-4 py-3 text-sm font-semibold text-slate-800 border border-teal-200 rounded-xl outline-none focus:ring-2 focus:border-transparent focus:ring-teal-500 bg-white shadow-sm placeholder:text-slate-400">
          
          <input type="text" v-model="newEmp.lastName" placeholder="Nachname" @keydown.enter.prevent="addEmployee" 
                 class="flex-1 w-full min-w-[120px] px-4 py-3 text-sm font-semibold text-slate-800 border border-teal-200 rounded-xl outline-none focus:ring-2 focus:border-transparent focus:ring-teal-500 bg-white shadow-sm placeholder:text-slate-400">
          
          <input type="password" v-model="newEmp.password" placeholder="Passwort" @keydown.enter.prevent="addEmployee" 
                 class="w-full lg:w-32 px-4 py-3 text-sm font-bold border border-teal-200 bg-white rounded-xl outline-none focus:ring-2 focus:border-transparent focus:ring-teal-500 shadow-sm placeholder:text-slate-400">
          
          <div class="relative w-full lg:w-28 shrink-0">
            <select v-model="newEmp.role" class="w-full px-4 py-3 text-sm border border-teal-200 rounded-xl font-black text-slate-700 outline-none bg-white cursor-pointer appearance-none shadow-sm focus:ring-2 focus:border-transparent focus:ring-teal-500">
              <option value="mfa">MFA</option>
              <option value="admin">Admin</option>
            </select>
            <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-slate-400">
              <svg class="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
            </div>
          </div>

          <button type="button" @click.prevent="addEmployee" 
                  class="w-full lg:w-auto px-6 py-3 bg-teal-600 hover:bg-teal-700 transition transform hover:-translate-y-0.5 text-white rounded-xl font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer">
            Anlegen
          </button>
        </div>
      </div>

    </div>
  </div>
</template>