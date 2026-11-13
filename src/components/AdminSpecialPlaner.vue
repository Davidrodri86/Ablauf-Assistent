<!-- ============================================================ -->
<!-- DATEI: src/components/AdminSpecialPlaner.vue                 -->
<!-- ============================================================ -->

<script setup>
import { reactive, watch } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  realMfas,
  saveState,
  addHandoverRule,
  deleteHandoverRule,
  addExtraTaskRule,
  deleteExtraTaskRule,
  getEmployeeFullName
} = useAblaufState();

// Hilfsfunktion zur Mehrfachauswahl der übernehmenden MFAs
const toggleTakeoverMfa = (rule, emp) => {
  if (!rule.takeoverMfas) rule.takeoverMfas = [];
  if (rule.takeoverMfas.includes(emp)) {
    rule.takeoverMfas = rule.takeoverMfas.filter(m => m !== emp);
  } else {
    rule.takeoverMfas.push(emp);
  }
  saveState();
};

// =========================================================
// FORMULAR & STEUERUNG FÜR EXTRA-AUFGABEN
// =========================================================
const todayDateStr = new Date().toISOString().slice(0, 10);
const extraForm = reactive({
  title: '',
  assigneeType: 'mfa',      // 'mfa' oder 'role'
  assigneeTarget: '',       // z. B. 'MC' oder 'MFA Labor'
  timeSlot: 'Ganztägig',    // Uhrzeit oder Ganztägig
  startDate: todayDateStr,
  endDate: todayDateStr,
  days: { Mo: true, Di: true, Mi: true, Do: true, Fr: true, Sa: false, So: false },
  mode: 'daily',            // 'daily' oder 'once'
  behavior: 'hide'          // 'hide' oder 'keep'
});

const formatDays = (daysObj) => {
  if (!daysObj) return 'Mo - Fr';
  const active = Object.keys(daysObj).filter(d => daysObj[d]);
  if (active.length === 7) return 'Jeden Tag';
  if (active.length === 5 && active.every(d => ['Mo','Di','Mi','Do','Fr'].includes(d))) return 'Mo - Fr';
  if (active.length === 0) return 'Keine Tage ausgewählt';
  return active.join(', ');
};

watch([realMfas, () => state.customizableSchedules], () => {
  if (!extraForm.assigneeTarget) {
    if (extraForm.assigneeType === 'mfa' && realMfas.value.length > 0) {
      extraForm.assigneeTarget = realMfas.value[0];
    } else if (extraForm.assigneeType === 'role') {
      const roles = Object.keys(state.customizableSchedules);
      if (roles.length > 0) extraForm.assigneeTarget = roles[0];
    }
  }
}, { immediate: true });

const handleAssigneeTypeChange = () => {
  if (extraForm.assigneeType === 'mfa' && realMfas.value.length > 0) {
    extraForm.assigneeTarget = realMfas.value[0];
  } else if (extraForm.assigneeType === 'role') {
    const roles = Object.keys(state.customizableSchedules);
    if (roles.length > 0) extraForm.assigneeTarget = roles[0];
  }
};

const handleAddExtraTask = () => {
  if (!extraForm.title.trim()) return;
  addExtraTaskRule({
    title: extraForm.title,
    assigneeType: extraForm.assigneeType,
    assigneeTarget: extraForm.assigneeTarget,
    timeSlot: extraForm.timeSlot,
    startDate: extraForm.startDate,
    endDate: extraForm.endDate,
    days: { ...extraForm.days },
    mode: extraForm.mode,
    behavior: extraForm.behavior
  });
  extraForm.title = '';
};
</script>

