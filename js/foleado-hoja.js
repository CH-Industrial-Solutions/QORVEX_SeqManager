/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   foleado-hoja.js — Hoja de MATERIAL URGENTE A OPERACIÓN (MISMO archivo en QORVEX y QORVEX MOBILE)
   - Una hoja = un folio con varios jobs y las firmas de entrega y recibe al pie.
   - Plantilla en blanco: sale con el siguiente folio impreso (no se aparta) y
     renglones vacíos para llenado manual; después se captura con ese folio.
   - Hoja nueva / reimpresión: con los jobs y componentes capturados.
   ===================================================================== */
(function () {
  'use strict';
  const COMPS = ['Switch Gde', 'Switch Ch', 'Cluster', 'Llaves', 'BCM', 'Arnés'];
  const BLANK_ROWS = 14;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (f) => { const m = String(f || '').match(/(\d+)\s*$/); return m ? Number(m[1]) : 0; };
  /** Folio con formato FOL-0000 (acepta lo que se teclea: 12, fol12, FOL-0012) */
  function normFolio(v) {
    const s = String(v ?? '').trim().toUpperCase();
    if (!s) return '';
    const n = num(s);
    return n ? `FOL-${String(n).padStart(4, '0')}` : s;
  }
  /** Siguiente folio según los registros (lista de { folio }) */
  const nextFolio = (rows) => `FOL-${String((rows || []).reduce((mx, r) => Math.max(mx, num(r.folio)), 0) + 1).padStart(4, '0')}`;
  /** Registros (una línea por job y componente) → jobs de un folio: [{ job, comps: [] }] */
  function itemsOf(rows, folio) {
    const m = new Map();
    (rows || []).filter((r) => r.folio === folio).forEach((r) => { const k = String(r.job); if (!m.has(k)) m.set(k, { job: r.job, comps: [] }); const it = m.get(k); if (!it.comps.includes(r.comp)) it.comps.push(r.comp); });
    return [...m.values()];
  }
  const box = (on) => `<span class="bx">${on ? '✕' : ''}</span>`;

  /**
   * Abre la hoja para imprimir.
   * d = { folio, fecha, hora, entrega, recibe, items: [{ job, comps }], blank, by }
   * w = ventana ya abierta (se abre al tocar el botón para que el navegador no la bloquee)
   */
  function print(d, w) {
    w = w || window.open('', '_blank', 'width=1100,height=800');
    if (!w) return false;
    const items = d.blank ? Array.from({ length: BLANK_ROWS }, () => null) : d.items || [];
    const line = (v) => (v ? `<b>${esc(v)}</b>` : '<span class="ln"></span>');
    w.document.open();
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${esc(d.folio || 'Folio')} · MATERIAL URGENTE A OPERACION</title>
      <style>
        @page { size: letter landscape; margin: 9mm; }
        * { box-sizing: border-box; }
        body { font-family: Arial, sans-serif; color: #111; margin: 0; font-size: 12px; }
        .hdr { display: flex; justify-content: space-between; align-items: stretch; gap: 14px; border-bottom: 2px solid #0b1f3a; padding-bottom: 8px; margin-bottom: 8px; }
        h1 { font-size: 19px; margin: 0; letter-spacing: .04em; color: #0b1f3a; }
        .sub { font-size: 11px; color: #444; margin-top: 2px; }
        .fol { border: 2px solid #0b1f3a; border-radius: 6px; padding: 4px 14px; text-align: center; min-width: 150px; }
        .fol small { display: block; font-size: 10px; letter-spacing: .1em; color: #0b1f3a; font-weight: bold; }
        .fol b { font: bold 22px Consolas, monospace; }
        .meta { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px 18px; margin: 6px 0 10px; }
        .meta div { display: flex; gap: 6px; align-items: flex-end; white-space: nowrap; }
        .ln { display: inline-block; flex: 1; min-width: 90px; border-bottom: 1px solid #333; height: 14px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #333; padding: 4px 6px; text-align: left; }
        th { background: #0b1f3a; color: #fff; font-size: 10.5px; text-transform: uppercase; }
        th.c, td.c { text-align: center; width: 66px; }
        td { height: 25px; }
        td.n { width: 30px; text-align: center; color: #555; }
        td.job { width: 120px; font: bold 13px Consolas, monospace; }
        .bx { display: inline-block; width: 14px; height: 14px; border: 1.5px solid #222; line-height: 12px; font-weight: bold; font-size: 12px; }
        .sig { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-top: 26px; }
        .sig div { border-top: 1.5px solid #111; padding-top: 4px; text-align: center; }
        .sig small { display: block; color: #444; }
        .note { margin-top: 10px; font-size: 10.5px; color: #444; }
        @media print { .np { display: none; } }
      </style></head><body>
      <div class="hdr">
        <div><h1>MATERIAL URGENTE A OPERACIÓN</h1><div class="sub">QORVEX · Material Foleado · ${d.blank ? 'Plantilla para llenado manual' : 'Comprobante de entrega'}</div></div>
        <div class="fol"><small>FOLIO</small><b>${esc(d.folio || '')}</b></div>
      </div>
      <div class="meta">
        <div>Fecha: ${line(d.fecha)}</div><div>Hora: ${line(d.hora)}</div>
        <div>Persona entrega: ${line(d.entrega)}</div><div>Persona recibe: ${line(d.recibe)}</div>
      </div>
      <table><thead><tr><th>#</th><th>Job</th>${COMPS.map((c) => `<th class="c">${esc(c)}</th>`).join('')}<th>Observaciones</th></tr></thead><tbody>
        ${items.map((it, i) => `<tr><td class="n">${i + 1}</td><td class="job">${it ? esc(it.job) : ''}</td>${COMPS.map((c) => `<td class="c">${box(it && it.comps.includes(c))}</td>`).join('')}<td></td></tr>`).join('')}
      </tbody></table>
      <div class="sig"><div>${d.entrega ? esc(d.entrega) : '&nbsp;'}<small>Nombre y firma · Persona entrega</small></div><div>${d.recibe ? esc(d.recibe) : '&nbsp;'}<small>Nombre y firma · Persona recibe</small></div></div>
      <div class="note">${d.blank ? `Llenar a mano y después capturar en QORVEX → FOLEADO con el folio <b>${esc(d.folio)}</b> (el folio no se aparta: si alguien captura antes, revisa que no se repita).` : `Registrado en QORVEX${d.by ? ` por ${esc(d.by)}` : ''} · ${items.length} job(s).`}</div>
      <script>window.onload=function(){window.print();};<\/script>
      </body></html>`);
    w.document.close();
    return true;
  }

  window.QXFolHoja = { COMPS, normFolio, nextFolio, itemsOf, print };
})();
