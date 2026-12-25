/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   qx-respaldo.js — Respaldo, restauración y purga del ecosistema QORVEX
   Mismo archivo en QORVEX Manager, QORVEX MOBILE y QORVEX Surtido.

   - Respaldo: un .zip con TODA la carpeta raíz QORVEX (usuarios, Manager
     Sequence, Surtido ESC y lo demás) en una carpeta de respaldo elegida
     en este equipo (fuera de QORVEX). Nombre: QORVEX_<motivo>_aaaa-mm-dd_hhmm.zip
     Motivos: diario · manual · antes-purga · antes-restaurar.
   - Diario: el primer programa que se abre en el día (con carpeta de respaldo
     autorizada) lo hace solo. Se guardan 60 días de respaldos diarios; los
     manuales y los de antes de purgar / restaurar no se borran solos.
   - Restaurar: primero respalda lo actual; luego copia el contenido del .zip
     encima (combinar: lo que no viene en el respaldo se queda).
   - Purgar (solo Admin master): respalda y borra los datos operativos.
     Se conservan usuarios, configuración, catálogos de Surtido y los Excel.
   - Después de purgar o restaurar se escribe QORVEX_epoca.json: cada equipo
     lo detecta al abrir y descarta sus capturas pendientes y copias locales,
     para no volver a subir datos de antes.
   ===================================================================== */
