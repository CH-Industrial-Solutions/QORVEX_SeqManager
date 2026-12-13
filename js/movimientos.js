/*! QORVEX · © 2026 CH Industrial Solutions · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   movimientos.js — V 14.1 · Cambio de contenedor (lo captura QORVEX MOBILE)
   Lee Movimientos_<equipo>_<aaaa-mm>.txt de la carpeta Data Base y, DESPUÉS del cruce,
   cambia el contenedor de cada job movido por el contenedor nuevo y guarda el historial
   (x.moved[columna] = [{de, a, fecha, quién}]). El cálculo del cruce no cambia.
   ===================================================================== */
(function (App) {
  'use strict';
  const RE = /^Movimientos_([A-Za-z0-9-]+)_(\d{4})-(\d{2})\.txt$/i;
  const nh = (v) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const M = { recs: [], files: 0 };

  async function load(dir) {
    M.recs = []; M.files = 0;
    if (!dir) return M.recs;
    const files = [];
    for await (const [n, h] of dir.entries()) { const m = h.kind === 'file' && n.match(RE); if (m) files.push({ n, h, ym: `${m[2]}-${m[3]}` }); }
    files.sort((a, b) => a.ym.localeCompare(b.ym) || a.n.localeCompare(b.n));
    for (const f of files) {
      const L = (await (await f.h.getFile()).text()).replace(/^﻿/, '').split(/\r?\n/), head = (L.shift() || '').split('\t').map(nh);
      const at = (c, k) => String(c[head.indexOf(k)] ?? '').trim();
      L.forEach((l) => {
        if (!l.trim()) return;
        const c = l.split('\t'), [d, mo, y] = at(c, 'fecha').split('/');
        M.recs.push({ ts: Date.parse(`${y}-${mo}-${d}T${at(c, 'hora') || '00:00:00'}`) || 0, fecha: at(c, 'fecha'), hora: at(c, 'hora'),
          src: nh(at(c, 'tipo')).startsWith('secu') ? 'seq' : 'val', comp: App.normComp(at(c, 'componente')), job: App.normKey(at(c, 'job')),
          from: at(c, 'origen').toUpperCase(), to: at(c, 'destino').toUpperCase(), who: `${at(c, 'noempleado')} ${at(c, 'nombre')}`.trim(), dev: at(c, 'equipo') });
      });
      M.files++;
    }
    M.recs.sort((a, b) => a.ts - b.ts);
    return M.recs;
  }

  /** Aplica los cambios de contenedor al resultado del cruce (no toca el cálculo) */
  function apply(R) {
    if (!R || !M.recs.length) return R;
    const by = new Map();
    M.recs.forEach((m) => { const k = `${m.job}|${m.comp}|${m.src}`; if (!by.has(k)) by.set(k, []); by.get(k).push(m); });
    R.rows.forEach((x) => {
      App.motor.CALC.forEach((c) => {
        if (c.src !== 'val' && c.src !== 'seq') return;
        const L = by.get(`${x.jobKey}|${c.comp}|${c.src}`); if (!L) return;
        let cur = String(x.out[c.k] ?? '').toUpperCase(); const hist = [];
        L.forEach((m) => { if (m.from === cur) { hist.push(m); cur = m.to; } });
        if (!hist.length) return;
        x.out[c.k] = cur;
        (x.moved = x.moved || {})[c.k] = hist;
      });
    });
    return R;
  }
  const title = (h) => h.map((m) => `Antes ${m.from} → ${m.to} · ${m.fecha} ${String(m.hora).slice(0, 5)} · ${m.who}${m.dev ? ` (${m.dev})` : ''}`).join('\n');

  App.mov = { load, apply, title, get recs() { return M.recs; }, get files() { return M.files; } };
})(window.App);
