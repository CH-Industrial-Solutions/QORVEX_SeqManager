/*! QORVEX · © 2026 CH Industrial Solutions · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   carpeta.js — conexión a la carpeta Data Base y carpeta Ajustes (V 13.07)
   Mismo archivo en QORVEX Manager y QORVEX MOBILE.

   Al abrir:
     1. Se recupera la referencia a la carpeta guardada en el navegador (IndexedDB).
     2. probe() revisa si la carpeta sigue disponible y si hay permiso de lectura y escritura.
        'ok'     → se conecta sola, sin preguntar.
        'prompt' → el navegador pide permiso: un solo botón «Reconectar» (se conserva la referencia).
        'gone'   → la carpeta ya no existe: hay que elegir otra.
        'none'   → no hay carpeta guardada.
   - IndexedDB solo guarda la REFERENCIA a la carpeta. Si se borran los datos del sitio
     (historial, «Borrar datos de navegación», modo incógnito) la referencia se pierde y
     hay que volver a elegir la carpeta: ningún navegador permite evitarlo.
   - Se pide almacenamiento persistente (navigator.storage.persist) para que el navegador
     no la borre por falta de espacio. Si IndexedDB falla, se muestra un aviso visible.

   Carpeta Ajustes (dentro de Data Base):
     Ajustes\Config_QORVEX.json   configuración, usuarios y contraseñas cifradas
     Ajustes\Seguridad\           Admin master
     Ajustes\Usuarios\<EMP>.json  primer y último inicio de cada usuario en QORVEX Manager
   Los archivos de versiones anteriores (Config_QORVEX.json y Seguridad\ en la raíz) se
   copian a Ajustes una sola vez y se dejan donde estaban como respaldo.
   ===================================================================== */
