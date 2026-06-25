<script setup>
import { reactive, watch, ref } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const savedState = localStorage.getItem('praxis_admin_panels');
const defaultPanels = {
  dienstplanung: false,
  personal: false,
  system: false,
  auswertung: false,
  vorlagen: false,
  raeume: false
};
const parsedState = savedState ? JSON.parse(savedState) : {};
const openPanels = reactive({ ...defaultPanels, ...parsedState });

watch(openPanels, (newVal) => {
  localStorage.setItem('praxis_admin_panels', JSON.stringify(newVal));
}, { deep: true });

const {
  state,
  realMfas,
  adminSelectedFunction,
  rotationProjections,
  isAllowedRoleConflict,
  toggleAllowedRole,
  toggleWeeklyPresence,
  saveState,
  rotateFunctions,
  newEmp,
  newPhase,
  newStandardTasks,
  editingTaskKey,
  editingTaskValue,
  addEmployee,
  updateEmployee,
  deleteEmployee,
  addPhase,
  deletePhase,
  addStandardTask,
  deleteStandardTask,
  startInlineEdit,
  saveInlineTask,
  triggerRenameRole,
  deleteRole,
  triggerResetProgress,
  openReport,
  newRoleName,
  addNewRole,
  roomsConfig, 
  newRoom,
  addRoom,
  deleteRoom
} = useAblaufState();

const editingCredentialsId = ref(null);

const toggleCredentialsEdit = (id) => {
  if (editingCredentialsId.value === id) {
    editingCredentialsId.value = null; 
  } else {
    editingCredentialsId.value = id; 
    if (!state.employeeData[id].tempId) {
      state.employeeData[id].tempId = id;
    }
  }
};
</script>

