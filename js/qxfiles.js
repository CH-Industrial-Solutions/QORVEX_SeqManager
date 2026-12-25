/*! QORVEX · © 2026 CH Industrial Solutions · Todos los derechos reservados. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   qxfiles.js — V 14.5 · Archivos de captura por USUARIO y por CARPETA
   Mismo archivo en QORVEX Manager y QORVEX MOBILE.

   Data Base\
     Validation\Validacion_<No. empleado>_<aaaa-mm>.txt
     Sequence\Secuencia_<No. empleado>_<aaaa-mm>.txt
     Returns\Devolucion_…   Delivery\Entrega_…   Moves\Movimientos_…   Foleado\Foleado_…
     Respaldos\<aaaa-mm-dd>\<carpeta>\<archivo>     copia diaria (se guardan 90 días)
     Ajustes\Sesiones\<No. empleado>.json           en qué equipo está abierta cada sesión

   Robustez (OneDrive, cortes de luz):
   - Solo se AGREGAN líneas; createWritable escribe en un archivo temporal y lo cambia
     al cerrar: un corte a media escritura deja el archivo como estaba.
   - Una línea incompleta (cortada) se ignora al leer.
   - Las copias en conflicto de OneDrive (Validacion_25164_2026-12-PC01.txt) se leen
     junto con el archivo y el Manager las une sin duplicar líneas.
   - Los TXT de versiones anteriores en la raíz (TAB1, TAB2, MOTOR) se siguen leyendo y
     el Manager los mueve a su carpeta: copia, verifica y solo entonces quita el original.
   ===================================================================== */