<template>
  <div class="space-y-8 animate-fade-in">
    <!-- HEADER -->
    <div class="flex items-center gap-4 mb-2 pb-2">
      <div class="w-12 h-12 rounded-2xl bg-fuchsia-50 text-fuchsia-600 flex items-center justify-center text-2xl shadow-inner">
        ✨
      </div>
      <div class="flex-grow">
        <h3 class="text-xl font-black text-slate-800 tracking-tight">Individuelle Anpassung</h3>
        <p class="text-sm font-medium text-slate-500 mt-0.5">Erstelle planbare Extra-Aufgaben oder definiere minutengenaue Übergabe-Regeln zwischen Kolleginnen.</p>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- 1. EXTRA-AUFGABEN VERWALTEN                               -->
    <!-- ========================================================= -->
    <div class="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
      <div class="flex items-center justify-between pb-4 border-b-2 border-slate-100">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center text-lg shadow-md">📌</div>
          <div>
            <h3 class="text-base font-black text-slate-800 tracking-tight">Extra-Aufgaben verwalten</h3>
            <p class="text-xs font-semibold text-slate-500">Planbare Sonderaufgaben für bestimmte Zeiträume, Wochentage, Personen oder Dienstrollen.</p>
          </div>
        </div>
      </div>

      <!-- Formular: Neue Extra-Aufgabe anlegen -->
      <div class="p-6 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
        <h4 class="text-xs font-black text-slate-700 uppercase tracking-widest">Neue Extra-Aufgabe erstellen</h4>

        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <!-- Zuweisungs-Typ -->
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">Zuweisung an:</label>
            <select v-model="extraForm.assigneeType" @change="handleAssigneeTypeChange" class="w-full text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-fuchsia-500 shadow-sm cursor-pointer">
              <option value="mfa">Mitarbeiterin (MFA)</option>
              <option value="role">Dienstrolle</option>
            </select>
          </div>

          <!-- Empfänger / Rolle -->
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">Empfänger / Rolle:</label>
            <select v-model="extraForm.assigneeTarget" class="w-full text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-fuchsia-500 shadow-sm cursor-pointer">
              <template v-if="extraForm.assigneeType === 'mfa'">
                <option v-for="emp in realMfas" :key="emp" :value="emp">{{ emp }} ({{ getEmployeeFullName(emp) }})</option>
              </template>
              <template v-else>
                <option v-for="(sched, roleName) in state.customizableSchedules" :key="roleName" :value="roleName">{{ roleName }}</option>
              </template>
            </select>
          </div>

          <!-- Start-Datum -->
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">Start-Datum:</label>
            <input type="date" v-model="extraForm.startDate" class="w-full text-xs font-mono font-bold bg-white border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-fuchsia-500 shadow-sm" />
          </div>

          <!-- End-Datum -->
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">End-Datum:</label>
            <input type="date" v-model="extraForm.endDate" class="w-full text-xs font-mono font-bold bg-white border border-slate-300 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-fuchsia-500 shadow-sm" />
          </div>
        </div>

        <!-- Wochentags-Auswahl -->
        <div>
          <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">An welchen Wochentagen?</label>
          <div class="flex gap-1.5 bg-white border border-slate-300 rounded-xl p-1.5 shadow-sm max-w-xl">
            <button
              v-for="d in ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']"
              :key="d"
              type="button"
              @click="extraForm.days[d] = !extraForm.days[d]"
              :class="extraForm.days[d] ? 'bg-fuchsia-600 text-white font-black shadow-sm' : 'text-slate-400 font-bold hover:bg-slate-100'"
              class="flex-1 py-2 text-xs rounded-lg transition-all text-center"
            >
              {{ d }}
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
          <!-- Wiederholung -->
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">Wiederholung:</label>
            <select v-model="extraForm.mode" class="w-full text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-fuchsia-500 shadow-sm cursor-pointer">
              <option value="daily">Täglich wiederkehrend (an gewählten Wochentagen)</option>
              <option value="once">Einmalig (im gesamten Zeitraum)</option>
            </select>
          </div>

          <!-- Erledigungsverhalten -->
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">Nach Erledigung:</label>
            <select v-model="extraForm.behavior" class="w-full text-xs font-bold bg-white border border-slate-300 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-fuchsia-500 shadow-sm cursor-pointer">
              <option value="hide">Sofort ausblenden (Verschwindet)</option>
              <option value="keep">Stehen lassen (Bleibt grün abgehakt)</option>
            </select>
          </div>

          <!-- Zeitfenster -->
          <div>
            <label class="block text-[11px] font-bold text-slate-500 uppercase mb-1.5">Zeitfenster:</label>
            <input type="text" v-model="extraForm.timeSlot" placeholder="z. B. 12:30 - 13:00 oder Ganztägig" class="w-full text-xs bg-white border border-slate-300 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-fuchsia-500 shadow-sm" />
          </div>
        </div>

        <!-- Titel & Anlegen-Button -->
        <div class="flex flex-col sm:flex-row gap-3 pt-3 border-t border-slate-200">
          <input type="text" v-model="extraForm.title" placeholder="Aufgabenbeschreibung (z. B. Gerätesterilisation durchführen)..." class="flex-grow text-xs font-semibold bg-white border border-slate-300 rounded-xl px-4 py-3 outline-none focus:ring-2 focus:ring-fuchsia-500 shadow-sm" />
          <button @click="handleAddExtraTask" class="bg-fuchsia-600 hover:bg-fuchsia-700 text-white text-xs font-black px-6 py-3 rounded-xl shadow-md transition transform hover:-translate-y-0.5 shrink-0">
            + Extra-Aufgabe speichern
          </button>
        </div>
      </div>

      <!-- Liste bestehender Extra-Aufgaben -->
      <div v-if="state.extraTaskRules && state.extraTaskRules.length > 0" class="space-y-3">
        <h4 class="text-xs font-black text-slate-700 uppercase tracking-widest">Aktive Extra-Aufgaben-Regeln ({{ state.extraTaskRules.length }})</h4>

        <div class="space-y-2 max-h-80 overflow-y-auto pr-1">
          <div v-for="rule in state.extraTaskRules" :key="rule.id" class="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs transition hover:bg-slate-100">
            <div class="flex flex-col gap-1">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="font-black text-slate-800">📌 {{ rule.title }}</span>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded-md border bg-white text-slate-700">
                  {{ rule.assigneeType === 'mfa' ? '👤 MFA:' : '⚙️ Rolle:' }} {{ rule.assigneeTarget }}
                </span>
                <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-fuchsia-100 text-fuchsia-800 border border-fuchsia-200">
                  📅 An: {{ formatDays(rule.days) }}
                </span>
                <span class="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-slate-200 text-slate-800">
                  {{ rule.mode === 'once' ? 'Einmalig' : 'Täglich' }}
                </span>
              </div>
              <div class="text-[11px] text-slate-500 font-medium">
                🗓️ Zeitraum: {{ rule.startDate.split('-').reverse().join('.') }} bis {{ rule.endDate.split('-').reverse().join('.') }} | ⏰ {{ rule.timeSlot }} | Erledigung: {{ rule.behavior === 'hide' ? 'Ausblenden' : 'Stehen bleiben' }}
              </div>
            </div>

            <button @click="deleteExtraTaskRule(rule.id)" class="text-slate-400 hover:text-rose-600 p-2 transition cursor-pointer" title="Regel löschen">
              🗑️
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- 2. INTELLIGENTE ÜBERGABE-REGELN                           -->
    <!-- ========================================================= -->
    <div class="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
      <div class="flex items-center justify-between mb-6">
        <h3 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
          <span class="text-lg">🔄</span> Aufgaben-Übergabe & Statuswechsel
        </h3>
        <button @click="addHandoverRule" class="bg-fuchsia-600 hover:bg-fuchsia-700 text-white px-4 py-2 rounded-xl text-xs font-black shadow-sm transition cursor-pointer">
          + Neue Regel
        </button>
      </div>

      <p class="text-xs font-medium text-slate-500 mb-6">Lege fest, was ab einer bestimmten Uhrzeit mit dem Plan einer MFA passiert. Das System übergibt die verbleibenden Aufgaben automatisch an eine oder mehrere Kolleginnen und ändert den Status der abgebenden MFA.</p>

      <div class="space-y-6">
        <div v-for="rule in state.handoverRules" :key="rule.id" class="bg-slate-50 border border-slate-200 rounded-2xl p-5 relative overflow-hidden group">
          <div class="absolute left-0 top-0 bottom-0 w-1.5 transition-colors" :class="rule.active ? 'bg-fuchsia-400' : 'bg-slate-300'"></div>

          <div class="flex items-start justify-between mb-4 pl-3">
            <div class="flex-grow grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-6 transition-opacity" :class="!rule.active ? 'opacity-50' : ''">
              <!-- Bereich 1: Die Abgebende MFA -->
              <div class="space-y-4">
                <h4 class="text-xs font-black text-slate-700 uppercase border-b border-slate-200 pb-1">1. Wer gibt ab?</h4>
                <div>
                  <label class="text-[11px] font-bold text-slate-400 uppercase block mb-1">MFA</label>
                  <select v-model="rule.sourceMfa" @change="saveState" class="w-full text-sm font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-fuchsia-500 cursor-pointer">
                    <option v-for="emp in realMfas" :key="emp" :value="emp">{{ emp }}</option>
                  </select>
                </div>
                <div class="flex gap-2">
                  <div class="w-1/2">
                    <label class="text-[11px] font-bold text-slate-400 uppercase block mb-1">Ab Uhrzeit</label>
                    <input v-model="rule.timeStr" @change="saveState" type="time" class="w-full text-sm font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-fuchsia-500">
                  </div>
                  <div class="w-1/2">
                    <label class="text-[11px] font-bold text-slate-400 uppercase block mb-1">Neuer Status / Rolle</label>
                    <select v-model="rule.targetRoleForSource" @change="saveState" class="w-full text-sm font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-fuchsia-500 cursor-pointer">
                      <option value="Feierabend">Feierabend</option>
                      <option v-for="(sched, role) in state.customizableSchedules" :key="role" :value="role">{{ role }}</option>
                    </select>
                  </div>
                </div>
              </div>

              <!-- Bereich 2: Die Übernehmenden MFAs -->
              <div class="space-y-4 border-l-0 lg:border-l border-slate-200 lg:pl-6">
                <h4 class="text-xs font-black text-slate-700 uppercase border-b border-slate-200 pb-1">2. Wer übernimmt?</h4>
                <div>
                  <label class="text-[11px] font-bold text-slate-400 uppercase block mb-2">Aufgaben gehen an (Mehrfachauswahl möglich)</label>
                  <div class="flex flex-wrap gap-2">
                    <button
                      v-for="emp in realMfas"
                      :key="emp"
                      type="button"
                      @click.prevent="toggleTakeoverMfa(rule, emp)"
                      :class="rule.takeoverMfas?.includes(emp) ? 'bg-fuchsia-600 text-white border-fuchsia-700 shadow-sm transform scale-105' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300'"
                      class="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer"
                    >
                      {{ emp }}
                    </button>
                  </div>
                </div>
                <div>
                  <label class="text-[11px] font-bold text-slate-400 uppercase block mb-1">An welchen Tagen?</label>
                  <div class="flex gap-1 bg-white border border-slate-200 rounded-xl p-1">
                    <button
                      v-for="d in ['Mo', 'Di', 'Mi', 'Do', 'Fr']"
                      :key="d"
                      type="button"
                      @click.prevent="rule.days[d] = !rule.days[d]; saveState()"
                      :class="rule.days[d] ? 'bg-fuchsia-100 text-fuchsia-700 font-bold' : 'text-slate-400 font-medium hover:bg-slate-100'"
                      class="flex-1 py-1 text-[11px] rounded-lg transition-colors cursor-pointer"
                    >
                      {{ d }}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div class="flex flex-col items-end gap-3 shrink-0 ml-4">
              <label class="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" v-model="rule.active" @change="saveState" class="sr-only peer">
                <div class="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-fuchsia-500"></div>
              </label>
              <button @click="deleteHandoverRule(rule.id)" class="text-slate-300 hover:text-rose-500 transition-colors p-1 cursor-pointer" title="Regel löschen">🗑️</button>
            </div>
          </div>
        </div>

        <div v-if="!state.handoverRules || state.handoverRules.length === 0" class="text-center py-6 text-sm font-bold text-slate-400 border-2 border-dashed border-slate-200 rounded-2xl">
          Bisher keine Übergabe-Regeln angelegt.
        </div>
      </div>
    </div>
  </div>
</template>