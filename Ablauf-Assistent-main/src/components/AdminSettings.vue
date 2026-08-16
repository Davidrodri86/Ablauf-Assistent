// ============================================================
// DATEI: src/components/AdminSettings.vue
// ============================================================

<script setup>
import { ref } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const {
  state,
  saveState,
  roomsConfig,
  deleteRoom,
  newFailCategory,
  updateFailCategory,
  addFailCategory,
  deleteFailCategory,
  newHoliday,
  addHoliday,
  deleteHoliday,
  archivedDaysList,
  deleteArchivedDay,
  triggerResetProgress
} = useAblaufState();

// Lokaler State für die Inline-Bearbeitung der Ausfall-Gründe
const editingCatName = ref(null);
const editingCatValue = ref("");
const editingCatRequiresText = ref(false);

const startEditCat = (cat) => {
  editingCatName.value = cat.name;
  editingCatValue.value = cat.name;
  editingCatRequiresText.value = cat.requiresText;
};

const saveEditCat = () => {
  updateFailCategory(editingCatName.value, editingCatValue.value, editingCatRequiresText.value);
  editingCatName.value = null;
};

const cancelEditCat = () => {
  editingCatName.value = null;
};
</script>

<template>
  <div class="space-y-6">

    <div>
      <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">Name der Praxis:</label>
      <div class="flex flex-col sm:flex-row gap-2">
        <input type="text" v-model="state.practiceName" @keydown.enter.prevent="saveState" class="flex-grow text-xs px-3 py-2 rounded-xl border border-grau-300 outline-none">
        <button type="button" @click.prevent="saveState" class="w-full sm:w-auto bg-grau-700 hover:bg-grau-850 text-gold-300 text-xs font-bold py-2 px-4 rounded-xl shadow shrink-0 transition">Speichern</button>
      </div>
    </div>

    <div class="pt-5 border-t border-grau-100">
      <label class="block text-[10px] font-bold text-grau-500 uppercase mb-1">🔔 Signalton bei Überstunden (Erinnerungs-Takt):</label>
      <p class="text-[11px] text-grau-500 mb-2 leading-relaxed">Lege fest, wie oft der akustische Warnton ertönen soll, wenn sich eine MFA mit einem Aufgabenblock über der geplanten Schichtzeit befindet.</p>
      <select v-model="state.overtimeBeepInterval" @change="saveState" class="w-full sm:w-80 text-xs font-bold bg-white border border-grau-300 rounded-xl px-3 py-2.5 outline-none focus:ring-2 focus:ring-red-400 cursor-pointer shadow-3xs">
        <option :value="0">🔇 Deaktiviert (Kein Signalton)</option>
        <option :value="15">⏱️ Alle 15 Sekunden</option>
        <option :value="30">⏱️ Alle 30 Sekunden (Standard)</option>
        <option :value="60">⏱️ Jede Minute (60 Sek.)</option>
        <option :value="180">⏱️ Alle 3 Minuten</option>
        <option :value="300">⏱️ Alle 5 Minuten</option>
      </select>
    </div>

    <div class="pt-5 border-t border-grau-100">
      <h2 class="text-xs font-black text-red-800 uppercase tracking-wider mb-1.5">🗑️ Historisches Archiv bereinigen</h2>
      <p class="text-[11px] text-grau-500 mb-3 leading-relaxed">Hier siehst du alle gespeicherten Tagesberichte. Lösche fehlerhafte Test-Tage aus der Vergangenheit mit einem Klick, damit diese deine Monatsstatistik nicht verfälschen.</p>
      <div v-if="archivedDaysList?.length > 0" class="space-y-2 max-h-48 overflow-y-auto pr-1 border border-grau-200 rounded-xl p-2 bg-grau-50/50">
        <div v-for="day in archivedDaysList" :key="day.dateStr" class="flex justify-between items-center p-2.5 bg-white border border-grau-200 rounded-lg shadow-3xs">
          <div class="flex items-center gap-2">
            <span class="text-xs font-mono font-black bg-grau-100 px-2 py-0.5 rounded text-grau-700">{{ day.dateStr.split('-').reverse().join('.') }}</span>
            <span class="text-xs font-bold text-grau-800">{{ day.done }} von {{ day.total }} Aufgaben (<strong :class="day.percent === 100 ? 'text-emerald-600' : (day.percent > 0 ? 'text-amber-500' : 'text-red-600')">{{ day.percent }}%</strong>)<span v-if="day.percent === 100"> 🏆</span></span>
          </div>
          <button type="button" @click.prevent="deleteArchivedDay(day.dateStr)" class="text-red-600 hover:bg-red-50 font-bold text-xs px-2.5 py-1 rounded-lg border border-red-200 transition">Löschen</button>
        </div>
      </div>
      <div v-else class="text-xs text-grau-400 italic">Das Historische Archiv ist aktuell komplett leer. 👍</div>
    </div>

    <div class="pt-5 border-t border-grau-100">
      <h2 class="text-xs font-black text-red-800 uppercase tracking-wider mb-3">🏢 Räume & Icons verwalten</h2>
      <div class="space-y-2">
        <div v-for="(cfg, name) in roomsConfig" :key="name" class="flex justify-between items-center p-2 border border-grau-200 rounded-lg bg-grau-50 shadow-3xs">
          <div class="flex items-center gap-3"><span class="text-xl">{{ cfg.emoji }}</span><span class="text-xs font-bold text-grau-800">{{ name }}</span></div>
          <button type="button" @click.prevent="deleteRoom(name)" class="text-red-500 hover:bg-red-100 p-1.5 rounded-lg text-xs font-bold transition">Löschen</button>
        </div>
      </div>
    </div>

    <div class="pt-5 border-t border-grau-100">
      <h2 class="text-xs font-black text-red-800 uppercase tracking-wider mb-1.5">🏖️ Feiertage & Schließtage verwalten</h2>
      <p class="text-[11px] text-grau-500 mb-3 leading-relaxed">Trage einzelne Tage oder ganze Urlaubszeiträume ein. An diesen Tagen (sowie automatisch an jedem Wochenende) pausiert der Assistent und erzeugt keine 0%-Fehlalarme im QM-Bericht.</p>
      
      <div v-if="state.holidays?.length > 0" class="space-y-2 mb-4 max-h-48 overflow-y-auto pr-1">
        <div v-for="h in state.holidays" :key="h.date" class="flex justify-between items-center p-2.5 border border-grau-200 rounded-lg bg-grau-50 shadow-3xs">
          <div class="flex items-center gap-2">
            <span class="text-xs font-mono font-black bg-white px-2 py-0.5 rounded border border-grau-200">{{ h.date.split('-').reverse().join('.') }}</span>
            <span class="text-xs font-bold text-grau-800">{{ h.name }}</span>
          </div>
          <button type="button" @click.prevent="deleteHoliday(h.date)" class="text-red-500 hover:bg-red-100 px-2 py-1 rounded-lg text-xs font-bold transition">Löschen</button>
        </div>
      </div>
      <div v-else class="text-xs text-grau-400 italic mb-3">Noch keine Feiertage eingetragen.</div>
      
      <div class="flex flex-col sm:flex-row gap-2 items-center bg-red-50/50 p-3 rounded-xl border border-red-200 flex-wrap">
        <div class="flex flex-col sm:flex-row gap-2 w-full sm:w-auto flex-grow">
          <div class="flex flex-col w-full sm:w-auto">
            <span class="text-[9px] font-black text-grau-500 uppercase ml-1">Von:</span>
            <input type="date" v-model="newHoliday.startDate" class="w-full sm:w-36 text-xs px-3 py-2 rounded-xl border border-grau-300 outline-none bg-white focus:ring-2 focus:ring-red-400 font-medium">
          </div>
          <div class="flex flex-col w-full sm:w-auto">
            <span class="text-[9px] font-black text-grau-500 uppercase ml-1">Bis (Optional):</span>
            <input type="date" v-model="newHoliday.endDate" class="w-full sm:w-36 text-xs px-3 py-2 rounded-xl border border-grau-300 outline-none bg-white focus:ring-2 focus:ring-red-400 font-medium">
          </div>
          <div class="flex flex-col flex-grow w-full sm:w-auto">
            <span class="text-[9px] font-black text-grau-500 uppercase ml-1">Bezeichnung:</span>
            <input type="text" v-model="newHoliday.name" @keydown.enter.prevent="addHoliday" placeholder="z.B. Sommerurlaub Praxis..." class="w-full text-xs px-3 py-2 rounded-xl border border-grau-300 outline-none bg-white focus:ring-2 focus:ring-red-400 font-medium">
          </div>
        </div>
        <button type="button" @click.prevent="addHoliday" class="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow shrink-0 transition self-end">Hinzufügen</button>
      </div>
    </div>

    <div class="pt-5 border-t border-grau-100">
      <h2 class="text-xs font-black text-red-800 uppercase tracking-wider mb-1.5">⚠️ Ausfall-Gründe (Kategorien) verwalten</h2>
      <p class="text-[11px] text-grau-500 mb-3 leading-relaxed">Lege fest, welche Gründe zur Auswahl stehen und ob bei Auswahl eine zusätzliche Beschreibung im Textfeld zwingend erforderlich ist.</p>
      
      <div class="space-y-2 mb-4">
        <div v-for="cat in state.failCategories" :key="cat.name" class="flex justify-between items-center p-2.5 border border-grau-200 rounded-lg bg-grau-50 shadow-3xs flex-wrap gap-2">
          
          <template v-if="editingCatName !== cat.name">
            <span class="text-xs font-bold text-grau-800">{{ cat.name }}</span>
            <div class="flex items-center gap-2 sm:gap-3 ml-auto">
              <label class="flex items-center gap-1.5 text-[11px] font-semibold text-grau-700 bg-white px-2.5 py-1 rounded border border-grau-200 cursor-pointer hover:bg-grau-100 transition select-none">
                <input type="checkbox" v-model="cat.requiresText" @change="saveState" class="rounded text-red-600 focus:ring-red-500 w-3.5 h-3.5 cursor-pointer">
                <span>Text pflicht</span>
              </label>
              <button type="button" @click.prevent="startEditCat(cat)" class="text-blue-600 hover:bg-blue-50 px-2 py-1 rounded-lg text-xs font-bold transition border border-transparent hover:border-blue-200">Bearbeiten</button>
              <button type="button" @click.prevent="deleteFailCategory(cat.name)" class="text-red-500 hover:bg-red-100 px-2 py-1 rounded-lg text-xs font-bold transition">Löschen</button>
            </div>
          </template>

          <template v-else>
            <div class="flex flex-col sm:flex-row gap-2 w-full items-center">
              <input type="text" v-model="editingCatValue" @keydown.enter.prevent="saveEditCat" class="flex-grow w-full text-xs px-2 py-1.5 rounded border border-grau-300 outline-none bg-white focus:ring-2 focus:ring-blue-400 font-medium">
              <label class="flex items-center gap-1.5 text-[11px] font-semibold text-grau-700 bg-white px-2.5 py-1.5 rounded border border-grau-200 cursor-pointer hover:bg-grau-100 transition select-none shrink-0">
                <input type="checkbox" v-model="editingCatRequiresText" class="rounded text-red-600 focus:ring-red-500 w-3.5 h-3.5 cursor-pointer">
                <span>Text pflicht</span>
              </label>
              <div class="flex gap-1 shrink-0 w-full sm:w-auto justify-end">
                <button type="button" @click.prevent="saveEditCat" class="bg-emerald-100 text-emerald-700 hover:bg-emerald-200 px-3 py-1.5 rounded text-xs font-bold transition">Sichern</button>
                <button type="button" @click.prevent="cancelEditCat" class="bg-grau-200 text-grau-700 hover:bg-grau-300 px-3 py-1.5 rounded text-xs font-bold transition">Abbrechen</button>
              </div>
            </div>
          </template>

        </div>
      </div>

      <div class="flex flex-col sm:flex-row gap-2 items-center bg-red-50/50 p-3 rounded-xl border border-red-200">
        <input type="text" v-model="newFailCategory.name" @keydown.enter.prevent="addFailCategory" placeholder="Neuer Grund (z.B. 💉 Labor Notfall)..." class="flex-grow w-full sm:w-auto text-xs px-3 py-2 rounded-xl border border-grau-300 outline-none bg-white focus:ring-2 focus:ring-red-400 font-medium">
        <label class="flex items-center gap-1.5 text-xs font-bold text-grau-700 bg-white px-3 py-2 rounded-xl border border-grau-300 cursor-pointer shrink-0 w-full sm:w-auto justify-center select-none">
          <input type="checkbox" v-model="newFailCategory.requiresText" class="rounded text-red-600 focus:ring-red-500 w-4 h-4 cursor-pointer">
          <span>Text pflicht</span>
        </label>
        <button type="button" @click.prevent="addFailCategory" class="w-full sm:w-auto bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-2 px-4 rounded-xl shadow shrink-0 transition">Hinzufügen</button>
      </div>
    </div>

    <div class="pt-5 border-t border-grau-100">
      <button type="button" @click.prevent="triggerResetProgress" class="w-full bg-red-600 hover:bg-red-700 text-white text-xs font-bold py-2.5 rounded-xl transition">♻️ Tagesfortschritt praxisweit zurücksetzen</button>
    </div>

  </div>
</template>