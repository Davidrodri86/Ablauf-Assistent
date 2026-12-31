<!-- ============================================================ -->
<!-- DATEI: src/components/MfaUrlaubsQuickAccess.vue              -->
<!-- Schnellzugriff für MFAs: Aushang/PDF & MFA-Zettel drucken    -->
<!-- ============================================================ -->

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import { io } from 'socket.io-client';

const API_BASE = `http://${window.location.hostname}:3000`;
let socket = null;

const urlaubsData = ref(null);
const isLoading = ref(true);

// Beide Hauptbereiche starten sauber aufklappbar
const openOwn = ref(false);
const openFremd = ref(false);

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const formatDate = (dStr) => {
  if (!dStr) return '';
  const parts = dStr.split('-');
  return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : dStr;
};

const getKollege = (id) => {
  const list = urlaubsData.value?.kollegen || [];
  return list.find(k => k.id === id) || null;
};

const getKollegePraxisName = (k) => {
  if (!k) return 'Unbekannte Praxis';
  return k.praxisname || k.name || 'Unbekannte Praxis';
};

const fetchData = async () => {
  try {
    const res = await fetch(`${API_BASE}/api/urlaubsplaner`, { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      if (json && json.data) {
        urlaubsData.value = json.data;
      }
    }
  } catch (e) {
    console.error('Urlaubsdaten konnten nicht geladen werden:', e);
  } finally {
    isLoading.value = false;
  }
};

// Nur aktuelle & ausstehende Termine (Ende >= heute)
const ownUrlaube = computed(() => {
  const today = todayIso();
  return (urlaubsData.value?.urlaube || [])
    .filter(u => u.type === 'eigen' && (u.end || u.start) >= today)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
});

const fremdVertretungen = computed(() => {
  const today = todayIso();
  return (urlaubsData.value?.urlaube || [])
    .filter(u => u.type === 'fremd' && (u.end || u.start) >= today)
    .sort((a, b) => new Date(a.start) - new Date(b.start));
});

// ==============================================================================
// FARBIGER DIREKTDRUCK (OHNE ZWISCHENVORSCHAU)
// ==============================================================================
const printHtmlDirect = (innerHtml) => {
  let root = document.getElementById('mfaDirectPrintRoot');
  if (!root) {
    root = document.createElement('div');
    root.id = 'mfaDirectPrintRoot';
    document.body.appendChild(root);
  }

  root.innerHTML = `<div class="mfa-print-sheet">${innerHtml}</div>`;

  const cleanup = () => {
    root.innerHTML = '';
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);

  setTimeout(() => {
    window.print();
  }, 60);
};

const getPrintHeaderHtml = () => {
  const p = urlaubsData.value?.myPraxis || { name: 'Praxis Rodriguez', praxisform: 'Facharzt für Allgemeinmedizin' };
  const logoHtml = p.logoData
    ? `<img src="${p.logoData}" alt="${p.name}" style="max-height:58px; max-width:170px; object-fit:contain;" />`
    : `<img src="/Rodriguez-Praxis-Logo.png" onerror="this.style.display='none'" alt="${p.name}" style="max-height:58px; max-width:170px; object-fit:contain;" />`;

  const aerzteBlock = (p.aerzte || [])
    .map(a => `<strong style="color:#333;">${a.name}</strong>${a.fach ? `<br><span style="font-size:0.82em; color:#666;">${a.fach}</span>` : ''}`)
    .join('<br>');

  return `
    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:3.5px solid #ECC793; padding-bottom:12px; margin-bottom:18px; gap:20px;">
      <div style="display:flex; align-items:center; gap:14px;">
        ${logoHtml}
        <div>
          <div style="font-size:1.35rem; font-weight:800; text-transform:uppercase; letter-spacing:1px; color:#575757;">${p.name || 'Praxis'}</div>
          <div style="font-size:0.85rem; font-weight:700; color:#cfa164; text-transform:uppercase; letter-spacing:0.8px;">${p.praxisform || ''}</div>
        </div>
      </div>
      <div style="text-align:right; font-size:0.82rem; color:#555; line-height:1.4;">
        ${aerzteBlock ? aerzteBlock + '<br>' : ''}
        ${p.strasse ? p.strasse + '<br>' : ''}
        ${p.plzOrt ? p.plzOrt + '<br>' : ''}
        ${p.telefon ? 'Tel.: ' + p.telefon + '<br>' : ''}
        ${p.email || ''}
      </div>
    </div>
  `;
};

const printPatientAushang = (u) => {
  const p = urlaubsData.value?.myPraxis || { name: 'Praxis' };
  const startFmt = formatDate(u.start);
  const endFmt = formatDate(u.end);
  const dateStr = startFmt === endFmt ? startFmt : `${startFmt} bis ${endFmt}`;
  const titelStr = u.titel ? `<div style="font-size:1.05rem; color:#cfa164; font-weight:700; margin-top:4px;">${u.titel}</div>` : '';

  const defaultText = `Sehr geehrte Patientinnen und Patienten,\nunsere Praxis bleibt im unten genannten Zeitraum wegen Urlaubs geschlossen. In dringenden medizinischen Fällen werden Sie freundlicherweise durch folgende Partnerpraxen vertreten:`;
  const introText = (urlaubsData.value?.customAushangText || defaultText).split('\n').join('<br>');
  const hzvText = urlaubsData.value?.customHzvPatientenHinweis || '✓ Patienten im Hausarztprogramm (HZV) werden hier vollwertig im HZV vertreten.';

  let boxesHtml = '';
  if (u.vertreter && u.vertreter.length > 0) {
    u.vertreter.forEach(v => {
      const k = getKollege(v.kollegeId);
      if (!k) return;
      const isFull = v.start === u.start && v.end === u.end;
      const vStart = formatDate(v.start);
      const vEnd = formatDate(v.end);
      const vDateStr = vStart === vEnd ? `nur am ${vStart}` : `${vStart} bis ${vEnd}`;
      const timeStyle = isFull
        ? 'background:#eef8f1; border:1px solid #b7e1c4; color:#1e7040;'
        : 'background:#fdf6ec; border:1px solid #ECC793; color:#7d5620;';

      boxesHtml += `
        <div style="background:#fff; border:1.5px solid #dcdcdc; border-left:6px solid #cfa164; border-radius:6px; padding:11px 14px; break-inside:avoid;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:3px;">
            <span style="font-size:1.1rem; font-weight:800; color:#222;">${getKollegePraxisName(k)}</span>
            ${k.hzv ? '<span style="background:#1976d2; color:#fff; font-size:0.7rem; font-weight:700; padding:2px 8px; border-radius:10px; white-space:nowrap;">HZV-Praxis</span>' : ''}
          </div>
          ${k.arztname ? `<div style="font-size:0.92rem; font-weight:600; color:#555; margin-bottom:4px;">${k.arztname}</div>` : ''}
          <div style="${timeStyle} font-weight:700; font-size:0.85rem; padding:4px 8px; border-radius:4px; margin:5px 0 7px 0;">
            📅 Vertretung: ${isFull ? `gesamter Zeitraum (${vDateStr})` : `${vDateStr} (Teilzeitraum)`}
          </div>
          <p style="margin:3px 0; font-size:0.92rem; color:#333;">📍 <strong>Anschrift:</strong> ${k.adresse || '–'}</p>
          <p style="margin:3px 0; font-size:1rem; font-weight:800; color:#222;">📞 <strong>Telefon:</strong> ${k.tel || '–'}</p>
          ${k.hzv ? `<div style="font-size:0.8rem; color:#145a9e; background:#eef6fc; border:1px solid #c3ddf5; border-radius:4px; padding:5px 8px; margin-top:7px;">${hzvText}</div>` : ''}
        </div>
      `;
    });
  } else {
    boxesHtml = `<div style="border:1.5px solid #dcdcdc; border-left:6px solid #cfa164; border-radius:6px; padding:12px;"><p style="font-weight:700; color:#555;">Die Vertretung wird zeitnah bekanntgegeben.</p></div>`;
  }

  const gridCols = (u.vertreter && u.vertreter.length > 1) ? '1fr 1fr' : '1fr';

  printHtmlDirect(`
    ${getPrintHeaderHtml()}
    <div style="text-align:center; margin-bottom:16px;">
      <h1 style="color:#575757; margin:0 0 4px 0; font-size:1.65rem; letter-spacing:1.2px; text-transform:uppercase; font-weight:800;">Praxis-Information</h1>
      <div style="font-size:1rem; color:#666; font-weight:600;">Urlaubsbedingte Schließung unserer Praxis</div>
      <div style="display:inline-block; background:#fdf6ec; border:2px solid #cfa164; padding:7px 22px; border-radius:6px; font-size:1.22rem; font-weight:800; color:#5c4018; margin-top:8px;">
        Geschlossen vom ${dateStr}
      </div>
      ${titelStr}
    </div>
    <div style="font-size:0.95rem; line-height:1.5; margin:10px 0 12px 0; color:#333;">${introText}</div>
    <div style="display:grid; grid-template-columns:${gridCols}; gap:12px; margin:12px 0;">${boxesHtml}</div>
    <p style="font-size:0.84rem; color:#555; margin:8px 0; text-align:center;"><em>Bitte melden Sie sich vor dem Aufsuchen einer Vertretungspraxis stets telefonisch dort an.</em></p>
    <div style="margin-top:14px; padding:9px 14px; background:#fdf4f3; border:1.5px solid #e6b8b3; border-left:5px solid #c0392b; border-radius:6px; font-size:0.84rem; color:#4a1c17; line-height:1.45;">
      <strong>Wichtige Notfallnummern außerhalb der Sprechzeiten:</strong><br>
      &bull; In lebensbedrohlichen Notfällen: <strong>112 (Rettungsdienst)</strong><br>
      &bull; Ärztlicher Bereitschaftsdienst: <strong>116 117</strong>
    </div>
    <div style="margin-top:16px; text-align:center; font-size:0.85rem; color:#575757; border-top:2px solid #ECC793; padding-top:9px;">
      Ab dem darauffolgenden Werktag sind wir wieder zu den gewohnten Sprechzeiten für Sie da.<br>
      <strong>Ihr Praxisteam der ${p.name || 'Praxis'}</strong>
    </div>
  `);
};

const printMfaZettel = (u) => {
  const startFmt = formatDate(u.start);
  const endFmt = formatDate(u.end);
  const dateStr = startFmt === endFmt ? startFmt : `${startFmt} bis ${endFmt}`;
  const hzvMfaText = urlaubsData.value?.customHzvMfaHinweis || 'Diese Praxis betreut HZV-Patienten. Bei Vertretung HZV-Vertretungsschein / Kennziffer im PVS verwenden!';

  let boxesHtml = '';
  if (u.vertreter && u.vertreter.length > 0) {
    u.vertreter.forEach(v => {
      const k = getKollege(v.kollegeId);
      if (!k) return;
      const vStart = formatDate(v.start);
      const vEnd = formatDate(v.end);
      const vDateStr = vStart === vEnd ? `nur am ${vStart}` : `${vStart} bis ${vEnd}`;

      boxesHtml += `
        <div style="background:#fff; border:1.5px solid #dcdcdc; border-left:6px solid #cfa164; border-radius:6px; padding:11px 14px; break-inside:avoid;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:3px;">
            <span style="font-size:1.1rem; font-weight:800; color:#222;">${getKollegePraxisName(k)}</span>
            ${k.hzv ? '<span style="background:#1976d2; color:#fff; font-size:0.7rem; font-weight:700; padding:2px 8px; border-radius:10px; white-space:nowrap;">HZV-Praxis</span>' : ''}
          </div>
          ${k.arztname ? `<div style="font-size:0.92rem; font-weight:600; color:#555; margin-bottom:4px;">${k.arztname}</div>` : ''}
          <div style="background:#fdf6ec; border:1px solid #ECC793; color:#7d5620; font-weight:700; font-size:0.85rem; padding:4px 8px; border-radius:4px; margin:5px 0 7px 0;">
            📅 Vertretungstage: ${vDateStr}
          </div>
          <p style="margin:3px 0; font-size:0.92rem; color:#333;">📍 <strong>Anschrift:</strong> ${k.adresse || '–'}</p>
          <p style="margin:3px 0; font-size:0.98rem; font-weight:700; color:#222;">📞 <strong>Rückfragen:</strong> ${k.tel || '–'}</p>
          ${k.hzv ? `<div style="font-size:0.8rem; color:#145a9e; background:#eef6fc; border:1px solid #c3ddf5; border-radius:4px; padding:5px 8px; margin-top:7px;"><strong>⚠️ Praxishinweis:</strong> ${hzvMfaText}</div>` : ''}
        </div>
      `;
    });
  }

  const gridCols = (u.vertreter && u.vertreter.length > 1) ? '1fr 1fr' : '1fr';

  printHtmlDirect(`
    ${getPrintHeaderHtml()}
    <div style="text-align:center; margin-bottom:16px;">
      <h1 style="color:#575757; margin:0 0 4px 0; font-size:1.6rem; letter-spacing:1.2px; text-transform:uppercase; font-weight:800;">MFA Dienstblatt: Vertretungsübernahme</h1>
      <div style="font-size:1rem; color:#666; font-weight:600;">Wir übernehmen die Praxisvertretung im Zeitblock:</div>
      <div style="display:inline-block; background:#fdf6ec; border:2px solid #cfa164; padding:7px 22px; border-radius:6px; font-size:1.22rem; font-weight:800; color:#5c4018; margin-top:8px;">
        ${dateStr}
      </div>
    </div>
    <div style="display:grid; grid-template-columns:${gridCols}; gap:12px; margin:12px 0;">${boxesHtml}</div>
    <div style="background:#fdf6ec; border:1.5px solid #ECC793; border-left:5px solid #cfa164; padding:12px 16px; border-radius:6px; margin:14px 0;">
      <h4 style="margin:0 0 6px 0; color:#5c4018; text-transform:uppercase; font-size:0.88rem;">Checkliste Anmeldung / MFA:</h4>
      <ul style="margin:0; padding-left:18px; line-height:1.6; font-size:0.92rem; color:#333;">
        <li>Patienten auf Vertretungsschein / eGK anlegen</li>
        <li><strong>Bei HZV-Patienten:</strong> Prüfen, ob HZV-Vertretungsschein / HZV-Abrechnung zutrifft</li>
        <li>Bei Bedarf Vorbefunde oder Medikationsplan in Vertretungspraxis anfragen</li>
        <li>Kennzeichnung im System als Vertretungspatient</li>
      </ul>
    </div>
    <div style="margin-top:16px; text-align:center; font-size:0.85rem; color:#575757; border-top:2px solid #ECC793; padding-top:9px;">
      Internes Dokument für das Praxisteam &bull; Stand: ${new Date().toLocaleDateString('de-DE')}
    </div>
  `);
};

onMounted(() => {
  fetchData();
  try {
    socket = io(API_BASE);
    socket.on('urlaubsplaner-update', (data) => {
      if (data) urlaubsData.value = data;
    });
  } catch (e) {}
});

onBeforeUnmount(() => {
  if (socket) socket.disconnect();
});
</script>

<template>
  <div class="space-y-4 w-full animate-fade-in print:hidden">

    <div v-if="isLoading" class="bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm font-bold text-slate-400">
      Lade aktuelle Termine &amp; Aushänge...
    </div>

    <template v-else>
      <!-- 1. AUFKLAPPBARER BEREICH: UNSERE PRAXISSCHLIESSUNGEN (AUSHANG / PDF) -->
      <div class="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-md overflow-hidden transition-all relative">
        <div class="absolute left-0 top-0 bottom-0 w-2 bg-amber-400"></div>

        <button
          type="button"
          @click.prevent="openOwn = !openOwn"
          class="w-full pl-7 pr-6 py-5 flex items-center justify-between gap-4 text-left bg-white hover:bg-amber-50/40 transition-colors cursor-pointer group"
        >
          <div class="flex items-center gap-4 min-w-0">
            <div class="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 border border-amber-200 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform shrink-0">
              📄
            </div>
            <div class="min-w-0">
              <h3 class="text-lg sm:text-xl font-black text-slate-800 tracking-tight leading-snug">
                Unsere Praxisschließungen
              </h3>
              <p class="text-xs sm:text-sm font-semibold text-amber-800 mt-0.5">
                Patientenaushang &amp; PDF-Direktdruck für anstehende Urlaubszeiten
              </p>
            </div>
          </div>

          <div class="flex items-center gap-3 shrink-0">
            <span class="px-3 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-black tracking-wide">
              {{ ownUrlaube.length }} {{ ownUrlaube.length === 1 ? 'Termin' : 'Termine' }}
            </span>
            <span class="text-slate-400 text-sm font-black transition-transform duration-300 w-6 text-center" :class="{ 'rotate-180': openOwn }">▼</span>
          </div>
        </button>

        <div v-show="openOwn" class="p-5 pl-7 border-t border-slate-100 bg-slate-50/50 space-y-2.5">
          <div
            v-if="ownUrlaube.length === 0"
            class="text-center py-6 text-sm font-semibold text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200"
          >
            Aktuell keine anstehenden Praxisschließungen.
          </div>

          <div
            v-for="u in ownUrlaube"
            :key="'eigen-' + u.id"
            class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-white border border-slate-200 hover:border-amber-400 shadow-2xs transition"
          >
            <div class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 min-w-0">
              <span class="text-base font-black text-slate-900 font-mono tracking-tight whitespace-nowrap">
                {{ formatDate(u.start) === formatDate(u.end) ? formatDate(u.start) : `${formatDate(u.start)} – ${formatDate(u.end)}` }}
              </span>
              <span class="text-sm font-bold text-amber-800 truncate">
                {{ u.titel || 'Praxisurlaub' }}
              </span>
              <span class="text-xs font-semibold text-slate-500 whitespace-nowrap">
                · {{ (u.vertreter || []).length }} Vertreter
              </span>
            </div>

            <button
              type="button"
              @click="printPatientAushang(u)"
              class="px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-500 hover:text-white border border-amber-300 text-amber-950 text-xs font-black shadow-2xs transition shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>📄</span> <span>Aushang / PDF</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 2. AUFKLAPPBARER BEREICH: WIR ÜBERNEHMEN VERTRETUNG (MFA-ZETTEL) -->
      <div class="bg-white rounded-3xl border border-slate-200 shadow-sm hover:shadow-md overflow-hidden transition-all relative">
        <div class="absolute left-0 top-0 bottom-0 w-2 bg-sky-500"></div>

        <button
          type="button"
          @click.prevent="openFremd = !openFremd"
          class="w-full pl-7 pr-6 py-5 flex items-center justify-between gap-4 text-left bg-white hover:bg-sky-50/40 transition-colors cursor-pointer group"
        >
          <div class="flex items-center gap-4 min-w-0">
            <div class="w-12 h-12 rounded-2xl bg-sky-50 text-sky-700 border border-sky-200 flex items-center justify-center text-2xl shadow-inner group-hover:scale-105 transition-transform shrink-0">
              📋
            </div>
            <div class="min-w-0">
              <h3 class="text-lg sm:text-xl font-black text-slate-800 tracking-tight leading-snug">
                Wir übernehmen Vertretung
              </h3>
              <p class="text-xs sm:text-sm font-semibold text-sky-700 mt-0.5">
                MFA-Dienstzettel &amp; Praxishinweise für anstehende Vertretungsdienste
              </p>
            </div>
          </div>

          <div class="flex items-center gap-3 shrink-0">
            <span class="px-3 py-1 rounded-xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-black tracking-wide">
              {{ fremdVertretungen.length }} {{ fremdVertretungen.length === 1 ? 'Termin' : 'Termine' }}
            </span>
            <span class="text-slate-400 text-sm font-black transition-transform duration-300 w-6 text-center" :class="{ 'rotate-180': openFremd }">▼</span>
          </div>
        </button>

        <div v-show="openFremd" class="p-5 pl-7 border-t border-slate-100 bg-slate-50/50 space-y-2.5">
          <div
            v-if="fremdVertretungen.length === 0"
            class="text-center py-6 text-sm font-semibold text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200"
          >
            Aktuell keine anstehenden Vertretungsübernahmen.
          </div>

          <div
            v-for="u in fremdVertretungen"
            :key="'fremd-' + u.id"
            class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-3.5 rounded-2xl bg-white border border-slate-200 hover:border-sky-400 shadow-2xs transition"
          >
            <div class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4 min-w-0">
              <span class="text-base font-black text-slate-900 font-mono tracking-tight whitespace-nowrap">
                {{ formatDate(u.start) === formatDate(u.end) ? formatDate(u.start) : `${formatDate(u.start)} – ${formatDate(u.end)}` }}
              </span>
              <span class="text-sm font-bold text-sky-800 truncate">
                {{ u.titel || 'Vertretungsübernahme' }}
              </span>
              <span class="text-xs font-semibold text-slate-500 whitespace-nowrap">
                · {{ (u.vertreter || []).length }} {{ (u.vertreter || []).length === 1 ? 'Praxis' : 'Praxen' }}
              </span>
            </div>

            <button
              type="button"
              @click="printMfaZettel(u)"
              class="px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-600 hover:text-white border border-sky-300 text-sky-950 text-xs font-black shadow-2xs transition shrink-0 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <span>📋</span> <span>MFA-Zettel</span>
            </button>
          </div>
        </div>
      </div>
    </template>

  </div>
</template>

<style>
#mfaDirectPrintRoot {
  display: none;
}

@media print {
  @page {
    size: A4 portrait;
    margin: 10mm 12mm;
  }

  body > *:not(#mfaDirectPrintRoot) {
    display: none !important;
  }

  #mfaDirectPrintRoot {
    display: block !important;
    width: 100% !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #ffffff !important;
    font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}
</style>