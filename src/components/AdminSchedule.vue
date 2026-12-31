<!-- ============================================================ -->
<!-- DATEI: src/components/AdminSchedule.vue                      -->
<!-- Kompakte Dienstplanung (nur manuell) + separate Krankmeldung -->
<!-- ============================================================ -->

<script setup>
import { ref, watch, nextTick } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  realMfas,
  rotationViewYear,
  rotationViewMonth,
  rotationWeekOffset,
  rotationMatrixData,
  newSickLeave,
  isAllowedRoleConflict,
  toggleAllowedRole,
  toggleWeeklyPresence,
  saveState,
  setRotationFrequency,
  updateRotationOverride,
  resetRotationViewToCurrent,
  addSickLeave,
  updateSickLeaveSubstitute,
  deleteSickLeave,
  formatDateDe,
  getEmployeeFullName,
  isSpringerRole
} = useAblaufState();

// Kompakte Tab-Steuerung für die Planung
const activeTab = ref('matrix'); // 'matrix' | 'sperren' | 'praesenz'

const matrixScrollRef = ref(null);

const monthFullNames = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember"
];

// Automatisch auf manuelle Zuordnung setzen
if (state.rotationMode !== 'manual') {
  state.rotationMode = 'manual';
  saveState();
}

const toggleRoleFixed = (role) => {
  if (!state.rotatableRoles) state.rotatableRoles = {};
  state.rotatableRoles[role] = state.rotatableRoles[role] === false ? true : false;
  saveState();
};

watch(
  realMfas,
  (mfas) => {
    if (mfas && mfas.length > 0) {
      if (!newSickLeave.mfa || !mfas.includes(newSickLeave.mfa)) {
        newSickLeave.mfa = mfas[0];
      }
      if (newSickLeave.substituteMfa === newSickLeave.mfa) {
        newSickLeave.substituteMfa = "";
      }
    }
  },
  { immediate: true }
);

watch(
  () => newSickLeave.mfa,
  (mfa) => {
    if (newSickLeave.substituteMfa === mfa) {
      newSickLeave.substituteMfa = "";
    }
  }
);

watch(
  () => newSickLeave.startDate,
  (start) => {
    if (start && (!newSickLeave.endDate || newSickLeave.endDate < start)) {
      newSickLeave.endDate = start;
    }
  }
);

const isSickLeaveActiveToday = (entry) => {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return todayStr >= entry.startDate && todayStr <= entry.endDate;
};

const shiftDailyMonth = (dir) => {
  let m = rotationViewMonth.value + dir;
  let y = rotationViewYear.value;
  if (m < 0) {
    m = 11;
    y -= 1;
  } else if (m > 11) {
    m = 0;
    y += 1;
  }
  rotationViewMonth.value = m;
  rotationViewYear.value = y;
};

const scrollToCurrentColumn = async () => {
  await nextTick();
  const container = matrixScrollRef.value;
  if (!container) return;
  const activeCol = container.querySelector('[data-current-period="true"]');
  if (activeCol) {
    activeCol.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }
};

const focusCurrentPeriod = async () => {
  resetRotationViewToCurrent();
  await scrollToCurrentColumn();
};

watch(activeTab, (tab) => {
  if (tab === 'matrix') scrollToCurrentColumn();
});

watch(() => state.rotationFrequency, () => {
  if (activeTab.value === 'matrix') scrollToCurrentColumn();
});
</script>

