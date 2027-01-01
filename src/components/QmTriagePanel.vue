<!-- ============================================================ -->
<!-- DATEI: src/components/QmTriagePanel.vue                      -->
<!-- QM-Dokumente (Upload/Sortieren/Kategorisieren/Druck) & Triage-->
<!-- ============================================================ -->

<script setup>
import { ref, computed, reactive } from 'vue';
import { useAblaufState } from '../composables/useAblaufState';

const { state, saveState } = useAblaufState();

// Unter-Tab: 'docs' oder 'triage'
const subTab = ref('docs');

// ==============================================================================
// 1. QM-DOKUMENTE & DRUCKZENTRALE
// ==============================================================================
const DEFAULT_CATEGORIES = [
  'Formulare',
  'Patienteninfo',
  'Hygiene & QM',
  'Notfall',
  'Anmeldung',
  'Sonstiges'
];

if (!Array.isArray(state.qmDocuments)) {
  state.qmDocuments = [];
}

const searchQuery = ref('');
const selectedCategory = ref('Alle');
const sortMode = ref('manual'); // 'manual' | 'name' | 'category'
const uploadCategory = ref('Formulare');
const uploadTitle = ref('');
const fileInputRef = ref(null);
const editingDocId = ref(null);
const editingTitle = ref('');
const editingCategory = ref('Formulare');

const allCategories = computed(() => {
  const fromDocs = (state.qmDocuments || []).map(d => d.category).filter(Boolean);
  return Array.from(new Set([...DEFAULT_CATEGORIES, ...fromDocs]));
});

