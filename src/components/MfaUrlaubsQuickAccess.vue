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
const showAllEntries = ref(false);
const isOpen = ref(true);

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

// Gefilterte Listen: standardmäßig aktuell & kommend (Ende >= heute)
const ownUrlaube = computed(() => {
  const list = (urlaubsData.value?.urlaube || [])
    .filter(u => u.type === 'eigen')
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  if (showAllEntries.value) return list;
  const today = todayIso();
  return list.filter(u => (u.end || u.start) >= today);
});

const fremdVertretungen = computed(() => {
  const list = (urlaubsData.value?.urlaube || [])
    .filter(u => u.type === 'fremd')
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  if (showAllEntries.value) return list;
  const today = todayIso();
  return list.filter(u => (u.end || u.start) >= today);
});

const totalVisibleCount = computed(() => ownUrlaube.value.length + fremdVertretungen.value.length);

// ==============================================================================
// FARBIGER DIREKTDRUCK (IDENTISCH ZUM URLAUBSPLANER)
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
      • In lebensbedrohlichen Notfällen: <strong>112 (Rettungsdienst)</strong><br>
      • Ärztlicher Bereitschaftsdienst: <strong>116 117</strong>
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
      Internes Dokument für das Praxisteam • Stand: ${new Date().toLocaleDateString('de-DE')}
    </div>
  `);
};

const printJahresuebersicht = () => {
  const year = String(new Date().getFullYear());
  const list = (urlaubsData.value?.urlaube || [])
    .filter(u => u.type === 'fremd' && u.start.startsWith(year))
    .sort((a, b) => new Date(a.start) - new Date(b.start));

  if (list.length === 0) {
    alert(`Für ${year} sind noch keine Vertretungsübernahmen eingetragen.`);
    return;
  }

  let rowsHtml = '';
  list.forEach(u => {
    const dateStr = formatDate(u.start) === formatDate(u.end) ? formatDate(u.start) : `${formatDate(u.start)} – ${formatDate(u.end)}`;
    const praxen = (u.vertreter || []).map(v => {
      const k = getKollege(v.kollegeId);
      if (!k) return '';
      const vDateStr = formatDate(v.start) === formatDate(v.end) ? formatDate(v.start) : `${formatDate(v.start)} – ${formatDate(v.end)}`;
      return `
        <div style="margin-bottom:6px;">
          <strong style="color:#222;">${getKollegePraxisName(k)}</strong>${k.arztname ? ` (${k.arztname})` : ''}
          ${k.hzv ? '<span style="background:#1976d2; color:#fff; font-size:0.68rem; font-weight:700; padding:1px 6px; border-radius:8px; margin-left:4px;">HZV</span>' : ''}<br>
          <span style="font-size:0.85rem; font-weight:600; color:#5c4018;">📅 ${vDateStr}</span> | <span style="font-size:0.85rem; color:#444;">📞 ${k.tel || '–'}</span>
        </div>
      `;
    }).join('') || '<span style="color:#888; font-style:italic;">Keine Praxen zugeordnet</span>';

    rowsHtml += `
      <tr>
        <td style="padding:9px 10px; font-weight:bold; color:#575757; border-bottom:1px solid #e6decb; white-space:nowrap; vertical-align:top;">${dateStr}</td>
        <td style="padding:9px 10px; border-bottom:1px solid #e6decb; vertical-align:top;">${praxen}</td>
      </tr>
    `;
  });

  printHtmlDirect(`
    ${getPrintHeaderHtml()}
    <div style="text-align:center; margin-bottom:14px;">
      <h1 style="color:#575757; margin:0 0 4px 0; font-size:1.55rem; letter-spacing:1px; text-transform:uppercase; font-weight:800;">Jahresübersicht: Wir vertreten</h1>
      <div style="font-size:1rem; color:#666;">Alle übernommenen Vertretungen im Jahr ${year}</div>
    </div>
    <table style="width:100%; border-collapse:collapse; margin-top:12px; border:1.5px solid #cfa164;">
      <thead>
        <tr style="background:#fdf6ec; border-bottom:2px solid #cfa164; text-align:left;">
          <th style="padding:9px 10px; color:#5c4018; width:28%;">Zeitblock</th>
          <th style="padding:9px 10px; color:#5c4018;">Vertretene Praxen & konkrete Tage</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
    <div style="margin-top:16px; text-align:center; font-size:0.85rem; color:#575757; border-top:2px solid #ECC793; padding-top:9px;">
      Stand: ${new Date().toLocaleDateString('de-DE')}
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
  <div class="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden print:hidden">
    <!-- KOPFZEILE -->
    <button
      type="button"
      @click="isOpen = !isOpen"
      class="w-full px-5 py-3.5 flex items-center justify-between gap-3 bg-gradient-to-r from-amber-50/80 via-white to-sky-50/50 hover:from-amber-50 transition text-left cursor-pointer border-b border-slate-100"
    >
      <div class="flex items-center gap-3 min-w-0">
        <div class="w-9 h-9 rounded-xl bg-amber-100/80 border border-amber-200 text-amber-800 flex items-center justify-center text-lg shadow-inner shrink-0">
          🏖️
        </div>
        <div class="min-w-0">
          <h3 class="text-sm font-black text-slate-800 leading-tight truncate">
            Urlaubs-Aushänge & Vertretungszettel
          </h3>
          <p class="text-[11px] font-semibold text-slate-500 truncate">
            Direktdruck für Anmeldung & Patienten (1 Klick)
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <span class="px-2 py-0.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-black">
          {{ totalVisibleCount }}
        </span>
        <span class="text-slate-400 text-xs font-bold transition-transform duration-200" :class="{ 'rotate-180': isOpen }">▼</span>
      </div>
    </button>

    <!-- INHALT -->
    <div v-show="isOpen" class="p-4 space-y-4">
      <div v-if="isLoading" class="text-center py-4 text-xs font-semibold text-slate-400">
        Lade aktuelle Aushänge...
      </div>

      <template v-else>
        <!-- STEUERZEILE -->
        <div class="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            @click="showAllEntries = !showAllEntries"
            class="text-[11px] font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg transition cursor-pointer"
          >
            {{ showAllEntries ? 'Nur aktuelle & kommende' : 'Alle Termine anzeigen' }}
          </button>

          <button
            type="button"
            @click="printJahresuebersicht"
            class="text-[11px] font-black text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-lg transition cursor-pointer"
          >
            📋 Jahresübersicht drucken
          </button>
        </div>

        <!-- 1. PATIENTENAUSHÄNGE (UNSERE PRAXIS GESCHLOSSEN) -->
        <div v-if="ownUrlaube.length > 0" class="space-y-2">
          <p class="text-[10px] font-black uppercase tracking-wider text-slate-400 pl-0.5">
            Unsere Praxisschließungen (Aushang / PDF)
          </p>
          <div
            v-for="u in ownUrlaube"
            :key="'eigen-' + u.id"
            class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-amber-300 transition"
          >
            <div class="min-w-0">
              <div class="text-xs font-black text-slate-800 whitespace-nowrap">
                {{ formatDate(u.start) === formatDate(u.end) ? formatDate(u.start) : `${formatDate(u.start)} – ${formatDate(u.end)}` }}
              </div>
              <div class="text-[11px] font-semibold text-amber-800 truncate">
                {{ u.titel || 'Praxisurlaub' }}
                <span class="text-slate-400 font-medium">
                  · {{ (u.vertreter || []).length }} Vertreter
                </span>
              </div>
            </div>
            <button
              type="button"
              @click="printPatientAushang(u)"
              class="px-3 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-black shadow-2xs transition shrink-0 cursor-pointer"
            >
              📄 Aushang / PDF
            </button>
          </div>
        </div>

        <!-- 2. MFA-ZETTEL (WIR VERTRETEN) -->
        <div v-if="fremdVertretungen.length > 0" class="space-y-2">
          <p class="text-[10px] font-black uppercase tracking-wider text-slate-400 pl-0.5">
            Wir übernehmen Vertretung (MFA-Zettel)
          </p>
          <div
            v-for="u in fremdVertretungen"
            :key="'fremd-' + u.id"
            class="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-sky-50/60 border border-sky-200/80 hover:border-sky-300 transition"
          >
            <div class="min-w-0">
              <div class="text-xs font-black text-slate-800 whitespace-nowrap">
                {{ formatDate(u.start) === formatDate(u.end) ? formatDate(u.start) : `${formatDate(u.start)} – ${formatDate(u.end)}` }}
              </div>
              <div class="text-[11px] font-semibold text-sky-800 truncate">
                {{ u.titel || 'Vertretungsübernahme' }}
                <span class="text-slate-400 font-medium">
                  · {{ (u.vertreter || []).length }} {{ (u.vertreter || []).length === 1 ? 'Praxis' : 'Praxen' }}
                </span>
              </div>
            </div>
            <button
              type="button"
              @click="printMfaZettel(u)"
              class="px-3 py-1.5 rounded-xl bg-white hover:bg-sky-50 border border-sky-300 text-sky-900 text-[11px] font-black shadow-2xs transition shrink-0 cursor-pointer"
            >
              📋 MFA-Zettel
            </button>
          </div>
        </div>

        <div
          v-if="ownUrlaube.length === 0 && fremdVertretungen.length === 0"
          class="text-center py-4 text-xs font-semibold text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200"
        >
          Aktuell keine anstehenden Aushänge oder Vertretungszettel.
        </div>
      </template>
    </div>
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