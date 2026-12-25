/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   vistas.js — pantallas: Archivos, Planes y resultado del guardado
   ===================================================================== */
(function (App) {
  const { $, $$, esc, fmtN, show, toast, normKey, normTxt } = App;
  const PAGE = 100;
  let TAB = 'home';
  // Módulos de QORVEX: [clave, código, descripción, auxiliar]
  const MODS = [   // principales (pestañas)
    ['home', 'INICIO', 'Panel general'],
    ['planes', 'DATA', 'Cruce de información'],
    ['dash', 'DASHBOARD', 'Material disponible'],
    ['prod', 'PRODUCTIVIDAD', 'Turnos y personas'],
    ['foleado', 'FOLEADO', 'Material urgente a operación'],
    ['lbl', 'ETIQUETAS', 'Impresión 6 × 4'],
    ['inv', 'INVENTARIO', 'Confirmación física'],
    ['rep', 'REPORTES', 'External Sequence Status'],
  ];
  const SEC = [    // secundarios (botones en la barra superior)
    ['val', 'VALIDATE', 'Excel de Validación completo'],
    ['seq', 'SEQUENCE', 'Excel de Secuencia completo'],
    ['dev', 'DEVOLUCIONES', 'Registros de devoluciones'],
    ['files', 'ARCHIVOS', 'Archivos y carpeta de trabajo'],
    ['config', 'CONFIG', 'Turnos, metas, supervisores, usuarios y etiquetas'],
  ];
  /* Íconos (SVG en línea, toman el color del texto) */
  const sv = (d, f) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" ${f ? 'fill="currentColor" stroke="none"' : 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"'}>${d}</svg>`;
  const ICO = {
    cal: sv('<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>'),
    clock: sv('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
    sync: sv('<path d="M20 11a8 8 0 0 0-14.5-4.6L4 8"/><path d="M4 3.5V8h4.5"/><path d="M4 13a8 8 0 0 0 14.5 4.6L20 16"/><path d="M20 20.5V16h-4.5"/>'),
    home: sv('<path d="M3 11.5 12 4l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>', 1),
    planes: sv('<rect x="4" y="12" width="3.5" height="8" rx=".6"/><rect x="10.2" y="7" width="3.5" height="13" rx=".6"/><rect x="16.5" y="3.5" width="3.5" height="16.5" rx=".6"/>', 1),
    dash: sv('<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="1.5"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="1.5"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="1.5"/><rect x="13" y="13" width="7.5" height="7.5" rx="1.5"/>', 1),
    pulls: sv('<path d="M12 2.8 20.5 7.4v9.2L12 21.2l-8.5-4.6V7.4z"/><path d="M3.8 7.4 12 12l8.2-4.6M12 12v9"/>'),
    save: sv('<path d="M5 3h11l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M8 3v5h7V3M8 21v-7h8v7" fill="#fff" stroke="none" opacity=".9"/>', 1),
    doc: sv('<path d="M6 2h8l5 5v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z"/><path d="M8.5 12h7M8.5 15.5h7M8.5 19h4" stroke="#fff" stroke-width="1.8" fill="none"/>', 1),
    check: sv('<circle cx="12" cy="12" r="9.2"/><path d="m7.6 12.3 3 3 5.8-6.3"/>'),
    flow: sv('<rect x="3" y="3" width="7" height="5.5" rx="1.2"/><rect x="14" y="15.5" width="7" height="5.5" rx="1.2"/><rect x="3" y="15.5" width="7" height="5.5" rx="1.2"/><path d="M6.5 8.5v7M10 18.2h4M6.5 12h10.5v3.5" fill="none" stroke="currentColor" stroke-width="2"/>', 1),
    list: sv('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 8.5h9M7.5 12h9M7.5 15.5h9" stroke="#fff" stroke-width="1.9" stroke-linecap="round"/>', 1),
    case: sv('<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12.5h18" stroke="#fff" stroke-width="1.7" fill="none"/>', 1),
    trend: sv('<path d="M3 17 9 11l4 4 8-8"/><path d="M15 7h6v6"/>'),
    pin: sv('<path d="M12 22s7-6.6 7-12.2A7 7 0 0 0 5 9.8C5 15.4 12 22 12 22z"/><circle cx="12" cy="9.8" r="2.6" fill="#fff"/>', 1),
    bars: sv('<rect x="4" y="11" width="3.3" height="9" rx=".5"/><rect x="10.3" y="6" width="3.3" height="14" rx=".5"/><rect x="16.6" y="3" width="3.3" height="17" rx=".5"/>', 1),
    db: sv('<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" fill="none" stroke="#fff" stroke-width="1.6"/>', 1),
    play: sv('<path d="M7 4.5v15l12.5-7.5z"/>', 1),
    bulb: sv('<path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.8.6 1.3 1.5 1.3 2.5V18h5v-1.2c0-1 .5-1.9 1.3-2.5A6.5 6.5 0 0 0 12 2.5z"/><rect x="9.5" y="19.3" width="5" height="2.2" rx="1"/>', 1),
  };
  ICO.inv = sv('<path d="M4 7.5L12 3l8 4.5v9L12 21l-8-4.5z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/><path d="M8 5.3l8 4.5"/>');
  ICO.rep = sv('<path d="M6 3h9l4 4v14H6z"/><path d="M14.5 3v4.5H19"/><path d="M9 17v-3M12 17v-6M15 17v-4"/>');
  ICO.lbl = sv('<path d="M3.5 4.5h9.2l7.8 7.8-8.2 8.2-7.8-7.8V4.5z"/><circle cx="8" cy="9" r="1.8" fill="#fff" stroke="none"/>', 1);
  ICO.menu = sv('<path d="M4 6h16M4 12h16M4 18h16"/>');
  ICO.files = sv('<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.2l2 2.2h8.8A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/>');
  ICO.config = sv('<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>');
  ICO.mobile = sv('<rect x="6" y="2.5" width="12" height="19" rx="2.2"/><path d="M10.5 18.5h3"/>');
  ICO.moon = sv('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>');
  ICO.sun = sv('<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>');
  ICO.out = sv('<path d="M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14"/><path d="M10 8l-4 4 4 4M6 12h10"/>');
  ICO.pen = sv('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>');
  ICO.eye = sv('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>');
  ICO.val = ICO.check; ICO.seq = ICO.flow; ICO.dev = sv('<path d="M9 14l-4-4 4-4"/><path d="M5 10h11a4 4 0 0 1 0 8h-1"/>'); ICO.foleado = ICO.doc; ICO.cube = ICO.pulls; ICO.prod = ICO.trend;
  // V 14.9.11: botones de DATA
  ICO.print = sv('<path d="M7 8V3.5h10V8"/><rect x="3.5" y="8" width="17" height="8.5" rx="2"/><path d="M7 14h10v6.5H7z"/><path d="M17 11h.01"/>');
  ICO.xls = sv('<path d="M6 3h8l4 4v6"/><path d="M14 3v4h4"/><path d="M6 3v18h7"/><path d="M8.5 10h6M8.5 13.5h4M8.5 17h3"/><path d="M18 15.5v5.5M15.5 18.5l2.5 2.5 2.5-2.5"/>');
  ICO.ship = sv('<path d="M3.5 8L10 4.5 16.5 8v7.5L10 19l-6.5-3.5z"/><path d="M3.5 8L10 11.5 16.5 8M10 11.5V19"/><path d="M15 16h6M18.5 13.5L21 16l-2.5 2.5"/>');
  ICO.upl = sv('<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><path d="M12 17v-6M9.5 13.5L12 11l2.5 2.5"/>');
  ICO.rerun = sv('<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/>');
  ICO.rows = sv('<rect x="3.5" y="4.5" width="17" height="15" rx="1.8"/><path d="M3.5 9.5h17M3.5 14.5h17M9 9.5v10"/>');
  ICO.full = sv('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>');
  const isLight = () => document.documentElement.dataset.theme === 'light';
  function setTheme(th) { document.documentElement.dataset.theme = th; try { localStorage.setItem('qorvex_theme', th); } catch (e) {} }

  const PF = {};   // filtros de Planes (se inicializan en la sección PLANES)

  /* V 13.08: anchos fijos de la tabla DATA (iguales en «Todas las filas» y «Pantalla completa») */
  const COLW = { aor: 92, job: 96, ls: 64, cia: 58, status: 100, start: 108, estado: 78, cambios: 190 };
  const COLS = [ // orden de la hoja Planes
    ['aor', 'AOR'], ['job', 'JOB'], ['ls', 'LS'], ['cia', 'Cia'],
    ['idArnes', 'Arnés'], ['idBcm', 'ID-BCM'], ['secBcm', 'Sec-BCM'], ['idCluster', 'ID-Cluster'], ['secCluster', 'Sec-Cluster'],
    ['idSwGde', 'ID-Switch Gde'], ['qy', 'QY'], ['secSwGde', 'Sec-Switch Gde'], ['idSwCh', 'ID-Switch Ch'], ['secSwCh', 'Sec-Switch Ch'],
    ['idKey', 'ID-Key'], ['secKey', 'Sec-Key'], ['status', 'Status'], ['start', 'Start Date'], ['estado', 'Estado'], ['cambios', 'Cambios'],
  ];
  const BASE = ['aor', 'job', 'ls', 'cia'];
  const DELIV = new Set(COLS.map(([k]) => k).filter((k) => /^(id|sec)[A-Z]/.test(k))); // celdas que se buscan en Entregas.xlsx

  /* Contexto para el módulo compartido de etiquetas (js/etiquetas.js) */
  const LBLCTX = {
    dir: () => App.S.dir, dev: () => 'MOTOR', user: () => App.auth.user(), isAdmin: () => App.auth.isAdmin(), can: (k) => App.auth.can(k), cfg: () => App.cfg.get(),
    toast: (m, t, ms) => App.toast(m, t, ms), confirm: (t, h, ok) => App.confirmBox(t, h, ok || 'Aceptar', 'primary'), ui: { panel: 'dpanel', head: 'dph' },
  };
  const SIDE = { min: (() => { try { return localStorage.getItem('qx_side_min') === '1'; } catch (e) { return false; } })() };
  /** V 14.9: módulo bloqueado para este usuario (Permisos por rol + ajustes personales del Control Central) */
  const locked = (k) => k !== "home" && !!App.auth.user() && !App.auth.can("m_" + k);
  function go(t) { if (locked(t)) return App.toast(window.QXperm.deny("m_" + t), "warn", 5000); if (t === "config" && App.cfg.home) App.cfg.home(); TAB = t; render(); } // CONFIG abre la pantalla de carpetas
  // Si el Administrador cambia los permisos de este usuario, el menú se actualiza solo (sin perder lo que esté escribiendo)
  window.addEventListener("qxperm-change", () => {
    if (!App.auth.user()) return;
    if (locked(TAB)) { App.toast("Tus permisos cambiaron: ya no tienes " + window.QXperm.NAME["m_" + TAB] + ".", "warn", 6000); TAB = "home"; return render(); }
    $$(".sd-it[data-t]").forEach((b) => b.classList.toggle("qx-lock", locked(b.dataset.t)));
  });

  function render() {
    if (App.fs.supported() && !App.auth.user()) return App.auth.gate(); // nada se ve sin iniciar sesión
    const S = App.S, root = $('#app');
    if (locked(TAB)) TAB = "home"; // V 14.9: si le quitaron el módulo abierto, vuelve a INICIO
    if (!App.fs.supported()) {
      root.innerHTML = `<div class="nosupport"><h1>Navegador no compatible</h1>
        <p>Esta herramienta necesita la función <b>File System Access</b> para abrir y guardar los Excel originales.</p>
        <p>Ábrela en <b>Microsoft Edge</b> o <b>Google Chrome</b> actualizado en una computadora con Windows.</p>
        <p class="muted">Firefox y Safari no permiten escribir sobre los archivos originales.</p></div>`;
      return;
    }
    const dirty = App.autosave ? App.autosave.pending() : (S.planesEdit || S.pullsDirty || Object.values(S.dirty || {}).some(Boolean)); // V 14.9.16: solo ediciones reales
    const admin = App.auth.isAdmin(), u = App.auth.user(), mode = App.lock.mode(), canEd = App.lock.canEdit();
    const ALL = Object.fromEntries([...MODS, ...SEC].map(([k, t, d]) => [k, [t, d]]));
    const dotOf = (k) => (k === 'pulls' && S.pullsDirty) || (k === 'planes' && S.planesEdit);
    const item = (k) => { const [t, d] = ALL[k], lk = locked(k); return `<button class="sd-it ${TAB === k ? "on" : ""} ${lk ? "qx-lock" : ""}" data-t="${k}" title="${t} · ${lk ? "Sin permiso · " : ""}${d}">${ICO[k] || ''}<span class="tx"><b>${t}</b><small>${d}</small></span>${dotOf(k) ? '<i class="dot">•</i>' : ''}</button>`; };
    const group = (name, keys) => `<div class="sd-g">${name}</div>${keys.filter(Boolean).map(item).join('')}`;
    const [pt, pd] = ALL[TAB] || ['', ''];
    root.innerHTML = `
      <div class="shell ${SIDE.min ? 'min' : ''}">
      <aside class="side">
        <div class="sd-top"><button class="sd-tg" id="bSide" title="${SIDE.min ? 'Mostrar menú con nombres' : 'Mostrar solo íconos'}" aria-label="Mostrar u ocultar nombres del menú">${ICO.menu}</button></div>
        <div class="sd-brand" id="bHome" title="Inicio"><span class="qx-cm cm-sd"><img src="img/q-${isLight() ? 'claro' : 'oscuro'}.png" alt=""></span><div class="bt"><span class="bn">QORVE<i>X</i></span><small>Manufacturing Intelligence Engine</small></div></div>
        <nav class="sd-nav">
          ${group('Operación', ['home', 'planes', 'dash', 'inv', 'foleado', 'lbl'])}
          ${group('Indicadores', ['prod', 'rep'])}
          ${group('Registros', ['val', 'seq'])}
          ${group('Sistema', ['files', App.auth.canCfg() ? 'config' : null])}
          <a class="sd-it" href="${App.LINKS.mobile}" data-qxapp="QORVEX_MOBILE" data-local="../QORVEX_MOBILE/index.html" rel="noopener" title="Abrir QORVEX MOBILE en su propia ventana">${ICO.mobile}<span class="tx"><b>QORVEX MOBILE ↗</b><small>Abrir en su propia ventana</small></span></a>
        </nav>
        <div class="sd-foot">
          ${mode ? `<button class="sd-btn sd-mode ${canEd ? 'ed' : 'ro'}" id="bMode" title="Cambiar de modo (Editor / Consulta)">${canEd ? ICO.pen : ICO.eye}<span class="tx">${canEd ? 'Editor' : 'Consulta'}</span></button>` : ''}
          ${mode ? `<button class="sd-btn" id="bOut" title="Cerrar sesión y liberar el modo Editor">${ICO.out}<span class="tx">Cerrar sesión</span></button>` : ''}
          <div class="sd-ver">V 14.9</div>
        </div>
      </aside>
      <div class="mwrap">
        <header class="top slim">
          <div class="pg-t"><b>${esc(pt)}</b>${TAB === 'planes' && S.result ? `<small class="pg-cru"><span id="entInfo" class="dcru" title="${esc(dataTip())}">Último cruce: ${App.fDT(S.result.stats.ran)}</span><span id="asNote">${App.autosave ? App.autosave.html() : ''}</span></small>` : `<small>${esc(pd)}</small>`}</div>${TAB === 'planes' && S.result ? '' : `<span id="asNote" class="as-top">${App.autosave ? App.autosave.html() : ''}</span>`}
          <span class="sp"></span>
          ${S.dir ? `<div class="chip" title="Carpeta de trabajo">📁 ${esc(S.dir.name)}</div>` : ''}
          ${TAB === 'planes' && S.result ? viewSeg() : ''}
          ${u ? `<div class="chip qx-user" title="Usuario activo"><span class="ic" aria-hidden="true">👤</span><b>${esc(u.name)}</b><span class="rl">${App.cfg.isMaster() ? '👑 Admin master' : esc(App.auth.roleTxt(App.auth.roleNow()))}</span></div>` : ''}
          <button type="button" class="qx-thb" data-tsw title="${document.documentElement.dataset.theme === 'light' ? 'Modo Black' : 'Modo White'}" aria-label="${document.documentElement.dataset.theme === 'light' ? 'Cambiar a modo Black' : 'Cambiar a modo White'}"><svg class="sun" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="6.2" fill="currentColor"/><g stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M16 3.5v3.2M16 25.3v3.2M3.5 16h3.2M25.3 16h3.2M7.2 7.2l2.2 2.2M22.6 22.6l2.2 2.2M7.2 24.8l2.2-2.2M22.6 9.4l2.2-2.2"/></g></svg><svg class="moon" viewBox="0 0 32 32" aria-hidden="true"><path d="M19.5 6.5a10 10 0 1 0 6 16.9A11.5 11.5 0 0 1 19.5 6.5z" fill="currentColor"/><path d="M23 7.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z" fill="currentColor"/></svg></button>
          ${S.dir ? `<button class="btn ghost qx-sync ${SYNC.on ? 'spin' : ''}" id="bSync" title="Sincronizar: leer Validación, Secuencia, Devoluciones y Entregas nuevas de la carpeta y rehacer el cruce" aria-label="Sincronizar">${ICO.sync}</button>` : ''}
          ${canEd || !mode ? `<button class="btn save ${dirty ? 'on' : ''}" id="bSave" ${App.S.L.planes && canEd ? '' : 'disabled'}>${ICO.save}<span>Guardar${dirty ? ' •' : ''}</span></button>` : ''}
        </header>
        <main id="main"></main>
        <footer class="foot">© 2026 <b>QORVEX</b> · CONNECT · VALIDATE · SEQUENCE · OPTIMIZE &nbsp;|&nbsp; <a href="#" id="bLegal" style="color:inherit;text-decoration:underline">Aviso legal</a></footer>
      </div>
      </div>
      <div id="toasts"></div>`;
    document.body.classList.toggle('fullview', TAB === 'planes' && PF.view === 'all' && !!S.result);
    $$('.sd-it[data-t]').forEach((b) => (b.onclick = () => go(b.dataset.t)));
    $('#bSide').onclick = () => { SIDE.min = !SIDE.min; try { localStorage.setItem('qx_side_min', SIDE.min ? '1' : ''); } catch (e) {} $('.shell').classList.toggle('min', SIDE.min); $('#bSide').title = SIDE.min ? 'Mostrar menú con nombres' : 'Mostrar solo íconos'; fitTable(); };
    if ($('#bSave')) $('#bSave').onclick = saveDialog;
    if ($('#bSync')) $('#bSync').onclick = syncNow;
    if ($('#bLegal')) $('#bLegal').onclick = (e) => { e.preventDefault(); App.legal.open(); };
    if ($('#bMode')) $('#bMode').onclick = async () => { if (App.lock.canEdit() && (App.autosave ? App.autosave.pending() : (S.planesEdit || S.pullsDirty || Object.values(S.dirty || {}).some(Boolean))) && !(await App.confirmBox('Cambiar de modo', '<p>Hay cambios sin guardar. Si cambias de modo se pierden.</p>', 'Cambiar de todos modos', 'danger'))) return; await App.lock.release(); await App.lock.enter(); };
    if ($('#bOut')) $('#bOut').onclick = () => App.lock.salir(); // V 14.9: pregunta Guardar · Salir sin guardar · Cancelar y vuelve al inicio de sesión
    $('#bHome').onclick = () => go('home');
    $$('[data-tsw]').forEach((b) => (b.onclick = () => { setTheme(isLight() ? 'dark' : 'light'); render(); })); // V 14.5: un solo botón (sol / luna) para Black y White
    ({ home: () => App.mods.home($('#main')), files: vFiles, planes: vPlanes, dash: () => App.dash.render($('#main')),
      val: () => App.hojas.render($('#main'), 'val'), seq: () => App.hojas.render($('#main'), 'seq'), dev: () => vDevoluciones($('#main')),
      prod: () => App.prod.render($('#main')), lbl: () => window.QXLabels.render($('#main'), LBLCTX), inv: () => App.inv.render($('#main')), foleado: () => App.foleado && App.foleado.render($('#main')), rep: () => App.ess.render($('#main')), config: () => App.cfg.render($('#main')) })[TAB]();
  }

  async function guardDirty() {
    const S = App.S;
    if (!S.planesEdit && !S.pullsDirty) return true;
    return App.confirmBox('Cambios sin guardar', '<p>Hay cambios que aún no se guardan en los Excel. Si continúas se perderán.</p>', 'Continuar sin guardar', 'danger');
  }

  /* ===================== ARCHIVOS ===================== */
  function vFiles() {
    const S = App.S, m = $('#main');
    if (!S.dir) {
      m.innerHTML = `<section class="hero">
        <h1>Carpeta de trabajo</h1>
        <p>Elige la carpeta donde están los Excel de <b>Validación</b> y <b>Secuencia</b> (y donde se guardará el <b>Planes</b> de trabajo).
           El navegador te pedirá autorización para leerlos y guardarlos.</p>
        <div class="row">${S.savedDir ? `<button class="btn primary big" id="bRe">Reconectar a «${esc(S.savedDir.name)}»</button><button class="btn big" id="bPick">Elegir otra carpeta</button>`
          : '<button class="btn primary big" id="bPick">Seleccionar carpeta</button>'}</div>
        <p class="muted small">Los datos siempre se quedan en tus archivos Excel. Esta página solo los lee, los procesa y escribe los cambios cuando tú lo indicas.</p>
      </section>`;
      if ($('#bRe')) $('#bRe').onclick = () => App.connect(true);
      $('#bPick').onclick = () => App.connect(false);
      return;
    }
    const opts = (sel) => `<option value="">— Sin asignar —</option>${S.files.map((f) => `<option ${f.name === sel ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}`;
    m.innerHTML = `
      <div class="ptitle"><h1>ARCHIVOS <small>Fuentes de datos</small></h1><span class="muted">${fmtN(S.files.length)} archivos Excel en la carpeta</span><span class="sp"></span>
        <button class="btn" id="bRefresh">Actualizar lista</button><button class="btn" id="bInteg" ${S.L.val || S.L.seq ? '' : 'disabled'} title="Agregar a Validación / Secuencia lo exportado desde QORVEX MOBILE sin carpeta">⇪ Integrar capturas exportadas</button><button class="btn" id="bDup" ${S.L.val || S.L.seq ? '' : 'disabled'} title="Agregar un job repetido autorizado (queda marcado como Duplicado)">＋ Agregar duplicado</button><button class="btn primary" id="bLoad">Cargar archivos</button></div>
      <div class="cards">${App.ROLES.map((r) => {
        const L = S.L[r.k];
        if (r.k === 'planes') return `<div class="fcard ${L ? 'ok' : ''}">
          <div class="fh"><b>${r.t}</b><span class="tag w">se actualiza</span></div>
          ${L ? `<div class="fi">✓ <b>${esc(L.name)}</b> · hoja <b>${esc(L.sheet)}</b> · ${fmtN(L.t.rows.length)} jobs · modificado ${App.fDT(L.lastModified)}</div>` : `<div class="fi muted">${S.roleFile.planes ? `${esc(S.roleFile.planes)} · sin cargar` : 'Aún no hay Planes de trabajo en la carpeta'}</div>`}
          <div class="fi muted small">Columnas por posición: A AOR · B Job · C LS · D Cia · … · Q Status · R Start Date</div>
          <div class="frow">${S.planesEdit ? '<span class="pill warn">Cambios sin guardar</span>' : ''}<span class="sp"></span><button class="btn sm primary" data-planes="1">Cargar Planes</button></div>
        </div>`;
        if (r.txt) {
          const devs = L ? [L, ...(S.X[r.k] || [])] : [], fl = (App.cap.files[r.k] || []);
          return `<div class="fcard ${L ? 'ok' : ''}">
          <div class="fh"><b>${r.t}</b><span class="tag w">TXT de las tabletas</span></div>
          <div class="fi muted small">Lee todos los <b>${window.QXfiles ? window.QXfiles.FOLDER[App.cap.PRE[r.k]] + '\\' : ''}${App.cap.PRE[r.k]}_USUARIO_aaaa-mm.txt</b> (uno por No. de empleado y mes) y los de versiones anteriores (TAB1, TAB2…). El Manager solo agrega en los de MOTOR.</div>
          ${L ? `<div class="ftw"><table class="t mini ftab"><thead><tr><th>Usuario / equipo</th><th>Archivo</th><th>Registros</th></tr></thead><tbody>
            ${devs.filter((x) => x.dev !== App.cap.MOTOR || x.files.length || x.t.rows.length).map((x) => `<tr><td><b>${esc(x.dev)}</b></td><td class="small">${x.files.map((n) => { const f = fl.find((y) => y.name === n); return `${esc(n)}${f ? ` <span class="muted">${fmtN(f.n)} líneas</span>` : ''}`; }).join('<br>') || '<span class="muted">—</span>'}${x.files.length ? `<span class="muted">Modificado ${App.fDT(x.lastModified)}</span>` : ''}</td><td class="num">${fmtN(x.t.rows.length)}${x.dirty ? ' <span class="pill warn">+ sin guardar</span>' : ''}</td></tr>`).join('') || '<tr><td colspan="3" class="muted">Aún no hay capturas en TXT.</td></tr>'}
          </tbody></table></div>` : '<div class="fi muted">Se leen al presionar <b>Cargar archivos</b>.</div>'}
          <div class="frow">${(S.dirty || {})[r.k] ? '<span class="pill warn">Cambios sin guardar</span>' : ''}<span class="sp"></span><button class="btn sm" data-reload="${r.k}">↻ ${L ? 'Actualizar' : 'Cargar'}</button></div>
        </div>`;
        }
        const X = r.multi ? (S.X[r.k] || []) : [];
        return `<div class="fcard ${L ? 'ok' : ''}">
          <div class="fh"><b>${r.t}</b>${r.write ? '<span class="tag w">se actualiza</span>' : r.multi ? '<span class="tag w">lee varios archivos</span>' : '<span class="tag">solo lectura</span>'}${r.optional ? '<span class="tag">opcional</span>' : ''}</div>
          <select class="input" data-role="${r.k}">${opts(S.roleFile[r.k])}</select>
          ${L ? `<div class="fi">✓ Hoja <b>${esc(L.sheet)}</b>${L.wb.SheetNames.length > 1 ? ` <a href="#" class="chs" data-role="${r.k}">cambiar hoja</a>` : ''} · ${fmtN(L.t.rows.length)} filas · modificado ${App.fDT(L.lastModified)}</div>
            ${L.t.warn.length ? `<div class="warn">${L.t.warn.map(esc).join('<br>')}</div>` : ''}
`
            : `<div class="fi muted">${S.roleFile[r.k] ? 'Sin cargar' : 'Asigna un archivo'}</div>`}
          ${r.multi ? `<div class="xfs">${(S.xFile[r.k] || []).map((n, i) => { const XL = X.find((x) => x.name === n); return `<div class="xf">
              <div class="xl">Archivo ${i + 2}${/_TAB/i.test(n) ? ` · tableta ${esc((n.match(/_(TAB\w*)\./i) || [])[1] || '')}` : ''}</div>
              <div class="frow"><select class="input" data-xrole="${r.k}" data-xi="${i}">${opts(n)}</select><button class="btn sm" data-xr="${r.k}" data-xi="${i}" title="Volver a leer este archivo">↻</button><button class="btn sm" data-xd="${r.k}" data-xi="${i}" title="Quitar de la lista (no borra el archivo)">✕</button></div>
              <div class="fi ${XL ? '' : 'muted'}">${XL ? `✓ Hoja <b>${esc(XL.sheet)}</b> · ${fmtN(XL.t.rows.length)} filas · modificado ${App.fDT(XL.lastModified)}` : L ? 'No se pudo leer' : 'Se lee al cargar los archivos'}</div></div>`; }).join('')}
            <select class="input xadd" data-xadd="${r.k}"><option value="">+ Agregar ${S.xFile[r.k] && S.xFile[r.k].length ? 'otro' : 'segundo'} archivo de ${r.t}…</option>${S.files.filter((f) => f.name !== S.roleFile[r.k] && !(S.xFile[r.k] || []).includes(f.name)).map((f) => `<option>${esc(f.name)}</option>`).join('')}</select></div>` : ''}
          ${S.roleFile[r.k] ? `<div class="frow">${(S.dirty || {})[r.k] ? '<span class="pill warn">Cambios sin guardar</span>' : ''}<span class="sp"></span><button class="btn sm" data-reload="${r.k}">↻ ${L ? 'Actualizar' : 'Cargar'} este archivo</button></div>` : ''}
        </div>`;
      }).join('')}</div>
      ${App.ready() ? `<div class="banner ok">Todo listo. Ve a <a href="#" id="toPlanes">DATA</a> para ejecutar el cruce.</div>` : ''}
      <div class="note"><b>Antes de guardar:</b> cierra en Excel el archivo que se va a actualizar (Planes). Windows bloquea un archivo abierto y el guardado fallaría sin dañar nada.</div>
      ${App.secv ? App.secv.panel() : ''}`;
    $$('select[data-role]').forEach((s) => (s.onchange = () => { S.roleFile[s.dataset.role] = s.value; delete S.L[s.dataset.role]; render(); }));
    $('#bRefresh').onclick = async () => { await App.refreshList(); render(); };
    if (App.secv) App.secv.bind(render);
    $('#bLoad').onclick = () => guardDirty().then((ok) => ok && App.loadAll());
    $('#bInteg').onclick = () => App.integrar.open();
    $('#bDup').onclick = () => App.dup.open('val');
    const xDo = async (role, i, name) => { if (!S.L[role]) { const l = S.xFile[role] = S.xFile[role] || []; if (name === null) l.splice(i, 1); else if (i == null) l.push(name); else l[i] = name; render(); return; } try { await App.setExtra(role, i, name); } catch (e) { toast(e.message, 'err', 6000); } render(); };
    $$('select[data-xrole]').forEach((s) => (s.onchange = () => { if (!s.value) return xDo(s.dataset.xrole, +s.dataset.xi, null); xDo(s.dataset.xrole, +s.dataset.xi, s.value); }));
    $$('[data-xr]').forEach((b) => (b.onclick = () => xDo(b.dataset.xr, +b.dataset.xi, S.xFile[b.dataset.xr][+b.dataset.xi])));
    $$('[data-xd]').forEach((b) => (b.onclick = () => xDo(b.dataset.xd, +b.dataset.xi, null)));
    $$('select[data-xadd]').forEach((s) => (s.onchange = () => s.value && xDo(s.dataset.xadd, null, s.value)));
    $$('[data-planes]').forEach((b) => (b.onclick = () => guardDirty().then((ok) => ok && App.planesDialog())));
    $$('[data-reload]').forEach((b) => (b.onclick = async () => {
      const role = b.dataset.reload, r = App.ROLES.find((x) => x.k === role);
      const pend = (S.dirty || {})[role] || (role === 'pulls' && S.pullsDirty) || (role === 'planes' && S.planesEdit);
      if (pend && !(await App.confirmBox('Actualizar archivo', `<p>${esc(r.t)} tiene cambios sin guardar. Si lo actualizas desde el disco se perderán.</p>`, 'Actualizar de todos modos', 'danger'))) return;
      try {
        await App.busy(`Leyendo ${S.roleFile[role] || r.t}…`, async () => { await App.refreshList(); await App.loadRole(role); });
        S.edits = S.edits.filter((x) => x.role !== role);
        if (S.result && App.ready()) App.execute(true);
        toast(`${r.t} actualizado desde el disco`, 'ok');
      } catch (e) { toast(e.message, 'err', 6000); }
      render();
    }));
    $$('.chs').forEach((a) => (a.onclick = async (e) => {
      e.preventDefault(); if (!(await guardDirty())) return;
      try { await App.loadRole(a.dataset.role, true); App.S.result = null; toast('Hoja actualizada', 'ok'); } catch (err) { toast(err.message, 'err'); }
      render();
    }));
    if ($('#toPlanes')) $('#toPlanes').onclick = (e) => { e.preventDefault(); go('planes'); };
  }

  /* ===================== PLANES ===================== */
  const PF0 = () => ({ q: '', estado: '', short: '', status: '', cia: '', sd: '', cambios: '', from: '', to: '', alert: false, page: 0, colf: {} });
  Object.assign(PF, PF0(), { view: 'list' });

  /** Aplica filtros; el rango de jobs toma las filas entre ambos jobs según el orden de la hoja */
  function filteredPlanes() {
    const R = App.S.result; if (!R) return { rows: [], rangeErr: '' };
    let base = R.rows, rangeErr = '';
    if (PF.from || PF.to) {
      const fi = PF.from ? base.findIndex((x) => x.jobKey === normKey(PF.from)) : 0;
      const ti = PF.to ? base.findIndex((x) => x.jobKey === normKey(PF.to)) : base.length - 1;
      if (fi < 0 || ti < 0) { rangeErr = `El job ${fi < 0 ? PF.from : PF.to} no está en Planes`; base = []; }
      else base = base.slice(Math.min(fi, ti), Math.max(fi, ti) + 1);
    }
    const q = normKey(PF.q) || PF.q.trim().toUpperCase();
    const cf = Object.entries(PF.colf || {}).map(([k, t]) => [k, String(t || '').trim().toUpperCase()]).filter(([, t]) => t); // V 14: filtros por columna
    const rows = base.filter((x) => {
      if (cf.length && !cf.every(([k, t]) => cellTxt(x, k).toUpperCase().includes(t))) return false;
      if (q && ![x.base.aor, x.base.job, x.cambios, ...Object.values(x.out)].some((v) => { const s = String(v ?? '').toUpperCase(); return s.includes(q) || normKey(v) === q; })) return false;
      if (PF.cia && String(x.base.cia ?? '').trim() !== PF.cia) return false;
      if (PF.sd === 'none' && typeof x.out.start === 'number') return false;
      if (PF.sd && PF.sd !== 'none' && !(typeof x.out.start === 'number' && Math.floor(x.out.start) === +PF.sd)) return false;
      if (PF.estado === 'full' && x.onHand !== 6) return false;
      if (PF.estado === 'part' && (x.onHand === 6 || x.onHand === 0)) return false;
      if (PF.estado === 'none' && x.onHand !== 0) return false;
      if (PF.short === '*' && !Object.values(x.out).includes(App.motor.SHORT)) return false;
      if (PF.short === '*p' && !Object.values(x.out).includes(App.motor.PEND)) return false;
      if (PF.short && PF.short[0] !== '*' && x.out[PF.short] !== App.motor.SHORT) return false;
      if (PF.status && String(x.out.status ?? '') !== PF.status) return false;
      if (PF.cambios === 'new' && x.cambios !== 'Nuevo') return false;
      if (PF.cambios === 'same' && x.cambios !== 'Sin cambios') return false;
      if (PF.cambios === 'chg' && (!x.cambios || x.cambios === 'Sin cambios' || x.cambios === 'Nuevo')) return false;
      if (PF.alert && !Object.keys(x.alert).length) return false;
      return true;
    });
    return { rows, rangeErr };
  }

  /** V 14.9.11: detalle de Entregas y ayuda de edición (tooltip de «Último cruce») */
  const dataTip = () => `${App.ent.info()}\nSe muestran como ENTREGADO los IDs de ${App.ent.NAME} (opción 1, hoja Form1) y los entregados en QORVEX (opción 2, Entregar contenedores). Pasa el mouse sobre la celda para ver la fecha.\nDoble clic en una celda para editarla.`;
  /** Íconos «Todas las filas» / «Pantalla completa» */
  const viewSeg = () => `<div class="seg vseg" title="Forma de ver la tabla"><button data-v="list" class="${PF.view !== 'all' ? 'on' : ''}" title="Todas las filas" aria-label="Todas las filas">${ICO.rows}</button><button data-v="all" class="${PF.view === 'all' ? 'on' : ''}" title="Pantalla completa" aria-label="Pantalla completa">${ICO.full}</button></div>`;
  function vPlanes() {
    const S = App.S, m = $('#main');
    if (!App.ready()) {
      m.innerHTML = `<div class="ptitle"><h1>DATA <small>Cruce de información</small></h1><span class="sp"></span><button class="btn primary" id="bPlanes">Cargar Planes</button></div>
        <div class="empty">${!S.L.planes ? 'Presiona <b>Cargar Planes</b>: puedes <b>reconectar</b> el Planes de trabajo de la carpeta o <b>seleccionar</b> uno nuevo descargado.' : 'Faltan Validación o Secuencia: cárgalos en <b>Archivos</b>.'}</div>`;
      $('#bPlanes').onclick = () => App.planesDialog();
      return;
    }
    const R = S.result;
    const uniqSorted = (a) => [...new Set(a.map((v) => String(v ?? '').trim()).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'es'));
    const statuses = R ? uniqSorted(R.rows.map((x) => x.out.status)) : [];
    const cias = R ? uniqSorted(R.rows.map((x) => x.base.cia)) : [];
    const sdates = R ? [...R.rows.reduce((m, x) => { if (typeof x.out.start === 'number') { const d = Math.floor(x.out.start); m.set(d, (m.get(d) || 0) + 1); } return m; }, new Map())].sort((a, b) => a[0] - b[0]) : [];
    const noDate = R ? R.rows.filter((x) => typeof x.out.start !== 'number').length : 0;
    const nChg = R ? R.rows.filter((x) => x.cambios && x.cambios !== 'Sin cambios' && x.cambios !== 'Nuevo').length : 0;
    const nNew = R ? R.rows.filter((x) => x.cambios === 'Nuevo').length : 0;
    const nSame = R ? R.rows.filter((x) => x.cambios === 'Sin cambios').length : 0;
    m.innerHTML = `
      <div class="pfix">
      <div class="krow">${R ? '<div class="kpis" id="kpis"></div>' : '<span class="muted">El cruce aún no se ejecuta</span>'}<div class="dacts">${R ? `<button class="dact" id="bPrint" title="Imprimir hoja de secuencia">${ICO.print}<span>Imprimir</span></button><button class="dact" id="bExp" title="Exportar a Excel">${ICO.xls}<span>Exportar</span></button>${App.entc && App.entc.can() ? `<button class="dact" id="bEntc" title="Entregar contenedores · opción 2 de entrega (la opción 1 sigue siendo ${App.ent.NAME}): escanea etiquetas activas y quedan como ENTREGADO">${ICO.ship}<span>Entregar</span></button>` : ''}` : ''}<button class="dact" id="bPlanes" title="Cargar Planes: reconectar o seleccionar">${ICO.upl}<span>Cargar plan</span></button><button class="dact pri" id="bRun" title="${R ? 'Volver a ejecutar el cruce' : 'Ejecutar el cruce'}">${ICO.rerun}<span>${R ? 'Actualizar' : 'Ejecutar'}</span></button></div></div>
      ${R ? `      <div class="filters">
        <input class="input grow" id="fq" placeholder="Buscar job, AOR o contenedor" value="${esc(PF.q)}">
        <div class="rng"><span>Jobs</span><input class="input" id="ff" placeholder="del job" value="${esc(PF.from)}" inputmode="numeric"><span>al</span><input class="input" id="ft" placeholder="al job" value="${esc(PF.to)}" inputmode="numeric"></div>
        <select class="input" id="fc"><option value="">Cia: todas</option>${cias.map((c) => `<option ${PF.cia === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <select class="input" id="fsd" title="Start Date"><option value="">Start Date: todas</option>${sdates.map(([d, n]) => `<option value="${d}" ${String(PF.sd) === String(d) ? 'selected' : ''}>${App.fSerial(d)} (${fmtN(n)})</option>`).join('')}${noDate ? `<option value="none" ${PF.sd === 'none' ? 'selected' : ''}>Sin Start Date (${fmtN(noDate)})</option>` : ''}</select>
        <select class="input" id="fe"><option value="">Estado: todos</option><option value="full" ${PF.estado === 'full' ? 'selected' : ''}>Completos 6/6</option><option value="part" ${PF.estado === 'part' ? 'selected' : ''}>Incompletos</option><option value="none" ${PF.estado === 'none' ? 'selected' : ''}>Sin componentes 0/6</option></select>
        <select class="input" id="fs"><option value="">Shortage: todos</option><option value="*" ${PF.short === '*' ? 'selected' : ''}>Con algún shortage</option><option value="*p" ${PF.short === '*p' ? 'selected' : ''}>Pendientes de secuenciar</option>${COLS.filter(([k]) => App.motor.CALC.some((c) => c.k === k)).map(([k, t]) => `<option value="${k}" ${PF.short === k ? 'selected' : ''}>Shortage en ${t}</option>`).join('')}</select>
        <select class="input" id="fst"><option value="">Status: todos</option>${statuses.map((s) => `<option ${PF.status === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <select class="input" id="fch" title="Cambios en la última carga del plan"><option value="">Cambios: todos</option><option value="chg" ${PF.cambios === 'chg' ? 'selected' : ''}>Con cambios (${fmtN(nChg)})</option><option value="new" ${PF.cambios === 'new' ? 'selected' : ''}>Nuevos (${fmtN(nNew)})</option><option value="same" ${PF.cambios === 'same' ? 'selected' : ''}>Sin cambios (${fmtN(nSame)})</option></select>
        <label class="chk"><input type="checkbox" id="fa" ${PF.alert ? 'checked' : ''}> Con alerta</label>
        <button class="btn sm" id="fr">Quitar filtros</button>
        <span class="vseg-fv">${viewSeg()}</span>
      </div>` : ''}
      </div>
      ${R ? '<div class="tw fit" id="tw"></div><div class="pager" id="pg"></div>' : `<div class="empty">Presiona <b>Ejecutar cruce</b> para llenar las columnas 5 a 20 con los datos de Validación y Secuencia.<br><span class="muted small">Nada se escribe en el Excel hasta que presiones “Guardar en Excel”.</span></div>`}`;
    $('#bRun').onclick = async () => { App.execute(); try { await App.ent.load(true); } catch (e) {} render(); };
    $('#bPlanes').onclick = () => guardDirty().then((ok) => ok && App.planesDialog());
    if (!R) return;
    $('#bExp').onclick = exportDialog;
    $('#bPrint').onclick = () => App.imp.open();
    if ($('#bEntc')) $('#bEntc').onclick = () => App.entc.open(); // V 14.6: entrega por contenedor
    const all = R.rows;
    $('#kpis').innerHTML = [
      ['Filas', all.length, ''], ['Completos 6/6', all.filter((x) => x.onHand === 6).length, 'ok'],
      ['Con shortage', all.filter((x) => Object.values(x.out).includes(App.motor.SHORT)).length, 'bad'],
      ['Con alerta', all.filter((x) => Object.keys(x.alert).length).length, 'warn'],
      ['Jobs sin Start Date', all.filter((x) => typeof x.out.start !== 'number').length, 'warn'],
    ].map(([t, n, c]) => `<div class="kpi ${c}"><span>${t}</span><b>${fmtN(n)}</b><i class="kbar"><em style="width:${all.length ? Math.round((n / all.length) * 100) : 0}%"></em></i></div>`).join('');
    let VROWS = [], ROW_H = 34, vRange = [-1, -1], vRaf = 0;
    const renderWindow = (force = false) => {
      const tw = $('#tw'), tb = $('#tw tbody');
      if (!tw || !tb) return;
      if (!VROWS.length) {
        vRange = [-1, -1];
        tb.innerHTML = `<tr><td colspan="${COLS.length + 1}" class="muted" style="padding:18px;text-align:center">Ninguna fila coincide con los filtros.</td></tr>`;
        return;
      }
      const st = tw.scrollTop, vh = tw.clientHeight || 600, buf = 16;
      const s = Math.max(0, Math.floor(st / ROW_H) - buf);
      const e = Math.min(VROWS.length, Math.ceil((st + vh) / ROW_H) + buf);
      if (!force && s === vRange[0] && e === vRange[1]) return;
      vRange = [s, e];
      const topH = s * ROW_H, botH = (VROWS.length - e) * ROW_H;
      const topTr = topH > 0 ? `<tr aria-hidden="true"><td colspan="${COLS.length + 1}" style="height:${topH}px;padding:0;border:0"></td></tr>` : '';
      const botTr = botH > 0 ? `<tr aria-hidden="true"><td colspan="${COLS.length + 1}" style="height:${botH}px;padding:0;border:0"></td></tr>` : '';
      tb.innerHTML = topTr + VROWS.slice(s, e).map((x) => `<tr data-r="${x.r}"><td class="muted">${x.r + 1}</td>${COLS.map(([k]) => cellHtml(x, k).replace('<td', `<td data-k="${k}"${App.edit.editable(k) ? ' data-ed="1"' : ''}`)).join('')}</tr>`).join('') + botTr;
      const firstRow = tb.querySelector('tr[data-r]');
      if (firstRow) {
        const rh = Math.round(firstRow.getBoundingClientRect().height);
        if (rh > 18 && rh < 80 && rh !== ROW_H) { ROW_H = rh; }
      }
    };
    const draw = () => {
      const { rows, rangeErr } = filteredPlanes();
      VROWS = rows; vRange = [-1, -1];
      const cfOn = Object.values(PF.colf || {}).some((v) => String(v || '').trim());
      if (!rows.length && !cfOn) {
        $('#tw').innerHTML = `<div class="empty">${rangeErr ? esc(rangeErr) : 'Ninguna fila coincide con los filtros.'}</div>`;
      } else {
        if (!$('#tw table.t')) {
          $('#tw').innerHTML = `<table class="t fixw"><colgroup><col style="width:58px">${COLS.map(([k]) => `<col style="width:${COLW[k] || 104}px">`).join('')}</colgroup><thead><tr><th>Fila</th>${COLS.map(([, t]) => `<th>${t}</th>`).join('')}</tr><tr class="cf"><th></th>${COLS.map(([k, t]) => `<th><input data-cf="${k}" class="${PF.colf[k] ? 'on' : ''}" value="${esc(PF.colf[k] || '')}" placeholder="Filtrar" aria-label="Filtrar ${esc(t)}" autocomplete="off"></th>`).join('')}</tr></thead><tbody></tbody></table>`;
        }
        $('#tw').scrollTop = PF._scroll || 0; PF._scroll = 0;
        renderWindow(true);
      }
      $('#pg').innerHTML = `<span>${fmtN(rows.length)} de ${fmtN(all.length)} filas · scroll continuo</span>`;
      fitTable();
      if ($('#tw table.t')) renderWindow(true);
    };
    $('#tw').onscroll = () => {
      if (vRaf) return;
      vRaf = requestAnimationFrame(() => { vRaf = 0; renderWindow(false); });
    };
    let qt;
    const re = () => { PF.page = 0; draw(); };
    $('#fq').oninput = (e) => { clearTimeout(qt); qt = setTimeout(() => { PF.q = e.target.value; re(); }, 200); };
    $('#ff').onchange = (e) => { PF.from = e.target.value.trim(); re(); };
    $('#ft').onchange = (e) => { PF.to = e.target.value.trim(); re(); };
    $('#fc').onchange = (e) => { PF.cia = e.target.value; re(); };
    $('#fsd').onchange = (e) => { PF.sd = e.target.value; re(); };
    $('#fe').onchange = (e) => { PF.estado = e.target.value; re(); };
    $('#fs').onchange = (e) => { PF.short = e.target.value; re(); };
    // V 14: filtros por columna (se conserva el cursor al volver a dibujar)
    let cft;
    $('#tw').oninput = (e) => {
      const inp = e.target.closest('input[data-cf]'); if (!inp) return;
      clearTimeout(cft);
      cft = setTimeout(() => {
        const k = inp.dataset.cf, pos = inp.selectionStart, sl = $('#tw').scrollLeft;
        PF.colf[k] = inp.value; PF.page = 0; draw();
        const n = $(`#tw input[data-cf="${k}"]`); $('#tw').scrollLeft = sl;
        if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (x) { /* nada */ } }
      }, 250);
    };
    $('#tw').ondblclick = (e) => {
      const td = e.target.closest('td[data-k]'), tr = e.target.closest('tr[data-r]'); if (!td || !tr) return;
      const x = App.S.result.rows.find((q) => q.r === +tr.dataset.r); if (!x) return;
      PF._scroll = $('#tw').scrollTop;
      App.edit.open(x, td.dataset.k, (COLS.find(([k]) => k === td.dataset.k) || [])[1] || td.dataset.k);
    };
    $('#fst').onchange = (e) => { PF.status = e.target.value; re(); };
    $('#fch').onchange = (e) => { PF.cambios = e.target.value; re(); };
    $('#fa').onchange = (e) => { PF.alert = e.target.checked; re(); };
    $$('.seg [data-v]').forEach((b) => (b.onclick = () => { PF.view = b.dataset.v; setFull(PF.view === 'all'); render(); }));
    $('#fr').onclick = () => { Object.assign(PF, PF0()); render(); };
    App.ent.onChange = () => { if (TAB !== 'planes' || !$('#tw')) return; PF._scroll = $('#tw').scrollTop; draw(); if ($('#entInfo')) $('#entInfo').title = dataTip(); };
    if (App.ent.stale()) App.ent.load(!App.ent.state.at).then((ch) => { if (ch) App.ent.onChange(); else if ($('#entInfo')) $('#entInfo').title = dataTip(); }).catch(() => {});
    draw();
  }

  /** La tabla ocupa el resto de la pantalla: encabezados, filtros y títulos de columna quedan fijos */
  /** Vista "Completo" = pantalla completa (se sale con "Por hojas" o con Esc) */
  function setFull(on) {
    const d = document;
    if (on && !d.fullscreenElement && d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(() => {});
    if (!on && d.fullscreenElement && d.exitFullscreen) d.exitFullscreen().catch(() => {});
  }
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && PF.view === 'all' && TAB === 'planes') { PF.view = 'list'; render(); }
    else fitTable();
  });

  function fitTable() {
    const tw = $('#tw.fit'); if (!tw) return;
    const pg = $('#pg');
    const ft = $('.foot');
    const h = window.innerHeight - tw.getBoundingClientRect().top - (pg ? pg.offsetHeight : 0) - (ft ? ft.offsetHeight : 0) - (document.body.classList.contains('fullview') ? 14 : 30);
    tw.style.height = `${Math.max(220, h)}px`;
  }
  window.addEventListener('resize', fitTable);

  /* ===================== EXPORTAR ===================== */
  async function exportDialog() {
    if (App.xlsOk && !App.xlsOk()) return; // V 14.9
    const S = App.S, R = S.result; if (!R) return;
    const { rows } = filteredPlanes();
    const pick = await App.modal({ title: 'Exportar a Excel', body: `
      <p>¿Qué quieres exportar?</p>
      <div class="opt-list">
        <label class="opt"><input type="radio" name="ex" value="f" checked><span>Solo lo filtrado</span><small>${fmtN(rows.length)} filas</small></label>
        <label class="opt"><input type="radio" name="ex" value="a"><span>Todo</span><small>${fmtN(R.rows.length)} filas</small></label>
      </div>
      <p class="muted small">Se abrirá el explorador para elegir dónde guardarlo. Es un archivo nuevo: tu archivo de Planes no se modifica.</p>`,
      buttons: [{ t: 'Cancelar', v: null }, { t: 'Exportar…', cls: 'primary', fn: (el) => $('input[name=ex]:checked', el).value }] });
    if (!pick) return;
    const list = pick === 'f' ? rows : R.rows;
    if (!list.length) return toast('No hay filas para exportar', 'warn');
    const d = new Date(), p2 = App.pad;
    const fname = `Planes generales IP ${p2(d.getDate())}-${p2(d.getMonth() + 1)}-${d.getFullYear()} ${p2(d.getHours())}-${p2(d.getMinutes())}.xlsx`;
    let handle = null;
    if (typeof window.showSaveFilePicker === 'function') {
      try {
        handle = await window.showSaveFilePicker({ suggestedName: fname, startIn: 'documents',
          types: [{ description: 'Libro de Excel', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }] });
      } catch (e) { if (e.name === 'AbortError') return; toast(App.fs.explain(e), 'err'); return; }
    }
    try {
      const bytes = buildExport(list);
      if (handle) { await App.fs.writeFile(handle, bytes); toast(`Exportado: ${handle.name} (${fmtN(list.length)} filas)`, 'ok', 5000); }
      else { XLSX.writeFile(XLSX.read(bytes, { type: 'array' }), fname); toast(`Descargado: ${fname}`, 'ok', 5000); }
    } catch (e) { toast(`No se pudo exportar: ${e.message}`, 'err', 6000); }
  }

  /** V 14.9.11: estado de entrega de una celda, en el mismo orden que DATA (cellHtml):
      entrega por job → foleado → devolución (si no se entregó) → entregado (Entregas.xlsx o Entregar contenedores) */
  function deliveryOf(x, k) {
    const v = x.out[k], j = (a) => a.filter(Boolean).join(' · ');
    const when = (f, h) => [f, String(h || '').slice(0, 5)].filter(Boolean).join(' '); // «24/12/2026 11:05»
    const ej = x.entj && x.entj[k];
    if (ej) return { st: 'Entregado', note: j([`Entrega por job ${when(ej.fecha, ej.hora)}`.trim(), ej.name, ej.dev, ej.motivo ? `motivo: ${ej.motivo}` : '']) };
    if (App.isBlank(v) || v === App.motor.SHORT || v === App.motor.PEND) return null;
    const fl = x.fol && x.fol[k];
    if (fl) return { st: 'Foleado', note: j(['Foleado', fl.folio ? `folio ${fl.folio}` : '', fl.fecha, fl.entrega ? `Entrega: ${fl.entrega}` : '', fl.recibe ? `Recibe: ${fl.recibe}` : '']) };
    const en = DELIV.has(k) && App.ent && App.ent.get(v);
    const dv = x.dev && x.dev[k];
    if (dv && !en) return { st: 'Devuelto', note: j([`Devolución de línea ${when(dv.fecha, dv.hora)}`.trim(), dv.name, dv.dev]) };
    if (en) return { st: 'Entregado', note: j([`Entregado ${en.fecha || ''}`.trim(), en.name, en.app ? en.com : App.ent.NAME, en.app ? '' : en.com]) };
    return null;
  }
  /** Columnas de entrega por componente (según su celda Sec) */
  const ENT_COLS = [['secBcm', 'Entrega BCM'], ['secCluster', 'Entrega Cluster'], ['secSwGde', 'Entrega Switch Gde'], ['secSwCh', 'Entrega Switch Ch'], ['secKey', 'Entrega Llaves']];
  const ENT_STY = {
    Entregado: { fill: { patternType: 'solid', fgColor: { rgb: 'D7F5E3' } }, font: { color: { rgb: '0F7A43' }, bold: true } },
    Foleado: { fill: { patternType: 'solid', fgColor: { rgb: 'DBEAFE' } }, font: { color: { rgb: '1E40AF' }, bold: true } },
    Devuelto: { fill: { patternType: 'solid', fgColor: { rgb: 'EDE4FB' } }, font: { color: { rgb: '6B21A8' }, bold: true } },
    Pendiente: { fill: { patternType: 'solid', fgColor: { rgb: 'FFE9B8' } }, font: { color: { rgb: '8A5300' }, bold: true } },
  };

  /** Libro nuevo con las columnas de Planes (mismos encabezados del archivo) + columnas de entrega por componente */
  function buildExport(list) {
    const P = App.S.L.planes, SH = App.motor.SHORT;
    const head = COLS.map(([k, t]) => { if (k === 'cambios') return t; const h = P.t.headers[P.t.cols[k]]; return h == null || String(h).trim() === '' ? t : h; }).concat(ENT_COLS.map(([, t]) => t));
    const ws = XLSX.utils.aoa_to_sheet([head]);
    const red = { fill: { patternType: 'solid', fgColor: { rgb: 'F9D4D4' } }, font: { color: { rgb: '9B2C2C' }, bold: true } };
    head.forEach((_, c) => { ws[XLSX.utils.encode_cell({ r: 0, c })].s = { font: { bold: true, color: { rgb: 'FFFFFF' } }, fill: { patternType: 'solid', fgColor: { rgb: c >= COLS.length ? '0F5132' : '0E2A40' } } }; });
    list.forEach((x, i) => {
      COLS.forEach(([k], c) => {
        const v = k === 'cambios' ? (x.cambios || '') : BASE.includes(k) ? x.base[k] : x.out[k];
        const dl = DELIV.has(k) ? deliveryOf(x, k) : null; // la celda conserva su ID; se pinta y lleva nota con el detalle
        const note = [x.alert[k] ? `⚠ ${x.alert[k]}` : '', dl ? dl.note : ''].filter(Boolean).join('\n');
        App.xl.setCell(ws, i + 1, c, v, dl ? ENT_STY[dl.st] : App.motor.styleOf(v), note || null, k === 'start' && typeof v === 'number' ? 'dd/mm/yyyy' : null);
      });
      ENT_COLS.forEach(([k], j) => {
        const v = x.out[k], dl = deliveryOf(x, k);
        const st = dl ? dl.st : App.isBlank(v) ? '' : 'Pendiente'; // sin Sec (el job no lleva ese componente): vacía
        App.xl.setCell(ws, i + 1, COLS.length + j, st, st ? ENT_STY[st] : null, null, null);
      });
    });
    ws['!cols'] = head.map((h) => ({ wch: Math.max(10, String(h).length + 2) }));
    ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: list.length, c: head.length - 1 } }) };
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Planes');
    return App.xl.serialize(wb, 'export.xlsx');
  }

  /** Texto que se ve en la celda (para los filtros por columna) */
  function cellTxt(x, k) {
    if (BASE.includes(k)) return String(show(x.base[k]) ?? '');
    if (k === 'cambios') return String(x.cambios || '');
    if (k === 'estado') return `${x.onHand}/6`;
    const v = x.out[k];
    if (v === App.motor.SHORT) return 'SHORTAGE';
    if (v === App.motor.PEND) return 'PENDIENTE';
    if (k === 'start' && typeof v === 'number') return App.fSerial(v);
    return String(show(v) ?? '');
  }

  function cellHtml(x, k) {
    if (BASE.includes(k)) return `<td class="${k === 'job' ? 'b' : ''}">${esc(show(x.base[k]))}</td>`;
    if (k === 'cambios') {
      if (!x.cambios) return '<td class="muted">—</td>';
      if (x.cambios === 'Sin cambios') return '<td class="muted">Sin cambios</td>';
      if (x.cambios === 'Nuevo') return '<td class="deliv" title="Job nuevo en la última carga del plan"><span class="qp">Nuevo</span></td>';
      return `<td class="pendc" title="${esc(x.cambios)}"><span class="qp" style="max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle">${esc(x.cambios)}</span></td>`;
    }
    const v = x.out[k];
    if (k === 'estado') return `<td><div class="est" title="${x.onHand} de 6 componentes on hand">${[0, 1, 2, 3, 4, 5].map((i) => `<i class="${i < x.onHand ? 'on' : ''}"></i>`).join('')}<span>${x.onHand}/6</span></div></td>`;
    if (x.entj && x.entj[k] && (v === App.motor.SHORT || v === App.motor.PEND)) { const ej = x.entj[k]; return `<td class="deliv entj" title="Entrega por job · ${esc(ej.fecha || '')} ${esc(String(ej.hora || '').slice(0, 5))}${ej.name ? ` · ${esc(ej.name)}` : ''} · ${esc(ej.dev)}${ej.motivo ? ` · ${esc(ej.motivo)}` : ''}">${'<span class="qp">ENTREGADO</span>'}</td>`; }
    if (v === App.motor.SHORT) return '<td class="short"><span class="qp">SHORTAGE</span></td>';
    if (v === App.motor.PEND) return '<td class="pendc"><span class="qp">PENDIENTE</span></td>';
    if (k === 'start' && typeof v === 'number') return `<td>${App.fSerial(v)}</td>`;
    const en = DELIV.has(k) && v != null && v !== '' && App.ent && App.ent.get(v);
    const ej = x.entj && x.entj[k];
    if (ej) return `<td class="deliv entj" title="Entrega por job · ${esc(ej.fecha || '')} ${esc(String(ej.hora || '').slice(0, 5))}${ej.name ? ` · ${esc(ej.name)}` : ''} · ${esc(ej.dev)}${ej.motivo ? ` · ${esc(ej.motivo)}` : ''}${v != null && v !== '' && v !== App.motor.SHORT ? ` · caja ${esc(show(v))}` : ''}">${v != null && v !== '' && v !== App.motor.SHORT ? `<span class="qp num">${esc(show(v))}</span>` : '<span class="qp">ENTREGADO</span>'}</td>`;
    const fl = x.fol && x.fol[k];
    if (fl) return `<td class="deliv entj" title="Material foleado · ${esc(fl.folio)} · ${esc(fl.fecha)} · Entrega: ${esc(fl.entrega)} · Recibe: ${esc(fl.recibe)}"><span class="qp">${esc(show(v))}</span></td>`;
    const dv = x.dev && x.dev[k];
    if (dv && !en) return `<td class="devc" title="Devolución de línea · caja ${esc(show(v))} · ${esc(dv.fecha || '')} ${esc(String(dv.hora || '').slice(0, 5))}${dv.name ? ` · ${esc(dv.name)}` : ''} · ${esc(dv.dev)}"><span class="qp">${esc(show(v))} · DEV</span></td>`;
    if (en) return `<td class="deliv" title="${esc(show(v))} · Entregado ${esc(en.fecha)}${en.name ? ` · ${esc(en.name)}` : ''}${en.com ? ` · ${esc(en.com)}` : ''}"><span class="qp num">${esc(show(v))}</span></td>`; // V 14.9.17: la píldora verde muestra el contenedor
    const al = x.alert[k], mv = x.moved && x.moved[k];
    // V 14.9.17: ID ya secuenciado (su Sec tiene contenedor) → palomita amarilla; el número aparece al pasar el cursor
    if (!al && !mv && v != null && v !== '' && /^id[A-Z]/.test(k) && k !== 'idArnes') {
      const sk = 'sec' + k.slice(2), sv = x.out[sk];
      if ((sv != null && sv !== '' && sv !== App.motor.SHORT && sv !== App.motor.PEND) || (x.entj && x.entj[sk])) {
        return `<td class="idok" title="${esc(show(v))} · ya secuenciado"><span class="idv">${esc(show(v))}</span><span class="idc" aria-label="Secuenciado"><svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true"><path d="M3.2 8.4l3 3 6.6-6.8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span></td>`;
      }
    }
    return `<td${mv ? ` class="mvd" title="${esc(App.mov.title(mv))}"` : ''}>${esc(show(v))}${mv ? ' <span class="mvi" aria-label="Cambio de contenedor">↪</span>' : ''}${al ? ` <span class="al" title="${esc(al)}">⚠</span>` : ''}</td>`;
  }

  /* ===================== GUARDADO ===================== */
  /* ---------- V 13.07.03: Sincronizar (botón ↻ junto a Carpeta) ----------
     Lee de nuevo Validación, Secuencia (archivo principal + tabletas), Devoluciones y Entregas y rehace el cruce.
     Si hay cambios sin guardar en Validación o Secuencia, primero los guarda (solo se agregan líneas). Planes no se toca. */
  const SYNC = { on: false };
  const nRows = () => ['val', 'seq'].reduce((a, k) => a + App.srcs(k).reduce((t, L) => t + ((L.t && L.t.rows && L.t.rows.length) || 0), 0), 0);
  async function syncNow() {
    const S = App.S; if (SYNC.on || !S.dir) return;
    const spin = (v) => { SYNC.on = v; const b = $('#bSync'); if (b) b.classList.toggle('spin', v); };
    spin(true); let msg = null;
    const say = (...x) => { msg = x; };
    try {
      const pend = ['val', 'seq'].filter((k) => S.dirty[k] && S.L[k]);
      if (pend.length || App.corr.count()) {
        if (!App.lock.canEdit()) { say('Hay cambios sin guardar y estás en modo Consulta: no se sincronizó.', 'warn', 6000); return; }
        toast('Guardando los cambios de Validación / Secuencia antes de sincronizar…', 'info', 3000);
        const res = await App.save(pend.length ? pend : ['val', 'seq'].filter((k) => S.L[k]), true);
        if (!res.length || res.some((r) => !r.ok)) { say('No se sincronizó: revisa el resultado del guardado.', 'err', 7000); return; }
      }
      const before = nRows(), errs = [];
      await App.refreshList();
      for (const k of ['val', 'seq']) { if (!S.L[k] && !S.roleFile[k]) continue; try { await App.loadRole(k); S.edits = S.edits.filter((x) => x.role !== k); S.dirty[k] = false; } catch (e) { errs.push(e.message); } }
      try { await App.dev.load(); } catch (e) { errs.push(`Devoluciones: ${e.message}`); }
      try { await App.ent.load(true); } catch (e) { /* Entregas es opcional */ }
      try { await App.mov.load(S.dir); } catch (e) { errs.push(`Cambios de contenedor: ${e.message}`); }
      if (S.L.planes && App.ready()) App.execute(true);
      const nu = nRows() - before;
      if (errs.length) say(`Sincronizado con avisos: ${errs.join(' · ')}`, 'warn', 8000);
      else say(`Sincronizado · ${nu > 0 ? `${App.fmtN(nu)} registro(s) nuevo(s)` : 'sin registros nuevos'}`, 'ok');
    } catch (e) { say(App.fs.explain ? App.fs.explain(e) : e.message, 'err', 6000); }
    finally { spin(false); render(); if (msg) toast(...msg); }
  }

  async function saveDialog() {
    const S = App.S;
    const items = [];
    if (S.L.planes) items.push({ k: 'planes', t: `${S.L.planes.name} (Planes)`, on: S.planesDirty, dis: !S.result, why: S.result ? (S.planesDirty ? 'Columnas 5 a 20 con el cruce actual' : 'Sin cambios desde el último guardado') : 'Ejecuta el cruce primero' });
    ['val', 'seq'].forEach((k) => {
      if (!S.L[k]) return;
      const ed = S.edits.filter((x) => x.role === k), imp = ed.filter((x) => x.kind === 'import').reduce((a, x) => a + x.n, 0), n = ed.length - ed.filter((x) => x.kind === 'import').length, on = !!S.dirty[k];
      const dirtyF = App.srcs(k).filter((L) => L.dirty).map((L) => L.name);
      if (App.corr.count(k)) dirtyF.push(App.corr.NAME);
      items.push({ k, t: `${(dirtyF.length ? dirtyF.map((n) => (/_MOTOR$/.test(n) ? `${n}_${App.txt.monthTag()}.txt` : n)) : [S.L[k].name]).join(' + ')} (${App.edit.FILE_N[k]})`, on, dis: !on, why: on ? [n && `${n} edición(es)`, imp && `${imp} filas integradas`].filter(Boolean).join(' · ') : 'Sin cambios: no se actualiza' });
    });
    const sel = await App.modal({ title: 'Guardar en los archivos originales', body: `
      <p>Planes (Excel) se reemplaza con su versión validada. En Validación y Secuencia (TXT) <b>solo se agregan líneas al final</b>: las correcciones van a Correcciones_Motor.txt y lo integrado a los archivos _MOTOR. Si algo falla, el archivo no se toca.</p>
      <div class="opt-list">${items.map((it) => `<label class="opt ${it.dis ? 'dis' : ''}"><input type="checkbox" value="${it.k}" ${it.on && !it.dis ? 'checked' : ''} ${it.dis ? 'disabled' : ''}><span>${App.esc(it.t)}</span><small>${it.why}</small></label>`).join('')}</div>
      <label class="chk big"><input type="checkbox" id="bk" checked> Crear copia de seguridad antes de sobrescribir (en la subcarpeta <b>${App.fs.BACKUP_DIR}</b>)</label>
      <div class="note">Cierra estos archivos en Excel antes de continuar. Se conservan los datos, las fórmulas y las demás hojas; <b>no se garantiza</b> conservar formatos avanzados, formato condicional, validaciones, tablas o gráficas. Las celdas SHORTAGE quedan en rojo pastel.</div>`,
      buttons: [{ t: 'Cancelar', v: null }, { t: 'Guardar', cls: 'primary', fn: (el) => {
        const t = $$('.opt input:checked', el).map((i) => i.value);
        if (!t.length) { toast('Marca al menos un archivo', 'warn'); return false; }
        return { t, bk: $('#bk', el).checked };
      } }],
    });
    if (sel) App.save(sel.t, sel.bk);
  }

  function showResults(results) {
    App.modal({ title: 'Resultado del guardado', body: `<div class="results">${results.map((r) => `
      <div class="res ${r.ok ? 'ok' : 'bad'}"><b>${r.ok ? '✓' : '✗'} ${App.esc(r.name)}</b>
        <span>${App.esc(r.msg)}</span>${r.backup ? `<small>Respaldo: ${App.esc(r.backup)}</small>` : ''}
        ${r.ok ? '' : '<small>El archivo original no se modificó.</small>'}</div>`).join('')}</div>`,
      buttons: [{ t: 'Entendido', cls: 'primary' }] });
  }


  function vDevoluciones(m) {
    const recs = (App.dev && App.dev.recs) || [];
    const qEl = $('#devQ');
    const q = (qEl ? qEl.value : '').trim().toUpperCase();
    const view = recs.filter((r) => !q || [r.job, r.cont, r.comp, r.name, r.dev].some((v) => String(v || '').toUpperCase().includes(q))).slice().reverse();
    m.innerHTML = `
      <div class="ptitle"><h1>DEVOLUCIONES <small>Registros de devoluciones</small></h1>
        <span class="muted">${fmtN(recs.length)} registro(s) cargados de Devolucion_*.txt</span>
        <span class="sp"></span>
        <button class="btn" id="devToInv">📦 Ver resumen por Kit en Inventario</button>
      </div>
      <div class="filters">
        <input class="input grow" id="devQ" placeholder="Buscar por Job, Tarima/Contenedor, componente o usuario…" value="${esc(q)}">
      </div>
      <div class="tw"><table class="t">
        <thead><tr><th>Fecha</th><th>Hora</th><th>Tarima / Cont.</th><th>Job</th><th>Componente</th><th>Usuario</th><th>Equipo</th></tr></thead>
        <tbody>${view.length ? view.map((r) => `<tr>
          <td>${esc(r.fecha || '')}</td><td>${esc(String(r.hora || '').slice(0, 5))}</td>
          <td class="mono">${esc(r.cont || '')}</td><td class="mono">${esc(r.job || '')}</td>
          <td><b>${esc(r.comp || '')}</b></td><td>${esc(r.name || r.emp || '')}</td><td class="muted">${esc(r.dev || '')}</td>
        </tr>`).join('') : '<tr><td colspan="7" class="empty">No hay devoluciones registradas.</td></tr>'}</tbody>
      </table></div>`;
    $('#devQ').oninput = () => vDevoluciones(m);
    $('#devToInv').onclick = () => { go('inv'); };
  }

  App.ui = { tab: () => TAB, render, go, showResults, exportDialog, saveDialog, guardDirty, cellHtml: (x, k) => cellHtml(x, k), ICO, isLight, COLS, BASE };
})(window.App);