const filteredDocs = computed(() => {
  let list = [...(state.qmDocuments || [])];

  if (selectedCategory.value !== 'Alle') {
    list = list.filter(d => d.category === selectedCategory.value);
  }

  const q = searchQuery.value.trim().toLowerCase();
  if (q) {
    list = list.filter(
      d =>
        (d.title || '').toLowerCase().includes(q) ||
        (d.category || '').toLowerCase().includes(q) ||
        (d.fileName || '').toLowerCase().includes(q)
    );
  }

  if (sortMode.value === 'name') {
    list.sort((a, b) => (a.title || '').localeCompare(b.title || '', 'de'));
  } else if (sortMode.value === 'category') {
    list.sort((a, b) => (a.category || '').localeCompare(b.category || '', 'de') || (a.title || '').localeCompare(b.title || '', 'de'));
  } else {
    list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  return list;
});

const handleFileUpload = (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  if (file.size > 10 * 1024 * 1024) {
    alert('Die Datei ist größer als 10 MB. Bitte eine kleinere PDF- oder Bilddatei verwenden.');
    event.target.value = '';
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    const cleanName = file.name.replace(/\.[^/.]+$/, '');
    const newDoc = {
      id: 'qm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      title: uploadTitle.value.trim() || cleanName,
      category: uploadCategory.value || 'Sonstiges',
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      dataUrl: reader.result,
      order: (state.qmDocuments || []).length,
      createdAt: new Date().toLocaleDateString('de-DE')
    };
    state.qmDocuments.push(newDoc);
    saveState();

    uploadTitle.value = '';
    event.target.value = '';
  };
  reader.readAsDataURL(file);
};

const startEditDoc = (doc) => {
  editingDocId.value = doc.id;
  editingTitle.value = doc.title;
  editingCategory.value = doc.category;
};

const saveEditDoc = (doc) => {
  const idx = state.qmDocuments.findIndex(d => d.id === doc.id);
  if (idx !== -1) {
    state.qmDocuments[idx].title = editingTitle.value.trim() || doc.title;
    state.qmDocuments[idx].category = editingCategory.value || doc.category;
    saveState();
  }
  editingDocId.value = null;
};

const deleteDoc = (id) => {
  if (!confirm('Dieses QM-Dokument wirklich entfernen?')) return;
  state.qmDocuments = state.qmDocuments.filter(d => d.id !== id);
  state.qmDocuments.forEach((d, i) => { d.order = i; });
  saveState();
};

const moveDoc = (doc, direction) => {
  // Reihenfolge normalisieren
  const sorted = [...state.qmDocuments].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const idx = sorted.findIndex(d => d.id === doc.id);
  const targetIdx = idx + direction;
  if (idx === -1 || targetIdx < 0 || targetIdx >= sorted.length) return;

  const [moved] = sorted.splice(idx, 1);
  sorted.splice(targetIdx, 0, moved);
  sorted.forEach((d, i) => { d.order = i; });
  state.qmDocuments = sorted;
  sortMode.value = 'manual';
  saveState();
};

const formatFileSize = (bytes) => {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const printDoc = (doc) => {
  if (!doc?.dataUrl) return;
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) {
    alert('Bitte Pop-ups im Browser für den Ausdruck erlauben.');
    return;
  }

  if (doc.mimeType?.startsWith('image/')) {
    win.document.write(`
      <html>
        <head><title>${doc.title}</title></head>
        <body style="margin:0; display:flex; justify-content:center; align-items:flex-start;">
          <img src="${doc.dataUrl}" style="max-width:100%; height:auto;" onload="window.print();" />
        </body>
      </html>
    `);
    win.document.close();
  } else if (doc.mimeType === 'application/pdf') {
    win.document.write(`
      <html>
        <head><title>${doc.title}</title></head>
        <body style="margin:0; height:100vh;">
          <iframe src="${doc.dataUrl}" style="width:100%; height:100%; border:0;" onload="setTimeout(() => this.contentWindow?.print?.(), 400);"></iframe>
        </body>
      </html>
    `);
    win.document.close();
  } else {
    const a = document.createElement('a');
    a.href = doc.dataUrl;
    a.download = doc.fileName || doc.title;
    a.click();
    win.close();
  }
};

const openDoc = (doc) => {
  if (!doc?.dataUrl) return;
  const win = window.open('', '_blank');
  if (!win) return;
  if (doc.mimeType === 'application/pdf' || doc.mimeType?.startsWith('image/')) {
    win.document.write(`
      <html>
        <head><title>${doc.title}</title></head>
        <body style="margin:0; height:100vh; display:flex; justify-content:center; background:#f1f5f9;">
          ${doc.mimeType === 'application/pdf'
            ? `<iframe src="${doc.dataUrl}" style="width:100%; height:100%; border:0;"></iframe>`
            : `<img src="${doc.dataUrl}" style="max-width:100%; max-height:100%; object-fit:contain;" />`}
        </body>
      </html>
    `);
    win.document.close();
  } else {
    const a = document.createElement('a');
    a.href = doc.dataUrl;
    a.download = doc.fileName || doc.title;
    a.click();
    win.close();
  }
};

// ==============================================================================
// 2. TELEFON-TRIAGE FÜR HÄUFIGE BERATUNGSANLÄSSE
// ==============================================================================
const triageTopics = [
  {
    id: 'kreuzschmerz',
    icon: '🦴',
    title: 'Unkomplizierter Kreuzschmerz',
    subtitle: 'Rückenschmerzen / Lumbago',
    redFlags: [
      'Lähmungserscheinungen, Taubheitsgefühl im Bein oder Reithosen-Anästhesie',
      'Plötzliche Inkontinenz (Blase oder Darm nicht mehr kontrollierbar)',
      'Fieber, Schüttelfrost oder bekannter Tumor / Osteoporose / frisches Trauma',
      'Stärkste, durch Ruhe nicht besserbare Schmerzen oder Schmerz in der Brust'
    ],
    questions: [
      'Seit wann bestehen die Schmerzen? (akut vs. chronisch)',
      'Strahlen die Schmerzen ins Bein / Gesäß / Fuß aus?',
      'Gab es einen Auslöser (schweres Heben, Sturz, falsche Bewegung)?',
      'Wie stark sind die Schmerzen auf einer Skala von 1–10?',
      'Welche Schmerzmittel wurden bisher eingenommen und mit welchem Erfolg?'
    ],
    actionNormal: 'Termin in der Sprechstunde vereinbaren. Bei Bedarf auf Bewegung und Wärme hinweisen.',
    actionRedFlag: 'SOFORT ärztlich abklären lassen! Keine Verzögerung – bei Lähmung / Inkontinenz Notaufnahme / 112.'
  },
  {
    id: 'harnwegsinfekt',
    icon: '💧',
    title: 'Harnwegsinfekt (HWI)',
    subtitle: 'Brennen beim Wasserlassen / Blasenentzündung',
    redFlags: [
      'Fieber, Schüttelfrost oder starkes Krankheitsgefühl',
      'Flanken- oder Nierenschmerzen (Verdacht auf Nierenbeckenentzündung)',
      'Blut im Urin (sichtbare Makrohämaturie)',
      'Schwangerschaft, männlicher Patient, Dauerkatheter oder Immunsuppression'
    ],
    questions: [
      'Seit wann bestehen die Beschwerden (Brennen, häufiger Harndrang)?',
      'Ist eine Schwangerschaft bekannt oder möglich?',
      'Wurde in den letzten 4 Wochen bereits ein Antibiotikum eingenommen?',
      'Besteht Fieber oder Schmerzen im unteren Rücken / in der Flanke?',
      'Hinweis: Morgenurin / Mittelstrahlurin für Urinstix mitbringen lassen'
    ],
    actionNormal: 'Zeitnahen Termin zur Urinuntersuchung (Mittelstrahlurin mitbringen) und ärztlicher Beratung.',
    actionRedFlag: 'Dringende ärztliche Vorstellung noch HEUTE! Bei hohem Fieber / starker Übelkeit ggf. Notaufnahme.'
  },
  {
    id: 'gastroenteritis',
    icon: '🤢',
    title: 'Gastroenteritis',
    subtitle: 'Durchfall / Erbrechen / Magen-Darm',
    redFlags: [
      'Blutiger oder schleimig-schwarzer Stuhl bzw. blutiges Erbrechen',
      'Anzeichen von Austrocknung (Schwindel, Verwirrtheit, kaum Urin, trockene Zunge)',
      'Hohes Fieber (> 39 °C) oder sehr starke, zunehmende Bauchschmerzen',
      'Säuglinge, Kleinkinder, Hochbetagte oder Schwangere mit anhaltendem Erbrechen'
    ],
    questions: [
      'Seit wann bestehen Durchfall und/oder Erbrechen? Wie häufig pro Tag?',
      'Kann Flüssigkeit aktuell bei sich behalten werden?',
      'Haben andere im Haushalt / Umfeld ähnliche Beschwerden?',
      'Gab es kürzlich Auslandsreisen oder verdächtige Speisen?',
      'Wichtige Medikamente (z. B. Diabetes-Medikamente, Blutverdünner, Pille)?'
    ],
    actionNormal: 'Schutz vor Ansteckung beachten (ggf. Infektsprechstunde), viel trinken / Elektrolyte, Termin nach Bedarf.',
    actionRedFlag: 'SOFORTIGE ärztliche Abklärung erforderlich! Bei Kreislaufkollaps / schwerer Dehydratation 112.'
  },
  {
    id: 'atemwegsinfekt',
    icon: '🤧',
    title: 'Infekt der Atemwege',
    subtitle: 'Husten / Schnupfen / Halsschmerzen / Erkältung',
    redFlags: [
      'Atemnot, Luftnot schon in Ruhe oder pfeifende Atmung / Zyanose',
      'Brustschmerzen beim Atmen oder Husten (Bluthusten)',
      'Hohes Fieber (> 39 °C) oder starke Nackensteifigkeit / Verwirrtheit',
      'Deutliche Verschlechterung nach anfänglicher Besserung (Zweitinfektion)'
    ],
    questions: [
      'Welche Symptome stehen im Vordergrund (Husten, Hals, Nase, Gliederschmerzen)?',
      'Seit wann bestehen die Beschwerden? Wurde Fieber gemessen?',
      'Besteht Auswurf (Farbe?) oder Luftnot bei Belastung?',
      'Wurde ein Selbsttest (COVID/Influenza) durchgeführt?',
      'Vorerkrankungen (Asthma, COPD, Herzschwäche, Immunsuppression)?'
    ],
    actionNormal: 'Infektsprechstunde / Telefonsprechstunde anbieten. Maske tragen lassen, auf Abstand achten.',
    actionRedFlag: 'Dringende ärztliche Vorstellung / sofort Arzt hinzuziehen! Bei akuter Atemnot 112.'
  }
];

const selectedTopicId = ref(triageTopics[0].id);
const checkedFlags = reactive({});
const checkedQuestions = reactive({});
const copySuccess = ref(false);

const activeTopic = computed(() => triageTopics.find(t => t.id === selectedTopicId.value) || triageTopics[0]);

const hasRedFlag = computed(() => {
  const flags = activeTopic.value.redFlags;
  return flags.some((_, idx) => checkedFlags[`${activeTopic.value.id}_${idx}`]);
});

const resetCurrentTriage = () => {
  const prefix = activeTopic.value.id + '_';
  Object.keys(checkedFlags).forEach(k => { if (k.startsWith(prefix)) delete checkedFlags[k]; });
  Object.keys(checkedQuestions).forEach(k => { if (k.startsWith(prefix)) delete checkedQuestions[k]; });
};

const copyTriageSummary = async () => {
  const t = activeTopic.value;
  const activeFlags = t.redFlags.filter((_, idx) => checkedFlags[`${t.id}_${idx}`]);
  const doneQuestions = t.questions.filter((_, idx) => checkedQuestions[`${t.id}_${idx}`]);

  const lines = [
    `TELEFON-TRIAGE: ${t.title} (${new Date().toLocaleDateString('de-DE')} ${new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr)`,
    activeFlags.length > 0
      ? `⚠️ RED FLAGS BEJAHT:\n- ${activeFlags.join('\n- ')}`
      : `✅ Keine Red Flags angegeben.`,
    doneQuestions.length > 0
      ? `Abgefragte Punkte (${doneQuestions.length}/${t.questions.length}):\n- ${doneQuestions.join('\n- ')}`
      : `Noch keine Abfragepunkte markiert.`
  ];

  try {
    await navigator.clipboard.writeText(lines.join('\n\n'));
    copySuccess.value = true;
    setTimeout(() => { copySuccess.value = false; }, 2200);
  } catch (e) {
    alert('Kopieren nicht möglich. Bitte manuell markieren.');
  }
};
</script>

<template>
  <div class="space-y-5 w-full max-w-7xl mx-auto animate-fade-in pb-16">

    <!-- OBERER UMSCHALTER: QM-DOKUMENTE | TELEFON-TRIAGE -->
    <div class="bg-white border border-slate-200 rounded-2xl p-2 shadow-xs flex flex-col sm:flex-row gap-2">
      <button
        type="button"
        @click="subTab = 'docs'"
        :class="subTab === 'docs' ? 'bg-sky-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'"
        class="flex-1 py-2.5 px-4 rounded-xl text-sm font-black transition flex items-center justify-center gap-2 cursor-pointer"
      >
        <span>📁</span> <span>QM-Dokumente &amp; Druckzentrale</span>
        <span
          class="text-[11px] px-2 py-0.5 rounded-lg"
          :class="subTab === 'docs' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'"
        >
          {{ (state.qmDocuments || []).length }}
        </span>
      </button>

      <button
        type="button"
        @click="subTab = 'triage'"
        :class="subTab === 'triage' ? 'bg-rose-600 text-white shadow-sm' : 'text-slate-600 hover:bg-rose-50 hover:text-rose-900'"
        class="flex-1 py-2.5 px-4 rounded-xl text-sm font-black transition flex items-center justify-center gap-2 cursor-pointer"
      >
        <span>☎️</span> <span>Telefon-Triage (Beratungsanlässe)</span>
      </button>
    </div>

    <!-- ========================================================= -->
    <!-- BEREICH 1: QM-DOKUMENTE & DRUCKZENTRALE                   -->
    <!-- ========================================================= -->
    <div v-if="subTab === 'docs'" class="space-y-5 animate-fade-in">

      <!-- UPLOAD-LEISTE -->
      <div class="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm relative overflow-hidden">
        <div class="absolute left-0 top-0 bottom-0 w-2 bg-sky-500"></div>
        <div class="pl-3 space-y-3">
          <h3 class="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
            <span>➕</span> <span>Neues QM-Dokument hinterlegen</span>
          </h3>

          <div class="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div class="md:col-span-5">
              <label class="block text-[10px] font-black text-slate-400 uppercase mb-1">Anzeigename (optional)</label>
              <input
                v-model="uploadTitle"
                type="text"
                placeholder="z. B. Anamnesebogen Hausarzt, Notfallplan..."
                class="w-full text-sm bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div class="md:col-span-4">
              <label class="block text-[10px] font-black text-slate-400 uppercase mb-1">Kategorie</label>
              <select
                v-model="uploadCategory"
                class="w-full text-sm font-bold bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
              >
                <option v-for="cat in allCategories" :key="cat" :value="cat">{{ cat }}</option>
              </select>
            </div>

            <div class="md:col-span-3">
              <input
                ref="fileInputRef"
                type="file"
                accept=".pdf,image/*,.doc,.docx,.txt"
                class="hidden"
                @change="handleFileUpload"
              />
              <button
                type="button"
                @click="fileInputRef?.click()"
                class="w-full bg-sky-600 hover:bg-sky-700 text-white py-2.5 px-4 rounded-xl text-sm font-black shadow-sm transition cursor-pointer flex items-center justify-center gap-2"
              >
                <span>📤</span> <span>Datei hochladen</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- FILTER & SORTIERUNG -->
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div class="flex flex-wrap gap-1.5">
          <button
            type="button"
            @click="selectedCategory = 'Alle'"
            :class="selectedCategory === 'Alle' ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'"
            class="px-3 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer"
          >
            Alle
          </button>
          <button
            v-for="cat in allCategories"
            :key="'filter_' + cat"
            type="button"
            @click="selectedCategory = cat"
            :class="selectedCategory === cat ? 'bg-sky-600 text-white border-sky-600' : 'bg-white text-slate-600 border-slate-200 hover:bg-sky-50 hover:text-sky-800'"
            class="px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer"
          >
            {{ cat }}
          </button>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="Dokument suchen..."
            class="text-xs font-semibold bg-white border border-slate-200 rounded-xl px-3.5 py-2 outline-none focus:ring-2 focus:ring-sky-500 w-48"
          />
          <select
            v-model="sortMode"
            class="text-xs font-bold bg-white border border-slate-200 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
          >
            <option value="manual">Eigene Reihenfolge</option>
            <option value="name">Name (A–Z)</option>
            <option value="category">Kategorie</option>
          </select>
        </div>
      </div>

      <!-- DOKUMENTENLISTE -->
      <div v-if="filteredDocs.length === 0" class="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-10 text-center space-y-2">
        <span class="text-4xl block">📄</span>
        <p class="text-base font-black text-slate-700">Noch keine Dokumente in dieser Ansicht</p>
        <p class="text-xs font-medium text-slate-400">Lade oben PDFs, Bilder oder Formulare hoch, um sie hier mit 1 Klick griffbereit zum Ausdrucken zu haben.</p>
      </div>

      <div v-else class="space-y-2.5">
        <div
          v-for="doc in filteredDocs"
          :key="doc.id"
          class="bg-white border border-slate-200 hover:border-sky-300 rounded-2xl p-4 shadow-2xs flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition"
        >
          <!-- Links: Sortieren + Name/Kategorie -->
          <div class="flex items-center gap-3 min-w-0 flex-1">
            <div class="flex flex-col gap-0.5 shrink-0">
              <button
                type="button"
                @click="moveDoc(doc, -1)"
                class="w-6 h-5 rounded bg-slate-100 hover:bg-sky-100 text-slate-500 hover:text-sky-700 text-[10px] font-black flex items-center justify-center cursor-pointer"
                title="Nach oben"
              >▲</button>
              <button
                type="button"
                @click="moveDoc(doc, 1)"
                class="w-6 h-5 rounded bg-slate-100 hover:bg-sky-100 text-slate-500 hover:text-sky-700 text-[10px] font-black flex items-center justify-center cursor-pointer"
                title="Nach unten"
              >▼</button>
            </div>

            <div class="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center text-xl shrink-0">
              {{ doc.mimeType?.startsWith('image/') ? '🖼️' : doc.mimeType === 'application/pdf' ? '📕' : '📄' }}
            </div>

            <div v-if="editingDocId === doc.id" class="flex flex-wrap items-center gap-2 flex-1">
              <input
                v-model="editingTitle"
                @keyup.enter="saveEditDoc(doc)"
                type="text"
                class="flex-1 min-w-[160px] text-sm font-bold bg-slate-50 border-2 border-sky-400 rounded-xl px-3 py-1.5 outline-none"
              />
              <select
                v-model="editingCategory"
                class="text-xs font-bold bg-slate-50 border-2 border-sky-400 rounded-xl px-3 py-1.5 outline-none cursor-pointer"
              >
                <option v-for="cat in allCategories" :key="cat" :value="cat">{{ cat }}</option>
              </select>
              <button
                type="button"
                @click="saveEditDoc(doc)"
                class="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer"
              >Speichern</button>
              <button
                type="button"
                @click="editingDocId = null"
                class="bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
              >Abbrechen</button>
            </div>

            <div v-else class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="text-sm sm:text-base font-black text-slate-800 truncate">{{ doc.title }}</span>
                <span class="text-[10px] font-black px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200">
                  {{ doc.category }}
                </span>
              </div>
              <div class="text-[11px] font-medium text-slate-400 mt-0.5 truncate">
                {{ doc.fileName }} · {{ formatFileSize(doc.size) }} · hinterlegt am {{ doc.createdAt }}
              </div>
            </div>
          </div>

          <!-- Rechts: Aktionen -->
          <div class="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              @click="printDoc(doc)"
              class="bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-xl text-xs font-black shadow-xs transition flex items-center gap-1.5 cursor-pointer"
            >
              <span>🖨️</span> <span>Drucken</span>
            </button>
            <button
              type="button"
              @click="openDoc(doc)"
              class="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
              title="Ansehen / Herunterladen"
            >
              👁️
            </button>
            <button
              type="button"
              @click="startEditDoc(doc)"
              class="bg-white hover:bg-amber-50 text-amber-700 border border-slate-200 hover:border-amber-300 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
              title="Umbenennen / Kategorie ändern"
            >
              ✏️
            </button>
            <button
              type="button"
              @click="deleteDoc(doc.id)"
              class="bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 hover:border-rose-300 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer"
              title="Löschen"
            >
              🗑️
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ========================================================= -->
    <!-- BEREICH 2: TELEFON-TRIAGE (BERATUNGSANLÄSSE)              -->
    <!-- ========================================================= -->
    <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start animate-fade-in">

      <!-- Linke Spalte: Auswahl der Beratungsanlässe -->
      <div class="lg:col-span-4 space-y-2.5">
        <div class="text-[11px] font-black text-slate-400 uppercase tracking-widest pl-1 mb-1">
          Beratungsanlass wählen
        </div>

        <button
          v-for="topic in triageTopics"
          :key="topic.id"
          type="button"
          @click="selectedTopicId = topic.id"
          class="w-full text-left p-4 rounded-2xl border-2 transition-all flex items-center gap-3.5 cursor-pointer"
          :class="selectedTopicId === topic.id
            ? 'bg-slate-900 text-white border-slate-900 shadow-md'
            : 'bg-white text-slate-800 border-slate-200 hover:border-sky-300 hover:bg-sky-50/40'"
        >
          <span class="text-2xl shrink-0">{{ topic.icon }}</span>
          <div class="min-w-0">
            <div class="text-sm font-black leading-snug">{{ topic.title }}</div>
            <div class="text-xs mt-0.5 truncate" :class="selectedTopicId === topic.id ? 'text-slate-300' : 'text-slate-500'">
              {{ topic.subtitle }}
            </div>
          </div>
        </button>
      </div>

      <!-- Rechte Spalte: Strukturierte Abfrage -->
      <div class="lg:col-span-8 bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
        <div class="p-5 sm:p-6 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <span class="text-3xl">{{ activeTopic.icon }}</span>
            <div>
              <h3 class="text-lg sm:text-xl font-black text-slate-800 tracking-tight">{{ activeTopic.title }}</h3>
              <p class="text-xs font-semibold text-slate-500">{{ activeTopic.subtitle }} · Telefon-Checkliste</p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="resetCurrentTriage"
              class="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 text-xs font-bold cursor-pointer"
            >
              ↺ Zurücksetzen
            </button>
            <button
              type="button"
              @click="copyTriageSummary"
              class="px-4 py-2 rounded-xl text-xs font-black shadow-xs transition cursor-pointer"
              :class="copySuccess ? 'bg-emerald-600 text-white' : 'bg-sky-600 hover:bg-sky-700 text-white'"
            >
              {{ copySuccess ? '✓ Kopiert!' : '📋 Kurznotiz kopieren' }}
            </button>
          </div>
        </div>

        <div class="p-5 sm:p-6 space-y-6">
          <!-- HANDLUNGSEMPFEHLUNG (LEUCHTET ROT BEI RED FLAG) -->
          <div
            class="p-4 rounded-2xl border-2 text-sm font-bold flex items-start gap-3 transition-all"
            :class="hasRedFlag
              ? 'bg-rose-50 border-rose-500 text-rose-900 shadow-sm'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'"
          >
            <span class="text-xl shrink-0">{{ hasRedFlag ? '🚨' : '✅' }}</span>
            <div>
              <div class="text-xs uppercase tracking-widest font-black mb-0.5">
                {{ hasRedFlag ? 'Achtung – Red Flag bejaht!' : 'Einschätzung ohne Red Flags' }}
              </div>
              <div>{{ hasRedFlag ? activeTopic.actionRedFlag : activeTopic.actionNormal }}</div>
            </div>
          </div>

          <!-- 1. RED FLAGS -->
          <div class="space-y-2.5">
            <h4 class="text-xs font-black uppercase tracking-widest text-rose-700 flex items-center gap-1.5">
              <span>⚠️</span> <span>1. Warnzeichen (Red Flags) ausschließen</span>
            </h4>
            <div class="space-y-2">
              <label
                v-for="(flag, idx) in activeTopic.redFlags"
                :key="'flag_' + idx"
                class="flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition select-none"
                :class="checkedFlags[`${activeTopic.id}_${idx}`]
                  ? 'bg-rose-50 border-rose-400 text-rose-950 font-black'
                  : 'bg-white border-slate-200 hover:border-rose-200 text-slate-700 font-semibold'"
              >
                <input
                  type="checkbox"
                  v-model="checkedFlags[`${activeTopic.id}_${idx}`]"
                  class="w-4 h-4 mt-0.5 text-rose-600 rounded border-slate-300 focus:ring-rose-500 cursor-pointer shrink-0"
                />
                <span class="text-sm leading-snug">{{ flag }}</span>
              </label>
            </div>
          </div>

          <!-- 2. STRUKTURIERTE FRAGEN -->
          <div class="space-y-2.5 pt-2 border-t border-slate-100">
            <h4 class="text-xs font-black uppercase tracking-widest text-sky-700 flex items-center gap-1.5">
              <span>💬</span> <span>2. Strukturierte Abfrage am Telefon</span>
            </h4>
            <div class="space-y-2">
              <label
                v-for="(q, idx) in activeTopic.questions"
                :key="'q_' + idx"
                class="flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition select-none"
                :class="checkedQuestions[`${activeTopic.id}_${idx}`]
                  ? 'bg-sky-50 border-sky-300 text-sky-900'
                  : 'bg-slate-50/70 border-slate-200 hover:border-sky-200 text-slate-800'"
              >
                <input
                  type="checkbox"
                  v-model="checkedQuestions[`${activeTopic.id}_${idx}`]"
                  class="w-4 h-4 mt-0.5 text-sky-600 rounded border-slate-300 focus:ring-sky-500 cursor-pointer shrink-0"
                />
                <span
                  class="text-sm font-semibold leading-snug"
                  :class="{ 'line-through opacity-75': checkedQuestions[`${activeTopic.id}_${idx}`] }"
                >
                  {{ q }}
                </span>
              </label>
            </div>
          </div>
        </div>
      </div>

    </div>

  </div>
</template>