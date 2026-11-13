<script setup>
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  realMfas,
  rotationProjections,
  isAllowedRoleConflict,
  toggleAllowedRole,
  toggleWeeklyPresence,
  saveState,
  rotateFunctions,
  updateRotationOverride,
  isSpringerRole
} = useAblaufState();
</script>

<template>
  <div class="space-y-10 animate-fade-in">
    <!-- HEADER -->
    <div class="flex items-center gap-4 mb-2 pb-2">
      <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-2xl shadow-inner">
        📅
      </div>
      <div class="flex-grow">
        <h3 class="text-xl font-black text-slate-800 tracking-tight">Dienstplanung & Zuweisung</h3>
        <p class="text-sm font-medium text-slate-500 mt-0.5">Teile die MFAs in ihre Rollen ein und plane die Anwesenheiten.</p>
      </div>
    </div>

    <!-- 1. AKTUELLE DIENSTROLLEN ZUWEISEN -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 relative overflow-hidden">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-amber-400"></div>
      <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 pl-2">
        <div>
          <h4 class="text-sm font-black text-slate-800 uppercase tracking-widest">Aktuelle Zuweisung</h4>
          <p class="text-xs text-slate-500 mt-1 font-medium">Wer übernimmt in diesem Monat welche Rolle?</p>
        </div>
        <button
          type="button"
          @click.prevent="rotateFunctions"
          class="mt-3 sm:mt-0 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 px-4 py-2 rounded-xl text-xs font-black transition-colors shadow-sm flex items-center gap-2"
        >
          <span class="text-base leading-none">🔄</span> Dienstrollen rotieren
        </button>
      </div>

      <!-- TEIL A: Rotierende Rollen -->
      <h5 class="text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-2 mb-3">Rotierende Rollen</h5>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pl-2 mb-6">
        <template v-for="(mfa, role) in state.functionAssignments" :key="'rot_' + role">
          <div
            v-if="state.rotatableRoles[role] !== false"
            :class="isAllowedRoleConflict(mfa, role) ? 'border-rose-200 bg-rose-50/50' : 'border-slate-100 bg-slate-50/50 hover:bg-slate-100'"
            class="flex items-center justify-between p-4 rounded-xl border transition-colors"
          >
            <div class="flex items-center gap-2 truncate pr-2">
              <span class="text-sm font-bold text-slate-700 truncate">{{ role }}</span>
              <!-- BADGE FÜR SPRINGER -->
              <span
                v-if="isSpringerRole(role)"
                class="text-[10px] font-black px-2 py-0.5 rounded bg-teal-100 text-teal-800 border border-teal-200 uppercase tracking-wider shrink-0"
                title="Vertritt automatisch abwesende Kolleginnen"
              >
                🔄 Springer
              </span>
            </div>

            <div class="relative shrink-0">
              <select
                v-model="state.functionAssignments[role]"
                @change="saveState"
                class="text-sm font-black bg-white border rounded-xl pl-4 pr-8 py-2 outline-none appearance-none cursor-pointer shadow-sm transition-shadow focus:ring-2 focus:ring-amber-500"
                :class="isAllowedRoleConflict(mfa, role) ? 'text-rose-700 border-rose-300' : 'text-slate-800 border-slate-200'"
              >
                <option v-for="emp in realMfas" :key="emp" :value="emp">{{ emp }}</option>
                <option value="Frei">Frei</option>
              </select>
              <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                <svg class="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.951l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
              </div>
            </div>
          </div>
        </template>
      </div>

      <!-- TEIL B: Feste Rollen -->
      <template v-if="Object.keys(state.functionAssignments).some(r => state.rotatableRoles[r] === false)">
        <h5 class="text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-2 mb-3 pt-4 border-t border-slate-100">Feste Rollen (Ohne Rotation)</h5>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pl-2">
          <template v-for="(mfa, role) in state.functionAssignments" :key="'stat_' + role">
            <div
              v-if="state.rotatableRoles[role] === false"
              :class="isAllowedRoleConflict(mfa, role) ? 'border-rose-200 bg-rose-50/50' : 'border-slate-100 bg-slate-50/50 hover:bg-slate-100'"
              class="flex items-center justify-between p-4 rounded-xl border transition-colors opacity-90"
            >
              <div class="flex items-center gap-2 truncate pr-2">
                <span class="text-sm font-bold text-slate-700 truncate">{{ role }}</span>
                <span
                  v-if="isSpringerRole(role)"
                  class="text-[10px] font-black px-2 py-0.5 rounded bg-teal-100 text-teal-800 border border-teal-200 uppercase tracking-wider shrink-0"
                  title="Vertritt automatisch abwesende Kolleginnen"
                >
                  🔄 Springer
                </span>
              </div>

              <div class="relative shrink-0">
                <select
                  v-model="state.functionAssignments[role]"
                  @change="saveState"
                  class="text-sm font-black bg-white border rounded-xl pl-4 pr-8 py-2 outline-none appearance-none cursor-pointer shadow-sm transition-shadow focus:ring-2 focus:ring-amber-500"
                  :class="isAllowedRoleConflict(mfa, role) ? 'text-rose-700 border-rose-300' : 'text-slate-800 border-slate-200'"
                >
                  <option v-for="emp in realMfas" :key="emp" :value="emp">{{ emp }}</option>
                  <option value="Frei">Frei</option>
                </select>
                <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-slate-400">
                  <svg class="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.951l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                </div>
              </div>
            </div>
          </template>
        </div>
      </template>

      <!-- Warnung bei Konflikten -->
      <div v-if="Object.keys(state.functionAssignments).some(role => isAllowedRoleConflict(state.functionAssignments[role], role))" class="mt-4 pl-2 text-xs font-bold text-rose-600 flex items-center gap-1.5 animate-pulse">
        <span>⚠️</span> Achtung: Eine oder mehrere Zuweisungen verstoßen gegen die Dienstrollen-Sperren (siehe unten).
      </div>
    </div>

    <!-- 2. ROTATIONS-EINSTELLUNGEN -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 relative overflow-hidden">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-sky-400"></div>
      <div class="mb-5 pl-2">
        <h2 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <span>🔄</span> Dienstrollen-Rotation
        </h2>
        <p class="text-xs font-medium text-slate-500 mt-1">Welche Rollen sollen am Monatsanfang (oder manuell) rotieren? Abgewählte Rollen bleiben statisch.</p>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pl-2">
        <label
          v-for="(sched, role) in state.customizableSchedules"
          :key="role"
          class="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3 cursor-pointer hover:bg-slate-100 transition-colors"
        >
          <input
            type="checkbox"
            v-model="state.rotatableRoles[role]"
            @change="saveState"
            class="w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500 cursor-pointer"
          >
          <span class="text-xs font-bold text-slate-700 truncate" :title="role">{{ role }}</span>
          <span v-if="isSpringerRole(role)" class="text-[9px] font-black px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 ml-auto shrink-0">Springer</span>
        </label>
      </div>
    </div>

    <!-- 3. ROTATIONS-VORSCHAU (3 MONATE) -->
    <div>
      <h3 class="text-xs font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2 pl-2">
        <span>🔮</span> Rotations-Vorschau (Nächste 3 Monate)
      </h3>
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div v-for="projection in rotationProjections" :key="projection.month" class="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div class="bg-slate-50 border-b border-slate-100 py-3 text-center">
            <h4 class="text-xs font-black text-slate-600 uppercase tracking-widest">{{ projection.month }}</h4>
          </div>

          <div class="p-4 space-y-3 flex-grow">
            <template v-for="(mfa, role) in projection.assignments" :key="role">
              <div v-if="state.rotatableRoles[role] !== false" class="flex justify-between items-center text-xs group">
                <div class="flex items-center gap-1.5 truncate pr-2">
                  <span class="text-slate-600 font-semibold truncate">{{ role }}</span>
                  <span v-if="isSpringerRole(role)" class="text-[9px] font-black px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 shrink-0">🔄</span>
                </div>

                <div class="relative shrink-0">
                  <select
                    :value="mfa"
                    @change="e => updateRotationOverride(projection.overrideKey, role, e.target.value)"
                    class="text-xs font-bold bg-slate-100 border rounded-lg px-2.5 py-1 outline-none appearance-none cursor-pointer shadow-sm transition-shadow focus:ring-2 focus:ring-amber-500 hover:bg-slate-200"
                    :class="isAllowedRoleConflict(mfa, role) ? 'text-rose-700 border-rose-300 bg-rose-50' : 'text-slate-700 border-slate-200'"
                  >
                    <option v-for="emp in realMfas" :key="emp" :value="emp">{{ emp }}</option>
                    <option value="Frei">Frei</option>
                  </select>
                  <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-1 text-slate-400 opacity-50 group-hover:opacity-100 transition-opacity">
                    <svg class="fill-current h-3 w-3" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.951l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>

    <!-- 4. DIENSTROLLEN-SPERREN (AUSSCHLÜSSE) -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 relative overflow-hidden">
      <div class="mb-5">
        <h2 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <span>🚫</span> Dienstrollen-Sperren (Ausschlüsse)
        </h2>
        <p class="text-xs font-medium text-slate-500 mt-1">Lege fest, wer für welche Rolle qualifiziert ist. Entferne den Haken, um die MFA für eine Rolle zu sperren.</p>
      </div>

      <div class="space-y-3">
        <div v-for="mfa in realMfas" :key="mfa" class="p-4 border border-slate-100 rounded-xl bg-slate-50/50 flex flex-col md:flex-row md:items-center gap-4 transition hover:bg-slate-50">
          <div class="font-black text-slate-800 w-12 text-sm shrink-0">{{ mfa }}</div>
          <div class="flex flex-wrap gap-2">
            <label
              v-for="role in Object.keys(state.functionAssignments)"
              :key="role"
              class="flex items-center gap-2 bg-white px-3 py-2 border rounded-xl cursor-pointer transition-all shadow-sm select-none"
              :class="state.allowedRoles[mfa]?.[role] !== false ? 'border-emerald-200 hover:border-emerald-300' : 'border-slate-200 opacity-60 hover:opacity-100'"
            >
              <input
                type="checkbox"
                class="w-4 h-4 text-emerald-600 bg-slate-100 border-slate-300 rounded focus:ring-emerald-500 cursor-pointer"
                :checked="state.allowedRoles[mfa]?.[role] !== false"
                @change="toggleAllowedRole(mfa, role)"
              >
              <span
                class="text-xs font-semibold"
                :class="state.allowedRoles[mfa]?.[role] !== false ? 'text-slate-700' : 'text-slate-400 line-through'"
              >
                {{ role }}
              </span>
              <span v-if="isSpringerRole(role)" class="text-[9px] font-black px-1.5 py-0.5 rounded bg-teal-100 text-teal-800">🔄</span>
            </label>
          </div>
        </div>
      </div>
    </div>

    <!-- 5. WOCHEN-PRÄSENZ & URLAUB -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 relative overflow-hidden">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-teal-400"></div>
      <div class="mb-5 pl-2">
        <h2 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <span>🌴</span> Wochen-Präsenz & Arbeitszeiten
        </h2>
        <p class="text-xs font-medium text-slate-500 mt-1">Konfiguriere feste freie Tage für jede MFA (z. B. bei Teilzeit).</p>
      </div>

      <div class="space-y-3 pl-2">
        <div v-for="mfa in realMfas" :key="mfa" class="p-4 border border-slate-100 rounded-xl bg-slate-50/50 flex flex-col lg:flex-row lg:items-center gap-4 transition hover:bg-slate-50">
          <div class="font-black text-slate-800 w-12 text-sm shrink-0">{{ mfa }}</div>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              v-for="day in ['Mo', 'Di', 'Mi', 'Do', 'Fr']"
              :key="day"
              @click="toggleWeeklyPresence(mfa, day)"
              :class="state.weeklyAttendance[mfa]?.[day] !== false ? 'bg-emerald-50 text-emerald-700 border-emerald-200 shadow-sm hover:bg-emerald-100' : 'bg-amber-50 text-amber-700 border-amber-200 opacity-80 hover:bg-amber-100'"
              class="px-3 py-2 border rounded-xl text-xs font-black transition-all flex items-center gap-1.5"
            >
              <span>{{ day }}</span>
              <span>{{ state.weeklyAttendance[mfa]?.[day] !== false ? '✓' : '🌴' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>