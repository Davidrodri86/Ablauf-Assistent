<!-- ============================================================ -->
<!-- DATEI: src/components/AdminSchedule.vue                      -->
<!-- ============================================================ -->

<script setup>
import { ref, watch, nextTick, onMounted } from 'vue';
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
  rotateFunctions,
  setRotationFrequency,
  setRotationMode,
  recalculateRotationFromCurrent,
  updateRotationOverride,
  clearRotationOverride,
  resetRotationViewToCurrent,
  addSickLeave,
  updateSickLeaveSubstitute,
  deleteSickLeave,
  formatDateDe,
  getEmployeeFullName,
  isSpringerRole
} = useAblaufState();

const matrixScrollRef = ref(null);

const monthFullNames = [
  "Januar", "Februar", "März", "April", "Mai", "Juni",
  "Juli", "August", "September", "Oktober", "November", "Dezember"
];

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

const handleCurrentAssignmentChange = (role) => {
  if (state.rotationMode === 'manual') {
    const currentCol = rotationMatrixData.value.columns.find(c => c.isCurrent);
    if (currentCol) {
      if (!state.rotationOverrides) state.rotationOverrides = {};
      if (!state.rotationOverrides[currentCol.key]) state.rotationOverrides[currentCol.key] = {};
      state.rotationOverrides[currentCol.key][role] = state.functionAssignments[role];
    }
  }
  saveState();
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

onMounted(() => {
  scrollToCurrentColumn();
});

watch(() => state.rotationFrequency, () => {
  scrollToCurrentColumn();
});
</script>

<template>
  <div class="space-y-8 animate-fade-in">
    <!-- HEADER -->
    <div class="flex items-center gap-4 pb-2">
      <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-100 flex items-center justify-center text-2xl shadow-inner shrink-0">
        📅
      </div>
      <div class="flex-grow">
        <h3 class="text-xl font-black text-slate-800 tracking-tight">Dienstplanung, Rotation & Jahresübersicht</h3>
        <p class="text-sm font-medium text-slate-500 mt-0.5">Steuere den Rotations-Modus, Krankmeldungen und die Jahresplanung.</p>
      </div>
    </div>

    <!-- 1. ROTATIONS-MODUS (1. INTERVALL -> 2. AUTOMATISCHE ODER MANUELLE ZUORDNUNG) -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 relative overflow-hidden">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-sky-500"></div>

      <div class="pl-2 mb-5">
        <h4 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <span>⚙️</span> Rotations-Modus
        </h4>
        <p class="text-xs font-medium text-slate-500 mt-1">
          Wähle zuerst das Intervall (Monatlich, Wöchentlich oder Täglich) und anschließend, ob die Rollen automatisch rotieren oder manuell in der Rotationsübersicht verteilt werden sollen.
        </p>
      </div>

      <!-- ZWEISTUFIGE AUSWAHL -->
      <div class="pl-2 mb-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
        <!-- SCHRITT 1: INTERVALL -->
        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
          <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest">1. Rotations-Intervall:</span>
          <div class="flex flex-wrap gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              @click.prevent="setRotationFrequency('monthly')"
              :class="state.rotationFrequency === 'monthly' ? 'bg-sky-600 text-white shadow-sm' : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'"
              class="flex-1 px-3 py-2 rounded-lg text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>🗓️</span> <span>Monatlich</span>
            </button>
            <button
              type="button"
              @click.prevent="setRotationFrequency('weekly')"
              :class="state.rotationFrequency === 'weekly' ? 'bg-sky-600 text-white shadow-sm' : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'"
              class="flex-1 px-3 py-2 rounded-lg text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>📆</span> <span>Wöchentlich</span>
            </button>
            <button
              type="button"
              @click.prevent="setRotationFrequency('daily')"
              :class="state.rotationFrequency === 'daily' ? 'bg-sky-600 text-white shadow-sm' : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'"
              class="flex-1 px-3 py-2 rounded-lg text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>☀️</span> <span>Täglich</span>
            </button>
          </div>
        </div>

        <!-- SCHRITT 2: ZUORDNUNGSART -->
        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col gap-2">
          <span class="text-[10px] font-black text-slate-400 uppercase tracking-widest">2. Zuordnung:</span>
          <div class="flex flex-wrap gap-1.5 bg-white p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              @click.prevent="setRotationMode('auto')"
              :class="state.rotationMode === 'auto' ? 'bg-emerald-600 text-white shadow-sm' : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'"
              class="flex-1 px-3 py-2 rounded-lg text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>✨</span> <span>Automatische Zuordnung</span>
            </button>
            <button
              type="button"
              @click.prevent="setRotationMode('manual')"
              :class="state.rotationMode === 'manual' ? 'bg-amber-500 text-white shadow-sm' : 'bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'"
              class="flex-1 px-3 py-2 rounded-lg text-xs font-black transition cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <span>✍️</span> <span>Manuelle Zuordnung</span>
            </button>
          </div>
        </div>
      </div>

      <!-- HINWEIS BEI MANUELLER ZUORDNUNG -->
      <div
        v-if="state.rotationMode === 'manual'"
        class="ml-2 mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center gap-2.5"
      >
        <span class="text-base">✍️</span>
        <span>Manuelle Zuordnung aktiv: Du kannst die Rollen in der Rotationsübersicht unten für jeden Zeitraum frei per Auswahlfeld verteilen.</span>
      </div>

      <div v-if="state.rotationMode === 'auto'" class="pl-2 pt-4 border-t border-slate-100">
        <span class="block text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2.5">
          Teilnehmende Rollen an der Rotation (abgewählte Rollen bleiben fest besetzt):
        </span>
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
          <label
            v-for="(sched, role) in state.customizableSchedules"
            :key="role"
            class="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 cursor-pointer hover:bg-slate-100 transition-colors"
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
    </div>

    <!-- 2. KRANKMELDUNG (VON - BIS & GEZIELTE VERTRETUNG ODER TEAM-MONITOR) -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 relative overflow-hidden">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-rose-500"></div>

      <div class="pl-2 mb-5">
        <h4 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <span>🤒</span> Krankmeldung
        </h4>
        <p class="text-xs text-slate-500 mt-1 font-medium">
          Lege einen Krankheitszeitraum fest und bestimme, ob eine bestimmte Kollegin die Aufgaben übernimmt – oder lasse das Feld frei, damit alle MFAs im Team-Monitor selbst Aufgaben übernehmen können.
        </p>
      </div>

      <!-- FORMULAR FÜR KRANKMELDUNG -->
      <form @submit.prevent="addSickLeave" class="ml-2 p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
        <div class="lg:col-span-3">
          <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Erkrankte MFA:</label>
          <select
            v-model="newSickLeave.mfa"
            class="w-full text-xs font-black bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-800 outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
          >
            <option v-for="emp in realMfas" :key="'sick_opt_' + emp" :value="emp">
              {{ emp }} · {{ getEmployeeFullName(emp) }}
            </option>
          </select>
        </div>

        <div class="lg:col-span-2">
          <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Von:</label>
          <input
            type="date"
            v-model="newSickLeave.startDate"
            required
            class="w-full text-xs font-mono font-bold bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-800 outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>

        <div class="lg:col-span-2">
          <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Bis:</label>
          <input
            type="date"
            v-model="newSickLeave.endDate"
            :min="newSickLeave.startDate"
            required
            class="w-full text-xs font-mono font-bold bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-800 outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>

        <div class="lg:col-span-3">
          <label class="block text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Aufgaben übertragen an:</label>
          <select
            v-model="newSickLeave.substituteMfa"
            class="w-full text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2.5 text-slate-800 outline-none focus:ring-2 focus:ring-rose-500 cursor-pointer"
          >
            <option value="">Keine (Team übernimmt im Monitor)</option>
            <option
              v-for="emp in realMfas.filter(m => m !== newSickLeave.mfa)"
              :key="'sub_opt_' + emp"
              :value="emp"
            >
              {{ emp }} · {{ getEmployeeFullName(emp) }}
            </option>
          </select>
        </div>

        <div class="lg:col-span-2">
          <button
            type="submit"
            class="w-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-black py-2.5 px-4 rounded-xl shadow-sm transition cursor-pointer whitespace-nowrap"
          >
            + Speichern
          </button>
        </div>
      </form>

      <!-- AKTIVE & GEPLANTE KRANKMELDUNGEN -->
      <div v-if="state.sickLeaves && state.sickLeaves.length > 0" class="ml-2 mt-4 space-y-2.5">
        <div
          v-for="entry in state.sickLeaves"
          :key="entry.id"
          class="p-3.5 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition"
          :class="isSickLeaveActiveToday(entry) ? 'bg-rose-50/70 border-rose-200' : 'bg-white border-slate-200'"
        >
          <div class="flex flex-wrap items-center gap-2.5">
            <span
              class="text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border"
              :class="isSickLeaveActiveToday(entry) ? 'bg-rose-600 text-white border-rose-700' : 'bg-slate-100 text-slate-600 border-slate-200'"
            >
              {{ isSickLeaveActiveToday(entry) ? '🤒 Aktiv' : '🗓️ Geplant' }}
            </span>

            <span class="text-sm font-black text-slate-800">
              {{ entry.mfa }} · {{ getEmployeeFullName(entry.mfa) }}
            </span>

            <span class="text-xs font-mono font-bold text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
              {{ entry.startDate === entry.endDate ? formatDateDe(entry.startDate) : `${formatDateDe(entry.startDate)} – ${formatDateDe(entry.endDate)}` }}
            </span>
          </div>

          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <div class="flex items-center gap-1.5">
              <span class="text-[11px] font-bold text-slate-500">Vertretung:</span>
              <select
                :value="entry.substituteMfa || ''"
                @change="e => updateSickLeaveSubstitute(entry.id, e.target.value)"
                class="text-xs font-bold bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 text-slate-800 outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
              >
                <option value="">📡 Offen im Team-Monitor</option>
                <option
                  v-for="emp in realMfas.filter(m => m !== entry.mfa)"
                  :key="'edit_sub_' + entry.id + '_' + emp"
                  :value="emp"
                >
                  🤝 {{ emp }} ({{ getEmployeeFullName(emp) }})
                </option>
              </select>
            </div>

            <button
              type="button"
              @click.prevent="deleteSickLeave(entry.id)"
              class="px-3 py-1.5 rounded-xl bg-white hover:bg-rose-100 text-rose-600 border border-slate-200 hover:border-rose-300 text-xs font-black transition cursor-pointer"
              title="Krankmeldung entfernen"
            >
              ✕ Beenden
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 3. AKTUELLE DIENSTROLLEN ZUWEISEN -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 relative overflow-hidden">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-amber-400"></div>

      <div class="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 mb-6 pl-2">
        <div>
          <h4 class="text-sm font-black text-slate-800 uppercase tracking-widest">Aktuelle Zuweisung</h4>
          <p class="text-xs text-slate-500 mt-1 font-medium">Aktive Rollenverteilung im aktuellen Zeitraum.</p>
        </div>

        <div v-if="state.rotationMode === 'auto'" class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            @click.prevent="rotateFunctions(false)"
            class="bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 px-3.5 py-2 rounded-xl text-xs font-black transition-colors shadow-2xs flex items-center gap-1.5 cursor-pointer"
          >
            <span>🔄</span> <span>Jetzt 1 Schritt rotieren</span>
          </button>
          <button
            type="button"
            @click.prevent="recalculateRotationFromCurrent"
            class="bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-xl text-xs font-black transition-colors shadow-sm flex items-center gap-1.5 cursor-pointer"
            title="Übernimmt die aktuelle Zuweisung als neuen Startpunkt und berechnet alle Folgeperioden neu"
          >
            <span>✨</span> <span>Ab aktuellem Stand neu berechnen</span>
          </button>
        </div>
        <span
          v-else
          class="px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-black"
        >
          ✍️ Manuelle Zuordnung aktiv
        </span>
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
              <span
                v-if="isSpringerRole(role)"
                class="text-[10px] font-black px-2 py-0.5 rounded bg-teal-100 text-teal-800 border border-teal-200 uppercase tracking-wider shrink-0"
                title="Vertritt regulär abwesende Kolleginnen"
              >
                🔄 Springer
              </span>
            </div>

            <div class="relative shrink-0">
              <select
                v-model="state.functionAssignments[role]"
                @change="handleCurrentAssignmentChange(role)"
                class="w-36 text-sm font-black bg-white border rounded-xl pl-4 pr-8 py-2 outline-none appearance-none cursor-pointer shadow-sm transition-shadow focus:ring-2 focus:ring-amber-500"
                :class="isAllowedRoleConflict(mfa, role) ? 'text-rose-700 border-rose-300' : 'text-slate-800 border-slate-200'"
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
                <option value="Frei">Frei</option>
              </select>
              <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-400">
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
                  title="Vertritt regulär abwesende Kolleginnen"
                >
                  🔄 Springer
                </span>
              </div>

              <div class="relative shrink-0">
                <select
                  v-model="state.functionAssignments[role]"
                  @change="handleCurrentAssignmentChange(role)"
                  class="w-36 text-sm font-black bg-white border rounded-xl pl-4 pr-8 py-2 outline-none appearance-none cursor-pointer shadow-sm transition-shadow focus:ring-2 focus:ring-amber-500"
                  :class="isAllowedRoleConflict(mfa, role) ? 'text-rose-700 border-rose-300' : 'text-slate-800 border-slate-200'"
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
                  <option value="Frei">Frei</option>
                </select>
                <div class="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-400">
                  <svg class="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.951l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                </div>
              </div>
            </div>
          </template>
        </div>
      </template>
    </div>

    <!-- 4. JAHRES- & PERIODEN-MATRIX (JAN–DEZ / KW / TAGE) -->
    <div class="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 relative overflow-hidden">
      <div class="absolute left-0 top-0 bottom-0 w-1.5 bg-emerald-500"></div>

      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pl-2 mb-5">
        <div>
          <h3 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <span>🔮</span>
            <span v-if="state.rotationFrequency === 'monthly'">
              Jahres-Rotation {{ rotationViewYear }} (Januar – Dezember)
            </span>
            <span v-else-if="state.rotationFrequency === 'weekly'">
              Wochen-Rotation (12-Wochen-Übersicht)
            </span>
            <span v-else>
              Tages-Rotation ({{ monthFullNames[rotationViewMonth] }} {{ rotationViewYear }})
            </span>
          </h3>
          <p class="text-xs font-medium text-slate-500 mt-1">
            <template v-if="state.rotationMode === 'manual'">
              Manuelle Zuordnung: Wähle für jeden Zeitraum direkt die gewünschte MFA pro Rolle aus.
            </template>
            <template v-else>
              Fokus auf den aktuellen Zeitraum. Klicke auf ein Kürzel, um eine manuelle Einzel-Ausnahme einzutragen.
            </template>
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            @click.prevent="focusCurrentPeriod"
            class="px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-black transition cursor-pointer flex items-center gap-1.5"
          >
            <span>📍</span> <span>Aktueller Zeitraum</span>
          </button>

          <div
            v-if="state.rotationFrequency === 'monthly'"
            class="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200"
          >
            <button
              type="button"
              @click.prevent="rotationViewYear--"
              class="w-8 h-8 rounded-lg hover:bg-white text-slate-700 font-black flex items-center justify-center cursor-pointer"
              title="Vorheriges Jahr"
            >
              ◀
            </button>
            <span class="px-3 text-xs font-black text-slate-800 font-mono">{{ rotationViewYear }}</span>
            <button
              type="button"
              @click.prevent="rotationViewYear++"
              class="w-8 h-8 rounded-lg hover:bg-white text-slate-700 font-black flex items-center justify-center cursor-pointer"
              title="Nächstes Jahr"
            >
              ▶
            </button>
          </div>

          <div
            v-else-if="state.rotationFrequency === 'weekly'"
            class="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200"
          >
            <button
              type="button"
              @click.prevent="rotationWeekOffset -= 4"
              class="px-2.5 h-8 rounded-lg hover:bg-white text-slate-700 text-xs font-black flex items-center justify-center cursor-pointer"
            >
              ◀ −4 KW
            </button>
            <span class="px-2.5 text-xs font-black text-slate-700">KW-Fokus</span>
            <button
              type="button"
              @click.prevent="rotationWeekOffset += 4"
              class="px-2.5 h-8 rounded-lg hover:bg-white text-slate-700 text-xs font-black flex items-center justify-center cursor-pointer"
            >
              +4 KW ▶
            </button>
          </div>

          <div
            v-else
            class="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200"
          >
            <button
              type="button"
              @click.prevent="shiftDailyMonth(-1)"
              class="w-8 h-8 rounded-lg hover:bg-white text-slate-700 font-black flex items-center justify-center cursor-pointer"
            >
              ◀
            </button>
            <span class="px-3 text-xs font-black text-slate-800 whitespace-nowrap">
              {{ monthFullNames[rotationViewMonth] }} {{ rotationViewYear }}
            </span>
            <button
              type="button"
              @click.prevent="shiftDailyMonth(1)"
              class="w-8 h-8 rounded-lg hover:bg-white text-slate-700 font-black flex items-center justify-center cursor-pointer"
            >
              ▶
            </button>
          </div>
        </div>
      </div>

      <div ref="matrixScrollRef" class="ml-2 overflow-x-auto rounded-2xl border border-slate-200">
        <table class="w-full border-collapse text-left">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200">
              <th class="sticky left-0 z-20 bg-slate-50 px-4 py-3 text-[11px] font-black text-slate-500 uppercase tracking-widest border-r border-slate-200 min-w-[170px]">
                Dienstrolle
              </th>
              <th
                v-for="col in rotationMatrixData.columns"
                :key="col.key"
                :data-current-period="col.isCurrent ? 'true' : 'false'"
                class="px-2 py-2.5 text-center border-r border-slate-100 last:border-r-0 min-w-[74px] transition-colors"
                :class="col.isCurrent
                  ? 'bg-sky-600 text-white'
                  : col.isClosed
                    ? 'bg-slate-100 text-slate-400'
                    : col.isPast
                      ? 'bg-slate-50/70 text-slate-400'
                      : 'bg-slate-50 text-slate-700'"
              >
                <div class="text-xs font-black tracking-wide leading-tight">{{ col.label }}</div>
                <div
                  class="text-[9px] font-bold mt-0.5 leading-none"
                  :class="col.isCurrent ? 'text-sky-100' : 'text-slate-400'"
                >
                  {{ col.isCurrent ? 'AKTUELL' : col.subLabel }}
                </div>
              </th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr
              v-for="role in rotationMatrixData.roles"
              :key="'row_' + role"
              class="hover:bg-slate-50/60 transition-colors"
            >
              <td class="sticky left-0 z-10 bg-white px-4 py-3 border-r border-slate-200">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-black text-slate-800 truncate" :title="role">{{ role }}</span>
                  <span
                    v-if="state.rotationMode === 'auto' && state.rotatableRoles[role] === false"
                    class="text-[9px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 shrink-0"
                    title="Statische Rolle ohne Rotation"
                  >
                    Fix
                  </span>
                  <span
                    v-else-if="isSpringerRole(role)"
                    class="text-[9px] font-black px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200 shrink-0"
                  >
                    🔄
                  </span>
                </div>
              </td>

              <td
                v-for="col in rotationMatrixData.columns"
                :key="col.key + '_' + role"
                class="px-1.5 py-2 text-center border-r border-slate-100 last:border-r-0"
                :class="col.isCurrent
                  ? 'bg-sky-50/80'
                  : col.isClosed
                    ? 'bg-slate-100/70'
                    : col.isPast
                      ? 'opacity-75'
                      : ''"
              >
                <div v-if="col.isClosed" class="text-[10px] font-bold text-slate-400 py-1" :title="col.closedReason">
                  🏖️
                </div>
                <div v-else class="relative inline-flex items-center justify-center w-full">
                  <select
                    :value="col.assignments[role]"
                    @change="e => updateRotationOverride(col.key, role, e.target.value)"
                    class="w-full text-center text-xs font-black rounded-lg py-1.5 px-1 border outline-none appearance-none cursor-pointer transition"
                    :class="isAllowedRoleConflict(col.assignments[role], role)
                      ? 'bg-rose-50 text-rose-700 border-rose-300'
                      : col.isCurrent
                        ? 'bg-sky-600 text-white border-sky-700 shadow-xs'
                        : (state.rotationMode === 'auto' && col.overriddenRoles[role])
                          ? 'bg-amber-50 text-amber-900 border-amber-300'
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

                  <button
                    v-if="state.rotationMode === 'auto' && col.overriddenRoles[role]"
                    type="button"
                    @click.prevent="clearRotationOverride(col.key, role)"
                    class="absolute -top-1.5 -right-1 w-4 h-4 rounded-full bg-amber-500 text-white text-[9px] font-black flex items-center justify-center shadow-xs hover:bg-rose-600 cursor-pointer"
                    title="Manuelle Ausnahme zurücksetzen"
                  >
                    ×
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="ml-2 mt-3 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-slate-500">
        <span class="flex items-center gap-1.5">
          <span class="w-3 h-3 rounded bg-sky-600 inline-block"></span> Aktueller Zeitraum
        </span>
        <span v-if="state.rotationMode === 'auto'" class="flex items-center gap-1.5">
          <span class="w-3 h-3 rounded bg-amber-100 border border-amber-400 inline-block"></span> Manuelle Einzel-Ausnahme (× zum Zurücksetzen)
        </span>
        <span class="flex items-center gap-1.5">
          <span class="w-3 h-3 rounded bg-rose-100 border border-rose-400 inline-block"></span> Rollen-Sperre verletzt
        </span>
      </div>
    </div>

    <!-- 5. DIENSTROLLEN-SPERREN (AUSSCHLÜSSE) -->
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

    <!-- 6. WOCHEN-PRÄSENZ & URLAUB -->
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