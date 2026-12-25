/*! QORVEX · © 2026 CH Industrial Solutions · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   entcont.js — V 14.6 · ENTREGA POR CONTENEDOR (mismo archivo en Manager y Mobile)
   - Opción 1 (como siempre): Entregas.xlsx, que llena el formulario.
   - Opción 2 (nueva): QORVEX MOBILE o QORVEX Manager › DATA › «Entregar contenedores».
     Se guarda en Delivery\EntregaCont_<usuario>_<aaaa-mm>.txt (solo se agregan
     líneas, con código de verificación y copia local en el equipo).
   - Un contenedor de cualquiera de las dos fuentes se muestra como ENTREGADO.
   - Cancelar (V 14.6): se agrega una línea con Origen «Cancelada (Mobile|Manager)» y el
     motivo en Comentario; el contenedor vuelve a estar activo. Quien la hizo la cancela el
     mismo día; un supervisor o administrador, cualquiera.
   - Solo se entrega una etiqueta ACTIVA: con jobs vigentes (Validación,
     Secuencia o Devolución, de cualquier componente, con los cambios de
     contenedor aplicados) y que no esté entregada todavía.
   ===================================================================== */
(function (G) {
  'use strict';
  const KIND = 'EntregaCont';
  const HEAD = ['Fecha', 'Hora', 'Turno', 'Contenedor', 'Componentes', 'Jobs', 'No. Empleado', 'Nombre', 'Supervisor', 'Equipo', 'Origen', 'Comentario'];
  const E = { map: new Map(), list: [], sig: '', at: 0, files: 0 };
  const key = (v) => String(v ?? '').trim().toUpperCase();
  const pad = (n) => String(n).padStart(2, '0');
  const QF = () => G.QXfiles;

  const isCan = (v) => /^cancel/i.test(String(v || '').trim()); // V 14.6: Origen «Cancelada (…)» = cancelación
  const today = () => { const d = new Date(); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };

  /** Lee todos los EntregaCont_*.txt (solo si cambiaron). Devuelve true si cambió lo leído. */
  async function read(dir, force) {
    if (!dir || !QF()) return false;
    const files = await QF().listKind(dir, KIND);
    let sig = '';
    for (const f of files) { try { const x = await f.handle.getFile(); sig += `${f.name}:${x.size}:${x.lastModified}|`; } catch (e) { /* se quitó al leer */ } }
    E.at = Date.now();
    if (!force && sig === E.sig) return false;
    const ev = [];
    for (const [own, fl] of QF().byOwner(files)) {
      const Gr = await QF().readGroup(fl); // sin líneas repetidas ni cortadas
      Gr.items.forEach(({ head, row }) => {
        const o = QF().objOf(head, row), cont = key(o.contenedor); if (!cont) return;
        const [d, m, y] = String(o.fecha || '').split('/');
        ev.push({ ts: Date.parse(`${y}-${m}-${d}T${o.hora || '00:00:00'}`) || 0, fecha: o.fecha || '', hora: o.hora || '', turno: o.turno || '', cont,
          comps: o.componentes || '', jobs: Number(o.jobs) || 0, emp: o.noempleado || '', name: o.nombre || '', sup: o.supervisor || '', dev: o.equipo || '', src: o.origen || '', com: o.comentario || '', own, cancel: isCan(o.origen), n: ev.length });
      });
    }
    ev.sort((a, b) => a.ts - b.ts || a.n - b.n);
    // la última entrega gana; una cancelación quita la entrega vigente de ese contenedor (vuelve a estar activo)
    const map = new Map(), list = [];
    ev.forEach((r) => {
      if (r.cancel) { const d = map.get(r.cont); if (d) { d.canc = r; map.delete(r.cont); } return; }
      r.canc = null; map.set(r.cont, r); list.push(r);
    });
    E.map = map; E.list = list; E.sig = sig; E.files = files.length;
    return true;
  }

  /** Contenido de los contenedores: items = [{ cont, comp, job }] (contenedor ACTUAL, ya con los cambios aplicados) */
  function index(items) {
    const idx = new Map();
    items.forEach(({ cont, comp, job }) => {
      const k = key(cont), j = key(job); if (!k || !j) return;
      let c = idx.get(k); if (!c) { c = { comps: new Map(), n: 0 }; idx.set(k, c); }
      const cs = String(comp || '').trim() || 'Sin componente';
      if (!c.comps.has(cs)) c.comps.set(cs, new Set());
      const s = c.comps.get(cs); if (!s.has(j)) { s.add(j); c.n++; }
    });
    return idx;
  }

  /** ¿Se puede entregar? xl(id) = registro de Entregas.xlsx o null. Textos sin HTML (la pantalla los escapa). */
  function check(id, idx, xl) {
    const k = key(id);
    if (!k) return { err: 'Escanea la etiqueta del contenedor' };
    const a = E.map.get(k);
    if (a) return { err: `Ya se entregó: ${a.fecha} ${String(a.hora).slice(0, 5)} · ${a.name || a.emp}${a.src ? ` · QORVEX ${a.src}` : ''}`, done: true };
    const x = xl ? xl(k) : null;
    if (x) return { err: `Ya está entregado en Entregas.xlsx${x.fecha ? ` (${x.fecha}${x.name ? ` · ${x.name}` : ''})` : ''}`, done: true };
    const c = idx.get(k);
    if (!c || !c.n) return { err: `La etiqueta ${k} no está activa: no tiene jobs capturados (Validación, Secuencia o Devolución)` };
    const comps = [...c.comps.keys()];
    return { ok: true, cont: k, comps: comps.join(', '), jobs: c.n, detail: comps.map((n) => `${n}: ${c.comps.get(n).size}`).join(' · ') };
  }

  /** Guarda las entregas (rows = [{ cont, comps, jobs }]) en el TXT del mes del usuario */
  async function save(dir, owner, rows, info = {}) {
    if (!dir) throw new Error('Conecta la carpeta Data Base para guardar la entrega.');
    if (!rows.length) return '';
    const now = new Date();
    const fecha = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`, hora = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    const lines = rows.map((r) => [fecha, hora, info.turno || '', key(r.cont), r.comps || '', r.jobs || 0, info.emp || '', info.name || '', info.sup || '', info.dev || '', info.src || '', info.com || ''].map(QF().clean).join('\t'));
    const name = await QF().appendKind(dir, KIND, owner, HEAD, lines, now);
    try { await QF().jAdd(lines.map((line) => ({ kind: KIND, owner: QF().safeId(owner), line }))); } catch (e) { console.warn('copia local', e); }
    await read(dir, true);
    return `${QF().FOLDER[KIND]}\\${name}`;
  }

  /** ¿Puede cancelarla? emp = quien cancela · sup = supervisor o administrador (sin límite de fecha) */
  function canCancel(d, emp, sup) {
    if (!d || d.canc || E.map.get(d.cont) !== d) return { err: 'Esta entrega ya no está vigente (se canceló o se volvió a entregar)' };
    if (sup) return { ok: true };
    if (key(d.emp) !== key(emp)) return { err: 'Solo quien hizo la entrega o un supervisor puede cancelarla' };
    if (d.fecha !== today()) return { err: 'Solo puedes cancelar tus entregas del día; pide a un supervisor que la cancele' };
    return { ok: true };
  }

  /** Cancela la entrega vigente d (con motivo). Se agrega una línea «Cancelada (…)» al TXT del mes de quien cancela. */
  async function cancel(dir, owner, d, info = {}) {
    if (!dir) throw new Error('Conecta la carpeta Data Base para cancelar la entrega.');
    const motivo = String(info.motivo || '').trim();
    if (!motivo) throw new Error('Escribe el motivo de la cancelación.');
    await read(dir, true); // otro equipo pudo cancelarla o volver a entregarla
    const cur = E.map.get(key(d.cont));
    if (!cur || cur.ts !== d.ts || key(cur.emp) !== key(d.emp)) throw new Error(`La entrega de ${key(d.cont)} cambió en otro equipo. Revisa la lista.`);
    const now = new Date();
    const fecha = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`, hora = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
    const line = [fecha, hora, info.turno || '', key(cur.cont), cur.comps, cur.jobs, info.emp || '', info.name || '', info.sup || '', info.dev || '', `Cancelada (${info.src || 'QORVEX'})`, motivo].map(QF().clean).join('\t');
    const name = await QF().appendKind(dir, KIND, owner, HEAD, [line], now);
    try { await QF().jAdd([{ kind: KIND, owner: QF().safeId(owner), line }]); } catch (e) { console.warn('copia local', e); }
    await read(dir, true);
    return `${QF().FOLDER[KIND]}\\${name}`;
  }

  const get = (id) => (id ? E.map.get(key(id)) || null : null);
  G.QXentc = { KIND, HEAD, read, index, check, save, cancel, canCancel, get, key, state: E, get list() { return E.list; } };
})(window);