(function (G) {
  'use strict';
  const AJ = 'Ajustes', CFG = 'Config_QORVEX.json', SEG = 'Seguridad', MF = 'admin_master.json', USR = 'Usuarios';
  const LEEME = [
    'QORVEX · carpeta Ajustes (V 13.07)',
    '===================================',
    'Config_QORVEX.json ...... configuracion, usuarios y contrasenas CIFRADAS (va sellado).',
    'Seguridad\\admin_master.json ... Admin master. No lo borres.',
    'Usuarios\\<No. empleado>.json .. primer y ultimo inicio de cada usuario en QORVEX Manager.',
    '',
    'NO edites estos archivos a mano ni con Excel. QORVEX los mantiene.',
    'Los Config_QORVEX.json y Seguridad de la raiz de Data Base son la copia anterior a la',
    'V 13.07: ya no se usan y se pueden borrar cuando todas las PCs y tabletas tengan la V 13.07.',
  ].join('\r\n');

  const isNF = (e) => e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError');
  async function sub(dir, name, create) { try { return await dir.getDirectoryHandle(name, { create: !!create }); } catch (e) { if (isNF(e) || !create) return null; throw e; } }
  async function readText(dirH, name) {
    try { const fh = await dirH.getFileHandle(name); const f = await fh.getFile(); return { text: (await f.text()).replace(/^﻿/, ''), lastModified: f.lastModified, name }; }
    catch (e) { if (isNF(e)) return null; throw e; }
  }
  async function writeText(dirH, name, text) {
    const fh = await dirH.getFileHandle(name, { create: true }); const w = await fh.createWritable();
    try { await w.write(text); await w.close(); } catch (e) { try { await w.abort(); } catch (x) { /* nada */ } throw e; }
  }
  const canWrite = async (dir) => { try { return dir.queryPermission ? (await dir.queryPermission({ mode: 'readwrite' })) === 'granted' : true; } catch (e) { return false; } };

  /* ---------- Estado de la carpeta guardada ---------- */
  async function probe(h) {
    if (!h) return 'none';
    let p = 'prompt';
    try { p = h.queryPermission ? await h.queryPermission({ mode: 'readwrite' }) : 'granted'; } catch (e) { return 'gone'; }
    if (p !== 'granted') return 'prompt';
    try { for await (const x of h.values()) { void x; break; } return 'ok'; } // ¿sigue existiendo?
    catch (e) { return e && e.name === 'NotAllowedError' ? 'prompt' : 'gone'; }
  }
  /** Revisa que la carpeta siga disponible después de dar permiso */
  async function alive(h) { try { for await (const x of h.values()) { void x; break; } return true; } catch (e) { return false; } }

  /* ---------- Almacenamiento del navegador ---------- */
  let storeBad = false, persistState = '';
  async function persist() {
    try {
      if (!navigator.storage || !navigator.storage.persist) { persistState = 'na'; return persistState; }
      persistState = (await navigator.storage.persisted()) || (await navigator.storage.persist()) ? 'si' : 'no';
    } catch (e) { persistState = 'no'; }
    return persistState;
  }
  /** Aviso visible: el navegador no está recordando la carpeta */
  function warnStore(err) {
    if (storeBad) return; storeBad = true;
    console.warn('IndexedDB', err);
    const show = () => {
      if (document.getElementById('qxStoreWarn')) return;
      const d = document.createElement('div'); d.id = 'qxStoreWarn';
      d.style.cssText = 'position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2147483000;max-width:min(680px,94vw);background:#7C2D12;color:#FFF7ED;border:1px solid #FB923C;border-radius:12px;padding:10px 40px 10px 14px;font:600 13.5px/1.45 "Segoe UI",Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.35)';
      d.innerHTML = '⚠ Este navegador <b>no está guardando</b> la carpeta Data Base (almacenamiento del sitio bloqueado, lleno o en modo incógnito). QORVEX funciona, pero tendrás que elegir la carpeta cada vez que lo abras. <button type="button" aria-label="Cerrar" style="position:absolute;right:8px;top:6px;background:none;border:0;color:inherit;font-size:20px;cursor:pointer">×</button>';
      d.querySelector('button').onclick = () => d.remove();
      document.body.append(d);
    };
    if (document.body) show(); else document.addEventListener('DOMContentLoaded', show);
  }

  /* ---------- Ajustes ---------- */
  const migrated = new WeakSet();
  /** Copia la configuración y Seguridad de la raíz a Ajustes (una vez). Necesita permiso de escritura */
  async function migrate(dir) {
    if (!dir || migrated.has(dir) || !(await canWrite(dir))) return false;
    migrated.add(dir);
    let moved = false;
    try {
      const aj = await sub(dir, AJ, true);
      if (!(await readText(aj, CFG))) { const old = await readText(dir, CFG); if (old) { await writeText(aj, CFG, old.text); moved = true; } }
      const seg = await sub(aj, SEG, true);
      if (!(await readText(seg, MF))) { const os = await sub(dir, SEG, false); const om = os && (await readText(os, MF)); if (om) { await writeText(seg, MF, om.text); moved = true; } }
      if (!(await readText(aj, 'LEEME.txt'))) await writeText(aj, 'LEEME.txt', LEEME);
    } catch (e) { migrated.delete(dir); console.warn('Ajustes', e); }
    return moved;
  }
  /** Config_QORVEX.json: Ajustes primero; si no, la de la raíz (versiones anteriores).
      V 14.5: si quedó dañada (corte de luz, OneDrive a medias) se usa la copia Config_QORVEX.bak.json */
  const BAK = 'Config_QORVEX.bak.json';
  const jsonOk = (t) => { try { JSON.parse(t); return true; } catch (e) { return false; } };
  async function cfgRead(dir) {
    const aj = await sub(dir, AJ, false);
    const r = aj && (await readText(aj, CFG));
    if (r && jsonOk(r.text)) return { ...r, where: AJ };
    if (aj) { const b = await readText(aj, BAK); if (b && jsonOk(b.text)) { console.warn('Config_QORVEX.json dañado: se usa la copia', BAK); return { ...b, where: AJ, fromBak: true }; } }
    if (r) return { ...r, where: AJ }; // dañado y sin copia: que el que llama muestre el error
    const o = await readText(dir, CFG);
    return o ? { ...o, where: 'raiz' } : null;
  }
  /** Escribe Config_QORVEX.json: antes guarda la versión buena en Config_QORVEX.bak.json y después comprueba lo escrito.
      opts.base = lastModified leído: si otro equipo la cambió entretanto, error 'QXConflict' (el que llama vuelve a leer y reintenta) */
  async function cfgWrite(dir, text, opts = {}) {
    await migrate(dir); const aj = await sub(dir, AJ, true);
    const cur = await readText(aj, CFG);
    if (opts.base && cur && cur.lastModified !== opts.base) { const e = new Error('Otro equipo cambió la configuración al mismo tiempo'); e.name = 'QXConflict'; throw e; }
    if (cur && jsonOk(cur.text)) { try { await writeText(aj, BAK, cur.text); } catch (e) { console.warn('copia de la configuración', e); } }
    await writeText(aj, CFG, text);
    const back = await readText(aj, CFG);
    if (!back || back.text !== text.replace(/^﻿/, '')) throw new Error('Verificación: Config_QORVEX.json no quedó como se escribió; se conserva la copia Config_QORVEX.bak.json');
  }
  /** Carpeta de Seguridad (Ajustes\Seguridad); para leer acepta la de la raíz de versiones anteriores */
  async function segDir(dir, create) {
    const aj = await sub(dir, AJ, !!create); const s = aj && (await sub(aj, SEG, !!create));
    if (s || create) return s;
    return sub(dir, SEG, false);
  }
  /* ---------- Usuarios (primer inicio en el Manager) ---------- */
  const uname = (emp) => `${String(emp || '').toUpperCase().replace(/[^A-Z0-9_-]/g, '_')}.json`;
  async function userSeen(dir, emp) {
    try { const aj = await sub(dir, AJ, false); const u = aj && (await sub(aj, USR, false)); return !!(u && (await readText(u, uname(emp)))); } catch (e) { return false; }
  }
  async function userMark(dir, me, extra) {
    if (!dir || !me || !(await canWrite(dir))) return;
    try {
      const u = await sub(await sub(dir, AJ, true), USR, true), n = uname(me.emp), prev = await readText(u, n);
      let o = {}; try { o = prev ? JSON.parse(prev.text) : {}; } catch (e) { o = {}; }
      const now = new Date().toISOString();
      o = { emp: String(me.emp).toUpperCase(), name: me.name || o.name || '', primerInicio: o.primerInicio || now, ultimoInicio: now, ...(extra || {}) };
      await writeText(u, n, JSON.stringify(o, null, 2));
    } catch (e) { console.warn('Ajustes/Usuarios', e); }
  }

  G.QXcarpeta = { AJ, CFG, probe, alive, persist, warnStore, get storeBad() { return storeBad; }, get persistState() { return persistState; }, migrate, cfgRead, cfgWrite, segDir, userSeen, userMark, readText, writeText, sub };
})(window);