(function (G) {
  'use strict';
  if (G.QXRespaldo) return;

  const RET_DIAS = 60;
  const EPOCA = 'QORVEX_epoca.json';
  const MS = 'Manager Sequence', SE = 'Surtido ESC';
  const MANIFIESTO = '_respaldo_qorvex.json';
  // No se restauran candados ni sesiones (son de quien estaba trabajando en ese momento)
  const NO_RESTAURAR = [/^Surtido ESC\/candado\.json$/i, /(^|\/)QORVEX_Motor_en_uso\.json$/i, /(^|\/)Ajustes\/Sesiones\//i, /(^|\/)Etiquetas_candado\.json$/i, /^QORVEX_epoca\.json$/i];
  // Carpetas que Mobile (versión anterior) dejó en la raíz en vez de Manager Sequence
  const RAIZ_DUP = ['Ajustes', 'Delivery', 'Returns', 'Sequence', 'Validation', 'Moves', 'Foleado', 'Etiquetas', 'Respaldos'];
  const CAPTURA_RE = /^(Validacion|Secuencia|Devolucion|EntregaCont|Entrega|Movimientos|Foleado)_.+\.txt$/i;

  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hm = (d = new Date()) => `${pad(d.getHours())}${pad(d.getMinutes())}`;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isNF = (e) => e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError');
  const tam = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
  const utf8 = new TextEncoder(), deco = new TextDecoder();

  /* ---------- CRC32 ---------- */
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

  /* ---------- ZIP (deflate con CompressionStream del navegador; si no conviene, sin comprimir) ---------- */
  async function porStream(u8, ts) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(ts)).arrayBuffer()); }
  const puedeComprimir = typeof CompressionStream !== 'undefined';
  function dosFecha(d) {
    d = d instanceof Date && !isNaN(d) ? d : new Date();
    const y = Math.max(1980, d.getFullYear());
    return { time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date: ((y - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate() };
  }
  async function zipCrear(entradas) {
    const partes = [], central = []; let off = 0;
    for (const e of entradas) {
      const nombre = utf8.encode(e.path), datos = e.data, crc = crc32(datos), { time, date } = dosFecha(e.mtime);
      let met = 0, comp = datos;
      if (puedeComprimir && datos.length > 64) { try { const z = await porStream(datos, new CompressionStream('deflate-raw')); if (z.length < datos.length) { met = 8; comp = z; } } catch (x) { /* sin comprimir */ } }
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, met, true);
      lh.setUint16(10, time, true); lh.setUint16(12, date, true); lh.setUint32(14, crc, true); lh.setUint32(18, comp.length, true);
      lh.setUint32(22, datos.length, true); lh.setUint16(26, nombre.length, true); lh.setUint16(28, 0, true);
      partes.push(new Uint8Array(lh.buffer), nombre, comp);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, met, true);
      ch.setUint16(12, time, true); ch.setUint16(14, date, true); ch.setUint32(16, crc, true); ch.setUint32(20, comp.length, true); ch.setUint32(24, datos.length, true);
      ch.setUint16(28, nombre.length, true); ch.setUint32(42, off, true);
      central.push(new Uint8Array(ch.buffer), nombre);
      off += 30 + nombre.length + comp.length;
    }
    const cdLen = central.reduce((a, b) => a + b.length, 0), fin = new DataView(new ArrayBuffer(22));
    fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, entradas.length, true); fin.setUint16(10, entradas.length, true);
    fin.setUint32(12, cdLen, true); fin.setUint32(16, off, true);
    return new Blob([...partes, ...central, new Uint8Array(fin.buffer)], { type: 'application/zip' });
  }
  async function zipLeer(blob) {
    const u8 = new Uint8Array(await blob.arrayBuffer()), dv = new DataView(u8.buffer);
    let e = -1; for (let i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('El archivo no es un .zip válido.');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [];
    for (let k = 0; k < n; k++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('El .zip está dañado.');
      const met = dv.getUint16(p + 10, true), crc = dv.getUint32(p + 16, true), cs = dv.getUint32(p + 20, true);
      const nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
      const path = deco.decode(u8.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/');
      p += 46 + nl + xl + cl;
      if (path.endsWith('/')) continue;
      const ini = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u8.subarray(ini, ini + cs);
      let data;
      if (met === 0) data = raw.slice();
      else if (met === 8) data = await porStream(raw, new DecompressionStream('deflate-raw'));
      else throw new Error(`Formato de compresión no soportado en «${path}».`);
      if (crc32(data) !== crc) throw new Error(`El archivo «${path}» dentro del .zip está dañado.`);
      out.push({ path, data });
    }
    return out;
  }

  /* ---------- Archivos ---------- */
  async function recorrer(dir, pre = '', out = []) {
    for await (const [nombre, h] of dir.entries()) {
      if (h.kind === 'directory') await recorrer(h, `${pre}${nombre}/`, out);
      else if (!/^~\$/.test(nombre) && !/\.tmp$/i.test(nombre)) out.push({ path: pre + nombre, handle: h });
    }
    return out;
  }
  async function sub(dir, nombre, crear) { try { return await dir.getDirectoryHandle(nombre, { create: !!crear }); } catch (e) { if (isNF(e) && !crear) return null; throw e; } }
  async function rutaDir(raiz, partes, crear) { let d = raiz; for (const p of partes) { d = await sub(d, p, crear); if (!d) return null; } return d; }
  async function escribir(raiz, path, datos) {
    const partes = path.split('/').filter(Boolean), nombre = partes.pop(), d = await rutaDir(raiz, partes, true);
    const fh = await d.getFileHandle(nombre, { create: true }); const w = await fh.createWritable({ keepExistingData: false });
    try { await w.write(datos); await w.close(); } catch (e) { try { await w.abort(); } catch (x) { /* nada */ } throw e; }
  }
  async function leerJson(dir, nombre) { try { const t = await (await (await dir.getFileHandle(nombre)).getFile()).text(); return JSON.parse(t.replace(/^\uFEFF/, '')); } catch (e) { return null; } }
  async function quitar(dir, nombre) { try { await dir.removeEntry(nombre, { recursive: true }); return true; } catch (e) { if (isNF(e)) return false; throw e; } }
  async function existe(dir, nombre) { try { await dir.getFileHandle(nombre); return true; } catch (e) { try { await dir.getDirectoryHandle(nombre); return true; } catch (x) { return false; } } }

  /* ---------- Carpeta de respaldo (se recuerda en este equipo) ---------- */
  const db = () => new Promise((res, rej) => { const r = indexedDB.open('qorvex-respaldo', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function kv(k, v) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction('kv', v === undefined ? 'readonly' : 'readwrite'), s = t.objectStore('kv');
      const r = v === undefined ? s.get(k) : v === null ? s.delete(k) : s.put(v, k);
      t.oncomplete = () => res(v === undefined ? r.result : undefined); t.onerror = () => rej(t.error);
    });
  }
  const carpeta = async () => { try { return (await kv('dir')) || null; } catch (e) { return null; } };
  async function permiso(h, pedir) {
    if (!h) return 'none';
    try { let p = await h.queryPermission({ mode: 'readwrite' }); if (p !== 'granted' && pedir) p = await h.requestPermission({ mode: 'readwrite' }); return p; } catch (e) { return 'none'; }
  }
  async function elegir(raiz) {
    let h; try { h = await G.showDirectoryPicker({ mode: 'readwrite', id: 'qorvex-respaldo' }); } catch (e) { if (e.name === 'AbortError') return null; throw e; }
    if (raiz) {
      if (await raiz.isSameEntry(h)) throw new Error('La carpeta de respaldo no puede ser la misma carpeta QORVEX. Elige una carpeta aparte (por ejemplo en Documentos, en un disco externo o en otra nube).');
      if (await raiz.resolve(h)) throw new Error('La carpeta de respaldo no puede estar dentro de la carpeta QORVEX: si algo le pasa a QORVEX se perdería también el respaldo. Elige una carpeta aparte.');
    }
    await kv('dir', h); return h;
  }

  /* ---------- Respaldo ---------- */
  const nombreZip = (motivo, d = new Date()) => `QORVEX_${motivo}_${ymd(d)}_${hm(d)}.zip`;
  const ZIP_RE = /^QORVEX_(diario|manual|antes-purga|antes-restaurar)_(\d{4}-\d{2}-\d{2})_(\d{4})(?:\s*\(\d+\))?\.zip$/i;
  async function lista() {
    const h = await carpeta(); if (!h || (await permiso(h)) !== 'granted') return [];
    const out = [];
    for await (const [n, fh] of h.entries()) {
      const m = fh.kind === 'file' && n.match(ZIP_RE); if (!m) continue;
      let size = 0; try { size = (await fh.getFile()).size; } catch (e) { /* nada */ }
      out.push({ nombre: n, motivo: m[1].toLowerCase(), fecha: m[2], hora: `${m[3].slice(0, 2)}:${m[3].slice(2)}`, size, handle: fh });
    }
    return out.sort((a, b) => b.nombre.slice(-19).localeCompare(a.nombre.slice(-19)) || b.nombre.localeCompare(a.nombre));
  }
  let ocupado = false;
  async function respaldar(raiz, ctx = {}) {
    const h = await carpeta(); if (!h) throw new Error('Primero elige la carpeta de respaldo (Configuración → Respaldos).');
    if ((await permiso(h, !!ctx.pedir)) !== 'granted') throw new Error('No hay permiso para escribir en la carpeta de respaldo. Autorízala en Configuración → Respaldos.');
    const motivo = ctx.motivo || 'manual', d = new Date();
    paso(ctx, 'Leyendo la carpeta QORVEX…');
    const archivos = await recorrer(raiz), entradas = [];
    let bytes = 0;
    for (let i = 0; i < archivos.length; i++) {
      const f = await archivos[i].handle.getFile(), data = new Uint8Array(await f.arrayBuffer());
      bytes += data.length; entradas.push({ path: archivos[i].path, data, mtime: new Date(f.lastModified) });
      if (i % 25 === 0) paso(ctx, `Respaldando ${i + 1} de ${archivos.length} archivos…`);
    }
    const man = { qorvex: 'respaldo', version: 1, motivo, fecha: d.toISOString(), carpeta: raiz.name, programa: ctx.programa || '', usuario: ctx.usuario || '', archivos: entradas.length, bytes };
    entradas.push({ path: MANIFIESTO, data: utf8.encode(JSON.stringify(man, null, 2)), mtime: d });
    paso(ctx, 'Comprimiendo…');
    const zip = await zipCrear(entradas), nombre = nombreZip(motivo, d);
    paso(ctx, 'Guardando el respaldo…');
    const fh = await h.getFileHandle(nombre, { create: true }), w = await fh.createWritable();
    try { await w.write(zip); await w.close(); } catch (e) { try { await w.abort(); } catch (x) { /* nada */ } throw e; }
    try { localStorage.setItem('qxr_ultimo', JSON.stringify({ nombre, fecha: d.toISOString() })); } catch (e) { /* nada */ }
    return { nombre, archivos: entradas.length - 1, bytes, zip: zip.size };
  }
  /** Borra los respaldos DIARIOS de más de 60 días (los demás se quedan) */
  async function retencion() {
    const h = await carpeta(); if (!h) return 0;
    const lim = ymd(new Date(Date.now() - RET_DIAS * 864e5)); let n = 0;
    for (const r of await lista()) if (r.motivo === 'diario' && r.fecha < lim) { try { await h.removeEntry(r.nombre); n++; } catch (e) { /* nada */ } }
    return n;
  }
  /** Respaldo diario: si hoy no hay uno, lo hace. Devuelve {estado:'sin-carpeta'|'permiso'|'hecho'|'ok'|'error'} */
  async function diario(raiz, ctx = {}) {
    if (!raiz || ocupado) return { estado: 'hecho' };
    const h = await carpeta(); if (!h) return { estado: 'sin-carpeta' };
    if ((await permiso(h, !!ctx.pedir)) !== 'granted') return { estado: 'permiso' };
    const hoy = ymd();
    if ((await lista()).some((r) => r.motivo === 'diario' && r.fecha === hoy)) return { estado: 'hecho' };
    ocupado = true;
    try { const r = await respaldar(raiz, { ...ctx, motivo: 'diario', silencioso: true }); await retencion(); return { estado: 'ok', ...r }; }
    catch (e) { console.warn('Respaldo diario', e); return { estado: 'error', msg: e.message }; }
    finally { ocupado = false; }
  }

  /* ---------- Época: marca de purga / restauración ---------- */
  async function marcarEpoca(raiz, tipo, ctx) {
    const ep = { id: `${tipo}-${Date.now().toString(36)}`, tipo, fecha: new Date().toISOString(), usuario: ctx.usuario || '', programa: ctx.programa || '' };
    await escribir(raiz, EPOCA, JSON.stringify(ep, null, 2)); return ep;
  }
  // Vacía el diario local (no se borra la base: Manager y Mobile la tienen abierta y borrarla dejaría esperando las capturas)
  async function borrarJournal() {
    await new Promise((res) => {
      try {
        const r = indexedDB.open('qorvex-journal');
        r.onupgradeneeded = () => { const s = r.result.createObjectStore('lines', { autoIncrement: true }); s.createIndex('t', 't'); };
        r.onsuccess = () => {
          const d = r.result, fin = () => { try { d.close(); } catch (e) { /* nada */ } res(); };
          try { if (!d.objectStoreNames.contains('lines')) return fin(); const t = d.transaction('lines', 'readwrite'); t.objectStore('lines').clear(); t.oncomplete = t.onerror = t.onabort = fin; } catch (e) { fin(); }
        };
        r.onerror = r.onblocked = () => res();
      } catch (e) { res(); }
    });
  }
  /** Al conectar la carpeta: si hubo purga / restauración que este equipo no ha visto, descarta lo local.
      limpiar() = lo propio de cada programa. Devuelve true si se limpió. */
  async function revisarEpoca(raiz, programa, limpiar) {
    if (!raiz) return false;
    const ep = await leerJson(raiz, EPOCA); if (!ep || !ep.id) return false;
    const k = `qx_epoca_${programa}`; let vista = null; try { vista = localStorage.getItem(k); } catch (e) { /* nada */ }
    if (vista === ep.id) return false;
    await borrarJournal();
    try { if (limpiar) await limpiar(ep); } catch (e) { console.warn('limpiar equipo', e); }
    try { localStorage.setItem(k, ep.id); } catch (e) { /* nada */ }
    return true;
  }
  /** Marca como vista la época actual (en el equipo que purgó o restauró, para no limpiar dos veces) */
  async function verEpoca(raiz, programa) { const ep = await leerJson(raiz, EPOCA); if (ep && ep.id) try { localStorage.setItem(`qx_epoca_${programa}`, ep.id); } catch (e) { /* nada */ } }

  /* ---------- Acomodar duplicados de la raíz (error de Mobile anterior) ---------- */
  async function juntar(origen, destino) {
    for await (const [n, h] of origen.entries()) {
      if (h.kind === 'directory') { await juntar(h, await sub(destino, n, true)); continue; }
      const fo = await h.getFile();
      let fd = null; try { fd = await (await destino.getFileHandle(n)).getFile(); } catch (e) { fd = null; }
      if (!fd) { await escribirEn(destino, n, await fo.arrayBuffer()); continue; }
      if (/\.txt$/i.test(n)) { // capturas: se juntan los renglones que falten
        const a = (await fd.text()).replace(/\r/g, ''), b = (await fo.text()).replace(/\r/g, '');
        const ya = new Set(a.split('\n')), extra = b.split('\n').filter((l) => l && !ya.has(l));
        if (extra.length) await escribirEn(destino, n, a.replace(/\n*$/, '\n') + extra.join('\n') + '\n');
      } // otros (Config, Seguridad…): se queda el de Manager Sequence, que es el que usan Manager y Mobile
    }
  }
  async function escribirEn(dir, n, datos) { const fh = await dir.getFileHandle(n, { create: true }), w = await fh.createWritable({ keepExistingData: false }); try { await w.write(datos); await w.close(); } catch (e) { try { await w.abort(); } catch (x) { /* nada */ } throw e; } }
  async function acomodarRaiz(raiz) {
    if (!raiz) return 0; let n = 0, ms = null;
    for (const nom of RAIZ_DUP) {
      const d = await sub(raiz, nom, false); if (!d) continue;
      ms = ms || await sub(raiz, MS, true);
      await juntar(d, await sub(ms, nom, true)); await quitar(raiz, nom); n++;
    }
    for (const [nom, h] of await arr(raiz.entries())) { // capturas sueltas en la raíz
      if (h.kind !== 'file' || !CAPTURA_RE.test(nom)) continue;
      ms = ms || await sub(raiz, MS, true);
      const tmp = { entries: async function* () { yield [nom, h]; } };
      await juntar(tmp, ms); await quitar(raiz, nom); n++;
    }
    return n;
  }

  /* ---------- Restaurar ---------- */
  async function restaurar(raiz, fuente, ctx = {}) {
    paso(ctx, 'Leyendo el respaldo…');
    const ent = await zipLeer(fuente);
    const man = ent.find((e) => e.path === MANIFIESTO);
    if (!man && !ent.some((e) => /^(usuarios|Manager Sequence|Surtido ESC)\//.test(e.path))) throw new Error('Ese .zip no es un respaldo de QORVEX.');
    const vacia = G.QXAuth ? await G.QXAuth.needsFirst(raiz) : false;
    let previo = null;
    if (!vacia) { paso(ctx, 'Respaldando lo actual antes de restaurar…'); previo = await respaldar(raiz, { ...ctx, motivo: 'antes-restaurar' }); }
    let n = 0; const lst = ent.filter((e) => e.path !== MANIFIESTO && !NO_RESTAURAR.some((re) => re.test(e.path)) && !e.path.split('/').some((p) => p === '..' || p === ''));
    for (const e of lst) { await escribir(raiz, e.path, e.data); n++; if (n % 20 === 0) paso(ctx, `Restaurando ${n} de ${lst.length} archivos…`); }
    await marcarEpoca(raiz, 'restauracion', ctx); await verEpoca(raiz, ctx.programa || '');
    let info = null; try { info = man ? JSON.parse(deco.decode(man.data)) : null; } catch (e) { /* nada */ }
    return { archivos: n, previo, info };
  }

  /* ---------- Purgar: solo datos operativos ---------- */
  const CONSERVA_MS = (path) => /^Ajustes\//i.test(path) && !/^Ajustes\/Sesiones\//i.test(path) || /\.(xlsx|xlsm|xls|csv)$/i.test(path) || /^LEEME[^/]*\.txt$/i.test(path);
  const CONSERVA_SE = (path) => /^(config|catalogos)\.json$/i.test(path) || /^logo_[^/]+\.(png|jpe?g|svg|webp|gif)$/i.test(path) || /^usuarios\.json$/i.test(path);
  async function vaciarCarpeta(dir, conserva, pre = '') {
    let n = 0;
    for (const [nom, h] of await arr(dir.entries())) {
      const p = pre + nom;
      if (h.kind === 'directory') { n += await vaciarCarpeta(h, conserva, p + '/'); if (!(await tieneAlgo(h))) await quitar(dir, nom); }
      else if (!conserva(p)) { await quitar(dir, nom); n++; }
    }
    return n;
  }
  async function arr(it) { const a = []; for await (const x of it) a.push(x); return a; }
  async function tieneAlgo(d) { for await (const x of d.keys()) { return !!x; } return false; }
  async function purgar(raiz, ctx = {}) {
    paso(ctx, 'Respaldando todo antes de purgar…');
    const previo = await respaldar(raiz, { ...ctx, motivo: 'antes-purga' }); // si falla, no se borra nada
    paso(ctx, 'Acomodando carpetas…'); await acomodarRaiz(raiz);
    let n = 0;
    const ms = await sub(raiz, MS, false);
    if (ms) { paso(ctx, 'Purgando Manager Sequence…'); n += await vaciarCarpeta(ms, CONSERVA_MS); }
    const se = await sub(raiz, SE, false);
    if (se) {
      paso(ctx, 'Purgando Surtido ESC…');
      n += await vaciarCarpeta(se, CONSERVA_SE);
      // usuarios.json de Surtido: se quitan los montacarguistas (las cuentas de QORVEX están en usuarios/)
      const us = await leerJson(se, 'usuarios.json');
      if (Array.isArray(us)) await escribirEn(se, 'usuarios.json', JSON.stringify(us.filter((u) => u && u.rol !== 'montacarguista'), null, 2));
      const nuevos = { 'estado.json': { folios: {}, foliosHoja: {}, foliosCorto: {}, corrida: 0 }, 'seguimiento.json': { tickets: [] }, 'corridas.json': [], 'discrepancias.json': { casos: [], hechos: {} }, 'claves.json': {} };
      for (const [k, v] of Object.entries(nuevos)) await escribirEn(se, k, JSON.stringify(v, null, 2));
    }
    await marcarEpoca(raiz, 'purga', ctx); await verEpoca(raiz, ctx.programa || '');
    return { archivos: n, previo };
  }

  /* ---------- Interfaz (misma en los 3 programas) ---------- */
  const css = document.createElement('style');
  css.textContent = `
.qxr{display:flex;flex-direction:column;gap:12px;font-size:13.5px;line-height:1.45}
.qxr h3{margin:0;font-size:16px}.qxr .qxr-mut{opacity:.72;font-size:12.5px}
.qxr-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.qxr-row .qxr-sp{flex:1}
.qxr-box{border:1px solid rgba(127,149,184,.35);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:8px}
.qxr-b{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:36px;padding:0 14px;border-radius:8px;border:1px solid rgba(127,149,184,.55);background:transparent;color:inherit;font:inherit;font-weight:600;cursor:pointer;white-space:nowrap}
.qxr-b:hover{border-color:#1E88FF}.qxr-b:disabled{opacity:.45;cursor:not-allowed}
.qxr-b.p{background:#0E4FD8;border-color:#0E4FD8;color:#fff}.qxr-b.p:hover{background:#1E5FE6}
.qxr-b.d{border-color:#DC2626;color:#DC2626}.qxr-b.d:hover{background:rgba(220,38,38,.1)}
.qxr-b.s{min-height:28px;padding:0 10px;font-size:12.5px}
.qxr-ok{color:#16A34A;font-weight:700}.qxr-warn{color:#D97706;font-weight:700}.qxr-bad{color:#DC2626;font-weight:700}
.qxr-t{width:100%;border-collapse:collapse;font-size:12.5px}.qxr-t td,.qxr-t th{padding:6px 8px;border-bottom:1px solid rgba(127,149,184,.22);text-align:left}
.qxr-t th{font-size:11px;text-transform:uppercase;letter-spacing:.05em;opacity:.7}
.qxr-tag{display:inline-block;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:700;border:1px solid rgba(127,149,184,.45)}
.qxr-danger{border-color:rgba(220,38,38,.45);background:rgba(220,38,38,.05)}
.qxr-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(5,10,22,.62);display:flex;align-items:center;justify-content:center;padding:20px;font-family:"Segoe UI",Inter,system-ui,sans-serif}
.qxr-dlg{background:#fff;color:#0A1628;border-radius:14px;width:min(520px,100%);padding:20px 22px;box-shadow:0 24px 64px rgba(0,0,0,.45);display:flex;flex-direction:column;gap:12px;font-size:14px;line-height:1.5}
html[data-theme=dark] .qxr-dlg{background:#111D33;color:#EDF2F9;border:1px solid rgba(160,178,205,.25)}
.qxr-dlg h4{margin:0;font-size:17px}.qxr-dlg input{height:40px;border-radius:8px;border:1px solid rgba(127,149,184,.6);padding:0 10px;font:inherit;background:transparent;color:inherit}
.qxr-dlg .qxr-row{justify-content:flex-end}
.qxr-bar{position:fixed;right:18px;bottom:18px;z-index:2147482500;max-width:420px;background:#111D33;color:#EDF2F9;border:1px solid rgba(34,211,245,.35);border-radius:12px;padding:12px 14px;box-shadow:0 12px 40px rgba(0,0,0,.4);display:flex;flex-direction:column;gap:8px;font:13.5px/1.45 "Segoe UI",Inter,system-ui,sans-serif}
.qxr-bar .qxr-b{color:#EDF2F9}`;
  (document.head || document.documentElement).appendChild(css);

  let ovEl = null;
  function paso(ctx, txt) { if (ctx && ctx.silencioso) return; if (!ovEl) { ovEl = document.createElement('div'); ovEl.className = 'qxr-ov'; ovEl.innerHTML = '<div class="qxr-dlg"><h4>QORVEX · Respaldos</h4><div class="qxr-p"></div></div>'; document.body.appendChild(ovEl); } ovEl.querySelector('.qxr-p').textContent = txt; }
  function finPaso() { if (ovEl) { ovEl.remove(); ovEl = null; } }
  /** Ventana de confirmación propia. escribir = texto que hay que teclear para habilitar el botón */
  function confirmar({ titulo, html, ok = 'Aceptar', peligro, escribir: palabra }) {
    return new Promise((res) => {
      const o = document.createElement('div'); o.className = 'qxr-ov';
      o.innerHTML = `<div class="qxr-dlg" role="dialog" aria-modal="true"><h4>${esc(titulo)}</h4><div>${html}</div>${palabra ? `<label>Escribe <b>${esc(palabra)}</b> para confirmar<input class="qxr-in" autocomplete="off" spellcheck="false" style="width:100%;margin-top:6px"></label>` : ''}<div class="qxr-row"><button class="qxr-b" data-x="0">Cancelar</button><button class="qxr-b ${peligro ? 'd' : 'p'}" data-x="1" ${palabra ? 'disabled' : ''}>${esc(ok)}</button></div></div>`;
      document.body.appendChild(o);
      const b = o.querySelector('[data-x="1"]'), inp = o.querySelector('.qxr-in');
      if (inp) { inp.oninput = () => { b.disabled = inp.value.trim().toUpperCase() !== palabra; }; setTimeout(() => inp.focus(), 30); }
      o.onclick = (e) => { const x = e.target.closest('[data-x]'); if (x && !x.disabled) { o.remove(); res(x.dataset.x === '1'); } };
    });
  }
  function aviso(titulo, html) { return confirmar({ titulo, html, ok: 'Entendido' }); }
  function elegirZip() {
    return new Promise((res) => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.zip,application/zip'; i.style.display = 'none';
      i.onchange = () => { res(i.files[0] || null); i.remove(); }; document.body.appendChild(i); i.click();
    });
  }
  const MOT = { diario: 'Diario', manual: 'Manual', 'antes-purga': 'Antes de purgar', 'antes-restaurar': 'Antes de restaurar' };

  /** Restaurar desde un .zip elegido a mano (también en una carpeta QORVEX vacía, para mudarse) */
  async function restaurarArchivo(raiz, ctx = {}, archivo) {
    if (!raiz) throw new Error('Primero conecta la carpeta QORVEX.');
    const f = archivo || await elegirZip(); if (!f) return false;
    const vacia = G.QXAuth ? await G.QXAuth.needsFirst(raiz) : false;
    if (!(await confirmar({ titulo: 'Restaurar respaldo', peligro: true, ok: 'Restaurar',
      html: `<p>Se restaurará <b>${esc(f.name)}</b> en la carpeta <b>${esc(raiz.name)}</b>: usuarios, configuraciones y datos de los 3 programas.</p>${vacia ? '<p>La carpeta está vacía: no hace falta respaldar antes.</p>' : '<p>Antes se hace un <b>respaldo de lo actual</b>. Lo que tiene la carpeta y no viene en el respaldo se conserva.</p>'}<p class="qxr-mut">Pide a todos que cierren QORVEX Manager, Mobile y Surtido mientras se restaura. Al terminar, cada equipo descarta sus capturas pendientes al abrir.</p>` }))) return false;
    try {
      const r = await restaurar(raiz, f, ctx); finPaso();
      await aviso('Restauración terminada', `<p>Se restauraron <b>${r.archivos}</b> archivos${r.info ? ` del respaldo del <b>${esc(new Date(r.info.fecha).toLocaleString('es-MX'))}</b>` : ''}.</p>${r.previo ? `<p class="qxr-mut">Lo anterior quedó en <b>${esc(r.previo.nombre)}</b>.</p>` : ''}<p>El programa se volverá a abrir.</p>`);
      if (ctx.alTerminar) ctx.alTerminar('restaurar'); else location.reload();
      return true;
    } catch (e) { finPaso(); await aviso('No se pudo restaurar', `<p class="qxr-bad">${esc(e.message)}</p>`); return false; }
  }

  /** Panel de Configuración → Respaldos. ctx = { raiz: () => dir, usuario, programa, master, alTerminar } */
  async function panel(el, ctx) {
    if (!el) return;
    const raiz = typeof ctx.raiz === 'function' ? ctx.raiz() : ctx.raiz;
    const h = await carpeta(), pm = await permiso(h), L = pm === 'granted' ? await lista() : [];
    const ult = L[0], hoy = ymd(), diarioHoy = L.some((r) => r.motivo === 'diario' && r.fecha === hoy);
    el.innerHTML = `<div class="qxr">
      <div class="qxr-row"><h3>Respaldos del ecosistema</h3><span class="qxr-sp"></span><span class="qxr-tag">👑 Solo Admin master</span></div>
      <div class="qxr-mut">Un .zip con toda la carpeta <b>${esc(raiz ? raiz.name : 'QORVEX')}</b> (usuarios, configuraciones y datos de Manager, Mobile y Surtido). Se hace uno diario al abrir el primer programa del día y se guardan ${RET_DIAS} días.</div>
      <div class="qxr-box"><div class="qxr-row"><span>Carpeta de respaldo en este equipo: ${h ? `<b>${esc(h.name)}</b> ${pm === 'granted' ? '<span class="qxr-ok">· autorizada</span>' : '<span class="qxr-warn">· falta autorizar</span>'}` : '<span class="qxr-warn">sin elegir</span>'}</span><span class="qxr-sp"></span>
        ${h && pm !== 'granted' ? '<button class="qxr-b p" data-r="aut">Autorizar</button>' : ''}<button class="qxr-b" data-r="dir">${h ? 'Cambiar carpeta' : 'Elegir carpeta de respaldo'}</button></div>
        <div class="qxr-mut">Debe estar fuera de QORVEX (Documentos, un disco externo u otra nube) para que sirva si algo le pasa a OneDrive. Se recuerda en este equipo; los demás equipos pueden elegir la suya.</div></div>
      <div class="qxr-box"><div class="qxr-row"><span>Último respaldo: ${ult ? `<b>${esc(ult.fecha)} ${esc(ult.hora)}</b> · ${MOT[ult.motivo]} · ${tam(ult.size)}` : '<span class="qxr-warn">ninguno</span>'} ${pm === 'granted' ? (diarioHoy ? '<span class="qxr-ok">· diario de hoy listo</span>' : '<span class="qxr-warn">· falta el diario de hoy</span>') : ''}</span><span class="qxr-sp"></span>
        <button class="qxr-b p" data-r="now" ${pm === 'granted' && raiz ? '' : 'disabled'}>Respaldar ahora</button></div>
        ${L.length ? `<table class="qxr-t"><tr><th>Respaldo</th><th>Tipo</th><th>Tamaño</th><th></th></tr>${L.slice(0, 12).map((r, i) => `<tr><td>${esc(r.fecha)} ${esc(r.hora)}</td><td>${MOT[r.motivo]}</td><td>${tam(r.size)}</td><td style="text-align:right"><button class="qxr-b s" data-rest="${i}">Restaurar</button></td></tr>`).join('')}</table>${L.length > 12 ? `<div class="qxr-mut">y ${L.length - 12} más en la carpeta de respaldo.</div>` : ''}` : ''}
        <div class="qxr-row"><span class="qxr-mut">¿Mudas la carpeta o el respaldo está en otro lugar?</span><span class="qxr-sp"></span><button class="qxr-b" data-r="file" ${raiz ? '' : 'disabled'}>Restaurar desde un archivo .zip…</button></div></div>
      <div class="qxr-box qxr-danger"><div class="qxr-row"><b class="qxr-bad">Purgar: empezar de cero</b><span class="qxr-sp"></span><button class="qxr-b d" data-r="purge" ${raiz ? '' : 'disabled'}>Purgar…</button></div>
        <div class="qxr-mut">Primero se hace un respaldo completo. Luego se borran los datos operativos de los 3 programas: capturas, planes, correcciones, etiquetas, tickets, historial, inventarios, auditorías y discrepancias; los folios vuelven a empezar. <b>Se conservan</b> usuarios y permisos, configuraciones, catálogos de Surtido y los archivos de Excel.</div></div>
    </div>`;
    const re = () => panel(el, ctx), base = { programa: ctx.programa, usuario: ctx.usuario };
    const on = (s, fn) => { const b = el.querySelector(s); if (b) b.onclick = async () => { try { await fn(b); } catch (e) { finPaso(); await aviso('Respaldos', `<p class="qxr-bad">${esc(e.message)}</p>`); re(); } }; };
    on('[data-r="dir"]', async () => { if (await elegir(raiz)) { await permiso(await carpeta(), true); re(); } });
    on('[data-r="aut"]', async () => { await permiso(h, true); re(); });
    on('[data-r="now"]', async () => { const r = await respaldar(raiz, { ...base, motivo: 'manual' }); finPaso(); await retencion(); await aviso('Respaldo listo', `<p><b>${esc(r.nombre)}</b> · ${r.archivos} archivos · ${tam(r.zip)}</p>`); re(); });
    on('[data-r="file"]', async () => { await restaurarArchivo(raiz, { ...base, alTerminar: ctx.alTerminar }); });
    el.querySelectorAll('[data-rest]').forEach((b) => { b.onclick = async () => { try { const r = L[+b.dataset.rest]; await restaurarArchivo(raiz, { ...base, alTerminar: ctx.alTerminar }, await r.handle.getFile()); } catch (e) { await aviso('Respaldos', `<p class="qxr-bad">${esc(e.message)}</p>`); } }; });
    on('[data-r="purge"]', async () => {
      if (!ctx.master) throw new Error('Solo el Admin master puede purgar.');
      if (!h) throw new Error('Primero elige la carpeta de respaldo: la purga siempre respalda antes.');
      if (!(await confirmar({ titulo: 'Purgar: empezar de cero', peligro: true, ok: 'Respaldar y purgar', escribir: 'PURGAR',
        html: `<p>Se borrarán los <b>datos operativos</b> de Manager, Mobile y Surtido en <b>${esc(raiz.name)}</b>. Antes se guarda un respaldo completo en <b>${esc(h.name)}</b>.</p><p>Se conservan usuarios y permisos, configuraciones, catálogos de Surtido y los Excel.</p><p class="qxr-mut">Pide a todos que cierren los programas. Cada equipo descartará sus capturas pendientes al volver a abrir.</p>` }))) return;
      const r = await purgar(raiz, { ...base, pedir: true }); finPaso();
      await aviso('Purga terminada', `<p>Se borraron <b>${r.archivos}</b> archivos de datos operativos.</p><p class="qxr-mut">Respaldo previo: <b>${esc(r.previo.nombre)}</b>.</p><p>El programa se volverá a abrir.</p>`);
      if (ctx.alTerminar) ctx.alTerminar('purgar'); else location.reload();
    });
  }

  /** Después de iniciar sesión: respaldo diario. Si falta autorizar la carpeta y es el Admin master, muestra un aviso con botón. */
  async function alEntrar(raiz, ctx = {}) {
    try {
      const r = await diario(raiz, { ...ctx, silencioso: true });
      if (r.estado !== 'permiso' && r.estado !== 'error') return r;
      if (!ctx.master) return r;
      const k = `qxr_aviso_${ymd()}`; try { if (sessionStorage.getItem(k)) return r; sessionStorage.setItem(k, '1'); } catch (e) { /* nada */ }
      const bar = document.createElement('div'); bar.className = 'qxr-bar';
      bar.innerHTML = r.estado === 'permiso'
        ? '<b>Respaldo diario pendiente</b><span>El navegador pide autorizar la carpeta de respaldo en este equipo.</span><div class="qxr-row"><span class="qxr-sp"></span><button class="qxr-b" data-x="0">Ahora no</button><button class="qxr-b p" data-x="1">Autorizar y respaldar</button></div>'
        : `<b>No se pudo hacer el respaldo diario</b><span>${esc(r.msg || '')}</span><div class="qxr-row"><span class="qxr-sp"></span><button class="qxr-b" data-x="0">Cerrar</button></div>`;
      document.body.appendChild(bar);
      bar.onclick = async (e) => {
        const x = e.target.closest('[data-x]'); if (!x) return;
        if (x.dataset.x === '0') return bar.remove();
        bar.querySelector('span').textContent = 'Respaldando…';
        const s = await diario(raiz, { ...ctx, pedir: true, silencioso: true });
        bar.querySelector('span').textContent = s.estado === 'ok' ? `Listo: ${s.nombre}` : s.estado === 'hecho' ? 'El respaldo de hoy ya estaba hecho.' : 'No se autorizó la carpeta de respaldo.';
        bar.querySelector('.qxr-row').innerHTML = '<span class="qxr-sp"></span><button class="qxr-b" data-x="0">Cerrar</button>';
      };
      return r;
    } catch (e) { console.warn('respaldo diario', e); return { estado: 'error' }; }
  }

  G.QXRespaldo = { RET_DIAS, EPOCA, carpeta, elegir, permiso, respaldar, diario, alEntrar, lista, retencion, restaurar, restaurarArchivo, purgar, acomodarRaiz, revisarEpoca, verEpoca, panel, zipCrear, zipLeer, _crc32: crc32 };
})(window);
