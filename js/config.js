/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   config.js — Config_QORVEX.json (en la carpeta Data Base)
   Única fuente de: turnos y horarios, días laborables, festivos, metas
   por turno y tipo (jobs y contenedores), supervisores y usuarios de
   QORVEX MOBILE. Solo el Manager (modo Editor) la escribe; las tabletas
   la leen.
   ===================================================================== */
(function (App) {
  const { $, $$, esc, fmtN, toast, pad } = App;
  const NAME = 'Config_QORVEX.json';
  const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  // V 14.4: roles y permisos por rol en js/permisos.js (mismo archivo en QORVEX MOBILE)
  const ROLE_N = window.QXperm.ROLE_N;
  const roleOf = window.QXperm.roleOf; // roles anteriores (ambos, secuenciador…) → Validador
  const goal0 = () => ({ val: { jobs: 0, cont: 0 }, seq: { jobs: 0, cont: 0 } });
  const DEF = () => ({
    version: 1, updated: '', by: '',
    shifts: [
      { n: 'Día', s: '07:00', e: '15:00', days: [1, 2, 3, 4, 5], goals: goal0() },
      { n: 'Tarde', s: '15:00', e: '22:30', days: [1, 2, 3, 4, 5], goals: goal0() },
      { n: 'Noche', s: '22:30', e: '07:00', days: [1, 2, 3, 4, 5], goals: goal0() },
    ],
    supervisors: [], users: [], holidays: [],
    motor: { idleMin: 30 }, mobile: { idleMin: 15 },
    brand: { wall: 1, logos: [] },
    perms: window.QXperm.norm(null),
  });
  let CFG = DEF(), META = { loaded: false, lastModified: 0, seal: 'sin', master: null };
  const SEC = () => window.QXsec;
  // V 14.9.18: el Admin master también puede venir de las cuentas QORVEX compartidas (usuarios/cuentas)
  const masterNow = () => META.master || (META.central && META.central.master) || null;
  const isMaster = () => { const u = App.auth && App.auth.user(), m = masterNow(); return !!(u && m && u.emp === m.emp); };

  /** External Sequence Status: rate diario, CIAs del reporte y horario de generación */
  const DEF_CIAS = [['L1', '011'], ['L2', '065'], ['SATX', '044'], ['TULSA', '014'], ['SAP', '002'], ['TSC', '498']];
  // V 13.07.02: color de cada CIA (aviso en QORVEX MOBILE al escanear el job). Lo cambia solo Supervisor / Admin
  const CIA_COL = { L1: '#2563EB', L2: '#16A34A', SATX: '#EA580C', TULSA: '#7C3AED', SAP: '#0D9488', TSC: '#DB2777' };
  const CIA_PAL = ['#2563EB', '#16A34A', '#EA580C', '#7C3AED', '#0D9488', '#DB2777', '#CA8A04', '#DC2626', '#0891B2', '#4F46E5', '#65A30D', '#9333EA'];
  const okCol = (v) => /^#[0-9A-Fa-f]{6}$/.test(String(v || ''));
  function ciaColors(list) {
    const used = new Set();
    list.forEach((c) => { if (!okCol(c.k) && CIA_COL[c.n.toUpperCase()]) c.k = CIA_COL[c.n.toUpperCase()]; if (okCol(c.k)) used.add(c.k.toUpperCase()); });
    list.forEach((c, i) => { if (!okCol(c.k)) { c.k = CIA_PAL.find((x) => !used.has(x)) || CIA_PAL[i % CIA_PAL.length]; used.add(c.k); } });
    return list;
  }
  function normReport(r) {
    r = r || {};
    const cias = Array.isArray(r.cias) && r.cias.length ? r.cias.map((c) => ({ n: String(c.n || '').trim(), c: String(c.c || '').trim(), k: okCol(c.k) ? c.k : '' })).filter((c) => c.n || c.c) : DEF_CIAS.map(([n, c]) => ({ n, c, k: '' }));
    ciaColors(cias);
    const times = (Array.isArray(r.times) ? r.times : ['07:00']).map((t) => String(t).trim()).filter((t) => /^\d{1,2}:\d{2}$/.test(t)).map((t) => t.padStart(5, '0'));
    return { rate: Math.max(1, Number(r.rate) || 279), cias, on: r.on !== false, days: Array.isArray(r.days) ? r.days.map(Number).filter((d) => d >= 0 && d <= 6) : [1, 2, 3, 4, 5], times: [...new Set(times)].sort(), cover: r.cover === 'days' ? 'days' : 'all', coverDays: Math.max(1, Math.min(30, Number(r.coverDays) || 3)) };
  }
  function normalize(c) {
    const d = DEF(), o = Object.assign(d, c || {});
    o.shifts = (Array.isArray(o.shifts) && o.shifts.length ? o.shifts : d.shifts).map((x) => ({
      n: String(x.n || '').trim() || 'Turno', s: x.s || '00:00', e: x.e || '00:00',
      days: Array.isArray(x.days) ? x.days.map(Number).filter((n) => n >= 0 && n <= 6) : [1, 2, 3, 4, 5],
      goals: { val: { jobs: +(x.goals?.val?.jobs) || 0, cont: +(x.goals?.val?.cont) || 0 }, seq: { jobs: +(x.goals?.seq?.jobs) || 0, cont: +(x.goals?.seq?.cont) || 0 } },
    }));
    o.supervisors = (o.supervisors || []).map((s) => ({ emp: String(s.emp || '').trim().toUpperCase(), name: String(s.name || '').trim(), active: s.active !== false })).filter((s) => s.emp && s.name);
    o.users = (o.users || []).map((u) => ({ emp: String(u.emp || '').trim().toUpperCase(), name: String(u.name || '').trim(), role: roleOf(u.role), pw: u.pw || '', pwAt: +u.pwAt || 0, must: !!u.must, active: u.active !== false, status: u.status === 'pendiente' ? 'pendiente' : 'activo', created: +u.created || 0, by: u.by || '' })).filter((u) => u.emp && u.name && u.emp !== 'ADMIN' && u.emp !== 'MAESTRA');
    // V 13.05: Supervisor = rol Supervisor / Admin. Los supervisores de la lista anterior pasan a ser usuarios con ese rol
    // (sin contraseña hasta que el Administrador se la asigne con «Asignar»).
    o.supervisors.forEach((sp) => {
      const u = o.users.find((x) => x.emp === sp.emp);
      if (u) { if (u.role !== 'admin') u.role = 'admin'; return; }
      o.users.push({ emp: sp.emp, name: sp.name, role: 'admin', pw: '', pwAt: 0, must: true, active: sp.active, status: 'activo', created: Date.now(), by: 'Migrado de Supervisores' });
    });
    o.supervisors = [];
    o.holidays = (o.holidays || []).filter((h) => /^\d{4}-\d{2}-\d{2}$/.test(h.d)).map((h) => ({ d: h.d, n: String(h.n || '').trim() })).sort((a, b) => a.d.localeCompare(b.d));
    o.motor = { idleMin: Math.max(5, +(o.motor && o.motor.idleMin) || 30) };
    o.mobile = { idleMin: Math.max(0, Math.min(240, o.mobile && o.mobile.idleMin != null ? +o.mobile.idleMin || 0 : 15)) };
    delete o.sello;
    o.brand = { wall: (o.brand && +o.brand.wall === 2) ? 2 : 1, logos: ((o.brand && o.brand.logos) || []).filter((x) => /^data:image\//.test(x)).slice(0, 3) };
    o.labels = window.QXLabels ? window.QXLabels.norm(o) : (o.labels || {}); // etiquetas 6×4: componentes, prefijos, líneas, logo
    o.report = normReport(o.report); // External Sequence Status: rate, CIAs y programación
    o.perms = window.QXperm.norm(c && c.perms); // permisos por rol (solo los cambia el Admin master)
    return o;
  }

  // V 13.07: Config_QORVEX.json vive en Data Base\Ajustes (se copia sola desde la raíz la primera vez)
  const rd = (dir) => window.QXcarpeta.cfgRead(dir);
  async function wr(dir, text) { try { await window.QXcarpeta.cfgWrite(dir, text); } catch (e) { throw new Error(App.fs.explain(e)); } }
  /** V 14.9.18: ¿ya hay cuentas QORVEX compartidas? (las crean Manager, Mobile o Surtido) y quién es su Admin master */
  async function centralInfo() {
    const root = App.S.rootDir || App.S.dir;
    if (!window.QXAuth || !root) return null;
    try {
      const accs = await window.QXAuth.listAccounts(root), m = accs.find((a) => a.rol_global === 'admin_master');
      return { hay: accs.length > 0, master: m ? { emp: m.usuario, name: m.nombre || m.usuario } : null };
    } catch (e) { console.warn('cuentas QORVEX', e); return null; }
  }
  async function load() {
    const S = App.S; if (!S.dir) return CFG;
    try {
      const raw = await rd(S.dir), obj = raw ? JSON.parse(raw.text.replace(/^﻿/, '')) : null;
      const seal = obj ? await SEC().sealCheck(obj) : 'sin';
      const master = await SEC().readMaster(S.dir);
      CFG = normalize(obj); SEC().enforceMaster(CFG.users, master); // el Admin master siempre conserva su rol y contraseña
      META = { loaded: !!raw, lastModified: raw ? raw.lastModified : 0, seal, master, central: await centralInfo() };
    } catch (e) { toast(`${NAME}: no se pudo leer (${e.message}). Se usan valores por defecto.`, 'warn', 6000); CFG = normalize(null); META = { loaded: false, lastModified: 0, seal: 'sin', master: null }; }
    return CFG;
  }
  async function save(next) {
    const S = App.S;
    if (App.lock && !App.lock.canEdit()) throw new Error('Modo consulta: no se puede guardar la configuración.');
    const cur = await rd(S.dir);
    const c = normalize(next);
    const curSeal = cur ? await SEC().sealCheck(JSON.parse(cur.text.replace(/^\uFEFF/, ''))) : 'sin';
    // Si una tableta cambió el archivo mientras se editaba (por ejemplo, creó un usuario o cambió su contraseña),
    // se conservan esos cambios de usuarios en lugar de rechazar el guardado.
    if (cur && curSeal !== 'mal' && cur.lastModified !== META.lastModified) {
      try {
        const disk = normalize(JSON.parse(cur.text.replace(/^\uFEFF/, ''))), base = new Set((CFG.users || []).map((u) => u.emp));
        disk.users.forEach((du) => {
          const mine = c.users.find((u) => u.emp === du.emp);
          if (!mine) { if (!base.has(du.emp)) c.users.push(du); return; } // nuevo desde una tableta (los que se quitaron aquí no regresan)
          if ((du.pwAt || 0) > (mine.pwAt || 0)) Object.assign(mine, { pw: du.pw, pwAt: du.pwAt, must: du.must });
        });
      } catch (e) { console.warn('config en disco', e); }
    }
    // V 14.4: los permisos por rol solo los cambia el Admin master
    if (!isMaster()) { try { c.perms = normalize(cur ? JSON.parse(cur.text.replace(/^﻿/, '')) : null).perms; } catch (e) { c.perms = CFG.perms; } }
    c.updated = new Date().toISOString(); c.by = (App.lock && App.lock.who()) || '';
    SEC().enforceMaster(c.users, await SEC().readMaster(S.dir));
    c.sello = await SEC().seal(c);
    if (!(await App.fs.ensurePermission(S.dir))) throw new Error('No se autorizó la escritura en la carpeta.');
    if (cur) { try { await App.fs.backup(S.dir, NAME, new TextEncoder().encode(cur.text)); } catch (e) { console.warn(e); } }
    await wr(S.dir, JSON.stringify(c, null, 2));
    await load();
    return CFG;
  }

  /** Auto-registro: agrega una cuenta PENDIENTE leyendo el archivo más reciente (no requiere modo Editor) */
  async function addPending(u) {
    const S = App.S;
    if (!(await App.fs.ensurePermission(S.dir))) throw new Error('No se autorizó la escritura en la carpeta.');
    const cur = await rd(S.dir);
    const obj = cur ? JSON.parse(cur.text.replace(/^\uFEFF/, '')) : null;
    const c = normalize(obj);
    if (u.emp === 'ADMIN' || u.emp === 'MAESTRA' || c.users.some((x) => x.emp === u.emp)) throw new Error('Ese número de empleado ya está registrado.');
    const first = u.first === true && !(await SEC().readMaster(S.dir));
    if (first && c.users.some((x) => x.role === 'admin' && x.status !== 'pendiente' && x.active && x.pw)) throw new Error('Ya hay un Supervisor / Admin: inicia sesión o pídele que te dé de alta.');
    c.users.push({ emp: u.emp, name: u.name, role: first ? 'admin' : 'validador', pw: u.pw, pwAt: Date.now(), must: false, active: true, status: first ? 'activo' : 'pendiente', created: Date.now(), by: first ? 'Configuración inicial · QORVEX' : 'Registro · QORVEX' });
    c.updated = new Date().toISOString(); c.by = `${first ? 'Configuración inicial' : 'Registro'} de ${u.name}`;
    if (first && !(await SEC().readMaster(S.dir))) await SEC().writeMaster(S.dir, { emp: u.emp, name: u.name, pw: u.pw }); // primer usuario = Admin master
    SEC().enforceMaster(c.users, await SEC().readMaster(S.dir));
    c.sello = await SEC().seal(c);
    await wr(S.dir, JSON.stringify(c, null, 2));
    await load();
  }
  /** Cambia una contraseña con cifrado anterior al formato nuevo (solo ese usuario, sin tocar lo demás) */
  async function upgradePw(emp, oldHash, newHash) {
    const S = App.S; if (!S.dir || !(await App.fs.ensurePermission(S.dir))) return;
    const cur = await rd(S.dir); if (!cur) return;
    const obj = JSON.parse(cur.text.replace(/^\uFEFF/, ''));
    const m = await SEC().readMaster(S.dir);
    if (m && m.emp === emp && m.pw === oldHash) await SEC().writeMaster(S.dir, { ...m, pw: newHash });
    const u = (obj.users || []).find((x) => String(x.emp || '').toUpperCase() === emp); if (!u || u.pw !== oldHash) { await load(); return; }
    u.pw = newHash; SEC().enforceMaster(obj.users, await SEC().readMaster(S.dir)); obj.sello = await SEC().seal(obj);
    await wr(S.dir, JSON.stringify(obj, null, 2));
    await load();
  }
  /** Carpeta de una versión anterior sin Admin master: el primer Supervisor / Admin que entra lo es */
  async function claimMaster(emp, pwHash) {
    const S = App.S; if (!S.dir || (await SEC().readMaster(S.dir))) return false;
    const u = CFG.users.find((x) => x.emp === emp); if (!u || u.role !== 'admin') return false;
    if (!(await App.fs.ensurePermission(S.dir))) return false;
    await SEC().writeMaster(S.dir, { emp, name: u.name, pw: pwHash || u.pw }); await load(); return true;
  }
  /** Supervisores = usuarios activos con rol Supervisor / Admin */
  const sups = () => CFG.users.filter((u) => window.QXperm.isSupRole(u.role) && u.active && u.status !== 'pendiente').map((u) => ({ emp: u.emp, name: u.name, active: true }));
  /** ¿Hace falta crear el primer Supervisor / Admin? (carpeta nueva) */
  // V 14.9.18: manda lo que hay en usuarios/cuentas; si no se pudo leer, se usa la configuración local
  const needsFirst = () => (META.central ? !META.central.hay : !META.master && !CFG.users.some((u) => u.role === 'admin' && u.status !== 'pendiente' && u.active && u.pw));

  /** Imagen subida → PNG reducido (máx. 360×140) como data URL */
  function shrink(file) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { const k = Math.min(1, 360 / img.width, 140 / img.height), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/png')); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No es una imagen válida')); };
      img.src = url;
    });
  }

  /* ---------- Turnos, días y metas ---------- */
  const hm = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
  const inShift = (x, m) => { const a = hm(x.s), b = hm(x.e); return a === b ? true : a < b ? m >= a && m < b : m >= a || m < b; };
  const shiftAt = (ts) => { const d = new Date(ts), m = d.getHours() * 60 + d.getMinutes(); return CFG.shifts.find((x) => inShift(x, m)) || null; };
  const hours = (x) => { let a = hm(x.s), b = hm(x.e); if (b <= a) b += 1440; return (b - a) / 60; };
  const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  /** Fecha operativa: lo capturado después de las 00:00 en un turno que cruza la medianoche cuenta para el día en que inició */
  function opDate(ts) { const d = new Date(ts), m = d.getHours() * 60 + d.getMinutes(), x = shiftAt(ts); if (x && hm(x.s) > hm(x.e) && m < hm(x.e)) d.setDate(d.getDate() - 1); return isoDay(d); }
  const holiday = (iso) => CFG.holidays.find((h) => h.d === iso) || null;
  /** ¿Ese turno trabaja ese día con meta? (día laborable y no festivo) */
  function hasGoal(iso, x) { if (!x || holiday(iso)) return false; return x.days.includes(new Date(`${iso}T12:00:00`).getDay()); }

  /* ---------- Contraseña (misma fórmula que QORVEX MOBILE) ---------- */
  async function hashPw(emp, pw) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`vm|${emp}|${pw}`));
    return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  }

  /* =====================================================================
     Pantalla CONFIGURACIÓN
     ===================================================================== */
  let D = null; // borrador en edición
  let CF_MERGE = null, CF_SAVE = null; // V 14.9: para revisar y guardar pendientes al cerrar sesión
  function render(m) {
    const S = App.S;
    if (!App.auth.canCfg()) { m.innerHTML = '<div class="empty">Tu rol no tiene permisos de CONFIGURACIÓN. El 👑 Admin master los otorga.</div>'; return; }
    if (!S.dir) { m.innerHTML = '<div class="empty">Primero conecta la carpeta de trabajo (ARCHIVOS).</div>'; return; }
    const ro = App.lock && !App.lock.canEdit();
    if (!D) D = JSON.parse(JSON.stringify(CFG));
    const dis = ro ? 'disabled' : '';
    // V 14.4: cada sección según los permisos del rol (el Admin master ve y cambia todo)
    const mst = isMaster(), pT = App.auth.can('turnos'), pU = App.auth.can('usuarios'), pC = App.auth.can('config'), pD = App.auth.can('carpeta');
    const QP = window.QXperm;
    const cov = (() => { const cnt = new Array(1440).fill(0); D.shifts.forEach((x) => { for (let k = 0; k < 1440; k++) if (inShift(x, k)) cnt[k]++; }); return { gaps: cnt.filter((c) => !c).length, over: cnt.filter((c) => c > 1).length }; })();
    m.innerHTML = `
      <div class="ptitle cf-band"><span class="qx-cm cm-cf"><img class="cf-logo" src="img/ch-simbolo.svg" alt="CH Industrial Solutions"></span><h1>CONFIGURACIÓN <small id="cfCrumb">Elige una carpeta</small></h1><button class="btn sm" id="cfBack" hidden>← Carpetas</button>
        <span class="muted">${META.loaded ? `Ajustes\\${esc(NAME)} · ${CFG.updated ? `guardado ${App.fDT(new Date(CFG.updated).getTime())}${CFG.by ? ` por ${esc(CFG.by)}` : ''}` : ''}` : 'Aún no existe Config_QORVEX.json: se crea al guardar'}</span>
        <span class="sp"></span><span id="cfDirty"></span>${ro ? '<span class="pill warn">Modo consulta: solo lectura</span>' : '<button class="btn" id="cfReset">Descartar cambios</button><button class="btn primary" id="cfSave">Guardar configuración</button>'}</div>
      <div class="note">QORVEX MOBILE toma de aquí los turnos, los usuarios y los supervisores cada vez que se conecta a la carpeta.</div>
      <div class="dpanel cfg"><div class="dph"><h3>Permisos por rol</h3><span class="muted small">${mst ? 'Tú, como 👑 Admin master, los otorgas' : 'Solo lectura · los otorga el 👑 Admin master'}</span></div>
        ${QP.table(D.perms, mst && !ro, 't mini')}
        <div class="muted small" style="margin-top:8px">${QP.NOTE} Aplica igual en QORVEX y en QORVEX MOBILE al guardar la configuración.</div></div>

      ${pD && App.S.dir ? `<div class="dpanel cfg"><div class="dph"><h3>Carpeta de trabajo</h3><span class="muted small">Permiso «Reelegir carpeta»</span></div>
        <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap"><span>📁 Conectado a <b>${esc(App.S.dir.name)}</b></span><span class="sp"></span><button class="btn danger" id="cfDir">Cambiar carpeta…</button></div>
        <p class="muted small" style="margin:8px 0 0">Para un proyecto nuevo de otra área: en una carpeta vacía QORVEX crea Ajustes, Config y el Admin master (el primero que se registra).</p></div>` : ''}

      ${mst && App.S.rootDir ? '<div class="dpanel cfg" id="qxrPanel"></div>' : ''}

      ${pT ? `<div class="dpanel cfg"><div class="dph"><h3>Turnos, días laborables y metas</h3><span class="sp"></span>${ro ? '' : '<button class="btn sm" id="shAdd">+ Agregar turno</button>'}</div>
        <div class="tw" style="max-height:none"><table class="t cfg-t"><thead><tr><th rowspan="2">Turno</th><th rowspan="2">Inicio</th><th rowspan="2">Fin</th><th rowspan="2">Horas</th><th rowspan="2">Días laborables</th><th colspan="2">Meta Validación</th><th colspan="2">Meta Secuencia</th><th rowspan="2"></th></tr>
          <tr><th>Jobs</th><th>Contenedores</th><th>Jobs</th><th>Contenedores</th></tr></thead><tbody>
          ${D.shifts.map((x, i) => `<tr>
            <td><input class="input" data-sh="${i}" data-k="n" value="${esc(x.n)}" maxlength="20" ${dis}></td>
            <td><input class="input" type="time" data-sh="${i}" data-k="s" value="${esc(x.s)}" ${dis}></td>
            <td><input class="input" type="time" data-sh="${i}" data-k="e" value="${esc(x.e)}" ${dis}></td>
            <td class="num">${hours(x).toFixed(1)}</td>
            <td><div class="days">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label class="${x.days.includes(d) ? 'on' : ''}"><input type="checkbox" data-sh="${i}" data-day="${d}" ${x.days.includes(d) ? 'checked' : ''} ${dis}>${DAYS[d]}</label>`).join('')}</div></td>
            ${['val', 'seq'].map((ty) => ['jobs', 'cont'].map((u) => `<td><input class="input num" type="number" min="0" step="1" data-sh="${i}" data-g="${ty}.${u}" value="${x.goals[ty][u]}" ${dis}></td>`).join('')).join('')}
            <td>${ro || D.shifts.length < 2 ? '' : `<button class="btn sm" data-shdel="${i}" title="Quitar turno">✕</button>`}</td></tr>`).join('')}
          </tbody></table></div>
        ${cov.gaps || cov.over ? `<div class="banner warn">${cov.gaps ? `Hay ${Math.floor(cov.gaps / 60)} h ${cov.gaps % 60} min del día sin turno. ` : ''}${cov.over ? `Hay ${Math.floor(cov.over / 60)} h ${cov.over % 60} min en más de un turno (se toma el primero).` : ''}</div>` : '<div class="muted small">✓ Los turnos cubren las 24 horas sin traslaparse. El turno que cruza la medianoche cuenta para el día en que inicia.</div>'}
        <div class="muted small">La meta es por turno y por día. En días no laborables y festivos las capturas sí cuentan, pero sin meta.</div>
      </div>` : ''}

      <div class="dgrid cfg2">
        ${pU ? `<div class="dpanel cfg"><div class="dph"><h3>Supervisores</h3><span class="muted small">${fmtN(D.users.filter((u) => QP.isSupRole(u.role) && u.active && u.status !== 'pendiente').length)} activos</span></div>
          <div class="essp">Los supervisores son los usuarios con rol <b>Supervisor</b> o <b>Administrador</b> (tabla Usuarios). Aparecen en la tableta al iniciar sesión para elegir al supervisor del turno.</div>
          <table class="t mini"><thead><tr><th>No. empleado</th><th>Nombre</th><th>Rol</th><th>Contraseña</th></tr></thead><tbody>
          ${D.users.filter((u) => QP.isSupRole(u.role) && u.active && u.status !== 'pendiente').map((u) => `<tr><td class="mono">${esc(u.emp)}</td><td>${esc(u.name)}</td><td>${esc(ROLE_N[u.role] || u.role)}</td><td>${u.pw ? '<span class="pill ok">asignada</span>' : '<span class="pill warn">sin asignar</span>'}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">Sin supervisores. Da rol Supervisor a quien corresponda en la tabla Usuarios.</td></tr>'}
          </tbody></table></div>` : ''}
        ${pT ? `<div class="dpanel cfg"><div class="dph"><h3>Días festivos</h3><span class="sp"></span>${ro ? '' : '<button class="btn sm" id="hoAdd">+ Agregar</button>'}</div>
          <table class="t mini"><thead><tr><th>Fecha</th><th>Descripción</th><th></th></tr></thead><tbody>
          ${D.holidays.map((h, i) => `<tr><td><input class="input" type="date" data-ho="${i}" data-k="d" value="${esc(h.d)}" ${dis}></td><td><input class="input" data-ho="${i}" data-k="n" value="${esc(h.n)}" ${dis}></td><td>${ro ? '' : `<button class="btn sm" data-hodel="${i}">✕</button>`}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Sin festivos.</td></tr>'}
          </tbody></table></div>` : ''}
      </div>

      ${pU ? `<div class="dpanel cfg" id="qxCentralUsersBox"><div class="dph"><h3>Control Central de Usuarios y Accesos (OneDrive/QORVEX)</h3><span class="muted small">Mismo usuario y contraseña para Manager, Mobile y Surtido ESC</span><span class="sp"></span><button class="btn sm" id="usRefreshGlobal">↻ Actualizar</button>${ro ? '' : ' <button class="btn sm primary" id="usAddGlobal">+ Nuevo usuario</button>'}</div>
        <div id="qxCentralUsersInner" class="muted small">Cargando cuentas y solicitudes de OneDrive/QORVEX/usuarios…</div>
        <div class="muted small" style="margin-top:8px">Los usuarios y contraseñas viven en <b>QORVEX/usuarios/cuentas/</b>. Desde aquí el Admin Master aprueba registros nuevos y activa o desactiva qué programas puede abrir cada persona.</div></div>` : ''}

      ${pU ? `<div class="dpanel cfg" id="qxPpuBox"><div class="dph"><h3>Permisos por usuario</h3><span class="muted small">Cada persona conserva su rol; aquí se le dan o quitan permisos solo a ella</span><span class="sp"></span><button class="btn sm" id="ppuRefresh">↻ Actualizar</button></div>
        <div id="qxPpu" class="muted small">Cargando usuarios activos de OneDrive/QORVEX/usuarios…</div></div>` : ''}

      ${pC ? `<div class="dgrid cfg2">
        <div class="dpanel cfg"><div class="dph"><h3>Fondo del inicio de sesión</h3><span class="muted small">Con marca CH</span></div>
          <div class="walls">${[1, 2].map((n) => `<label class="wall ${D.brand.wall === n ? 'on' : ''}"><input type="radio" name="wall" value="${n}" ${D.brand.wall === n ? 'checked' : ''} ${dis}><img src="img/fondo-login-${n}.jpg" alt="Fondo ${n}"><span>Fondo ${n}</span></label>`).join('')}</div></div>
        <div class="dpanel cfg"><div class="dph"><h3>Logos de la empresa</h3><span class="muted small">Se imprimen en reportes · máximo 3</span><span class="sp"></span>${ro || D.brand.logos.length >= 3 ? '' : '<label class="btn sm">+ Cargar logo<input type="file" id="lgUp" accept="image/png,image/jpeg,image/svg+xml" hidden></label>'}</div>
          <div class="logos">${D.brand.logos.map((src, i) => `<div class="logo-it"><img src="${src}" alt="Logo ${i + 1}">${ro ? '' : `<button class="btn sm" data-lgdel="${i}">✕</button>`}</div>`).join('') || '<div class="muted small">El programa no trae logos de empresa. Cárgalos aquí si quieres que salgan en los reportes impresos.</div>'}</div></div>
      </div>

      <div class="dpanel cfg"><div class="dph"><h3>Etiquetas 6 × 4</h3><span class="muted small">Componentes, prefijos y líneas · QORVEX y QORVEX MOBILE · el ID lleva al inicio V (Validación), S (Secuencia) o R (Devolución): VAAA0001 · después de la inicial no se usan I, O ni Q</span><span class="sp"></span>
          <label class="lbchk"><input type="checkbox" id="lbLogo" ${D.labels.logo ? 'checked' : ''} ${dis}> Logo QORVEX en la etiqueta</label></div>
        <div class="dgrid cfg2">
          <div><table class="t mini"><thead><tr><th>Componente</th><th>Prefijo</th><th title="Estándar de empaque: piezas (jobs) que caben en un contenedor. QORVEX MOBILE avisa si el contenedor viene completo de una CIA o mezclado.">Std pack</th><th>Activo</th><th></th></tr></thead><tbody>
            ${D.labels.comps.map((c, i) => `<tr><td><input class="input" data-lc="${i}" data-k="n" value="${esc(c.n)}" maxlength="40" ${dis}></td><td><input class="input" data-lc="${i}" data-k="p" value="${esc(c.p)}" maxlength="3" style="text-transform:uppercase;width:80px" ${dis}></td>
              <td><input class="input" type="number" min="0" max="999" data-lc="${i}" data-k="sp" value="${c.sp || ''}" placeholder="—" style="width:76px" ${dis}></td><td><input type="checkbox" data-lc="${i}" data-k="a" ${c.a ? 'checked' : ''} ${dis}></td><td>${ro ? '' : `<button class="btn sm" data-lcdel="${i}">✕</button>`}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Sin componentes.</td></tr>'}
          </tbody></table>${ro ? '' : '<button class="btn sm" id="lcAdd">+ Componente</button>'}</div>
          <div><table class="t mini"><thead><tr><th>Línea</th><th>Activa</th><th></th></tr></thead><tbody>
            ${D.labels.lines.map((l, i) => `<tr><td><input class="input" data-ll="${i}" data-k="l" value="${esc(l.l)}" maxlength="10" ${dis}></td><td><input type="checkbox" data-ll="${i}" data-k="a" ${l.a ? 'checked' : ''} ${dis}></td><td>${ro ? '' : `<button class="btn sm" data-lldel="${i}">✕</button>`}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Sin líneas.</td></tr>'}
          </tbody></table>${ro ? '' : '<button class="btn sm" id="llAdd">+ Línea</button>'}</div>
        </div>
        <div class="muted small">El prefijo (3 letras) es el inicio del ID: AAA0001, AAA0002… Al llegar a 9999 pasa solo al siguiente (AAB). Los prefijos de 2 letras de versiones anteriores se convierten solos (AA → AAA) y empiezan su serie en 0001. Si cambias un prefijo, los consecutivos que ya existen siguen con el suyo. Desactivar oculta el componente o la línea al generar, sin borrar el historial.</div>
        ${(() => { // V 14.9: márgenes de impresión (solo el Admin master los cambia; aplican a todas las computadoras, Manager y Mobile)
          const L = window.QXLabels; if (!L) return '';
          const MG = L.mgNorm(D.labels.mg), mdis = !mst || ro ? 'disabled' : '', LADOS = [['t', 'Arriba'], ['b', 'Abajo'], ['l', 'Izquierda'], ['r', 'Derecha']];
          const campos = (k) => `<div class="mgrow" style="display:flex;gap:10px;flex-wrap:wrap">${LADOS.map(([s, n]) => `<label class="lbl" style="flex-direction:column;align-items:flex-start;gap:3px">${n} (mm)<input class="input" type="number" min="0" max="${L.MG_MAX}" step="0.5" data-mg="${k}" data-s="${s}" value="${MG[k][s]}" style="width:90px" ${mdis}></label>`).join('')}</div>`;
          return `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)">
          <div class="dph" style="padding:0;margin-bottom:4px"><h3>Márgenes de impresión</h3><span class="muted small">${mst ? 'Tú, como 👑 Admin master, los ajustas' : 'Solo lectura · los cambia el 👑 Admin master'}</span></div>
          <div class="muted small">Espacio en blanco, en milímetros, que se deja en cada lado al imprimir. Si la impresora corta o recorre la impresión, sube el margen del lado afectado: el contenido se reduce en proporción para caber completo. Aplica a todas las computadoras (QORVEX y QORVEX MOBILE).</div>
          <div style="margin:10px 0 4px"><b>Etiqueta 6 × 4</b> <span class="pill" id="mgPct-et">tamaño al ${Math.round(L.escalaEt(MG.et) * 100)}%</span></div>${campos('et')}
          <div style="margin:10px 0 4px"><b>Hoja de secuencia</b> <span class="muted small">(carta vertical)</span> <span class="pill" id="mgPct-hoja">tamaño al ${Math.round(L.escalaHoja(MG.hoja) * 100)}%</span></div>${campos('hoja')}
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn sm" id="mgTestEt" ${mst ? '' : 'disabled'}>Imprimir etiqueta de prueba</button><button class="btn sm" id="mgTestH" ${mst ? '' : 'disabled'}>Imprimir hoja de prueba</button></div>
          <div class="muted small" style="margin-top:6px">Se guardan con «Guardar configuración». La prueba usa los valores escritos aquí aunque aún no se guarden. Valores originales: etiqueta 0 mm, hoja 5 mm. Máximo ${L.MG_MAX} mm por lado.</div></div>`;
        })()}</div>

      <div class="dpanel cfg"><div class="dph"><h3>External Sequence Status</h3><span class="muted small">Reporte de gerencia: rate, CIAs y horario</span></div>
        <div class="dgrid cfg2">
          <div>
            <div class="frow"><label class="lbl">Rate (unidades por día)</label><input class="input" id="rpRate" type="number" min="1" value="${D.report.rate}" style="width:120px" ${dis}></div>
            <table class="t mini" style="margin-top:10px"><thead><tr><th>Nombre</th><th>Cia</th><th title="Color del aviso en QORVEX MOBILE (solo Supervisor / Admin)">Color</th><th></th></tr></thead><tbody>
              ${D.report.cias.map((c, i) => `<tr><td><input class="input" data-rc="${i}" data-k="n" value="${esc(c.n)}" maxlength="20" ${dis}></td><td><input class="input" data-rc="${i}" data-k="c" value="${esc(c.c)}" maxlength="6" style="width:90px" ${dis}></td><td><input type="color" data-rc="${i}" data-k="k" value="${esc(c.k || '#2563EB')}" style="width:46px;height:32px;padding:2px;cursor:pointer" ${ro ? 'disabled title="Modo consulta"' : 'title="Color del aviso en QORVEX MOBILE"'}></td><td>${ro ? '' : `<button class="btn sm" data-rcdel="${i}">✕</button>`}</td></tr>`).join('')}
            </tbody></table>${ro ? '' : '<button class="btn sm" id="rcAdd">+ Cia</button>'}
          </div>
          <div>
            <label class="lbchk"><input type="checkbox" id="rpOn" ${D.report.on ? 'checked' : ''} ${dis}> Generar automáticamente en Data Base\\Reportes</label>
            <div class="frow" style="margin-top:10px"><label class="lbl">Días</label><div class="days">${['D','L','M','M','J','V','S'].map((d, i) => `<label class="day"><input type="checkbox" data-rd="${i}" ${D.report.days.includes(i) ? 'checked' : ''} ${dis}><span>${d}</span></label>`).join('')}</div></div>
            <div class="frow" style="margin-top:10px"><label class="lbl">Horas (separadas por coma)</label><input class="input" id="rpTimes" value="${esc(D.report.times.join(', '))}" placeholder="07:00, 15:00" style="width:220px" ${dis}></div>
            <div class="frow" style="margin-top:10px"><label class="lbl">Cobertura</label><select class="input" id="rpCover" style="width:auto" ${dis}><option value="all" ${D.report.cover === 'all' ? 'selected' : ''}>Todo (como está la operación)</option><option value="days" ${D.report.cover === 'days' ? 'selected' : ''}>Desde hoy, próximos N días de Start Date</option></select>
              <input class="input" id="rpDays" type="number" min="1" max="30" value="${D.report.coverDays}" style="width:80px" ${D.report.cover === 'days' ? '' : 'hidden'} ${dis}></div>
            <div class="muted small" style="margin-top:8px">Se genera solo mientras QORVEX esté abierto en alguna PC. Si estaba cerrado a la hora programada, se genera al abrirlo ese mismo día.</div>
          </div>
        </div></div>` : ''}

      <div class="dpanel cfg" id="cfAbout"><div class="dph"><h3>Acerca de QORVEX</h3><span class="muted small">Versión 14.9</span></div>
        <div class="about"><span class="qx-cm"><img class="cf-vec" src="img/ch-simbolo.svg" alt="CH Industrial Solutions"></span><div><b>Desarrollado por CH Industrial Solutions</b><br>Titular: Ing. Carlos Alberto Hernández Hernández<br>charliealberth290116@outlook.es · 8115377033 · General Escobedo, Nuevo León, México</div></div></div>

      ${pC ? `<div class="dpanel cfg"><div class="dph"><h3>Seguridad</h3><span class="muted small">Admin master · sello de la configuración · contraseñas · sesiones</span></div>
        <div class="dgrid cfg2 secg">
          <div><b>👑 Admin master</b>
            <div class="essp">${META.master ? `<b>${esc(META.master.emp)} · ${esc(META.master.name)}</b>. Es el primer Supervisor / Admin de la carpeta: su contraseña cifrada está en Data Base\\Seguridad. Nadie más puede quitarle el rol ni cambiar su contraseña; solo él mismo.` : META.central && META.central.master ? `<b>${esc(META.central.master.emp)} · ${esc(META.central.master.name)}</b>. Es el Admin master de las cuentas QORVEX (usuarios\\cuentas), las mismas de Manager, Mobile y Surtido. Nadie más puede quitarle el rol ni cambiar su contraseña; solo él mismo.` : 'Aún no hay Admin master: el primero que se registre en Manager, Mobile o Surtido lo será.'}</div></div>
          <div><b>🛡️ Sello de Config_QORVEX.json</b>
            <div class="essp">${META.seal === 'ok' ? '✓ Sellada: QORVEX detecta si alguien la edita a mano.' : META.seal === 'mal' ? '⚠ Fue modificada fuera de QORVEX (con el Bloc de notas u otro programa). Revisa usuarios y roles; al presionar Guardar configuración se vuelve a sellar.' : 'Sin sello todavía: se sella al guardar la configuración.'}</div>
            <b>🔒 Contraseñas</b>
            <div class="essp">${(() => { const n = D.users.filter((u) => SEC().isWeak(u.pw)).length; return n ? `${n} con el cifrado anterior: se actualizan solas cuando cada usuario entra.` : 'Todas con cifrado PBKDF2.'; })()}</div></div>
        </div>
        <label class="lbl">QORVEX MOBILE: cerrar la sesión de la tableta tras <input class="input num" type="number" min="0" max="240" step="5" id="idleM" value="${D.mobile.idleMin}" ${dis}> minutos sin uso <span class="muted small">(0 = nunca; si hay lecturas sin SUBMIT, avisa y no las pierde)</span></label></div>

      <div class="dpanel cfg"><div class="dph"><h3>Manager</h3></div>
        <label class="lbl">Cerrar el modo Editor tras <input class="input num" type="number" min="5" step="5" id="idle" value="${D.motor.idleMin}" ${dis}> minutos sin movimiento</label></div>` : ''}`;
    cfFolders(m, { mst, pU }); // V 14.9: Configuración por carpetas
    // V 14.7: Respaldos del ecosistema (solo Admin master) · qx-respaldo.js
    if ($('#qxrPanel', m)) window.QXRespaldo.panel($('#qxrPanel', m), { raiz: App.S.rootDir, programa: 'motor', usuario: (App.auth.user() || {}).name || '', master: mst });
    if ($('#cfDir', m)) $('#cfDir', m).onclick = async () => {
      if (!App.auth.can('carpeta')) return;
      if (!(await App.confirmBox('Cambiar carpeta de trabajo', `<p>Vas a dejar la carpeta <b>${esc(App.S.dir.name)}</b> y elegir otra.</p><p class="muted">Los cambios sin guardar se revisan antes.</p>`, 'Elegir otra carpeta', 'danger'))) return;
      if (await App.ui.guardDirty()) App.connect(false);
    };
    if (ro) return;
    const redraw = () => render(m);
    const $o = (s) => $(s, m) || {}; // secciones que el rol no ve no existen en la pantalla
    if (mst) $$('[data-qxp]', m).forEach((i) => (i.onchange = () => { D.perms = QP.read(m, D.perms); }));
    const upd = () => { const e = $('#cfDirty', m); if (e) e.innerHTML = JSON.stringify(D) !== JSON.stringify(CFG) ? '<span class="pill warn">Cambios sin guardar · presiona Guardar configuración</span>' : ''; };
    upd(); m.onchange = () => setTimeout(upd, 0);
    $$('[data-sh][data-k]', m).forEach((i) => (i.onchange = () => { D.shifts[+i.dataset.sh][i.dataset.k] = i.value; redraw(); }));
    $$('[data-sh][data-day]', m).forEach((i) => (i.onchange = () => { const x = D.shifts[+i.dataset.sh], d = +i.dataset.day; x.days = i.checked ? [...new Set([...x.days, d])] : x.days.filter((n) => n !== d); redraw(); }));
    $$('[data-sh][data-g]', m).forEach((i) => (i.onchange = () => { const [ty, u] = i.dataset.g.split('.'); D.shifts[+i.dataset.sh].goals[ty][u] = Math.max(0, parseInt(i.value, 10) || 0); }));
    $$('[data-shdel]', m).forEach((b) => (b.onclick = () => { D.shifts.splice(+b.dataset.shdel, 1); redraw(); }));
    $o('#shAdd').onclick = () => { D.shifts.push({ n: `Turno ${D.shifts.length + 1}`, s: '00:00', e: '00:00', days: [1, 2, 3, 4, 5], goals: goal0() }); redraw(); };
    const bindList = (key, arr) => {
      $$(`[data-${key}][data-k]`, m).forEach((i) => (i.onchange = () => { const o = arr()[+i.dataset[key]], k = i.dataset.k; o[k] = i.type === 'checkbox' ? i.checked : k === 'emp' ? i.value.trim().toUpperCase() : i.value; }));
      $$(`[data-${key}del]`, m).forEach((b) => (b.onclick = () => { arr().splice(+b.dataset[`${key}del`], 1); redraw(); }));
    };
    bindList('ho', () => D.holidays); bindList('us', () => D.users);
    $o('#hoAdd').onclick = () => { D.holidays.push({ d: '', n: '' }); redraw(); };
    $o('#usAdd').onclick = () => { D.users.push({ emp: '', name: '', role: 'validador', pw: '', pwAt: 0, must: true, active: true, status: 'activo', created: Date.now(), by: '' }); redraw(); };
    $$('[data-usok]', m).forEach((b) => (b.onclick = () => { D.users[+b.dataset.usok].status = 'activo'; redraw(); toast('Aprobado · presiona Guardar configuración', 'ok'); }));
    $$('input[name=wall]', m).forEach((r) => (r.onchange = () => { D.brand.wall = +r.value; redraw(); }));
    $$('[data-lgdel]', m).forEach((b) => (b.onclick = () => { D.brand.logos.splice(+b.dataset.lgdel, 1); redraw(); }));
    if ($('#lgUp')) $('#lgUp').onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { D.brand.logos.push(await shrink(f)); redraw(); } catch (x) { toast(x.message, 'err'); } };
    $$('[data-uspw]', m).forEach((b) => (b.onclick = async () => {
      const u = D.users[+b.dataset.uspw];
      if (!u.emp) return toast('Primero escribe el No. de empleado', 'warn');
      const pw = await App.modal({ title: `Contraseña de ${esc(u.emp)} · ${esc(u.name)}`, body: '<label class="lbl">Contraseña nueva (mín. 4)<input class="input" type="password" id="pw1" autocomplete="new-password"></label><label class="lbl">Confirmar<input class="input" type="password" id="pw2" autocomplete="new-password"></label>',
        buttons: [{ t: 'Cancelar', v: null }, { t: 'Asignar', cls: 'primary', fn: (el) => { const a = $('#pw1', el).value, c = $('#pw2', el).value; if (a.length < 4) { toast('Mínimo 4 caracteres', 'warn'); return false; } if (a !== c) { toast('No coinciden', 'warn'); return false; } return a; } }] });
      if (!pw) return;
      u.pw = await SEC().pwMake(u.emp, pw); u.pwAt = Date.now();
      if (META.master && u.emp === META.master.emp) { if (!isMaster()) return toast('Solo el Admin master cambia su contraseña.', 'warn'); u.must = false; await SEC().writeMaster(App.S.dir, { ...META.master, pw: u.pw }); META.master = await SEC().readMaster(App.S.dir); }
      toast('Contraseña asignada · se aplica al guardar la configuración', 'ok'); redraw();
    }));
    $o('#lbLogo').onchange = (e) => { D.labels.logo = e.target.checked; };
    // V 14.9: márgenes de impresión (solo Admin master)
    $$('[data-mg][data-s]', m).forEach((i) => (i.onchange = () => {
      const L = window.QXLabels, k = i.dataset.mg, M = L.mgNorm(D.labels.mg), v = +i.value;
      M[k][i.dataset.s] = Number.isFinite(v) ? Math.round(Math.max(0, Math.min(L.MG_MAX, v)) * 2) / 2 : M[k][i.dataset.s];
      i.value = M[k][i.dataset.s]; D.labels.mg = M;
      const p = $('#mgPct-' + k, m); if (p) p.textContent = `tamaño al ${Math.round((k === 'et' ? L.escalaEt(M.et) : L.escalaHoja(M.hoja)) * 100)}%`;
    }));
    $o('#mgTestEt').onclick = () => window.QXLabels.printTest(window.QXLabels.mgNorm(D.labels.mg), D.labels.logo);
    $o('#mgTestH').onclick = () => { if (!App.imp || !App.imp.test) return toast('La hoja de secuencia no está disponible.', 'warn'); App.imp.test(window.QXLabels.mgNorm(D.labels.mg).hoja); };
    $$('[data-lc][data-k]', m).forEach((i) => (i.onchange = () => { const o = D.labels.comps[+i.dataset.lc], k = i.dataset.k; o[k] = k === 'a' ? i.checked : k === 'sp' ? Math.max(0, Math.min(999, parseInt(i.value, 10) || 0)) : k === 'p' || k === 'pd' ? i.value.trim().toUpperCase() : i.value; }));
    $$('[data-ll][data-k]', m).forEach((i) => (i.onchange = () => { const o = D.labels.lines[+i.dataset.ll]; o[i.dataset.k] = i.dataset.k === 'a' ? i.checked : i.value.trim(); }));
    $$('[data-lcdel]', m).forEach((b) => (b.onclick = () => { D.labels.comps.splice(+b.dataset.lcdel, 1); redraw(); }));
    $$('[data-lldel]', m).forEach((b) => (b.onclick = () => { D.labels.lines.splice(+b.dataset.lldel, 1); redraw(); }));
    $o('#lcAdd').onclick = () => { D.labels.comps.push({ n: '', p: '', pd: '', a: true }); redraw(); };
    $o('#llAdd').onclick = () => { D.labels.lines.push({ l: '', a: true }); redraw(); };
    $o('#rpRate').onchange = (e) => { D.report.rate = Math.max(1, Number(e.target.value) || 279); };
    $$('[data-rc][data-k]', m).forEach((i) => (i.onchange = () => { D.report.cias[+i.dataset.rc][i.dataset.k] = i.value.trim(); }));
    $$('[data-rcdel]', m).forEach((b) => (b.onclick = () => { D.report.cias.splice(+b.dataset.rcdel, 1); redraw(); }));
    if ($('#rcAdd')) $('#rcAdd').onclick = () => { D.report.cias.push({ n: '', c: '', k: '' }); ciaColors(D.report.cias); redraw(); };
    $o('#rpOn').onchange = (e) => { D.report.on = e.target.checked; };
    $$('[data-rd]', m).forEach((i) => (i.onchange = () => { const d = +i.dataset.rd; D.report.days = i.checked ? [...new Set([...D.report.days, d])].sort() : D.report.days.filter((x) => x !== d); }));
    $o('#rpTimes').onchange = (e) => { D.report.times = normReport({ times: e.target.value.split(/[,;\s]+/) }).times; e.target.value = D.report.times.join(', '); };
    $o('#rpCover').onchange = (e) => { D.report.cover = e.target.value; $('#rpDays').hidden = e.target.value !== 'days'; };
    $o('#rpDays').onchange = (e) => { D.report.coverDays = Math.max(1, Math.min(30, Number(e.target.value) || 3)); };
    $o('#idle').onchange = (e) => { D.motor.idleMin = Math.max(5, parseInt(e.target.value, 10) || 30); };
    $o('#idleM').onchange = (e) => { D.mobile.idleMin = Math.max(0, Math.min(240, parseInt(e.target.value, 10) || 0)); };
    $('#cfReset').onclick = () => { D = null; redraw(); };
    if (pU && $('#qxCentralUsersInner')) {
      const renderGlobalPanel = async () => {
        const rootDir = App.S.rootDir || App.S.dir;
        const box = $('#qxCentralUsersInner', m);
        if (!box || !rootDir || !window.QXAuth) return;
        try {
          const [sols, accs] = await Promise.all([window.QXAuth.listarSolicitudes(rootDir), window.QXAuth.listAccounts(rootDir)]);
          // Sincronizar usuarios activos de Manager/Mobile en D.users para supervisores
          D.users = accs.filter(a => a.activo !== false && a.estado_cuenta === 'activo' && ((a.permisos && (a.permisos.motor?.estado === 'aprobado' || a.permisos.mobile?.estado === 'aprobado')) || a.rol_global === 'admin_master')).map(a => ({
            emp: a.usuario, name: a.nombre, role: a.rol_global === 'admin_master' ? 'admin' : (a.permisos?.motor?.rol || a.permisos?.mobile?.rol || 'capturista'),
            pw: a.password_hash, pwAt: Date.now(), must: false, active: true, status: 'activo', created: Date.now(), by: 'QORVEX Central'
          }));
          const solHtml = sols.length ? `<div class="banner warn" style="margin-bottom:10px"><b>Solicitudes pendientes (${sols.length}):</b>
            <table class="t mini" style="margin-top:6px"><thead><tr><th>Usuario</th><th>Nombre</th><th>Programa solicitado</th><th>Tipo</th><th>Acción</th></tr></thead><tbody>
            ${sols.map(s => `<tr><td class="mono"><b>${esc(s.usuario)}</b></td><td>${esc(s.nombre)}</td><td><b>${esc(s.programa_nombre || s.programa)}</b></td><td>${s.tipo === 'nuevo_usuario' ? 'Cuenta nueva' : 'Acceso adicional'}</td>
              <td>${ro ? 'Solo lectura' : `<button class="btn sm primary" data-gsol-ok="${esc(s.file)}">Aprobar</button> <button class="btn sm danger" data-gsol-no="${esc(s.file)}">Rechazar</button>`}</td></tr>`).join('')}
            </tbody></table></div>` : '';
          const accHtml = `<table class="t mini"><thead><tr><th>Usuario</th><th>Nombre</th><th>Manager</th><th>Mobile</th><th>Surtido ESC</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
            ${accs.map(a => {
              const isM = a.rol_global === 'admin_master';
              const pMot = isM ? 'Admin' : (a.permisos?.motor?.estado === 'aprobado' ? (a.permisos.motor.rol || 'Activo') : '—');
              const pMob = isM ? 'Admin' : (a.permisos?.mobile?.estado === 'aprobado' ? (a.permisos.mobile.rol || 'Activo') : '—');
              const pSur = isM ? 'Master' : (a.permisos?.surtido?.estado === 'aprobado' ? (a.permisos.surtido.rol || 'Activo') : '—');
              return `<tr><td class="mono"><b>${esc(a.usuario)}</b></td><td>${esc(a.nombre)} ${isM ? '<span class="pill ok">👑 Admin Master</span>' : ''}</td>
                <td>${esc(pMot)}</td><td>${esc(pMob)}</td><td>${esc(pSur)}</td>
                <td>${a.activo === false ? '<span class="pill warn">Suspendido</span>' : '<span class="pill ok">Activo</span>'}</td>
                <td style="white-space:nowrap">${ro ? '' : `<button class="btn sm" data-gacc-edit="${esc(a.usuario)}">Permisos / Clave</button>${isM ? '' : ` <button class="btn sm" data-gacc-tog="${esc(a.usuario)}">${a.activo === false ? 'Activar' : 'Suspender'}</button>`}`}</td></tr>`;
            }).join('') || '<tr><td colspan="7" class="muted">Sin usuarios registrados.</td></tr>'}
          </tbody></table>`;
          box.innerHTML = solHtml + accHtml;
          $$('[data-gsol-ok]', box).forEach(b => b.onclick = async () => {
            try { await window.QXAuth.aprobarSolicitud(rootDir, b.dataset.gsolOk); toast('Solicitud aprobada en OneDrive/QORVEX.', 'ok'); renderGlobalPanel(); }
            catch (ex) { toast(ex.message, 'err'); }
          });
          $$('[data-gsol-no]', box).forEach(b => b.onclick = async () => {
            try { await window.QXAuth.rechazarSolicitud(rootDir, b.dataset.gsolNo); toast('Solicitud rechazada.', 'info'); renderGlobalPanel(); }
            catch (ex) { toast(ex.message, 'err'); }
          });
          $$('[data-gacc-tog]', box).forEach(b => b.onclick = async () => {
            try {
              const acc = await window.QXAuth.getAccount(rootDir, b.dataset.gaccTog);
              if (!acc) return;
              acc.activo = acc.activo === false;
              acc.estado_cuenta = acc.activo ? 'activo' : 'suspendido';
              await window.QXAuth.saveAccount(rootDir, acc);
              toast(acc.activo ? 'Usuario activado.' : 'Usuario suspendido.', 'ok');
              renderGlobalPanel();
            } catch (ex) { toast(ex.message, 'err'); }
          });
          $$('[data-gacc-edit]', box).forEach(b => b.onclick = async () => {
            const acc = await window.QXAuth.getAccount(rootDir, b.dataset.gaccEdit);
            if (!acc) return;
            const isM = acc.rol_global === 'admin_master';
            const rMot = acc.permisos?.motor?.estado === 'aprobado' ? (acc.permisos.motor.rol || 'capturista') : '';
            const rMob = acc.permisos?.mobile?.estado === 'aprobado' ? (acc.permisos.mobile.rol || 'validador') : '';
            const rSur = acc.permisos?.surtido?.estado === 'aprobado' ? (acc.permisos.surtido.rol || 'capturista') : '';
            await App.modal({
              title: `Configurar cuenta · ${esc(acc.usuario)} (${esc(acc.nombre)})`,
              body: `
                ${isM ? '<div class="banner info">Cuenta Admin Master: acceso total garantizado en los 3 programas.</div>' : `
                <label class="lbl">Permiso QORVEX Manager<select class="input" id="ge-mot"><option value="">Sin acceso</option><option value="capturista" ${rMot==='capturista'?'selected':''}>Capturista</option><option value="supervisor" ${rMot==='supervisor'?'selected':''}>Supervisor</option><option value="admin" ${rMot==='admin'?'selected':''}>Administrador</option></select></label>
                <label class="lbl">Permiso QORVEX Mobile<select class="input" id="ge-mob"><option value="">Sin acceso</option><option value="validador" ${rMob==='validador'?'selected':''}>Validador</option><option value="capturista" ${rMob==='capturista'?'selected':''}>Capturista</option><option value="supervisor" ${rMob==='supervisor'?'selected':''}>Supervisor</option><option value="admin" ${rMob==='admin'?'selected':''}>Administrador</option></select></label>
                <label class="lbl">Permiso QORVEX Surtido ESC<select class="input" id="ge-sur"><option value="">Sin acceso</option><option value="capturista" ${rSur==='capturista'?'selected':''}>Capturista</option><option value="auditor" ${rSur==='auditor'?'selected':''}>Auditor</option><option value="supervisor" ${rSur==='supervisor'?'selected':''}>Supervisor</option><option value="master" ${rSur==='master'?'selected':''}>Admin Master Surtido</option></select></label>`}
                <label class="lbl">Nueva contraseña (dejar vacío para conservar actual)<input class="input" type="password" id="ge-pw" placeholder="Mínimo 4 caracteres"></label>`,
              buttons: [{ t: 'Cancelar', v: null }, { t: 'Guardar cambios', cls: 'primary', fn: async (el) => {
                if (!isM) {
                  const vm = $('#ge-mot', el).value, vb = $('#ge-mob', el).value, vs = $('#ge-sur', el).value;
                  acc.permisos = {
                    motor: vm ? { estado: 'aprobado', rol: vm } : { estado: 'denegado', rol: '' },
                    mobile: vb ? { estado: 'aprobado', rol: vb } : { estado: 'denegado', rol: '' },
                    surtido: vs ? { estado: 'aprobado', rol: vs } : { estado: 'denegado', rol: '' }
                  };
                }
                const npw = $('#ge-pw', el).value;
                if (npw) {
                  if (npw.length < 4) { toast('Mínimo 4 caracteres.', 'warn'); return false; }
                  acc.password_hash = await window.QXAuth.hashPassword(acc.usuario, npw);
                }
                await window.QXAuth.saveAccount(rootDir, acc);
                toast('Cuenta actualizada en OneDrive/QORVEX.', 'ok');
                renderGlobalPanel();
                return true;
              }}]
            });
          });
        } catch (ex) { box.textContent = 'Error leyendo usuarios: ' + ex.message; }
      };
      renderGlobalPanel();
      if ($('#qxPpu', m) && !$('#qxPpuBox', m).hidden) { const lp = () => loadPpu($('#qxPpu', m), ro); lp(); $('#ppuRefresh', m).onclick = async () => { if (!(await ppuLeaveOk())) return; PU.draft = null; lp(); }; }
      if ($('#usRefreshGlobal')) $('#usRefreshGlobal').onclick = renderGlobalPanel;
      if ($('#usAddGlobal')) $('#usAddGlobal').onclick = async () => {
        const rootDir = App.S.rootDir || App.S.dir;
        await App.modal({
          title: 'Nuevo usuario global QORVEX',
          body: `<label class="lbl">Usuario / No. Empleado<input class="input" id="gn-u" maxlength="15"></label>
            <label class="lbl">Nombre completo<input class="input" id="gn-n" maxlength="60"></label>
            <label class="lbl">Contraseña inicial<input class="input" type="password" id="gn-p"></label>
            <label class="lbl">QORVEX Manager<select class="input" id="gn-mot"><option value="capturista">Capturista</option><option value="supervisor">Supervisor</option><option value="admin">Administrador</option><option value="">Sin acceso</option></select></label>
            <label class="lbl">QORVEX Mobile<select class="input" id="gn-mob"><option value="validador">Validador</option><option value="capturista">Capturista</option><option value="supervisor">Supervisor</option><option value="admin">Administrador</option><option value="">Sin acceso</option></select></label>
            <label class="lbl">QORVEX Surtido ESC<select class="input" id="gn-sur"><option value="capturista">Capturista</option><option value="auditor">Auditor</option><option value="supervisor">Supervisor</option><option value="">Sin acceso</option></select></label>`,
          buttons: [{ t: 'Cancelar', v: null }, { t: 'Crear usuario', cls: 'primary', fn: async (el) => {
            const u = window.QXAuth.normUser($('#gn-u', el).value), n = $('#gn-n', el).value.trim(), p = $('#gn-p', el).value;
            if (u.length < 2 || n.length < 3 || p.length < 4) { toast('Completa usuario, nombre y contraseña (mín. 4).', 'warn'); return false; }
            if (await window.QXAuth.getAccount(rootDir, u)) { toast('Ese usuario ya existe.', 'warn'); return false; }
            const vm = $('#gn-mot', el).value, vb = $('#gn-mob', el).value, vs = $('#gn-sur', el).value;
            await window.QXAuth.saveAccount(rootDir, {
              usuario: u, nombre: n, password_hash: await window.QXAuth.hashPassword(u, p),
              rol_global: 'usuario', estado_cuenta: 'activo', activo: true, must: false,
              permisos: {
                motor: vm ? { estado: 'aprobado', rol: vm } : { estado: 'denegado', rol: '' },
                mobile: vb ? { estado: 'aprobado', rol: vb } : { estado: 'denegado', rol: '' },
                surtido: vs ? { estado: 'aprobado', rol: vs } : { estado: 'denegado', rol: '' }
              },
              creado: new Date().toISOString()
            });
            toast('Usuario creado en OneDrive/QORVEX.', 'ok');
            renderGlobalPanel();
            return true;
          }}]
        });
      };
    }
    /** Solo se guardan las secciones que el rol puede cambiar; lo demás queda como estaba */
    const merge = () => {
      const n = JSON.parse(JSON.stringify(CFG));
      if (pT) { n.shifts = D.shifts; n.holidays = D.holidays; }
      if (pU) n.users = D.users;
      if (pC) Object.assign(n, { brand: D.brand, labels: D.labels, report: D.report, motor: D.motor, mobile: D.mobile });
      if (pC && !mst) n.labels = { ...D.labels, mg: (CFG.labels || {}).mg }; // V 14.9: los márgenes solo los cambia el Admin master
      if (mst) n.perms = D.perms;
      return n;
    };
    CF_MERGE = merge;
    /** Valida y guarda; true si quedó guardado (lo usa también «Cerrar sesión») */
    CF_SAVE = async () => {
      const err = [];
      if (pT) D.shifts.forEach((x) => { x.n = String(x.n || '').trim(); });
      if (pT) if (D.shifts.some((x) => !x.n)) err.push('Cada turno necesita nombre.');
      if (pT) if (new Set(D.shifts.map((x) => x.n.toLowerCase())).size !== D.shifts.length) err.push('Hay turnos con el mismo nombre.');
      if (pT) if (D.shifts.some((x) => !/^\d{2}:\d{2}$/.test(x.s) || !/^\d{2}:\d{2}$/.test(x.e))) err.push('Revisa las horas de inicio y fin.');
      const dupe = (a) => a.length !== new Set(a).size;
      if (pU) if (D.users.some((u) => u.emp === 'ADMIN')) err.push('ADMIN es un nombre reservado.');
      if (pU) if (D.users.some((u) => !u.emp || !u.name)) err.push('Cada usuario necesita No. de empleado y nombre.');
      if (pU) if (dupe(D.users.map((u) => u.emp))) err.push('Hay usuarios con el mismo No. de empleado.');
      if (pT) if (D.holidays.some((h) => !/^\d{4}-\d{2}-\d{2}$/.test(h.d))) err.push('Cada festivo necesita fecha.');
      if (pC) if (D.labels.comps.some((c) => !String(c.n).trim() || !/^[A-Z]{3}$/.test(c.p))) err.push('Etiquetas: cada componente necesita nombre y un prefijo de 3 letras (ej. AAA).');
      if (pC) D.labels.comps.filter((c) => /^[A-Z]{3}$/.test(c.p) && /[IOQ]/.test(c.p.slice(1))).forEach((c) => err.push(`Etiquetas: el prefijo ${c.p} de «${String(c.n).trim()}» no puede llevar I, O ni Q en la 2.ª o 3.ª letra (se confunden con 1 y 0). La inicial sí puede ser cualquier letra.`));
      if (pC) if (dupe(D.labels.comps.map((c) => String(c.n).trim().toLowerCase())) || dupe(D.labels.comps.map((c) => c.p))) err.push('Etiquetas: hay componentes o prefijos repetidos.');
      if (pC) if (!(D.report.rate > 0)) err.push('External Sequence Status: el rate debe ser mayor a 0.');
      if (pC) if (D.report.on && D.report.times.length && !D.report.days.length) err.push('External Sequence Status: elige al menos un día de ejecución.');
      if (pC) if (D.labels.lines.some((l) => !String(l.l).trim())) err.push('Etiquetas: cada línea necesita identificador.');
      if (pC) if (dupe(D.labels.lines.map((l) => String(l.l).trim()))) err.push('Etiquetas: hay líneas repetidas.');
      if (err.length) { await App.modal({ title: 'Revisa la configuración', body: `<ul class="errs">${err.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` }); return false; }
      try { await App.busy('Guardando configuración…', () => save(merge())); D = null; toast('Configuración guardada. Las tabletas la toman al conectarse.', 'ok', 5000); return true; }
      catch (e) { toast(e.message, 'err', 7000); return false; }
    };
    $('#cfSave').onclick = async () => { if (await CF_SAVE()) { if (App.S.result) App.ui.render(); else redraw(); } };
  }
  /* =====================================================================
     V 14.9: Permisos por usuario (subpestaña de «Usuarios y permisos»).
     A la izquierda los usuarios activos; a la derecha la ficha del elegido. Cada persona conserva su
     rol y aquí se le agrega o quita algo solo a ella. Se guarda en su cuenta central
     (QORVEX/usuarios/cuentas/<USUARIO>.json → ajustes.motor / ajustes.mobile, solo lo que difiere del
     rol; ajustes.vence.<programa>.<permiso> = último día de un permiso extra temporal).
     Cambian: el 👑 Admin master (a todos) y los Administradores (a los demás, menos a sí mismos,
     a otros Administradores y al Admin master).
     ===================================================================== */
  const UT_PROG = [['motor', 'QORVEX Manager'], ['mobile', 'QORVEX Mobile']];
  const UT_GRPS = { motor: ['motor', 'cfg', 'acc'], mobile: ['mobile', 'cfg', 'acc'] };
  const progRole = (a, prog) => (a.rol_global === 'admin_master' ? 'admin' : (a.permisos && a.permisos[prog] && a.permisos[prog].estado === 'aprobado' ? a.permisos[prog].rol || (prog === 'mobile' ? 'validador' : 'capturista') : ''));
  /** ¿Quien tiene la sesión puede cambiar los permisos de esa cuenta en ese programa? Devuelve '' o el motivo */
  function utWhyNot(a, prog, ro) {
    const me = App.auth.user(), mst = isMaster(), adm = App.auth.roleNow() === 'admin';
    if (ro) return 'Modo consulta: solo lectura';
    if (a.rol_global === 'admin_master') return 'El Admin master siempre tiene todo';
    if (!mst && !adm) return 'Solo el Admin master y los Administradores asignan permisos';
    if (!mst && me && a.usuario === me.emp) return 'No puedes cambiar tus propios permisos';
    if (!mst && progRole(a, prog) === 'admin') return 'Solo el Admin master cambia a un Administrador';
    return '';
  }
  /** Estado de la subpestaña: programa, usuario elegido, búsqueda y borrador sin guardar */
  const PU = { prog: 'motor', sel: '', q: '', accs: [], rootDir: null, draft: null };
  const puKeys = (prog) => UT_GRPS[prog].flatMap((g) => window.QXperm.GROUPS.find((x) => x[0] === g)[2].map((p) => p[0]));
  const puName = (emp) => { const a = PU.accs.find((x) => x.usuario === emp); return a ? a.nombre || a.usuario : emp || '—'; };
  const puPl = (n, s, p) => `${n} ${n === 1 ? s : p}`;
  /** Antes de cambiar de usuario, de programa o de pestaña: avisa si hay cambios sin guardar */
  async function ppuLeaveOk() {
    if (!(PU.draft && PU.draft.dirty)) return true;
    const ok = await App.confirmBox('Cambios sin guardar', `<p>Hay cambios sin guardar en los permisos de <b>${esc(puName(PU.draft.usuario))}</b>. ¿Descartarlos?</p>`, 'Descartar cambios', 'danger');
    if (ok) PU.draft = null;
    return ok;
  }
  async function loadPpu(host, ro) {
    const rootDir = App.S.rootDir || App.S.dir;
    if (!host || !rootDir || !window.QXAuth) return;
    try {
      const accs = await window.QXAuth.listAccounts(rootDir);
      const isM = (a) => a.rol_global === 'admin_master';
      PU.rootDir = rootDir;
      PU.accs = accs.filter((a) => a.activo !== false && (isM(a) || progRole(a, 'motor') || progRole(a, 'mobile')))
        .sort((a, b) => (isM(a) ? -1 : isM(b) ? 1 : String(a.nombre || a.usuario).localeCompare(String(b.nombre || b.usuario), 'es')));
      if (!PU.accs.some((a) => a.usuario === PU.sel)) {
        const f = PU.accs.find((a) => !utWhyNot(a, PU.prog, ro) && progRole(a, PU.prog)) || PU.accs[0];
        PU.sel = f ? f.usuario : ''; PU.draft = null;
      }
      drawPpu(host, ro);
    } catch (ex) { host.textContent = 'Error leyendo usuarios: ' + ex.message; }
  }
  /** Borrador de la ficha (se guarda solo al presionar Guardar) */
  function puDraft(a, prog) {
    if (PU.draft && PU.draft.usuario === a.usuario && PU.draft.prog === prog) return PU.draft;
    const n = window.QXperm.ajNorm(a.ajustes);
    PU.draft = { usuario: a.usuario, prog, aj: { ...n[prog] }, ven: { ...n.vence[prog] }, dirty: false };
    return PU.draft;
  }
  /** Pone un valor en el borrador: si es igual a lo que da el rol deja de ser ajuste personal */
  function puSet(d, role, k, v) {
    if (v === window.QXperm.roleCan(CFG.perms, role, k)) { delete d.aj[k]; delete d.ven[k]; }
    else { d.aj[k] = v; if (!v) delete d.ven[k]; }
    d.dirty = true;
  }
  const puEff = (d, role, k) => (typeof d.aj[k] === 'boolean' ? d.aj[k] : window.QXperm.roleCan(CFG.perms, role, k));
  function puFicha(a, ro) {
    const QP = window.QXperm, prog = PU.prog, isM = a.rol_global === 'admin_master', role = progRole(a, prog);
    const pName = UT_PROG.find((p) => p[0] === prog)[1], today = QP.hoy();
    const why = isM ? '' : utWhyNot(a, prog, ro) || (!role ? `No tiene acceso a ${pName}` : '');
    const d = puDraft(a, prog), dis = why || isM ? 'disabled' : '';
    const ex = Object.keys(d.aj).filter((k) => d.aj[k] === true), qu = Object.keys(d.aj).filter((k) => d.aj[k] === false), tmp = ex.filter((k) => d.ven[k]);
    const sum = isM ? '👑 Admin master · siempre tiene todos los permisos' : !role ? `Sin acceso a ${pName}`
      : `${QP.ROLE_N[QP.roleOf(role)]}${ex.length ? ` + ${puPl(ex.length, 'extra', 'extras')}${tmp.length ? ` (${puPl(tmp.length, 'temporal', 'temporales')})` : ''}` : ''}${qu.length ? ` · ${puPl(qu.length, 'quitado', 'quitados')}` : ''}${!ex.length && !qu.length ? ' · exactamente lo que da su rol' : ''}`;
    const ch = a.ajustes_cambio;
    const last = ch && ch.fecha ? `Último cambio por ${esc(puName(ch.por))} · ${App.fDT(new Date(ch.fecha).getTime())}${ch.programa ? ` · ${ch.programa === 'mobile' ? 'Mobile' : 'Manager'}` : ''}` : 'Sin cambios personales registrados';
    const own = QP.roleOf(role), defR = own === 'supervisor' ? 'admin' : 'supervisor';
    return `<div class="qpu-h"><div><div class="qpu-hn">${esc(a.nombre || a.usuario)} <span class="mono qpu-emp">${esc(a.usuario)}</span></div>
        <div class="qpu-sum">${esc(sum)}</div><div class="muted small">${last}</div></div><span class="sp"></span>
        <div class="qpu-prog">${UT_PROG.map(([k, t]) => `<button type="button" class="btn sm ${prog === k ? 'primary' : ''}" data-ppp="${k}">${t}</button>`).join('')}</div></div>
      ${isM ? '<div class="banner info">El 👑 Admin master siempre tiene todo en Manager y en Mobile; no se le asignan permisos.</div>' : ''}
      ${why ? `<div class="banner warn">${esc(why)}${!role && !utWhyNot(a, prog, ro) ? '. El acceso al programa se da en «Cuentas y solicitudes» › Permisos / Clave.' : ''}</div>` : ''}
      ${!why && !isM ? `<div class="qpu-act">
        <select class="input" id="ppuRole" title="Rol cuyos permisos se suman">${QP.ROLES.filter(([r]) => r !== own).map(([r, t]) => `<option value="${r}" ${r === defR ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <button type="button" class="btn sm" id="ppuAddRole" title="Le da lo que ese rol tiene y su rol no (no le quita nada ni regresa lo que le quitaste)">Sumar permisos del rol</button>
        <button type="button" class="btn sm" id="ppuCopy">Copiar de otro usuario</button>
        <button type="button" class="btn sm" id="ppuReset" ${ex.length || qu.length ? '' : 'disabled'}>Restablecer a su rol</button>
        <span class="sp"></span>${d.dirty ? '<span class="pill warn">Sin guardar</span><button type="button" class="btn sm" id="ppuUndo">Descartar</button>' : ''}
        <button type="button" class="btn primary" id="ppuSave" ${d.dirty ? '' : 'disabled'}>Guardar</button></div>` : ''}
      ${UT_GRPS[prog].map((g) => {
        const G = QP.GROUPS.find((x) => x[0] === g);
        return `<div class="qpu-g"><div class="qpu-gt">${esc(G[1])}</div>${G[2].map(([k, t, desc]) => {
          const has = !isM && typeof d.aj[k] === 'boolean', eff = isM ? true : role ? puEff(d, role, k) : false;
          const tag = isM || !role ? '' : !has ? '<span class="qpu-tag">del rol</span>' : d.aj[k] ? '<span class="qpu-tag ex">extra</span>' : '<span class="qpu-tag no">quitado</span>';
          const dt = has && d.aj[k] ? `<label class="qpu-ven">hasta <input class="input" type="date" data-ppv="${k}" min="${today}" value="${esc(d.ven[k] || '')}" ${dis}></label><span class="muted small">${d.ven[k] ? (d.ven[k] === today ? 'vence hoy' : 'temporal') : 'permanente'}</span>` : '';
          return `<div class="qpu-row ${has ? (d.aj[k] ? 'is-ex' : 'is-no') : ''}"><label class="qpu-sw" title="${esc(t)}"><input type="checkbox" data-ppk="${k}" ${eff ? 'checked' : ''} ${dis}><span></span></label>
            <div class="qpu-txt"><b>${esc(t)}</b> ${tag}<div class="qxp-d">${esc(desc)}</div></div><div class="qpu-dt">${dt}</div></div>`;
        }).join('')}</div>`;
      }).join('')}
      <div class="muted small" style="margin-top:10px">Se guarda en la cuenta del usuario y le aplica en menos de un minuto, sin volver a entrar. Los permisos de Manager aplican solo en Manager y los de Mobile solo en Mobile. Un permiso <b>extra</b> puede tener fecha «hasta»: vale hasta que termina ese día, un día antes el usuario ve un aviso y al vencer vuelve solo a lo de su rol. Lo que da cada rol se ajusta en «Permisos por rol» (solo el 👑 Admin master).</div>`;
  }
  /** Guarda el borrador de la ficha en la cuenta del usuario; true si quedó guardado (lo usa también «Cerrar sesión») */
  async function ppuSaveDraft(ro) {
    const d = PU.draft, QP = window.QXperm; if (!d || !d.dirty) return true;
    const prog = d.prog, pName = UT_PROG.find((p) => p[0] === prog)[1];
    try {
      const acc = await App.busy('Guardando permisos…', () => window.QXAuth.getAccount(PU.rootDir, d.usuario)); // se relee para no pisar cambios de otra computadora
      if (!acc) throw new Error('No se encontró la cuenta ' + d.usuario);
      const w = utWhyNot(acc, prog, ro); if (w) throw new Error(w);
      const r = progRole(acc, prog); if (!r) throw new Error(`${d.usuario} ya no tiene acceso a ${pName}`);
      const n = QP.ajNorm(acc.ajustes), aj = {}, ven = {};
      Object.keys(d.aj).forEach((k) => {
        if (d.aj[k] === QP.roleCan(CFG.perms, r, k)) return; // igual que su rol: no se guarda
        aj[k] = d.aj[k];
        if (d.aj[k] && QP.okDate(d.ven[k])) ven[k] = d.ven[k];
      });
      n[prog] = aj; n.vence[prog] = ven;
      acc.ajustes = n;
      acc.ajustes_cambio = { por: (App.auth.user() || {}).emp || '', fecha: new Date().toISOString(), programa: prog };
      await App.busy('Guardando permisos…', () => window.QXAuth.saveAccount(PU.rootDir, acc));
      const i = PU.accs.findIndex((x) => x.usuario === acc.usuario); if (i >= 0) PU.accs[i] = acc;
      PU.draft = null;
      toast(`Permisos de ${acc.nombre || acc.usuario} guardados en ${pName}. Le aplican en menos de un minuto.`, 'ok', 5000);
      return true;
    } catch (ex) { toast(ex.message, 'err', 6000); return false; }
  }
  function drawPpu(host, ro) {
    if (!host || !window.QXperm) return;
    const QP = window.QXperm;
    const roleTxt = (x, p) => (progRole(x, p) ? QP.ROLE_N[QP.roleOf(progRole(x, p))] : '—');
    const a = PU.accs.find((x) => x.usuario === PU.sel);
    host.classList.remove('muted', 'small');
    host.innerHTML = `<div class="qpu"><div class="qpu-l"><input class="input" id="ppuQ" type="search" placeholder="🔍 Buscar número o nombre" value="${esc(PU.q)}" autocomplete="off">
        <div class="qpu-list">${PU.accs.map((x) => {
          const n = QP.ajNorm(x.ajustes), nAj = QP.PROGS.reduce((s, p) => s + Object.keys(n[p]).length, 0), nV = QP.PROGS.reduce((s, p) => s + Object.keys(n.vence[p]).length, 0);
          const isM = x.rol_global === 'admin_master';
          return `<button type="button" class="qpu-u ${x.usuario === PU.sel ? 'on' : ''}" data-ppu="${esc(x.usuario)}" data-q="${esc(`${x.usuario} ${x.nombre || ''}`.toLowerCase())}">
            <span class="qpu-n">${esc(x.nombre || x.usuario)}${nAj ? ' <span class="qpu-star" title="Tiene permisos personalizados">★</span>' : ''}${nV ? ' <span title="Tiene permisos temporales">⏳</span>' : ''}</span>
            <span class="qpu-r"><span class="mono">${esc(x.usuario)}</span> · ${isM ? '👑 Admin master' : `Manager: ${esc(roleTxt(x, 'motor'))} · Mobile: ${esc(roleTxt(x, 'mobile'))}`}</span></button>`;
        }).join('') || '<div class="muted small" style="padding:8px">No hay usuarios activos.</div>'}</div>
        <div class="muted small" style="margin-top:6px">★ permisos personalizados · ⏳ temporales</div></div>
      <div class="qpu-f">${a ? puFicha(a, ro) : '<div class="muted">Elige un usuario de la lista.</div>'}</div></div>`;
    const redraw = () => drawPpu(host, ro);
    const q = $('#ppuQ', host);
    const filt = () => { const t = PU.q.trim().toLowerCase(); $$('[data-ppu]', host).forEach((b) => { b.hidden = !!t && !b.dataset.q.includes(t); }); };
    q.oninput = () => { PU.q = q.value; filt(); };
    filt();
    $$('[data-ppu]', host).forEach((b) => (b.onclick = async () => {
      if (b.dataset.ppu === PU.sel || !(await ppuLeaveOk())) return;
      PU.sel = b.dataset.ppu; PU.draft = null; redraw();
    }));
    if (!a) return;
    const role = progRole(a, PU.prog), d = PU.draft;
    $$('[data-ppp]', host).forEach((b) => (b.onclick = async () => {
      if (b.dataset.ppp === PU.prog || !(await ppuLeaveOk())) return;
      PU.prog = b.dataset.ppp; PU.draft = null; redraw();
    }));
    $$('[data-ppk]', host).forEach((i) => (i.onchange = () => { puSet(d, role, i.dataset.ppk, i.checked); redraw(); }));
    $$('[data-ppv]', host).forEach((i) => (i.onchange = () => {
      const k = i.dataset.ppv, v = i.value;
      if (v && v < QP.hoy()) { toast('La fecha «hasta» no puede ser anterior a hoy.', 'warn'); i.value = d.ven[k] || ''; return; }
      if (QP.okDate(v)) d.ven[k] = v; else delete d.ven[k];
      d.dirty = true; redraw();
    }));
    const on = (id, fn) => { const el = $(id, host); if (el) el.onclick = fn; };
    on('#ppuAddRole', () => {
      const R = $('#ppuRole', host).value; let n = 0;
      puKeys(PU.prog).forEach((k) => { if (QP.roleCan(CFG.perms, R, k) && !QP.roleCan(CFG.perms, role, k) && !puEff(d, role, k)) { puSet(d, role, k, true); n++; } });
      toast(n ? `Se sumaron ${puPl(n, 'permiso', 'permisos')} de ${QP.ROLE_N[R]}. Revisa y presiona Guardar.` : `Ya tiene todo lo que da ${QP.ROLE_N[R]}.`, n ? 'info' : 'warn', 5000);
      redraw();
    });
    on('#ppuCopy', async () => {
      const pName = UT_PROG.find((p) => p[0] === PU.prog)[1];
      const others = PU.accs.filter((x) => x.usuario !== a.usuario && (x.rol_global === 'admin_master' || progRole(x, PU.prog)));
      if (!others.length) return toast(`No hay otro usuario con acceso a ${pName}.`, 'warn');
      const src = await App.modal({
        title: `Copiar permisos a ${esc(a.nombre || a.usuario)}`,
        body: `<p>${esc(a.nombre || a.usuario)} tendrá en <b>${esc(pName)}</b> exactamente los mismos permisos que el usuario que elijas (incluidas las fechas de los temporales). Su rol no cambia.</p>
          <label class="lbl">Copiar de<select class="input" id="ppuSrc">${others.map((x) => `<option value="${esc(x.usuario)}">${esc(x.nombre || x.usuario)} · ${esc(x.usuario)} · ${x.rol_global === 'admin_master' ? '👑 Admin master' : esc(QP.ROLE_N[QP.roleOf(progRole(x, PU.prog))])}</option>`).join('')}</select></label>`,
        buttons: [{ t: 'Cancelar', v: null }, { t: 'Copiar', cls: 'primary', fn: (el) => $('#ppuSrc', el).value }],
      });
      const o = src && PU.accs.find((x) => x.usuario === src);
      if (!o) return;
      const oM = o.rol_global === 'admin_master', oR = progRole(o, PU.prog), oN = QP.ajNorm(o.ajustes);
      puKeys(PU.prog).forEach((k) => {
        puSet(d, role, k, oM ? true : QP.effective(CFG.perms, oR, oN[PU.prog], k));
        if (d.aj[k] === true) { if (oN.vence[PU.prog][k]) d.ven[k] = oN.vence[PU.prog][k]; else delete d.ven[k]; }
      });
      d.dirty = true;
      toast(`Permisos copiados de ${o.nombre || o.usuario}. Revisa y presiona Guardar.`, 'info', 5000);
      redraw();
    });
    on('#ppuReset', async () => {
      if (!(await App.confirmBox('Restablecer a su rol', `<p>¿Quitar todos los permisos personales de <b>${esc(a.nombre || a.usuario)}</b> en ${esc(UT_PROG.find((p) => p[0] === PU.prog)[1])}? Tendrá exactamente lo que da su rol. Se aplica al presionar Guardar.</p>`, 'Restablecer', 'primary'))) return;
      d.aj = {}; d.ven = {}; d.dirty = true; redraw();
    });
    on('#ppuUndo', () => { PU.draft = null; redraw(); });
    on('#ppuSave', async () => { await ppuSaveDraft(ro); redraw(); });
  }
  if (!document.getElementById('qpuCss')) {
    const st = document.createElement('style'); st.id = 'qpuCss';
    st.textContent = `.qpu{display:grid;grid-template-columns:minmax(230px,300px) 1fr;gap:16px;align-items:start}
      @media (max-width:900px){.qpu{grid-template-columns:1fr}}
      .qpu-l{position:sticky;top:8px}.qpu-l>.input{width:100%;margin-bottom:8px}
      .qpu-list{display:flex;flex-direction:column;gap:4px;max-height:62vh;overflow:auto;padding-right:2px}
      .qpu-u{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;font:inherit;color:inherit;background:transparent;border:1px solid var(--line);border-radius:10px;padding:8px 10px;cursor:pointer}
      .qpu-u[hidden]{display:none}.qpu-u:hover{border-color:#079CFB}
      .qpu-u.on{background:linear-gradient(135deg,rgba(0,96,222,.22),rgba(7,156,251,.12));border-color:#079CFB;box-shadow:inset 3px 0 0 #079CFB}
      .qpu-n{font-weight:700}.qpu-r{font-size:11.5px;opacity:.75}.qpu-star{color:#F59E0B}
      .qpu-f{min-width:0}
      .qpu-h{display:flex;gap:12px;align-items:flex-start;flex-wrap:wrap;padding-bottom:10px;border-bottom:1px solid var(--line);margin-bottom:10px}
      .qpu-hn{font-size:18px;font-weight:800}.qpu-emp{font-size:13px;opacity:.65;font-weight:500}.qpu-sum{font-weight:700;color:#079CFB;margin:2px 0}
      .qpu-prog{display:flex;gap:6px}
      .qpu-act{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.qpu-act select{width:auto}
      .qpu-g{margin-bottom:12px}.qpu-gt{font-weight:800;letter-spacing:.06em;text-transform:uppercase;font-size:12px;opacity:.85;margin:6px 0}
      .qpu-row{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;padding:7px 10px;border-radius:10px;border:1px solid transparent}
      .qpu-row:nth-child(odd){background:rgba(127,127,127,.06)}
      .qpu-row.is-ex{border-color:rgba(34,197,94,.55)}.qpu-row.is-no{border-color:rgba(239,68,68,.55)}
      .qpu-dt{display:flex;gap:8px;align-items:center;white-space:nowrap}.qpu-ven{display:flex;gap:6px;align-items:center;font-size:12px}.qpu-ven .input{width:auto;padding:3px 6px}
      .qpu-tag{display:inline-block;font-size:10.5px;font-weight:700;padding:1px 7px;border-radius:99px;background:rgba(127,127,127,.18);vertical-align:1px;margin-left:4px}
      .qpu-tag.ex{background:rgba(34,197,94,.2);color:#22C55E}.qpu-tag.no{background:rgba(239,68,68,.18);color:#EF4444}
      .qpu-sw{position:relative;display:inline-block;width:42px;height:24px;flex:none}
      .qpu-sw input{position:absolute;opacity:0;width:100%;height:100%;margin:0;cursor:pointer;z-index:1}
      .qpu-sw span{position:absolute;inset:0;border-radius:99px;background:rgba(127,127,127,.35);transition:background .15s}
      .qpu-sw span::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .15s;box-shadow:0 1px 3px rgba(0,0,0,.3)}
      .qpu-sw input:checked+span{background:linear-gradient(135deg,#0060DE,#079CFB)}.qpu-sw input:checked+span::after{transform:translateX(18px)}
      .qpu-sw input:disabled{cursor:not-allowed}.qpu-sw input:disabled+span{opacity:.5}
      .qpu-sw input:focus-visible+span{outline:2px solid #079CFB;outline-offset:2px}
      .cf-subs{display:flex;gap:6px;flex-wrap:wrap;margin:0 0 14px;padding:4px;border:1px solid var(--line);border-radius:12px;width:fit-content;max-width:100%}
      .cf-subs .btn.on{background:linear-gradient(135deg,#0060DE,#079CFB)!important;color:#fff!important;border-color:transparent!important;box-shadow:0 4px 12px rgba(0,96,222,.35)}`;
    document.head.appendChild(st);
  }
  /* =====================================================================
     V 14.9: Configuración por carpetas. Al entrar se ven tarjetas por categoría; al abrir una solo se
     muestran sus secciones. Todo sigue siendo una sola configuración: un solo «Guardar configuración»
     (en la banda) guarda lo que se cambió en cualquier carpeta. «Acerca de» sale al final de cada carpeta.
     ===================================================================== */
  const CF = { fold: '', sub: 'cta' };
  /** Subpestañas de «Usuarios y permisos»: [clave, título, sección por su título] */
  const CF_SUB = [
    ['cta', 'Cuentas y solicitudes', /^Control Central/],
    ['ppu', 'Permisos por usuario', /^Permisos por usuario/],
    ['rol', 'Permisos por rol', /^Permisos por rol/],
    ['sup', 'Supervisores', /^Supervisores/],
  ];
  /* Íconos de línea (blancos sobre el degradado azul de la marca) */
  const cfSvg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const CF_ICO = {
    usr: cfSvg('<circle cx="9" cy="8" r="3.4"/><path d="M2.8 19.5c.6-3.4 3.1-5.4 6.2-5.4s5.6 2 6.2 5.4"/><circle cx="17.2" cy="9.2" r="2.6"/><path d="M16.4 14.2c2.6.1 4.4 1.8 4.8 4.6"/>'),
    tur: cfSvg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M3.5 9.6h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="2.9"/><path d="M12 13.6V15l1 .7"/>'),
    lbl: cfSvg('<path d="M3.5 12.2V4.8a1.3 1.3 0 0 1 1.3-1.3h7.4l8.3 8.3a1.3 1.3 0 0 1 0 1.8l-7.1 7.1a1.3 1.3 0 0 1-1.8 0z"/><circle cx="8.2" cy="8.2" r="1.6"/><path d="M11 14.5l3.5-3.5M12.8 16.3l3.5-3.5"/>'),
    rep: cfSvg('<path d="M4 20.5V3.5M4 20.5h16.5"/><rect x="7" y="12" width="3" height="6" rx=".6"/><rect x="12" y="8" width="3" height="10" rx=".6"/><rect x="17" y="5" width="3" height="13" rx=".6"/>'),
    apa: cfSvg('<path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.3 0 1.9-.9 1.6-2-.3-1.2.4-2.3 1.7-2.3h2.1a3.1 3.1 0 0 0 3.1-3.1C20.5 7.3 16.7 3.5 12 3.5z"/><circle cx="7.8" cy="11.2" r="1.2"/><circle cx="10.4" cy="7.4" r="1.2"/><circle cx="15" cy="7.6" r="1.2"/>'),
    seg: cfSvg('<path d="M12 3 4.5 6v5.6c0 4.6 3.2 8 7.5 9.4 4.3-1.4 7.5-4.8 7.5-9.4V6z"/><rect x="9" y="10.8" width="6" height="5" rx="1"/><path d="M10.2 10.8V9.4a1.8 1.8 0 0 1 3.6 0v1.4"/>'),
    bak: cfSvg('<ellipse cx="12" cy="5.8" rx="7.5" ry="2.8"/><path d="M4.5 5.8v6.1c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8V5.8"/><path d="M4.5 11.9V18c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8v-6.1"/>'),
  };
  const CF_FOLD = [
    ['usr', '👥', 'Usuarios y permisos', 'Cuentas, solicitudes, activar o suspender, permisos por usuario y por rol, supervisores'],
    ['tur', '🕐', 'Turnos y calendario', 'Turnos, horarios, días laborables, metas y días festivos'],
    ['lbl', '🏷', 'Etiquetas e impresión', 'Componentes, prefijos, líneas, logo y márgenes de impresión'],
    ['rep', '📊', 'Reportes', 'External Sequence Status: rate, CIAs y horario'],
    ['apa', '🎨', 'Apariencia', 'Fondo del inicio de sesión y logos de la empresa'],
    ['seg', '🛡', 'Seguridad y sesiones', 'Admin master, sello, contraseñas, cierre de sesión y modo Editor'],
    ['bak', '🗄', 'Carpeta y respaldos', 'Carpeta de trabajo, respaldos y empezar de cero'],
  ];
  /** Sección → carpeta (por su título o id) */
  const CF_MAP = [
    [/^Permisos por rol/, 'usr'], [/^Permisos por usuario/, 'usr'], [/^Supervisores/, 'usr'], [/^Control Central/, 'usr'],
    [/^Turnos/, 'tur'], [/^Días festivos/, 'tur'], [/^Etiquetas/, 'lbl'], [/^External Sequence/, 'rep'],
    [/^Fondo del inicio/, 'apa'], [/^Logos/, 'apa'], [/^Seguridad/, 'seg'], [/^Manager$/, 'seg'], [/^Carpeta de trabajo/, 'bak'],
  ];
  const cfFoldOf = (p) => {
    if (p.id === 'qxrPanel') return 'bak';
    if (p.id === 'cfAbout') return 'about';
    const h = p.querySelector(':scope > .dph h3'), t = h ? h.textContent.trim() : '';
    const hit = CF_MAP.find(([re]) => re.test(t));
    return hit ? hit[1] : 'seg'; // una sección nueva sin carpeta asignada no se pierde: va a Seguridad y sesiones
  };
  /** Resumen corto de cada carpeta para su tarjeta */
  function cfInfo(k) {
    try {
      if (k === 'tur') return `${D.shifts.length} turno${D.shifts.length === 1 ? '' : 's'} · ${D.holidays.length} festivo${D.holidays.length === 1 ? '' : 's'}`;
      if (k === 'lbl') return `${D.labels.comps.length} componentes · ${D.labels.lines.length} líneas`;
      if (k === 'rep') return D.report.on ? `Automático · ${D.report.times.join(', ')}` : 'Generación automática apagada';
      if (k === 'apa') return `Fondo ${D.brand.wall} · ${D.brand.logos.length} logo${D.brand.logos.length === 1 ? '' : 's'}`;
      if (k === 'seg') return META.seal === 'ok' ? '✓ Configuración sellada' : META.seal === 'mal' ? '⚠ Revisar: editada fuera de QORVEX' : 'Sello pendiente: se crea al guardar';
      if (k === 'bak') return App.S.dir ? `📁 ${App.S.dir.name}` : 'Sin carpeta conectada';
    } catch (e) { /* sin datos aún */ }
    return '';
  }
  function cfFolders(m, o) {
    const panels = [...m.querySelectorAll('.dpanel.cfg')].filter((p) => !p.parentElement.closest('.dpanel.cfg'));
    const about = m.querySelector('#cfAbout');
    // Usuarios: primero el Control Central (lo más usado) y al final la tabla larga de Permisos por rol
    const rolP = panels.find((p) => /^Permisos por rol/.test(((p.querySelector(':scope > .dph h3') || {}).textContent || '').trim()));
    if (rolP && m.querySelector('#qxCentralUsersBox')) m.appendChild(rolP);
    if (about) m.appendChild(about); // «Acerca de» siempre al final
    const has = {};
    panels.forEach((p) => { const f = cfFoldOf(p); p.dataset.cf = f; has[f] = (has[f] || 0) + 1; });
    const note = m.querySelector(':scope > .note'); if (note) note.dataset.cf = 'usr';
    if (CF.fold && !has[CF.fold]) CF.fold = '';
    const fold = CF.fold, cur = CF_FOLD.find((f) => f[0] === fold);
    // Usuarios y permisos: cada sección es una subpestaña
    const subs = [];
    panels.filter((p) => p.dataset.cf === 'usr').forEach((p) => {
      const t = ((p.querySelector(':scope > .dph h3') || {}).textContent || '').trim(), s = CF_SUB.find(([, , re]) => re.test(t));
      p.dataset.cfs = s ? s[0] : 'cta'; if (!subs.includes(p.dataset.cfs)) subs.push(p.dataset.cfs);
    });
    if (note) note.dataset.cfs = 'cta';
    if (!subs.includes(CF.sub)) CF.sub = CF_SUB.map((s) => s[0]).find((k) => subs.includes(k)) || 'cta';
    const inSub = (p) => fold !== 'usr' || p.dataset.cfs === CF.sub;
    // Mostrar solo las secciones de la carpeta abierta (en la pantalla de carpetas, solo «Acerca de»)
    [...panels, note].filter(Boolean).forEach((p) => { p.hidden = !(p.dataset.cf === 'about' || (fold && p.dataset.cf === fold && inSub(p))); });
    if (fold === 'usr' && subs.length > 1) {
      const bar = document.createElement('div');
      bar.className = 'cf-subs'; bar.setAttribute('role', 'tablist');
      bar.innerHTML = CF_SUB.filter(([k]) => subs.includes(k)).map(([k, t]) => `<button type="button" role="tab" class="btn sm ${CF.sub === k ? 'on' : ''}" aria-selected="${CF.sub === k}" data-cfs="${k}">${t}</button>`).join('');
      m.querySelector(':scope > .ptitle').after(bar);
      bar.querySelectorAll('[data-cfs]').forEach((b) => (b.onclick = async () => {
        if (b.dataset.cfs === CF.sub || !(await ppuLeaveOk())) return;
        CF.sub = b.dataset.cfs; render(m);
      }));
    }
    m.querySelectorAll('.dgrid.cfg2').forEach((g) => {
      const kids = [...g.children].filter((c) => c.classList.contains('dpanel'));
      if (!kids.length) return;
      const vis = kids.filter((c) => !c.hidden).length;
      g.hidden = !vis; g.classList.toggle('cf-one', vis === 1);
    });
    // Banda: ruta y regreso
    const crumb = m.querySelector('#cfCrumb'), back = m.querySelector('#cfBack');
    if (crumb) crumb.textContent = cur ? `› ${cur[2]}${fold === 'usr' && subs.length > 1 ? ` › ${CF_SUB.find((s) => s[0] === CF.sub)[1]}` : ''}` : 'Elige una carpeta';
    if (back) { back.hidden = !cur; back.onclick = async () => { if (!(await ppuLeaveOk())) return; CF.fold = ''; render(m); window.scrollTo(0, 0); }; }
    // Pantalla de carpetas
    if (!fold) {
      const grid = document.createElement('div');
      grid.className = 'cf-grid';
      grid.innerHTML = CF_FOLD.map(([k, ico, t, d]) => {
        const lk = !has[k];
        return `<button type="button" class="dpanel cfg cf-card ${lk ? 'qx-lock' : ''}" data-cfo="${k}" title="${lk ? 'Sin permiso para esta carpeta' : 'Abrir ' + t}">
          <span class="cf-ico">${CF_ICO[k] || ico}</span><span class="cf-t">${t}</span><span class="cf-d">${d}</span>
          <span class="cf-i" ${k === 'usr' ? 'id="cfUsrInfo"' : ''}>${lk ? 'Sin permiso' : esc(cfInfo(k))}</span></button>`;
      }).join('');
      const anchor = m.querySelector(':scope > .ptitle');
      anchor.after(grid);
      grid.querySelectorAll('[data-cfo]').forEach((b) => (b.onclick = () => {
        if (!has[b.dataset.cfo]) return toast('Tu rol no tiene permiso para esta carpeta. El 👑 Admin master o un Administrador lo otorga.', 'warn', 5000);
        CF.fold = b.dataset.cfo; render(m); window.scrollTo(0, 0);
      }));
      // Usuarios: solicitudes pendientes en la tarjeta
      if (has.usr && o.pU && window.QXAuth && (App.S.rootDir || App.S.dir)) {
        window.QXAuth.listarSolicitudes(App.S.rootDir || App.S.dir).then((s) => {
          const el = m.querySelector('#cfUsrInfo'); if (!el) return;
          el.innerHTML = s.length ? `<b class="cf-pend">● ${s.length} solicitud${s.length === 1 ? '' : 'es'} pendiente${s.length === 1 ? '' : 's'}</b>` : 'Sin solicitudes pendientes';
        }).catch(() => {});
      } else { const el = m.querySelector('#cfUsrInfo'); if (el && has.usr) el.textContent = `${D.users.length} usuario${D.users.length === 1 ? '' : 's'}`; }
    }
  }
  if (!document.getElementById('cfFoldCss')) {
    const st = document.createElement('style'); st.id = 'cfFoldCss';
    st.textContent = `.cf-band .cf-logo{height:46px;width:auto;flex:none;filter:drop-shadow(0 2px 6px rgba(7,156,251,.25))}
      .cf-band h1 small{font-size:15px}
      .cf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;margin:4px 0 16px}
      .cf-card{display:flex;flex-direction:column;align-items:flex-start;gap:6px;text-align:left;cursor:pointer;font:inherit;padding:18px 18px 16px;min-height:150px;position:relative;transition:transform .15s,box-shadow .15s,border-color .15s;border:1px solid var(--line)}
      .cf-card:hover:not(.qx-lock){transform:translateY(-2px);box-shadow:0 10px 26px rgba(7,40,120,.25);border-color:#079CFB}
      .cf-card::before{content:"";position:absolute;left:0;top:14px;bottom:14px;width:4px;border-radius:0 4px 4px 0;background:linear-gradient(#0060DE,#079CFB)}
      .cf-ico{width:46px;height:46px;border-radius:12px;display:grid;place-items:center;color:#fff;background:linear-gradient(135deg,#01246B,#0060DE 55%,#079CFB);box-shadow:0 6px 16px rgba(0,96,222,.35)}.cf-ico svg{width:26px;height:26px}
      #cfBack[hidden]{display:none!important}
      html:not([data-theme="light"]) .cf-band .cf-logo,html:not([data-theme="light"]) .about img.cf-vec{filter:brightness(2.1) saturate(1.25) drop-shadow(0 0 8px rgba(7,156,251,.35))}
      .cf-t{font-weight:800;font-size:16px;letter-spacing:.02em}
      .cf-d{font-size:12.5px;opacity:.75;line-height:1.35}
      .cf-i{margin-top:auto;font-size:12px;opacity:.9}
      .cf-pend{color:#F59E0B}
      .dgrid.cfg2.cf-one{grid-template-columns:1fr}
      .dpanel.cfg[hidden],.dgrid[hidden],.note[hidden]{display:none!important}
      .about img.cf-vec{height:72px;width:auto;background:none;padding:0;border-radius:0}`;
    document.head.appendChild(st);
  }
  /** Al presionar CONFIG en el menú se abre la pantalla de carpetas */
  const home = () => { CF.fold = ''; };
  const discard = () => { D = null; PU.draft = null; };
  /** V 14.9: cambios sin guardar de Configuración y de la ficha de Permisos por usuario (para «Cerrar sesión»).
      Los usuarios se ignoran: el Control Central los vuelve a copiar de las cuentas centrales cada vez. */
  const pending = () => {
    const noU = (o) => JSON.stringify({ ...o, users: 0 });
    const cfg = !!(D && CF_MERGE && noU(CF_MERGE()) !== noU(CFG));
    const ppu = PU.draft && PU.draft.dirty ? puName(PU.draft.usuario) : '';
    return { cfg, ppu };
  };
  const saveNow = async () => (CF_SAVE ? CF_SAVE() : true);
  const ppuSave = () => ppuSaveDraft(App.lock && !App.lock.canEdit());

  App.cfg = { normReport, NAME, DAYS, ROLE_N, home, pending, saveNow, ppuSave, addPending, upgradePw, sups, needsFirst, get seal() { return META.seal; }, get master() { return masterNow(); }, claimMaster, isMaster, load, save, render, discard, shiftAt, opDate, hours, hasGoal, holiday, isoDay, hm, inShift, hashPw, get: () => CFG, get loaded() { return META.loaded; } };
})(window.App);
