/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   acceso.js — modo EDITOR / CONSULTA del Manager
   - Solo una persona a la vez puede entrar como Editor: al entrar se
     escribe QORVEX_Motor_en_uso.json en la carpeta (quién, desde cuándo y
     un "latido" cada minuto).
   - Si alguien más es Editor, los demás entran en modo Consulta: ven todo
     (DATA, dashboard, productividad…) pero no pueden guardar nada.
   - Sin movimiento por N minutos (Configuración, 30 por defecto) el modo
     Editor se cierra solo y libera el lugar para otra persona.
   - Si el latido tiene más de 3 minutos (por ejemplo, se apagó la PC del
     Editor) el lugar se considera libre.
   ===================================================================== */
(function (App) {
  const { $, esc, toast } = App;
  const FILE = 'QORVEX_Motor_en_uso.json';
  const STALE = 3 * 60e3, BEAT = 60e3;
  const devId = (() => { try { let v = localStorage.getItem('qx_motor_dev'); if (!v) { v = Math.random().toString(36).slice(2, 10); localStorage.setItem('qx_motor_dev', v); } return v; } catch (e) { return 'pc'; } })();
  const M = { mode: '', who: '', since: 0, beatT: null, idleT: null, last: Date.now(), warned: false };

  const canEdit = () => M.mode === 'editor';
  const who = () => M.who;
  const mode = () => M.mode;
  const fTime = (ts) => new Date(ts).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

  async function readLock() {
    try { const r = await App.txt.readOpt(App.S.dir, FILE); return r ? JSON.parse(r.text) : null; } catch (e) { return null; }
  }
  const fresh = (l) => l && !l.released && Date.now() - (l.beat || 0) < STALE;
  async function writeLock(released) {
    const l = { who: M.who, dev: devId, since: M.since, beat: Date.now(), released: !!released };
    await App.txt.writeWhole(App.S.dir, FILE, JSON.stringify(l, null, 2));
  }

  /** Pantalla de entrada: Editor o Consulta */
  async function enter() {
    stopTimers();
    const S = App.S, cfg = App.cfg.get();
    const l = await readLock();
    const busy = fresh(l) && l.dev !== devId;
    const me = App.auth.user(), can = App.auth.canEditor();
    const a = await App.modal({ title: `Entrar a QORVEX · ${esc(me ? me.name : '')}`, wide: true, body: `
      ${busy ? `<div class="banner warn"><b>${esc(l.who || 'Otra persona')}</b> está trabajando en QORVEX como <b>Editor</b> desde las ${fTime(l.since)} (última actividad ${fTime(l.beat)}). Puedes entrar en <b>modo Consulta</b> para ver la información y la productividad.</div>` : ''}
      <div class="opt-list">
        <label class="opt ${busy || !can ? 'dis' : ''}"><input type="radio" name="md" value="editor" ${busy || !can ? 'disabled' : 'checked'}><span><b>Editor</b><br>
          <small>Carga Planes, guarda en los archivos, corrige capturas y agrega duplicados${App.auth.canCfg() ? '; también CONFIGURACIÓN (según los permisos de tu rol)' : ''}. Solo una persona a la vez. Se cierra solo tras ${cfg.motor.idleMin} minutos sin movimiento.</small></span></label>
        <label class="opt"><input type="radio" name="md" value="consulta" ${busy || !can ? 'checked' : ''}><span><b>Consulta</b><br>
          <small>Ve DATA, dashboard, Validación, Secuencia y productividad. No guarda nada.</small></span></label>
      </div>`,
      buttons: [{ t: 'Entrar', cls: 'primary', fn: (el) => ({ md: $('input[name=md]:checked', el).value }) }] });
    const pick = a || { md: 'consulta' };
    M.who = me ? `${me.name}${me.master ? '' : ` (${me.emp})`}` : '';
    if (pick.md === 'editor') {
      const l2 = await readLock(); // otra revisión justo antes de tomar el lugar
      if (fresh(l2) && l2.dev !== devId) { toast(`${l2.who} acaba de entrar como Editor. Entraste en modo Consulta.`, 'warn', 6000); M.mode = 'consulta'; }
      else {
        try { M.mode = 'editor'; M.since = Date.now(); if (!(await App.fs.ensurePermission(S.dir))) throw new Error('sin permiso de escritura'); await writeLock(false); }
        catch (e) { M.mode = 'consulta'; toast(`No se pudo tomar el modo Editor: ${e.message}`, 'err', 6000); }
      }
    } else M.mode = 'consulta';
    startTimers();
    App.ui.render();
    toast(M.mode === 'editor' ? `Modo Editor · ${M.who}` : 'Modo Consulta: solo lectura', M.mode === 'editor' ? 'ok' : 'info');
  }

  /** V 13.07: entrada directa en modo Consulta (sin preguntar). Para editar: botón de modo (Editor) */
  async function enterQuiet() {
    stopTimers();
    const me = App.auth.user();
    M.who = me ? `${me.name}${me.master ? '' : ` (${me.emp})`}` : '';
    M.mode = 'consulta';
    startTimers();
    if (App.auth.canEditor()) toast('Modo Consulta · para cargar Planes o guardar toca el botón «Consulta» del menú para entrar como Editor.', 'info', 6000);
  }

  /** Libera el lugar de Editor (al salir o por inactividad) */
  async function release() {
    if (M.mode !== 'editor') return;
    try { const l = await readLock(); if (l && l.dev === devId) await writeLock(true); } catch (e) { console.warn(e); }
  }
  async function leave(reason) {
    await release();
    stopTimers();
    M.mode = '';
    // se descarta lo que no se guardó: la sesión vuelve a empezar desde la carpeta
    Object.assign(App.S, { L: {}, X: { val: [], seq: [] }, pulls: [], pullsDirty: false, result: null, planesDirty: false, planesEdit: false, dirty: {}, edits: [] });
    App.corr.reset(); App.cfg.discard(); App.auth.logout();
    // V 14.9: como en Mobile, se regresa directo al inicio de sesión (la carpeta sigue conectada)
    App.S.loginNote = reason === 'idle' ? `La sesión se cerró después de <b>${App.cfg.get().motor.idleMin} minutos sin movimiento</b>. Vuelve a entrar para continuar.` : '';
    await App.quickStart(true);
  }

  /* ---------- V 14.9: cerrar sesión revisando lo que falta guardar ---------- */
  /** Cambios sin guardar: [{ k, t, ok }] (ok = se puede guardar desde aquí) */
  function pendientes() {
    const S = App.S, ed = canEdit(), L = [];
    const FN = (App.edit && App.edit.FILE_N) || { planes: 'Planes', val: 'Validación', seq: 'Secuencia', pulls: 'Pulls' };
    if (S.planesEdit && S.L.planes) L.push({ k: 'planes', t: `${FN.planes}: ediciones sin escribir en el archivo`, ok: ed && !!S.result });
    ['val', 'seq'].forEach((k) => { if (S.L[k] && (S.dirty[k] || App.corr.count(k))) L.push({ k, t: `${FN[k]}: ediciones o capturas integradas sin guardar`, ok: ed }); });
    if (S.pullsDirty && S.L.pulls) L.push({ k: 'pulls', t: `${FN.pulls}: cambios sin guardar`, ok: ed });
    const c = App.cfg.pending ? App.cfg.pending() : {};
    if (c.cfg) L.push({ k: 'cfg', t: 'Configuración: cambios sin «Guardar configuración»', ok: ed });
    if (c.ppu) L.push({ k: 'ppu', t: `Permisos por usuario: cambios de ${esc(c.ppu)} sin guardar`, ok: ed });
    return L;
  }
  /** Guarda todo lo pendiente (archivos con copia de seguridad, configuración y permisos). true si todo quedó guardado */
  async function guardarPendientes(L) {
    const files = L.filter((x) => ['planes', 'val', 'seq', 'pulls'].includes(x.k)).map((x) => x.k);
    if (files.length) {
      const res = await App.save(files, true);
      if (!res.length || res.some((r) => !r.ok)) return false;
    }
    if (L.some((x) => x.k === 'cfg') && !(await App.cfg.saveNow())) return false;
    if (L.some((x) => x.k === 'ppu') && !(await App.cfg.ppuSave())) return false;
    return true;
  }
  /** Botón Salir: si hay algo sin guardar pregunta Guardar · Salir sin guardar · Cancelar; luego va al inicio de sesión */
  async function salir() {
    const L = pendientes();
    if (L.length) {
      const all = L.every((x) => x.ok);
      const r = await App.modal({
        title: 'Cerrar sesión',
        body: `<p>Tienes cambios sin guardar:</p><ul class="errs">${L.map((x) => `<li>${x.t}${x.ok ? '' : ' <span class="pill warn">no se puede guardar ahora</span>'}</li>`).join('')}</ul>
          ${all ? '<p>¿Quieres guardarlos antes de cerrar sesión? Los archivos se guardan con copia de seguridad.</p>'
            : `<p class="muted">${M.mode === 'editor' ? 'Planes necesita el cruce ejecutado para guardarse.' : 'Estás en modo Consulta: para guardar, primero entra como Editor con el botón «Consulta» del menú.'} Si sales ahora, esos cambios se pierden.</p>`}`,
        buttons: [{ t: 'Cancelar', v: null }, { t: 'Salir sin guardar', cls: 'danger', v: 'no' }, ...(all ? [{ t: 'Guardar y cerrar sesión', cls: 'primary', v: 'si' }] : [])],
      });
      if (!r) return;
      if (r === 'si' && !(await guardarPendientes(L))) { toast('No se cerró la sesión: revisa lo que no se pudo guardar.', 'warn', 7000); return; }
    }
    await leave('out');
  }
  /** Inactividad con cambios sin guardar: no se cierra la sesión, solo se libera el modo Editor */
  async function aConsulta(L) {
    await release();
    stopTimers(); M.mode = 'consulta';
    App.ui.render();
    App.modal({ title: 'Modo Editor cerrado por inactividad', body: `<p>Después de <b>${App.cfg.get().motor.idleMin} minutos sin movimiento</b> pasaste a <b>modo Consulta</b> para que otra persona pueda entrar como Editor. Tu sesión sigue abierta.</p>
      <p>Tienes cambios sin guardar:</p><ul class="errs">${L.map((x) => `<li>${x.t}</li>`).join('')}</ul>
      <p class="muted">Para guardarlos, entra otra vez como Editor con el botón «Consulta» del menú (si nadie más lo tomó) y presiona Guardar.</p>` });
  }

  /* ---------- Latido e inactividad ---------- */
  function stopTimers() { clearInterval(M.beatT); clearInterval(M.idleT); M.beatT = M.idleT = null; }
  function startTimers() {
    stopTimers(); M.last = Date.now(); M.warned = false;
    if (M.mode !== 'editor') return;
    M.beatT = setInterval(async () => {
      try {
        const l = await readLock();
        if (l && l.dev !== devId && fresh(l)) { // alguien más tomó el lugar (por ejemplo, el latido se perdió)
          M.mode = 'consulta'; stopTimers(); App.ui.render();
          return App.modal({ title: 'Modo Editor perdido', body: `<p><b>${esc(l.who)}</b> entró como Editor. Pasaste a modo Consulta; lo que no guardaste ya no se puede guardar.</p>` });
        }
        await writeLock(false);
      } catch (e) { console.warn('latido', e); }
    }, BEAT);
    M.idleT = setInterval(() => {
      const lim = App.cfg.get().motor.idleMin * 60e3, idle = Date.now() - M.last;
      if (idle >= lim) { const L = pendientes(); return L.length ? aConsulta(L) : leave('idle'); }
      if (idle >= lim - 2 * 60e3 && !M.warned) { M.warned = true; toast('Sin movimiento: QORVEX cerrará el modo Editor en 2 minutos. Mueve el mouse o presiona una tecla para seguir.', 'warn', 15000); }
    }, 15e3);
  }
  const touch = () => { M.last = Date.now(); M.warned = false; };
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((ev) => document.addEventListener(ev, touch, { passive: true, capture: true }));
  let mmT = 0; document.addEventListener('mousemove', () => { const n = Date.now(); if (n - mmT > 5000) { mmT = n; touch(); } }, { passive: true });
  window.addEventListener('pagehide', () => { release(); });

  /** Para botones que escriben: avisa y devuelve false en modo Consulta */
  function need() { if (canEdit()) return true; toast(M.mode ? 'Modo Consulta: no se puede guardar ni cambiar nada. Entra como Editor.' : 'Primero entra a QORVEX', 'warn', 5000); return false; }
  /** Para pruebas: tiempo de inactividad simulado */
  const _idle = (ms) => { M.last = Date.now() - ms; };

  App.lock = { FILE, enter, enterQuiet, leave, salir, pendientes, release, canEdit, need, who, mode, readLock, _idle, _tick: () => M.idleT };
})(window.App);