(function (G) {
  'use strict';
  const FOLDER = { Validacion: 'Validation', Secuencia: 'Sequence', Devolucion: 'Returns', Entrega: 'Delivery', EntregaCont: 'Delivery', Movimientos: 'Moves', Foleado: 'Foleado' };
  const KINDS = Object.keys(FOLDER);
  // Tipo_Dueño_aaaa-mm[-copia en conflicto].txt
  const NAME_RE = /^(Validacion|Secuencia|Devolucion|EntregaCont|Entrega|Movimientos|Foleado)_([A-Za-z0-9-]+)_(\d{4})-(\d{2})(?:[-_ ](.+))?\.txt$/i;
  const LEGACY_FOL = /^Material_Foleado(?:[-_ ](.+))?\.txt$/i; // foleado anterior (un solo archivo)
  const BK = 'Respaldos', SES = 'Sesiones', AJ = 'Ajustes';
  const STALE_MIN = 10;   // sesión sin señal por más de 10 min = libre
  const KEEP_DAYS = 90;   // respaldos diarios
  const JOURNAL_DAYS = 45; // copia local de lo escrito en cada equipo

  const pad = (n) => String(n).padStart(2, '0');
  const ym = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const kindOf = (s) => KINDS.find((k) => k.toLowerCase() === String(s || '').toLowerCase()) || null;
  /** No. de empleado → parte del nombre de archivo (solo letras, números y guion) */
  const safeId = (v) => String(v ?? '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const fileName = (kind, owner, d) => `${kind}_${safeId(owner)}_${typeof d === 'string' ? d : ym(d)}.txt`;
  const isNF = (e) => e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError');
  const nh = (v) => String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const clean = (v) => String(v ?? '').replace(/[\t\r\n]+/g, ' ').trim();

  function parseName(name) {
    const m = String(name).match(NAME_RE); if (!m) return null;
    return { kind: kindOf(m[1]), owner: m[2].toUpperCase(), ym: `${m[3]}-${m[4]}`, conflict: m[5] || '', base: `${kindOf(m[1])}_${m[2].toUpperCase()}_${m[3]}-${m[4]}.txt` };
  }
  async function sub(dir, name, create) {
    try { return await dir.getDirectoryHandle(name, { create: !!create }); }
    catch (e) { if (isNF(e) && !create) return null; throw e; }
  }
  const kindDir = (dir, kind, create) => sub(dir, FOLDER[kind], create);

  /** Archivos de un tipo: los de su carpeta y los que sigan en la raíz (versiones anteriores) */
  async function listKind(dir, kind) {
    const out = [];
    const scan = async (d, inRoot) => {
      if (!d) return;
      for await (const [name, h] of d.entries()) {
        if (h.kind !== 'file') continue;
        const p = parseName(name);
        if (p && p.kind === kind) out.push({ name, handle: h, dir: d, inRoot, ...p });
        else if (kind === 'Foleado') { const m = name.match(LEGACY_FOL); if (m) out.push({ name, handle: h, dir: d, inRoot, kind, owner: 'ANTERIOR', ym: '0000-00', conflict: m[1] || '', base: 'Material_Foleado.txt' }); }
      }
    };
    await scan(await kindDir(dir, kind, false), false);
    await scan(dir, true);
    // orden: mes, luego el archivo principal antes que sus copias en conflicto
    return out.sort((a, b) => a.ym.localeCompare(b.ym) || (a.conflict ? 1 : 0) - (b.conflict ? 1 : 0) || (a.inRoot ? 1 : 0) - (b.inRoot ? 1 : 0) || a.name.localeCompare(b.name));
  }

  /* ---------- Lectura tolerante ---------- */
  /** Texto → { head, rows } · ignora líneas vacías y las incompletas (cortadas por un corte de luz o una sincronización a medias) */
  function parse(text) {
    const L = String(text || '').replace(/^﻿/, '').split(/\r?\n/);
    const head = (L.shift() || '').split('\t').map((s) => s.trim());
    const hasV = head.length && nh(head[head.length - 1]) === 'verif';
    const need = hasV ? head.length - 1 : head.length; // sin el código de verificación la línea sigue siendo válida
    const rows = []; let bad = 0;
    L.forEach((l) => { if (!l.trim()) return; const c = l.split('\t'); if (c.length < need) { bad++; return; } rows.push(c); });
    return { head, rows, bad, nData: need };
  }
  /** Clave de una línea (sin el código de verificación): para no duplicar al unir archivos */
  const rowKey = (row, nData) => row.slice(0, nData).map((v) => String(v).trim()).join('\t');
  async function readFile(h) { const f = await h.getFile(); return { text: await f.text(), size: f.size, lastModified: f.lastModified }; }

  /** Lee varios archivos de un mismo dueño (principal + copias en conflicto + raíz) sin repetir líneas */
  async function readGroup(files) {
    const seen = new Set(), out = []; let bad = 0, lm = 0, size = 0;
    for (const f of files) {
      let raw; try { raw = await readFile(f.handle); } catch (e) { if (isNF(e)) continue; throw e; }
      lm = Math.max(lm, raw.lastModified || 0); size += raw.size || 0;
      const P = parse(raw.text); bad += P.bad;
      P.rows.forEach((row) => { const k = rowKey(row, P.nData); if (seen.has(k)) return; seen.add(k); out.push({ head: P.head, row, file: f.name }); });
    }
    return { items: out, bad, lastModified: lm, size };
  }
  const objOf = (head, row, norm = nh) => { const o = {}; head.forEach((h, i) => { o[norm(h)] = row[i] == null ? '' : row[i]; }); return o; };

  /** Agrupa por dueño: { owner → [archivos] } */
  function byOwner(list) { const m = new Map(); list.forEach((f) => { if (!m.has(f.owner)) m.set(f.owner, []); m.get(f.owner).push(f); }); return m; }

  /* ---------- Escritura segura ---------- */
  /** Agrega líneas al final (crea el archivo con encabezados), encadena el código de verificación y comprueba */
  async function append(dirH, name, head, lines) {
    if (!lines.length) return 0;
    const fh = await dirH.getFileHandle(name, { create: true });
    const f = await fh.getFile();
    let pre = '';
    if (f.size === 0) pre = `﻿${[...head, 'Verif'].map(clean).join('\t')}\r\n`;
    else { const last = new Uint8Array(await f.slice(f.size - 1).arrayBuffer())[0]; if (last !== 10) pre = '\r\n'; }
    const ch = G.QXsec && G.QXsec.chain ? await G.QXsec.chain(f.size ? await f.text() : '', lines) : lines;
    const body = ch.join('\r\n') + '\r\n';
    let w = null;
    try { w = await fh.createWritable({ keepExistingData: true }); await w.seek(f.size); await w.write(pre + body); await w.close(); }
    catch (e) { if (w) { try { await w.abort(); } catch (x) { /* nada */ } } throw e; }
    const back = await (await fh.getFile()).text();
    if (!back.endsWith(body)) throw new Error(`Verificación: ${name} no quedó con las líneas nuevas al final.`);
    return lines.length;
  }
  /** Escribe en el archivo del dueño dentro de la carpeta de su tipo */
  async function appendKind(dir, kind, owner, head, lines, when) {
    const d = await kindDir(dir, kind, true), name = fileName(kind, owner, when || new Date());
    await append(d, name, head, lines);
    return name;
  }

  /** Copia las líneas de src que falten en target (acomodando columnas por nombre), verifica y quita src */
  async function mergeInto(targetDir, targetName, src, opts = {}) {
    const raw = await readFile(src.handle), S = parse(raw.text);
    let T = null, tfh = null;
    try { tfh = await targetDir.getFileHandle(targetName); T = parse((await readFile(tfh)).text); } catch (e) { if (!isNF(e)) throw e; }
    const head = T && T.head.length ? T.head.slice(0, T.nData) : S.head.slice(0, S.nData);
    const have = new Set(T ? T.rows.map((r) => rowKey(r, T.nData)) : []);
    const remap = (row) => { const o = objOf(S.head, row); return head.map((h) => o[nh(h)] ?? ''); };
    const add = [], want = [];
    S.rows.forEach((row) => { const r = remap(row), k = r.map((v) => String(v).trim()).join('\t'); want.push(k); if (!have.has(k)) { have.add(k); add.push(r.map(clean).join('\t')); } });
    if (add.length) await append(targetDir, targetName, head, add);
    // verificación final: todo lo de src está en el destino
    const chk = parse((await readFile(await targetDir.getFileHandle(targetName))).text), got = new Set(chk.rows.map((r) => rowKey(r, chk.nData)));
    const miss = want.filter((k) => !got.has(k)).length;
    if (miss) throw new Error(`Al unir ${src.name}: faltan ${miss} líneas en ${targetName}; no se quitó el original.`);
    if (opts.remove !== false) { try { await src.dir.removeEntry(src.name); } catch (e) { if (!isNF(e)) throw e; } }
    return { added: add.length, total: S.rows.length, bad: S.bad };
  }

  /** Manager: mueve los TXT de la raíz a su carpeta y une las copias en conflicto de OneDrive */
  async function organize(dir, log = () => {}) {
    const res = { moved: 0, merged: 0, lines: 0, errors: [] };
    for (const kind of KINDS) {
      let list; try { list = await listKind(dir, kind); } catch (e) { res.errors.push(`${FOLDER[kind]}: ${e.message || e}`); continue; }
      const todo = list.filter((f) => f.inRoot || f.conflict);
      if (!todo.length) continue;
      const d = await kindDir(dir, kind, true);
      for (const f of todo) {
        try {
          log(`${f.inRoot ? 'Moviendo' : 'Uniendo'} ${f.name}…`);
          const r = await mergeInto(d, f.base, f);
          res.lines += r.added; if (f.conflict) res.merged++; else res.moved++;
        } catch (e) { res.errors.push(`${f.name}: ${e.message || e}`); }
      }
    }
    return res;
  }

  /* ---------- Respaldo diario ---------- */
  /** Copia cada archivo (una vez al día) a Respaldos\aaaa-mm-dd\<carpeta>\ · filter(f) elige cuáles */
  async function backupDaily(dir, filter = () => true) {
    const day = ymd();
    let n = 0, dd = null;
    for (const kind of KINDS) {
      const list = (await listKind(dir, kind)).filter((f) => !f.inRoot && !f.conflict && filter(f));
      if (!list.length) continue;
      if (!dd) dd = await sub(await sub(dir, BK, true), day, true); // la carpeta del día solo se crea si hay algo que respaldar
      const kd = await sub(dd, FOLDER[kind], true);
      for (const f of list) {
        try { await kd.getFileHandle(f.name); continue; } catch (e) { if (!isNF(e)) throw e; } // ya respaldado hoy
        const raw = await readFile(f.handle);
        const fh = await kd.getFileHandle(f.name, { create: true }); let w = null;
        try { w = await fh.createWritable({ keepExistingData: false }); await w.write(raw.text); await w.close(); }
        catch (e) { if (w) { try { await w.abort(); } catch (x) { /* nada */ } } throw e; }
        n++;
      }
    }
    return n;
  }
  /** Manager: borra los respaldos de más de KEEP_DAYS días */
  async function purgeBackups(dir, keep = KEEP_DAYS) {
    const root = await sub(dir, BK, false); if (!root) return 0;
    const lim = ymd(new Date(Date.now() - keep * 864e5)); let n = 0;
    for await (const [name, h] of root.entries()) {
      if (h.kind === 'directory' && /^\d{4}-\d{2}-\d{2}$/.test(name) && name < lim) { try { await root.removeEntry(name, { recursive: true }); n++; } catch (e) { /* se reintenta otro día */ } }
    }
    return n;
  }

  /* ---------- Sesión: un usuario, un equipo ---------- */
  const DEVK = 'qx_device_id';
  /** Identificador de ESTE equipo (navegador): se crea una vez; si antes era TAB1/TAB2 se conserva ese nombre */
  function device() {
    let id = '', label = '';
    try {
      id = localStorage.getItem(DEVK) || '';
      if (!id) { id = `EQ-${Math.random().toString(16).slice(2, 6).toUpperCase()}${Date.now().toString(36).slice(-3).toUpperCase()}`; localStorage.setItem(DEVK, id); }
      label = (localStorage.getItem('vm_dev') || '').trim().toUpperCase() || id;
    } catch (e) { id = id || 'EQ-SIN-ALMACEN'; label = id; }
    return { id, label };
  }
  async function sesDir(dir, create) { const a = await sub(dir, AJ, create); return a ? sub(a, SES, create) : null; }
  async function sesRead(dir, emp) {
    try { const d = await sesDir(dir, false); if (!d) return null; const t = (await readFile(await d.getFileHandle(`${safeId(emp)}.json`))).text; return JSON.parse(t.replace(/^﻿/, '')); }
    catch (e) { return null; }
  }
  async function sesWrite(dir, emp, obj) {
    const d = await sesDir(dir, true), fh = await d.getFileHandle(`${safeId(emp)}.json`, { create: true }); let w = null;
    try { w = await fh.createWritable({ keepExistingData: false }); await w.write(JSON.stringify(obj)); await w.close(); }
    catch (e) { if (w) { try { await w.abort(); } catch (x) { /* nada */ } } throw e; }
  }
  /** ¿Está activa en OTRO equipo? (señal de menos de STALE_MIN minutos) */
  const sesBusy = (s, devId, now = Date.now()) => !!(s && !s.released && s.dev && s.dev !== devId && now - (+s.at || 0) < STALE_MIN * 60000);

  /* ---------- Copia local de lo escrito (IndexedDB) ---------- */
  const jdb = () => new Promise((res, rej) => { const r = indexedDB.open('qorvex-journal', 1); r.onupgradeneeded = () => { const s = r.result.createObjectStore('lines', { autoIncrement: true }); s.createIndex('t', 't'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function jAdd(entries) {
    if (!entries.length) return; const db = await jdb();
    await new Promise((res, rej) => { const t = db.transaction('lines', 'readwrite'), s = t.objectStore('lines'); entries.forEach((e) => s.add({ t: Date.now(), ...e })); t.oncomplete = res; t.onerror = () => rej(t.error); });
  }
  async function jAll() {
    const db = await jdb(), lim = Date.now() - JOURNAL_DAYS * 864e5;
    return new Promise((res, rej) => {
      const out = [], t = db.transaction('lines', 'readwrite'), s = t.objectStore('lines');
      s.openCursor().onsuccess = (ev) => { const c = ev.target.result; if (!c) return; if (c.value.t < lim) c.delete(); else out.push(c.value); c.continue(); };
      t.oncomplete = () => res(out); t.onerror = () => rej(t.error);
    });
  }

  G.QXfiles = { FOLDER, KINDS, NAME_RE, STALE_MIN, KEEP_DAYS, JOURNAL_DAYS, ym, ymd, safeId, fileName, parseName, kindDir, listKind, parse, rowKey, readGroup, objOf, byOwner, append, appendKind, mergeInto, organize, backupDaily, purgeBackups, device, sesRead, sesWrite, sesBusy, jAdd, jAll, nh, clean, isNF };
})(window);
