// ============================================================
// DATEI: src/components/AdminSchedule.vue
// ============================================================

<script setup>
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  realMfas,
  rotationProjections,
  isAllowedRoleConflict,
  toggleAllowedRole,
  toggleWeeklyPresence,
  toggleEarlyFeierabend,
  saveState,
  rotateFunctions
} = useAblaufState();
</script>

<template>
  <div class="space-y-6">
    
    <div>
      <div class="flex justify-between items-center mb-3">
        <p class="text-[11px] text-grau-500">Dienstrollen der anwesenden MFAs für den Monat zuweisen.</p>
        <button type="button" @click.prevent="rotateFunctions" class="text-xs font-bold text-grau-700 bg-gold-100 hover:bg-gold-200 px-2.5 py-1.5 rounded-lg border border-gold-200 transition shrink-0">🔄 Dienstrollen rotieren</button>
      </div>

      <div class="space-y-2.5">
        <div v-for="(mfa, role) in state.functionAssignments" :key="role"
             :class="isAllowedRoleConflict(mfa, role) ? 'border-red-300 bg-red-50' : 'border-grau-200 bg-grau-50'"
             class="flex items-center justify-between p-3 rounded-xl border">
          <span class="text-xs font-bold">{{ role }}</span>
          <select v-model="state.functionAssignments[role]" @change="saveState" class="text-xs bg-white border rounded-lg p-1.5 font-bold outline-none" :class="isAllowedRoleConflict(mfa, role) ? 'text-red-700 border-red-300' : ''">
            <option v-for="emp in realMfas" :key="emp" :value="emp">{{ emp }}</option>
            <option value="Frei">Frei</option>
          </select>
        </div>
      </div>
    </div>

    <div class="pt-5 border-t border-grau-100">
      <h3 class="text-xs font-black text-grau-700 uppercase tracking-wider mb-3">🔮 Rotations-Vorschau (3 Monate)</h3>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div v-for="projection in rotationProjections" :key="projection.month" class="bg-grau-50/50 rounded-2xl border border-grau-200 p-4 shadow-3xs">
          <h4 class="text-xs font-black text-grau-500 uppercase tracking-widest border-b border-grau-200 pb-2 mb-3 text-center bg-white py-1.5 rounded-lg shadow-sm">
            {{ projection.month }}
          </h4>
          <div class="space-y-2">
            <div v-for="(mfa, role) in projection.assignments" :key="role" class="flex justify-between items-center text-xs">
              <span class="text-grau-600 font-semibold truncate pr-2">{{ role }}</span>
              <span :class="isAllowedRoleConflict(mfa, role) ? 'bg-red-100 text-red-700 border-red-300 ring-1 ring-red-400 font-black animate-pulse' : 'bg-white text-grau-700 border-grau-200 font-bold'" class="px-2 py-1 rounded-lg border shadow-3xs shrink-0 text-center min-w-[36px]">
                {{ mfa }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="pt-5 border-t border-grau-100">
      <h2 class="text-xs font-black text-grau-700 uppercase tracking-wider">⚙️ Dienstrollen-Sperren (Ausschlüsse)</h2>
      <div class="space-y-2 mt-3">
        <div v-for="mfa in realMfas" :key="mfa" class="p-3 border rounded-xl bg-grau-50/30 text-xs flex flex-wrap gap-2 items-center">
          <span class="font-black w-10">{{ mfa }}:</span>
          <label v-for="role in Object.keys(state.functionAssignments)" :key="role" class="flex items-center gap-1 bg-white p-1 border rounded cursor-pointer">
            <input type="checkbox" :checked="state.allowedRoles[mfa]?.[role] !== false" @change="toggleAllowedRole(mfa, role)">
            <span>{{ role }}</span>
          </label>
        </div>
      </div>
    </div>

    <div class="pt-5 border-t border-grau-100">
      <h2 class="text-xs font-black text-grau-700 uppercase tracking-wider">📅 Wochen-Präsenz (🏖️ = freier Tag)</h2>
      <div class="space-y-3 mt-3">
        <div v-for="mfa in realMfas" :key="mfa" class="p-3 border rounded-xl bg-grau-50/30 text-xs flex flex-wrap gap-2 items-center">
          <span class="font-black w-10">{{ mfa }}:</span>
          <button type="button" v-for="day in ['Mo','Di','Mi','Do','Fr']" :key="day"
                  @click.prevent="toggleWeeklyPresence(mfa, day)"
                  :class="state.weeklyAttendance[mfa]?.[day] !== false ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-gold-100 text-gold-900 border-gold-300'"
                  class="px-2 py-1 border rounded font-bold transition">
            {{ day }} {{ state.weeklyAttendance[mfa]?.[day] !== false ? '🟢' : '🏖️' }}
          </button>

          <button type="button" @click.prevent="toggleEarlyFeierabend(mfa)"
                  :class="state.earlyFeierabend?.[mfa] ? 'bg-red-600 text-white border-red-700 shadow-sm animate-pulse' : 'bg-white text-grau-600 border-grau-300 hover:bg-grau-100'"
                  class="px-2.5 py-1 border rounded font-bold transition ml-auto text-[11px] flex items-center gap-1">
            <span>⏱️</span>
            <span>{{ state.earlyFeierabend?.[mfa] ? 'Dauerhaft bis 12 Uhr (Aktiv)' : 'Dauerhaft nur bis 12 Uhr' }}</span>
          </button>
        </div>
      </div>
    </div>

  </div>
</template>