<template>
  <div class="space-y-4">
   
    <div class="bg-white rounded-2xl shadow-sm border border-grau-200 overflow-hidden">
      <button type="button" @click.prevent="openPanels.dienstplanung = !openPanels.dienstplanung" class="w-full px-5 py-4 cursor-pointer font-black text-grau-600 uppercase tracking-wider text-xs flex justify-between items-center bg-grau-50/50 hover:bg-grau-100/50 transition text-left">
        <div class="flex items-center gap-2"><span>📅</span> Dienstplanung</div>
        <span class="text-grau-400 text-sm font-normal">{{ openPanels.dienstplanung ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.dienstplanung" class="p-5 border-t border-grau-100 bg-white">
        <div class="flex justify-between items-center mb-3">
          <p class="text-[11px] text-grau-500">Dienstrollen der anwesenden MFAs für den Monat zuweisen.</p>
          <button type="button" @click.prevent="rotateFunctions" class="text-xs font-bold text-grau-700 bg-gold-100 hover:bg-gold-200 px-2.5 py-1.5 rounded-lg border border-gold-200 transition shrink-0">
            🔄 Dienstrollen rotieren
          </button>
        </div>
       
        <div class="space-y-2.5">
          <div v-for="(mfa, role) in state.functionAssignments" :key="role"
               :class="isAllowedRoleConflict(mfa, role) ? 'border-amber-300 bg-amber-50' : 'border-grau-200 bg-grau-50'"
               class="flex items-center justify-between p-3 rounded-xl border">
            <span class="text-xs font-bold">{{ role }}</span>
            <select v-model="state.functionAssignments[role]" @change="saveState" class="text-xs bg-white border rounded-lg p-1.5 font-bold outline-none">
              <option v-for="emp in realMfas" :key="emp" :value="emp">{{ emp }}</option>
              <option value="Frei">Frei</option>
            </select>
          </div>
        </div>

        <div class="mt-6 pt-5 border-t border-grau-100">
          <h3 class="text-xs font-black text-grau-600 uppercase tracking-wider mb-2">🔮 Rotations-Vorschau (3 Monate)</h3>
          <div class="overflow-x-auto border border-grau-200 rounded-xl">
            <table class="w-full text-center border-collapse text-[11px]">
              <tr class="bg-grau-100 font-bold border-b border-grau-200">
                <th class="p-2">Monat</th>
                <th v-for="role in Object.keys(state.customizableSchedules)" :key="role" class="p-2 border-l">{{ role }}</th>
              </tr>
              <tr v-for="projection in rotationProjections" :key="projection.month" class="border-b">
                <td class="p-2 font-bold">{{ projection.month }}</td>
                <td v-for="role in Object.keys(state.customizableSchedules)" :key="role" class="p-2 border-l">
                  <span :class="isAllowedRoleConflict(projection.assignments[role], role) ? 'bg-red-100 text-red-700' : 'bg-gold-100 text-gold-900'"
                        class="px-2 py-0.5 rounded font-bold">
                    {{ projection.assignments[role] }}
                  </span>
                </td>
              </tr>
            </table>
          </div>
        </div>
      </div>
    </div>

    <div class="bg-white rounded-2xl shadow-sm border-2 border-amber-300 overflow-hidden">
      <button type="button" @click.prevent="openPanels.personal = !openPanels.personal" class="w-full px-5 py-4 cursor-pointer font-black text-amber-800 uppercase tracking-wider text-xs bg-amber-50 hover:bg-amber-100/70 transition flex justify-between items-center text-left">
        <div class="flex items-center gap-2"><span>👥</span> Personal, Präsenz & Passwörter</div>
        <span class="text-amber-700 text-sm font-normal">{{ openPanels.personal ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.personal" class="p-5 border-t border-amber-200 space-y-6 bg-white">
       
        <div>
          <h2 class="text-xs font-black text-amber-800 uppercase tracking-wider">🧑‍⚕️ Mitarbeiter verwalten</h2>
          <div class="space-y-3 mt-3">
            
            <div v-for="(emp, id) in state.employeeData" :key="id" class="flex flex-col gap-2 p-3 border border-amber-200 rounded-xl bg-white shadow-3xs">
              
              <div class="flex flex-col sm:flex-row flex-wrap gap-2 items-center w-full">
                <span class="w-full sm:w-12 text-xs font-black text-amber-900 bg-amber-100 text-center rounded-lg py-1.5" title="Login-Kürzel">{{ id }}</span>
                <input type="text" v-model="state.employeeData[id].firstName" class="flex-grow w-full sm:w-auto min-w-[80px] text-xs px-2 py-1.5 border border-grau-300 rounded outline-none focus:border-amber-400" placeholder="Vorname">
                <input type="text" v-model="state.employeeData[id].lastName" class="flex-grow w-full sm:w-auto min-w-[80px] text-xs px-2 py-1.5 border border-grau-300 rounded outline-none focus:border-amber-400" placeholder="Nachname">
                
                <select v-model="state.employeeData[id].role" class="text-xs px-2 py-1.5 border border-grau-300 rounded outline-none w-full sm:w-auto font-semibold focus:border-amber-400">
                  <option value="mfa">MFA</option>
                  <option value="admin">Admin</option>
                </select>
                
                <div class="flex gap-1 w-full sm:w-auto mt-1 sm:mt-0">
                  <button type="button" @click.prevent="toggleCredentialsEdit(id)" :class="editingCredentialsId === id ? 'bg-amber-300 text-amber-900' : 'bg-amber-100 hover:bg-amber-200 text-amber-800'" class="flex-1 sm:flex-none p-1.5 font-bold text-[10px] rounded-lg transition">🔑 Zugang</button>
                  <button type="button" @click.prevent="updateEmployee(id); editingCredentialsId = null" class="flex-1 sm:flex-none p-1.5 bg-emerald-100 hover:bg-emerald-200 text-emerald-800 font-bold text-[10px] rounded-lg transition">Sichern</button>
                  <button type="button" @click.prevent="deleteEmployee(id)" class="flex-1 sm:flex-none p-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-[10px] rounded-lg transition">Löschen</button>
                </div>
              </div>

              <div v-if="editingCredentialsId === id" class="flex flex-col sm:flex-row flex-wrap gap-3 items-center bg-amber-50 p-3 rounded-lg border border-amber-200 mt-1 animate-fade-in">
                 <div class="flex flex-col w-full sm:w-auto">
                   <label class="text-[9px] font-black text-amber-800 uppercase mb-0.5">Kürzel (Login-Name):</label>
                   <input type="text" v-model="state.employeeData[id].tempId" :placeholder="id" class="w-full sm:w-32 text-xs font-black uppercase px-2 py-1.5 border border-amber-300 rounded outline-none focus:ring-2 focus:ring-amber-400">
                 </div>
                 <div class="flex flex-col w-full sm:w-auto">
                   <label class="text-[9px] font-black text-amber-800 uppercase mb-0.5">Neues Passwort:</label>
                   <input type="password" v-model="state.employeeData[id].password" placeholder="••••••••" class="w-full sm:w-40 text-xs font-bold px-2 py-1.5 border border-amber-300 bg-white rounded outline-none focus:ring-2 focus:ring-amber-400">
                 </div>
                 <div class="text-[10px] text-amber-700 font-bold italic w-full sm:w-auto sm:ml-auto pt-2 sm:pt-0 text-center sm:text-right">
                   ⚠️ Änderungen mit "Sichern" bestätigen.
                 </div>
              </div>
            </div>
          </div>

          <div class="mt-4 p-4 bg-amber-50/50 rounded-xl border border-amber-200">
            <span class="text-[10px] font-black text-amber-800 uppercase tracking-wider block mb-3">➕ Neue Mitarbeiterin anlegen:</span>
            <div class="flex flex-row flex-wrap gap-2">
              <input type="text" v-model="newEmp.id" placeholder="Kürzel" maxlength="3" @keydown.enter.prevent="addEmployee" class="min-w-[70px] w-full sm:w-16 text-xs font-black text-center uppercase p-2 border border-amber-300 rounded outline-none focus:border-amber-400">
              <input type="text" v-model="newEmp.firstName" placeholder="Vorname" @keydown.enter.prevent="addEmployee" class="flex-grow w-full sm:w-auto min-w-[100px] p-2 text-xs border border-grau-300 rounded outline-none focus:border-amber-400">
              <input type="text" v-model="newEmp.lastName" placeholder="Nachname" @keydown.enter.prevent="addEmployee" class="flex-grow w-full sm:w-auto min-w-[100px] p-2 text-xs border border-grau-300 rounded outline-none focus:border-amber-400">
              <input type="password" v-model="newEmp.password" placeholder="Passwort" @keydown.enter.prevent="addEmployee" class="min-w-[100px] w-full sm:w-28 p-2 text-xs font-bold border border-amber-400 bg-white rounded outline-none focus:border-amber-500">
              <select v-model="newEmp.role" class="p-2 text-xs border border-grau-300 rounded font-semibold w-full sm:w-auto outline-none min-w-[80px]">
                <option value="mfa">MFA</option>
                <option value="admin">Admin</option>
              </select>
              <button type="button" @click.prevent="addEmployee" class="p-2 bg-amber-600 hover:bg-amber-700 transition text-white rounded font-bold text-xs w-full sm:w-auto shadow-sm min-w-[80px]">Anlegen</button>
            </div>
          </div>
        </div>

        <div class="pt-5 border-t border-grau-100">
          <h2 class="text-xs font-black text-amber-800 uppercase tracking-wider">⚙️ Dienstrollen-Sperren (Ausschlüsse)</h2>
          <div class="space-y-2 mt-3">
            <div v-for="mfa in realMfas" :key="mfa" class="p-3 border rounded-xl bg-grau-50/30 text-xs flex flex-wrap gap-2 items-center">
              <span class="font-black w-10">{{ mfa }}:</span>
              <label v-for="role in Object.keys(state.customizableSchedules)" :key="role" class="flex items-center gap-1 bg-white p-1 border rounded cursor-pointer">
                <input type="checkbox" :checked="state.allowedRoles[mfa]?.[role] !== false" @change="toggleAllowedRole(mfa, role)">
                <span>{{ role }}</span>
              </label>
            </div>
          </div>
        </div>

        <div class="pt-5 border-t border-grau-100">
          <h2 class="text-xs font-black text-amber-800 uppercase tracking-wider">📅 Wochen-Präsenz (🏖️ = freier Tag)</h2>
          <div class="space-y-3 mt-3">
            <div v-for="mfa in realMfas" :key="mfa" class="p-3 border rounded-xl bg-grau-50/30 text-xs flex flex-wrap gap-2 items-center">
              <span class="font-black w-10">{{ mfa }}:</span>
              <button type="button" v-for="day in ['Mo','Di','Mi','Do','Fr']" :key="day"
                      @click.prevent="toggleWeeklyPresence(mfa, day)"
                      :class="state.weeklyAttendance[mfa]?.[day] !== false ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-gold-100 text-gold-900 border-gold-300'"
                      class="px-2 py-1 border rounded font-bold transition">
                {{ day }} {{ state.weeklyAttendance[mfa]?.[day] !== false ? '🟢' : '🏖️' }}
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>

    <div class="bg-white rounded-2xl shadow-sm border-2 border-red-300 overflow-hidden">
      <button type="button" @click.prevent="openPanels.system = !openPanels.system" class="w-full px-5 py-4 cursor-pointer font-black text-red-800 uppercase tracking-wider text-xs bg-red-50 hover:bg-red-100/70 transition flex justify-between items-center text-left">
        <div class="flex items-center gap-2"><span>⚙️</span> System & Einstellungen</div>
        <span class="text-red-700 text-sm font-normal">{{ openPanels.system ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.system" class="p-5 border-t border-red-200 space-y-4 bg-white">
        <div>
          <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">Name der Praxis:</label>
          <div class="flex flex-col sm:flex-row gap-2">
            <input type="text" v-model="state.practiceName" @keydown.enter.prevent="saveState" class="flex-grow text-xs px-3 py-2 rounded-xl border border-grau-300 outline-none">
            <button type="button" @click.prevent="saveState" class="w-full sm:w-auto bg-grau-700 hover:bg-grau-850 text-gold-300 text-xs font-bold py-2 px-4 rounded-xl shadow shrink-0 transition">Speichern</button>
          </div>
        </div>
        <div class="pt-4 border-t border-grau-100">
          <button type="button" @click.prevent="triggerResetProgress" class="w-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-2.5 rounded-xl transition">
            ♻️ Tagesfortschritt praxisweit zurücksetzen
          </button>
        </div>
      </div>
    </div>

    <div class="bg-white rounded-2xl shadow-sm border-2 border-blue-300 overflow-hidden">
      <button type="button" @click.prevent="openPanels.auswertung = !openPanels.auswertung" class="w-full px-5 py-4 cursor-pointer font-black text-blue-800 uppercase tracking-wider text-xs bg-blue-50 hover:bg-blue-100/70 transition flex justify-between items-center text-left">
        <div class="flex items-center gap-2"><span>📊</span> Auswertung</div>
        <span class="text-blue-700 text-sm font-normal">{{ openPanels.auswertung ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.auswertung" class="p-5 border-t border-blue-200 bg-white">
        <button type="button" @click.prevent="openReport" class="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl transition">
          🖨️ QM-Dashboard & PDF-Export öffnen
        </button>
      </div>
    </div>

    <div class="bg-white rounded-2xl shadow-sm border-2 border-purple-300 overflow-hidden">
      <button type="button" @click.prevent="openPanels.vorlagen = !openPanels.vorlagen" class="w-full px-5 py-4 cursor-pointer font-black text-purple-800 uppercase tracking-wider text-xs bg-purple-50 hover:bg-purple-100/70 transition flex justify-between items-center text-left">
        <div class="flex items-center gap-2"><span>🛠️</span> Vorlagen verwalten</div>
        <span class="text-purple-700 text-sm font-normal">{{ openPanels.vorlagen ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.vorlagen" class="p-5 border-t border-purple-200 bg-white space-y-4">
       
        <div class="p-4 bg-purple-50/50 border border-purple-200 rounded-xl">
          <span class="text-[10px] font-black text-purple-800 uppercase block mb-2">➕ Neue Dienstrolle erstellen</span>
          <div class="flex flex-col sm:flex-row gap-2">
            <input type="text" v-model="newRoleName" @keydown.enter.prevent="addNewRole" placeholder="Name der neuen Rolle (z.B. Impfzimmer)" class="flex-grow text-xs px-3 py-2 border border-purple-200 rounded-xl outline-none focus:ring-2 focus:ring-purple-500 bg-white">
            <button type="button" @click.prevent="addNewRole" class="w-full sm:w-auto bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold py-2 px-4 rounded-xl shadow shrink-0 transition">Erstellen</button>
          </div>
        </div>

        <div class="pt-2">
          <label class="block text-[10px] font-bold text-purple-800 uppercase mb-1.5">Dienstrolle auswählen & bearbeiten:</label>
          <select v-model="adminSelectedFunction" class="w-full text-xs font-bold bg-purple-50/50 border border-purple-200 rounded-xl p-3 outline-none">
            <option v-for="role in Object.keys(state.customizableSchedules)" :key="role" :value="role">{{ role }}</option>
          </select>
        </div>

        <div v-if="adminSelectedFunction !== 'Springer'" class="flex gap-2">
          <button type="button" @click.prevent="triggerRenameRole" class="flex-1 bg-white hover:bg-purple-50 text-purple-800 py-2 px-3 rounded-xl border text-xs font-bold transition">Umbenennen</button>
          <button type="button" @click.prevent="deleteRole" class="flex-1 bg-red-50 hover:bg-red-100 text-red-600 py-2 px-3 rounded-xl border text-xs font-bold transition">Löschen</button>
        </div>
        <div v-else class="p-3 bg-amber-100/60 rounded-xl text-[10px] text-amber-900">
          🔒 Systemrolle Springer ist schreibgeschützt.
        </div>

        <div class="pt-4 border-t border-purple-200 space-y-3">
          <h3 class="text-xs font-bold text-purple-900">⏱️ Phasen bearbeiten</h3>
          <div v-for="(phase, bIdx) in state.customizableSchedules[adminSelectedFunction]" :key="bIdx" class="border border-purple-200 rounded-xl p-2 bg-white shadow-3xs relative">
            <div class="flex justify-between items-center bg-purple-50/60 px-2 py-1 rounded mb-2 flex-wrap gap-2">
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
                  <button type="button" v-if="editingTaskKey !== `${bIdx}_${tIdx}`" @click.prevent="startInlineEdit(bIdx, tIdx, task)" class="text-purple-600 hover:underline">✏️</button>
                  <button type="button" v-else @click.prevent="saveInlineTask(bIdx, tIdx)" class="text-emerald-600 font-bold">✓</button>
                  <button type="button" @click.prevent="deleteStandardTask(bIdx, tIdx)" class="text-red-500">✕</button>
                </div>
              </div>
            </div>
            <div class="mt-2 pt-2 border-t border-dashed flex gap-1">
              <input type="text" v-model="newStandardTasks[bIdx]" @keydown.enter.prevent="addStandardTask(bIdx)" placeholder="Neue Standardaufgabe..." class="flex-grow text-[10px] p-1 border rounded">
              <button type="button" @click.prevent="addStandardTask(bIdx)" class="bg-purple-600 hover:bg-purple-700 transition text-white text-[10px] font-bold px-2 py-1 rounded shrink-0">Add</button>
            </div>
          </div>

          <div class="mt-4 p-3 bg-purple-50 border border-dashed border-purple-300 rounded-xl">
            <span class="text-[10px] font-black text-purple-800 uppercase block mb-1">⏱️ Neue Phase anhängen</span>
            <div class="flex flex-col sm:flex-row gap-1 mb-1">
              <input type="text" v-model="newPhase.time" @keydown.enter.prevent="addPhase" placeholder="Zeit (z.B. 13:00 - 13:30)" class="w-full sm:w-1/2 p-1 text-[10px] border rounded">
              <select v-model="newPhase.room" class="w-full sm:w-1/2 p-1 text-[10px] border rounded">
                <option v-for="(cfg, name) in roomsConfig" :key="name" :value="name">{{ cfg.emoji }} {{ name }}</option>
              </select>
            </div>
            <div class="flex flex-col sm:flex-row gap-1">
              <input type="text" v-model="newPhase.firstTask" @keydown.enter.prevent="addPhase" placeholder="Erste Aufgabe..." class="flex-grow p-1 text-[10px] border rounded">
              <button type="button" @click.prevent="addPhase" class="w-full sm:w-auto bg-purple-700 hover:bg-purple-800 transition text-white text-[10px] font-bold px-3 py-1 rounded shrink-0">Anhängen</button>
            </div>
          </div>
        </div>
      </div>
    </div>
    
    <div class="bg-white rounded-2xl shadow-sm border-2 border-teal-300 overflow-hidden">
      <button type="button" @click.prevent="openPanels.raeume = !openPanels.raeume" class="w-full px-5 py-4 cursor-pointer font-black text-teal-800 uppercase tracking-wider text-xs bg-teal-50 hover:bg-teal-100/70 transition flex justify-between items-center text-left">
        <div class="flex items-center gap-2"><span>🏢</span> Räume & Icons verwalten</div>
        <span class="text-teal-700 text-sm font-normal">{{ openPanels.raeume ? '▲' : '▼' }}</span>
      </button>
      <div v-show="openPanels.raeume" class="p-5 border-t border-teal-200 space-y-4 bg-white">
        
        <div class="space-y-2">
          <div v-for="(cfg, name) in roomsConfig" :key="name" class="flex justify-between items-center p-2 border border-grau-200 rounded-lg bg-grau-50 shadow-3xs">
            <div class="flex items-center gap-3">
              <span class="text-xl">{{ cfg.emoji }}</span>
              <span class="text-xs font-bold text-grau-800">{{ name }}</span>
            </div>
            <button type="button" @click.prevent="deleteRoom(name)" class="text-red-500 hover:bg-red-100 p-1.5 rounded-lg text-xs font-bold transition">Löschen</button>
          </div>
        </div>

        <div class="p-4 bg-teal-50/50 border border-teal-200 rounded-xl mt-4">
          <div class="flex justify-between items-end mb-2">
            <span class="text-[10px] font-black text-teal-800 uppercase block">➕ Neuen Raum hinzufügen</span>
          </div>
          <div class="flex flex-col sm:flex-row gap-2">
            <input type="text" v-model="newRoom.emoji" placeholder="Icon (z.B. 🦷)" maxlength="2" class="w-full sm:w-20 text-xl text-center px-2 py-2 border border-teal-300 rounded-xl outline-none focus:ring-2 focus:ring-teal-500 bg-white">
            <input type="text" v-model="newRoom.name" @keydown.enter.prevent="addRoom" placeholder="Name (z.B. Behandlungszimmer 1)" class="flex-grow text-xs px-3 py-2 border border-teal-300 rounded-xl outline-none focus:ring-2 focus:ring-teal-500 bg-white">
            <button type="button" @click.prevent="addRoom" class="w-full sm:w-auto bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold py-2 px-4 rounded-xl shadow shrink-0 transition">Hinzufügen</button>
          </div>
          
          <div class="text-[10px] text-teal-800/80 mt-2.5 flex items-center flex-wrap gap-x-1">
            <span>💡 <strong>Tipp für Icons:</strong> Drücke</span>
            <kbd class="bg-white border border-teal-200 px-1.5 py-0.5 rounded shadow-sm font-mono text-[9px] font-bold text-teal-900">Win</kbd>
            <span>+</span>
            <kbd class="bg-white border border-teal-200 px-1.5 py-0.5 rounded shadow-sm font-mono text-[9px] font-bold text-teal-900">.</kbd>
            <span>(Windows) oder</span>
            <kbd class="bg-white border border-teal-200 px-1.5 py-0.5 rounded shadow-sm font-mono text-[9px] font-bold text-teal-900">Cmd</kbd>
            <span>+</span>
            <kbd class="bg-white border border-teal-200 px-1.5 py-0.5 rounded shadow-sm font-mono text-[9px] font-bold text-teal-900">Ctrl</kbd>
            <span>+</span>
            <kbd class="bg-white border border-teal-200 px-1.5 py-0.5 rounded shadow-sm font-mono text-[9px] font-bold text-teal-900">Leer</kbd>
            <span>(Mac) um die Emoji-Auswahl zu öffnen.</span>
          </div>
        </div>

      </div>
    </div>
   
  </div>
</template>