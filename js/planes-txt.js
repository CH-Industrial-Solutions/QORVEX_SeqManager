/*! QORVEX · © 2026 CH Industrial Solutions · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   planes-txt.js — Planes de trabajo en TXT con ID y huella por fila (V 13.08)
   Planes_Generales.txt (UTF-8, separado por tabulador):
     A..T  las 20 columnas de siempre (AOR, JOB, LS, Cia, componentes, Status, Start Date, Pull, Estado)
     U     ID      PL-000001… fijo para cada job (al importar un plan nuevo, el job conserva su ID)
     V     Huella  código de los datos del plan (AOR, JOB, LS, Cia, Status, Start Date).
                   Las columnas que llena el cruce no cuentan: siempre se recalculan.
   Al guardar NO se compara la fecha del archivo (OneDrive la cambia al sincronizar):
   se compara la huella de cada fila contra la que había al cargar.
   Planes_Historico.txt: los jobs que salen del plan al importar uno nuevo (con su fecha de salida).
   ===================================================================== */
(function (App) {
  'use strict';
  const NAME = 'Planes_Generales.txt', HIST = 'Planes_Historico.txt';
  const HEAD20 = ['AOR', 'JOB', 'LS', 'Cia', 'Arnés', 'ID-BCM', 'Sec-BCM', 'ID-Cluster', 'Sec-Cluster', 'ID-Switch Gde', 'QY', 'Sec-Switch Gde', 'ID-Switch Ch', 'Sec-Switch Ch', 'ID-Key', 'Sec-Key', 'Status', 'Start Date', 'Pull', 'Estado'];
  const HEAD = [...HEAD20, 'ID', 'Huella', 'Cambios'];
  const PLAN_FIELDS = [
    { col: 0, label: 'AOR' },
    { col: 1, label: 'JOB' },
    { col: 2, label: 'LS' },
    { col: 3, label: 'Cia' },
    { col: 16, label: 'Status' },
    { col: 17, label: 'Start Date' },
  ];
  const PLAN_COLS = PLAN_FIELDS.map((f) => f.col); // columnas del plan (las demás las llena el cruce)
  const KEEP_COLS = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 18, 19]; // se conservan al importar un plan nuevo
  const C_START = 17;
  const clean = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ').trim();

  /** Valor de celda → texto del TXT (la fecha va como dd/mm/aaaa) */
  function str(v, c) {
    if (v == null || v === '') return '';
    if (c === C_START && typeof v === 'number') return App.fSerial(v);
    if (typeof v === 'number') return String(+v.toFixed(10));
    if (v instanceof Date) return App.fSerial(Math.round((Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()) - Date.UTC(1899, 11, 30)) / 864e5));
    return clean(v);
  }
  /** Texto del TXT → valor de celda (como lo dejaría Excel) */
  function cellOf(s, c) {
    if (s === '') return null;
    if (c === C_START) { const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return Math.round((Date.UTC(+m[3], +m[2] - 1, +m[1]) - Date.UTC(1899, 11, 30)) / 864e5); return s; }
    if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(s)) return +s;   // número sin ceros a la izquierda
    return s;
  }
  /** Huella (FNV-1a 32 bits) de las columnas del plan */
  function huella(row20) {
    const s = PLAN_COLS.map((c) => String(row20[c] ?? '').trim().toUpperCase()).join('|');
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return h.toString(16).padStart(8, '0');
  }
  const normJob = (v) => String(v ?? '').trim().toUpperCase().replace(/^0+(?=\d)/, '');
  const idNum = (id) => { const m = String(id || '').match(/^PL-(\d+)$/); return m ? +m[1] : 0; };
  const fmtId = (n) => `PL-${String(n).padStart(6, '0')}`;

  /** Compara las columnas del plan entre dos filas y devuelve 'Sin cambios' o el detalle de cambios */
  function diffPlanRow(oldRow, newRow) {
    const diffs = [];
    for (const { col, label } of PLAN_FIELDS) {
      const a = clean(oldRow && oldRow[col]);
      const b = clean(newRow && newRow[col]);
      if (a.toUpperCase() !== b.toUpperCase()) {
        diffs.push(`${label}: ${a || '—'} → ${b || '—'}`);
      }
    }
    return diffs.length ? diffs.join('; ') : 'Sin cambios';
  }

  /** Lee el texto: { rows:[[20 textos]], ids:[], hs:[], changes:[], bad:n (huella que no coincide = editado a mano) } */
  function parse(text) {
    const L = String(text || '').replace(/^﻿/, '').split(/\r?\n/); L.shift();
    const rows = [], ids = [], hs = [], changes = []; let bad = 0;
    L.forEach((l) => {
      if (!l.trim()) return;
      const v = l.split('\t'), r = HEAD20.map((_, c) => clean(v[c]));
      if (!r[1]) return;
      const h = huella(r);
      if (v[21] && v[21].trim() !== h) bad++;
      rows.push(r); ids.push(clean(v[20])); hs.push(h); changes.push(clean(v[22]));
    });
    let next = Math.max(0, ...ids.map(idNum)) + 1;
    ids.forEach((id, i) => { if (!idNum(id) || ids.indexOf(id) !== i) ids[i] = fmtId(next++); }); // sin ID o repetido → uno nuevo
    return { rows, ids, hs, changes, bad };
  }
  /** Filas (texto) → libro de Excel en memoria (mismo formato que el Planes de siempre) */
  function toWb(rows) {
    const aoa = [HEAD20, ...rows.map((r) => r.map((s, c) => cellOf(s, c)))];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    rows.forEach((r, i) => { const a = XLSX.utils.encode_cell({ r: i + 1, c: C_START }); if (ws[a] && ws[a].t === 'n') ws[a].z = 'dd/mm/yyyy'; });
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Planes');
    return wb;
  }
  /** Fila de la tabla en memoria → 20 textos (posición absoluta A..T) */
  const rowOf = (t, row) => HEAD20.map((_, c) => str(row.v[c - t.c0], c));
  /** Arma el texto del TXT */
  function build(rows, ids, changes) {
    const out = [`﻿${HEAD.join('\t')}`];
    const chList = Array.isArray(changes) ? changes : [];
    rows.forEach((r, i) => out.push([...r.map(clean), ids[i], huella(r), clean(chList[i])].join('\t')));
    return `${out.join('\r\n')}\r\n`;
  }
  const bytesOf = (text) => new TextEncoder().encode(text);

  /** Histórico: agrega los jobs que salieron del plan (nunca reescribe) */
  async function toHistory(dir, gone) {
    if (!gone.length) return 0;
    const now = App.txt.nowTxt();
    const lines = gone.map((g) => [...g.row.map(clean), g.id, now].join('\t'));
    let fh; try { fh = await dir.getFileHandle(HIST); } catch (e) { fh = await dir.getFileHandle(HIST, { create: true }); }
    const f = await fh.getFile();
    const pre = f.size ? '' : `﻿${[...HEAD20, 'ID', 'Salió del plan'].join('\t')}\r\n`;
    const w = await fh.createWritable({ keepExistingData: true });
    try { await w.seek(f.size); await w.write(`${pre}${lines.join('\r\n')}\r\n`); await w.close(); } catch (e) { try { await w.abort(); } catch (x) { /* nada */ } throw e; }
    return gone.length;
  }

  /** Plan nuevo (filas importadas) + Planes actual → filas, IDs, cambios y resumen. El job conserva su ID y lo que llenó el cruce; se actualizan los datos del plan */
  function merge(curRows, curIds, newRows) {
    const pool = new Map();
    curRows.forEach((r, i) => { const k = normJob(r[1]); if (!pool.has(k)) pool.set(k, []); pool.get(k).push(i); });
    let next = Math.max(0, ...curIds.map(idNum)) + 1;
    const rows = [], ids = [], changes = [], used = new Set(); let nuevos = 0, cambian = 0, iguales = 0;
    newRows.forEach((nr) => {
      const q = pool.get(normJob(nr[1]));
      const i = q && q.length ? q.shift() : -1;
      if (i < 0) { rows.push(nr); ids.push(fmtId(next++)); changes.push('Nuevo'); nuevos++; return; }
      used.add(i);
      const r = nr.slice(); KEEP_COLS.forEach((c) => { r[c] = curRows[i][c]; });
      const diff = diffPlanRow(curRows[i], r);
      if (diff === 'Sin cambios') iguales++; else cambian++;
      rows.push(r); ids.push(curIds[i]); changes.push(diff);
    });
    const gone = curRows.map((row, i) => ({ row, id: curIds[i] })).filter((_, i) => !used.has(i));
    return { rows, ids, changes, gone, nuevos, cambian, iguales };
  }

  App.ptxt = { NAME, HIST, HEAD, HEAD20, PLAN_COLS, PLAN_FIELDS, huella, diffPlanRow, parse, toWb, rowOf, build, bytesOf, toHistory, merge, str, cellOf, fmtId, idNum };
})(window.App);