<template>
  <div class="space-y-5 animate-fade-in">

    <!-- ========================================================= -->
    <!-- 1. KOMPAKTE DIENSTPLANUNG (TABS + INTERVALL-SCHALTER)     -->
    <!-- ========================================================= -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">

      <!-- Schlanke Kopfzeile: Links Tabs, Rechts Intervall (Monat/Woche/Tag) -->
      <div class="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <!-- Tabs -->
        <div class="flex flex-wrap gap-1.5 bg-slate-200/70 p-1 rounded-xl">
          <button
            type="button"
            @click="activeTab = 'matrix'"
            :class="activeTab === 'matrix' ? 'bg-white text-slate-900 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900 font-bold'"
            class="px-3.5 py-2 rounded-lg text-xs transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>🗓️</span>
            <span>
              <template v-if="state.rotationFrequency === 'monthly'">Jahres-Rotation {{ rotationViewYear }}</template>
              <template v-else-if="state.rotationFrequency === 'weekly'">Wochen-Rotation</template>
              <template v-else>Tages-Rotation</template>
            </span>
          </button>

          <button
            type="button"
            @click="activeTab = 'sperren'"
            :class="activeTab === 'sperren' ? 'bg-white text-slate-900 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900 font-bold'"
            class="px-3.5 py-2 rounded-lg text-xs transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>🚫</span> <span>Rollen-Sperren</span>
          </button>

          <button
            type="button"
            @click="activeTab = 'praesenz'"
            :class="activeTab === 'praesenz' ? 'bg-white text-slate-900 shadow-xs font-black' : 'text-slate-600 hover:text-slate-900 font-bold'"
            class="px-3.5 py-2 rounded-lg text-xs transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>🌴</span> <span>Wochen-Präsenz (Mo–Fr)</span>
          </button>
        </div>

        <!-- Intervall-Schalter (nur noch manuell) -->
        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest hidden sm:inline">Intervall:</span>
          <div class="flex gap-1 bg-white p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              @click.prevent="setRotationFrequency('monthly')"
              :class="state.rotationFrequency === 'monthly' ? 'bg-sky-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'"
              class="px-3 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer whitespace-nowrap"
            >
              Monatlich
            </button>
            <button
              type="button"
              @click.prevent="setRotationFrequency('weekly')"
              :class="state.rotationFrequency === 'weekly' ? 'bg-sky-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'"
              class="px-3 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer whitespace-nowrap"
            >
              Wöchentlich
            </button>
            <button
              type="button"
              @click.prevent="setRotationFrequency('daily')"
              :class="state.rotationFrequency === 'daily' ? 'bg-sky-600 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'"
              class="px-3 py-1.5 rounded-lg text-[11px] font-black transition cursor-pointer whitespace-nowrap"
            >
              Täglich
            </button>
          </div>
        </div>
      </div>

      <!-- TAB 1: ROTATIONS-MATRIX (INKL. FIX/ROTIEREND-SCHALTER PRO ROLLE) -->
      <div v-show="activeTab === 'matrix'" class="p-4 space-y-3">
        <!-- Zeitraum-Navigation -->
        <div class="flex flex-wrap items-center justify-between gap-2">
          <p class="text-xs font-semibold text-slate-500">
            Manuelle Zuordnung: Direkt pro Zeitraum eintragen. Links umschalten zwischen <strong>Fix</strong> (ohne Rotation) und <strong>Rotierend</strong>.
          </p>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              @click.prevent="focusCurrentPeriod"
              class="px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-black transition cursor-pointer flex items-center gap-1"
            >
              <span>📍</span> <span>Heute / Aktuell</span>
            </button>

            <div
              v-if="state.rotationFrequency === 'monthly'"
              class="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200"
            >
              <button type="button" @click.prevent="rotationViewYear--" class="w-7 h-7 rounded-lg hover:bg-white text-slate-700 font-black cursor-pointer">◀</button>
              <span class="px-2.5 text-xs font-black text-slate-800 font-mono">{{ rotationViewYear }}</span>
              <button type="button" @click.prevent="rotationViewYear++" class="w-7 h-7 rounded-lg hover:bg-white text-slate-700 font-black cursor-pointer">▶</button>
            </div>

            <div
              v-else-if="state.rotationFrequency === 'weekly'"
              class="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200"
            >
              <button type="button" @click.prevent="rotationWeekOffset -= 4" class="px-2 h-7 rounded-lg hover:bg-white text-slate-700 text-xs font-black cursor-pointer">◀ −4 KW</button>
              <span class="px-2 text-xs font-black text-slate-700">KW</span>
              <button type="button" @click.prevent="rotationWeekOffset += 4" class="px-2 h-7 rounded-lg hover:bg-white text-slate-700 text-xs font-black cursor-pointer">+4 KW ▶</button>
            </div>

            <div
              v-else
              class="flex items-center bg-slate-100 p-0.5 rounded-xl border border-slate-200"
            >
              <button type="button" @click.prevent="shiftDailyMonth(-1)" class="w-7 h-7 rounded-lg hover:bg-white text-slate-700 font-black cursor-pointer">◀</button>
              <span class="px-2.5 text-xs font-black text-slate-800 whitespace-nowrap">{{ monthFullNames[rotationViewMonth] }} {{ rotationViewYear }}</span>
              <button type="button" @click.prevent="shiftDailyMonth(1)" class="w-7 h-7 rounded-lg hover:bg-white text-slate-700 font-black cursor-pointer">▶</button>
            </div>
          </div>
        </div>

        <!-- Kompakte Tabelle -->
        <div ref="matrixScrollRef" class="overflow-x-auto rounded-xl border border-slate-200">
          <table class="w-full border-collapse text-left">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200">
                <th class="sticky left-0 z-20 bg-slate-50 px-3 py-2.5 text-[10px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-200 min-w-[200px]">
                  Dienstrolle &amp; Typ
                </th>
                <th
                  v-for="col in rotationMatrixData.columns"
                  :key="col.key"
                  :data-current-period="col.isCurrent ? 'true' : 'false'"
                  class="px-1.5 py-2 text-center border-r border-slate-100 last:border-r-0 min-w-[68px]"
                  :class="col.isCurrent
                    ? 'bg-sky-600 text-white'
                    : col.isClosed
                      ? 'bg-slate-100 text-slate-400'
                      : col.isPast
                        ? 'bg-slate-50/70 text-slate-400'
                        : 'bg-slate-50 text-slate-700'"
                >
                  <div class="text-xs font-black leading-tight">{{ col.label }}</div>
                  <div class="text-[9px] font-bold mt-0.5 leading-none" :class="col.isCurrent ? 'text-sky-100' : 'text-slate-400'">
                    {{ col.isCurrent ? 'AKTUELL' : col.subLabel }}
                  </div>
                </th>
              </tr>
            </thead>

            <tbody class="divide-y divide-slate-100">
              <tr v-for="role in rotationMatrixData.roles" :key="'row_' + role" class="hover:bg-slate-50/60 transition-colors">
                <td class="sticky left-0 z-10 bg-white px-3 py-2 border-r border-slate-200">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-black text-slate-800 truncate" :title="role">{{ role }}</span>
                    <button
                      type="button"
                      @click="toggleRoleFixed(role)"
                      :class="state.rotatableRoles[role] === false
                        ? 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                        : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'"
                      class="text-[10px] font-black px-2 py-0.5 rounded-md border transition cursor-pointer shrink-0 whitespace-nowrap"
                      :title="state.rotatableRoles[role] === false ? 'Feste Rolle (klicken für rotierend)' : 'Rotierende Rolle (klicken für fix)'"
                    >
                      {{ state.rotatableRoles[role] === false ? '🔒 Fix' : '🔄 Rotiert' }}
                    </button>
                  </div>
                </td>

                <td
                  v-for="col in rotationMatrixData.columns"
                  :key="col.key + '_' + role"
                  class="px-1 py-1.5 text-center border-r border-slate-100 last:border-r-0"
                  :class="col.isCurrent ? 'bg-sky-50/80' : col.isClosed ? 'bg-slate-100/70' : col.isPast ? 'opacity-75' : ''"
                >
                  <div v-if="col.isClosed" class="text-[10px] text-slate-400" :title="col.closedReason">🏖️</div>
                  <select
                    v-else
                    :value="col.assignments[role]"
                    @change="e => updateRotationOverride(col.key, role, e.target.value)"
                    class="w-full text-center text-xs font-black rounded-lg py-1 px-0.5 border outline-none appearance-none cursor-pointer transition"
                    :class="isAllowedRoleConflict(col.assignments[role], role)
                      ? 'bg-rose-50 text-rose-700 border-rose-300'
                      : col.isCurrent
                        ? 'bg-sky-600 text-white border-sky-700 shadow-2xs'
                        : 'bg-slate-100/80 hover:bg-slate-200/80 text-slate-700 border-slate-200'"
                  >
                    <option
                      v-for="emp in realMfas"
                      :key="emp"
                      :value="emp"
                      :disabled="isAllowedRoleConflict(emp, role)"
                      :class="isAllowedRoleConflict(emp, role) ? 'text-slate-400 line-through bg-slate-50' : 'text-slate-900 bg-white'"
                    >
                      {{ emp }}{{ isAllowedRoleConflict(emp, role) ? ' (Gesperrt)' : '' }}
                    </option>
                    <option value="Frei" class="text-slate-900 bg-white">Frei</option>
                  </select>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- TAB 2: DIENSTROLLEN-SPERREN (AUSSCHLÜSSE) -->
      <div v-show="activeTab === 'sperren'" class="p-4 space-y-2.5">
        <p class="text-xs font-semibold text-slate-500 mb-1">
          Lege fest, welche Rollen pro Mitarbeiterin freigegeben sind (abgewählte Rollen sind in der Planung gesperrt).
        </p>
        <div v-for="mfa in realMfas" :key="mfa" class="p-3 border border-slate-200 rounded-xl bg-slate-50/50 flex flex-col md:flex-row md:items-center gap-3">
          <div class="font-black text-slate-800 w-12 text-xs shrink-0">{{ mfa }}</div>
          <div class="flex flex-wrap gap-1.5">
            <label
              v-for="role in Object.keys(state.functionAssignments)"
              :key="role"
              class="flex items-center gap-1.5 px-2.5 py-1.5 border rounded-lg cursor-pointer transition-all select-none"
              :class="state.allowedRoles[mfa]?.[role] !== false ? 'border-emerald-200 bg-white hover:border-emerald-300' : 'border-slate-200 bg-slate-100 opacity-60 hover:opacity-100'"
            >
              <input
                type="checkbox"
                class="w-3.5 h-3.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500 cursor-pointer"
                :checked="state.allowedRoles[mfa]?.[role] !== false"
                @change="toggleAllowedRole(mfa, role)"
              >
              <span class="text-xs font-bold" :class="state.allowedRoles[mfa]?.[role] !== false ? 'text-slate-700' : 'text-slate-400 line-through'">
                {{ role }}
              </span>
              <span v-if="isSpringerRole(role)" class="text-[9px]">🔄</span>
            </label>
          </div>
        </div>
      </div>

      <!-- TAB 3: WOCHEN-PRÄSENZ & ARBEITSZEITEN -->
      <div v-show="activeTab === 'praesenz'" class="p-4 space-y-2.5">
        <p class="text-xs font-semibold text-slate-500 mb-1">
          Feste Anwesenheits- und freie Tage pro Wochentag (Mo–Fr) bei Teilzeit konfigurieren.
        </p>
        <div v-for="mfa in realMfas" :key="mfa" class="p-3 border border-slate-200 rounded-xl bg-slate-50/50 flex flex-col sm:flex-row sm:items-center gap-3">
          <div class="font-black text-slate-800 w-12 text-xs shrink-0">{{ mfa }}</div>
          <div class="flex flex-wrap gap-1.5">
            <button
              type="button"
              v-for="day in ['Mo', 'Di', 'Mi', 'Do', 'Fr']"
              :key="day"
              @click="toggleWeeklyPresence(mfa, day)"
              :class="state.weeklyAttendance[mfa]?.[day] !== false ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' : 'bg-amber-50 text-amber-700 border-amber-200 opacity-85 hover:bg-amber-100'"
              class="px-3 py-1.5 border rounded-lg text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <span>{{ day }}</span>
              <span>{{ state.weeklyAttendance[mfa]?.[day] !== false ? '✓' : '🌴' }}</span>
            </button>
          </div>
        </div>
      </div>

    </div>

    <!-- ========================================================= -->
    <!-- 2. SEPARATER BEREICH: KRANKMELDUNGEN (AUSNAHMEN)          -->
    <!-- ========================================================= -->
    <div class="bg-white border border-rose-200/80 rounded-2xl shadow-sm overflow-hidden relative">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-rose-500"></div>

      <div class="px-5 py-3 bg-rose-50/60 border-b border-rose-100 flex items-center justify-between gap-2 pl-6">
        <div class="flex items-center gap-2.5">
          <span class="text-lg">🤒</span>
          <span class="text-xs font-black text-rose-900 uppercase tracking-widest">Krankmeldungen (Ausnahmen)</span>
        </div>
        <span
          class="text-[11px] font-black px-2.5 py-0.5 rounded-lg border"
          :class="(state.sickLeaves || []).length > 0 ? 'bg-rose-600 text-white border-rose-700' : 'bg-white text-slate-600 border-slate-200'"
        >
          {{ (state.sickLeaves || []).length }} aktiv / geplant
        </span>
      </div>

      <div class="p-4 pl-6 space-y-3">
        <form @submit.prevent="addSickLeave" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
          <div class="lg:col-span-3">
            <label class="block text-[10px] font-black text-slate-500 uppercase mb-1">Erkrankte MFA</label>
            <select v-model="newSickLeave.mfa" class="w-full text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer">
              <option v-for="emp in realMfas" :key="'sick_opt_' + emp" :value="emp">{{ emp }} · {{ getEmployeeFullName(emp) }}</option>
            </select>
          </div>
          <div class="lg:col-span-2">
            <label class="block text-[10px] font-black text-slate-500 uppercase mb-1">Von</label>
            <input type="date" v-model="newSickLeave.startDate" required class="w-full text-xs font-mono font-bold bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 outline-none focus:ring-2 focus:ring-rose-500" />
          </div>
          <div class="lg:col-span-2">
            <label class="block text-[10px] font-black text-slate-500 uppercase mb-1">Bis</label>
            <input type="date" v-model="newSickLeave.endDate" :min="newSickLeave.startDate" required class="w-full text-xs font-mono font-bold bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 outline-none focus:ring-2 focus:ring-rose-500" />
          </div>
          <div class="lg:col-span-3">
            <label class="block text-[10px] font-black text-slate-500 uppercase mb-1">Vertretung</label>
            <select v-model="newSickLeave.substituteMfa" class="w-full text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer">
              <option value="">Offen im Team-Monitor</option>
              <option v-for="emp in realMfas.filter(m => m !== newSickLeave.mfa)" :key="'sub_opt_' + emp" :value="emp">{{ emp }} · {{ getEmployeeFullName(emp) }}</option>
            </select>
          </div>
          <div class="lg:col-span-2">
            <button type="submit" class="w-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-black py-2 px-3 rounded-xl shadow-xs transition cursor-pointer whitespace-nowrap">
              + Eintragen
            </button>
          </div>
        </form>

        <div v-if="state.sickLeaves && state.sickLeaves.length > 0" class="space-y-2 pt-2 border-t border-slate-100">
          <div
            v-for="entry in state.sickLeaves"
            :key="entry.id"
            class="p-2.5 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-2"
            :class="isSickLeaveActiveToday(entry) ? 'bg-rose-50/70 border-rose-200' : 'bg-slate-50 border-slate-200'"
          >
            <div class="flex flex-wrap items-center gap-2">
              <span
                class="text-[10px] font-black uppercase px-2 py-0.5 rounded-md border"
                :class="isSickLeaveActiveToday(entry) ? 'bg-rose-600 text-white border-rose-700' : 'bg-white text-slate-600 border-slate-200'"
              >
                {{ isSickLeaveActiveToday(entry) ? 'Aktiv' : 'Geplant' }}
              </span>
              <span class="text-xs font-black text-slate-800">{{ entry.mfa }} · {{ getEmployeeFullName(entry.mfa) }}</span>
              <span class="text-[11px] font-mono font-bold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200">
                {{ entry.startDate === entry.endDate ? formatDateDe(entry.startDate) : `${formatDateDe(entry.startDate)} – ${formatDateDe(entry.endDate)}` }}
              </span>
            </div>

            <div class="flex flex-wrap items-center gap-2 shrink-0">
              <select
                :value="entry.substituteMfa || ''"
                @change="e => updateSickLeaveSubstitute(entry.id, e.target.value)"
                class="text-xs font-bold bg-white border border-slate-300 rounded-lg px-2 py-1 text-slate-800 outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
              >
                <option value="">📡 Offen im Team-Monitor</option>
                <option v-for="emp in realMfas.filter(m => m !== entry.mfa)" :key="'edit_sub_' + entry.id + '_' + emp" :value="emp">
                  🤝 {{ emp }} ({{ getEmployeeFullName(emp) }})
                </option>
              </select>
              <button
                type="button"
                @click.prevent="deleteSickLeave(entry.id)"
                class="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-600 border border-slate-200 hover:border-rose-300 text-xs font-black transition cursor-pointer"
              >
                ✕ Beenden
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

  </div>
</template>