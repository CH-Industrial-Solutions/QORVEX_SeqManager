/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   auth.js — inicio de sesión y registro de QORVEX Manager
   - Usuarios: los mismos de QORVEX MOBILE (Config_QORVEX.json).
   - Roles: Administrador · Supervisor · Capturista (Manager y Mobile) ·
     Validador (solo QORVEX MOBILE, no entra aquí). Lo que cada rol puede
     configurar lo otorga el Admin master (js/permisos.js, CONFIG → Permisos por rol).
   - V 13.05: sin clave fija. El primer usuario de la carpeta es el Admin master
     (Data Base\Seguridad). Contraseñas con PBKDF2; las anteriores se actualizan al entrar.
   - Registrarse crea una cuenta PENDIENTE que aprueba un Administrador.
   ===================================================================== */
(function (App) {
  const { $, $$, esc, toast } = App;
  const RESERVED = ['ADMIN'];
  const TAMPER = 'Aviso: Config_QORVEX.json fue modificado fuera de QORVEX. Un Supervisor / Admin debe revisar usuarios y roles en CONFIG y guardar para volver a sellarla.';
  const KEY = 'qx_motor_user';
  let ME = null;

  const user = () => ME;
  // V 14.4: el rol se lee de la configuración vigente (si el Admin master lo cambió, aplica sin volver a entrar)
  const roleNow = () => { if (!ME) return ''; const u = App.cfg.get().users.find((x) => x.emp === ME.emp); return (u || ME).role; };
  const isMasterU = () => !!ME && (ME.master || App.cfg.isMaster());
  const isAdmin = () => !!ME && (roleNow() === 'admin' || isMasterU());
  const canEditor = () => !!ME && (['admin', 'supervisor', 'capturista'].includes(roleNow()) || isMasterU());
  /** Permiso del rol (Permisos por rol en CONFIG). El Admin master siempre sí */
  const can = (k) => !!ME && window.QXperm.can(App.cfg.get().perms, roleNow(), isMasterU(), k);
  /** ¿Ve CONFIGURACIÓN? (cualquier permiso de configuración) */
  const canCfg = () => isMasterU() || ['turnos', 'carpeta', 'usuarios', 'config'].some(can);
  // V 14.9: ajustes por usuario (Control Central). Se leen de la cuenta al entrar y cada minuto
  if (window.QXperm && QXperm.watch) QXperm.watch(() => ({ root: App.S.rootDir || App.S.dir, emp: ME && ME.emp, prog: "motor" }));
  const roleTxt = (r) => App.cfg.ROLE_N[r] || r;
  const wall = () => { let n = 1; try { n = App.cfg.loaded ? App.cfg.get().brand.wall : +(localStorage.getItem('qx_wall') || 1); localStorage.setItem('qx_wall', n); } catch (e) {} return n === 2 ? 2 : 1; };

  function logout() { ME = null; try { sessionStorage.removeItem(KEY); } catch (e) {} }

  /** Valida usuario y contraseña contra OneDrive/QORVEX/usuarios/cuentas/ */
  async function check(emp, pw) {
    emp = String(emp || '').trim().toUpperCase();
    if (RESERVED.includes(emp)) return { err: 'Usuario o contraseña incorrectos.' };
    const rootDir = App.S.rootDir || App.S.dir;
    const res = await window.QXAuth.login(rootDir, emp, pw, 'motor');
    if (!res.ok) return { err: res.msg, canRequest: res.canRequest, cuenta: res.cuenta };
    if (window.QXperm && QXperm.setUser) QXperm.setUser(res.user, "motor"); // V 14.9: ajustes personales de una vez
    const rProg = res.rol_programa === 'admin_master' ? 'admin' : res.rol_programa;
    if (rProg === 'validador') return { err: 'Tu rol (Validador) no tiene acceso a QORVEX Manager. Usa QORVEX MOBILE.' };
    // Sincronizar usuario en Config_QORVEX.json local de Manager Sequence para mantener compatibilidad con supervisores/permisos
    const cfgUsers = App.cfg.get().users;
    let loc = cfgUsers.find((x) => x.emp === emp);
    if (!loc) {
      cfgUsers.push({ emp: res.user.usuario, name: res.user.nombre, role: rProg, pw: res.user.password_hash, pwAt: Date.now(), must: false, active: true, status: 'activo', created: Date.now(), by: 'QORVEX Auth' });
    } else {
      loc.name = res.user.nombre; loc.role = rProg; loc.pw = res.user.password_hash; loc.active = true; loc.status = 'activo';
    }
    return { ok: { emp: res.user.usuario, name: res.user.nombre, role: rProg, master: res.user.rol_global === 'admin_master' } };
  }
  /** Si ya hay sesión válida en esta pestaña, la reutiliza; si no, muestra el login */
  async function ensure() {
    try {
      const s = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (s) {
        const u = App.cfg.get().users.find((x) => x.emp === s.emp && x.active && x.status !== 'pendiente' && x.role !== 'validador');
        if (u) { ME = { emp: u.emp, name: u.name, role: u.role }; return true; }
      }
    } catch (e) {}
    return show();
  }

  function show() {
    return new Promise((resolve) => {
      const n = wall();
      $('#app').innerHTML = `<div class="lg-page" style="background-image:url('img/fondo-login-${n}.jpg')"><span class="lg-chmark qx-cm"><img src="img/logo-ch-blanco.svg" alt="CH Industrial Solutions"></span>
        <div class="lg-card">
          <div class="lg-brand"><span class="qx-cm"><img src="img/logo-qorvex-${App.ui && App.ui.isLight && App.ui.isLight() ? 'claro' : 'oscuro'}.png" alt="QORVEX"></span></div>
          <div class="lg-sw" role="tablist"><span class="lg-knob"></span><button type="button" class="on" data-p="0">Iniciar sesión</button><button type="button" data-p="1">Registrarse</button></div>
          <div class="lg-view"><div class="lg-track">
            <form class="lg-pane" id="fIn" autocomplete="off" novalidate>
              <h2>Bienvenido</h2><p class="muted">Entra con tu número de empleado y contraseña.</p>
              ${App.S.loginNote ? `<div class="lg-note">⏱ ${App.S.loginNote}</div>` : ''}
              ${App.cfg.seal === 'mal' ? `<div class="lg-note">⚠ ${esc(TAMPER)}</div>` : App.cfg.needsFirst() ? '<div class="lg-note">Carpeta nueva: el primero en registrarse será el <b>Admin master</b> (Supervisor / Admin). ¿Te mudas de carpeta? <a href="#" id="bRestQx">Restaurar desde un respaldo (.zip)</a></div>' : ''}
              <label>No. de empleado<input class="input" name="emp" autocomplete="username" placeholder="No. de empleado"></label>
              <label>Contraseña<input class="input" name="pw" type="password" autocomplete="current-password" placeholder="Contraseña"></label>
              <div class="lg-err" id="eIn"></div>
              <button class="btn primary big" type="submit">Ingresar</button>
              <p class="muted small">¿Olvidaste tu contraseña? Pide a un Supervisor / Admin que te asigne una nueva.</p>
            </form>
            <form class="lg-pane" id="fUp" autocomplete="off" novalidate>
              <h2>${App.cfg.needsFirst() ? 'Configuración inicial' : 'Crear cuenta'}</h2><p class="muted">${App.cfg.needsFirst() ? 'Carpeta nueva: esta cuenta será el <b>Admin master</b> (primer Supervisor / Admin).' : 'Tu cuenta quedará pendiente hasta que un Supervisor / Admin la apruebe y te asigne rol.'}</p>
              <label>No. de empleado<input class="input" name="emp" maxlength="15" placeholder="Será tu usuario"></label>
              <label>Nombre completo<input class="input" name="name" maxlength="60"></label>
              <div class="lg-2"><label>Contraseña<input class="input" name="pw" type="password" autocomplete="new-password" placeholder="Mín. 4"></label>
              <label>Confirmar<input class="input" name="pw2" type="password" autocomplete="new-password"></label></div>
              <label class="lg-chk"><input type="checkbox" name="ok"> Acepto el <a href="#" data-legal>aviso legal y los términos de uso</a></label>
              <div class="lg-err" id="eUp"></div>
              <button class="btn primary big" type="submit">Registrarme</button>
            </form>
          </div></div>
          <div class="lg-foot"><a href="#" data-legal>Aviso legal · Términos · Privacidad</a><span>${esc(App.legal.FOOT)}</span></div>
        </div></div>`;
      const pg = $('.lg-page');
      const go = (p) => { pg.classList.toggle('up', p === 1); $$('.lg-sw button').forEach((b) => b.classList.toggle('on', +b.dataset.p === p)); setTimeout(() => (p ? $('#fUp').emp : $('#fIn').emp).focus(), 320); };
      $$('.lg-sw button').forEach((b) => (b.onclick = () => go(+b.dataset.p)));
      if ($('#bRestQx')) $('#bRestQx').onclick = (e) => { e.preventDefault(); window.QXRespaldo.restaurarArchivo(App.S.rootDir || App.S.dir, { programa: 'motor' }); }; // V 14.7: carpeta vacía → traer todo de un respaldo
      $$('[data-legal]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); App.legal.open(); }));
      const fi = $('#fIn'), fu = $('#fUp');
      [fi.emp, fu.emp].forEach((i) => i.addEventListener('input', () => { i.value = i.value.toUpperCase().replace(/\s/g, ''); }));
      fi.emp.focus();
      fi.onsubmit = async (e) => {
        e.preventDefault(); $('#eIn').textContent = '';
        await App.cfg.load(); // por si un Administrador acaba de aprobar o cambiar algo
        const r = await check(fi.emp.value, fi.pw.value);
        if (r.err) {
          if (r.canRequest) {
            $('#eIn').innerHTML = `${esc(r.err)} <button type="button" class="btn sm primary" id="bReqProg" style="margin-left:6px">Solicitar acceso a Manager</button>`;
            $('#bReqProg').onclick = async () => {
              try {
                const sol = await window.QXAuth.solicitarAcceso(App.S.rootDir || App.S.dir, { usuario: fi.emp.value, password: fi.pw.value, programa: 'motor' });
                toast(sol.msg, 'ok', 7000); $('#eIn').textContent = sol.msg;
              } catch (ex) { toast(ex.message, 'err'); }
            };
          } else { $('#eIn').textContent = r.err; }
          fi.pw.value = ''; fi.pw.focus(); return;
        }
        ME = r.ok; App.S.loginNote = ''; try { sessionStorage.setItem(KEY, JSON.stringify({ emp: ME.emp })); } catch (x) {}
        resolve(true);
      };
      fu.onsubmit = async (e) => {
        e.preventDefault(); const er = $('#eUp'); er.textContent = '';
        const emp = fu.emp.value.trim().toUpperCase(), name = fu.name.value.trim(), pw = fu.pw.value;
        if (!emp || !/^[A-Z0-9_-]{2,15}$/.test(emp)) return (er.textContent = 'Número de empleado: 2 a 15 letras o números.');
        if (RESERVED.includes(emp)) return (er.textContent = 'Ese usuario está reservado.');
        if (name.length < 3) return (er.textContent = 'Escribe tu nombre completo.');
        if (pw.length < 4) return (er.textContent = 'La contraseña debe tener al menos 4 caracteres.');
        if (pw !== fu.pw2.value) return (er.textContent = 'Las contraseñas no coinciden.');
        if (!fu.ok.checked) return (er.textContent = 'Debes aceptar el aviso legal y los términos de uso.');
        try {
          const res = await window.QXAuth.solicitarAcceso(App.S.rootDir || App.S.dir, { usuario: emp, nombre: name, password: pw, programa: 'motor' });
          fu.reset(); toast(res.msg, 'ok', 7000); go(0); fi.emp.value = emp;
        } catch (x) { er.textContent = x.message; }
      };
    });
  }

  /** Primera pantalla: sin sesión no se ve nada. Para iniciar sesión primero se conecta la carpeta (ahí están los usuarios). */
  async function gate() {
    if (ME) return;
    const S = App.S, saved = S.savedDir;
    // V 13.07: carpeta recordada, disponible y con permiso → se conecta sola (sin pedir que se elija de nuevo)
    if (S.probe === 'ok' && !S.autoTried) { S.autoTried = true; await App.quickStart(true); if (!ME) gate(); return; }
    const gone = S.probe === 'gone' && saved;
    $('#app').innerHTML = `<div class="lg-page" style="background-image:url('img/fondo-login-${wall()}.jpg')"><span class="lg-chmark qx-cm"><img src="img/logo-ch-blanco.svg" alt="CH Industrial Solutions"></span>
      <div class="lg-card">
        <div class="lg-brand"><span class="qx-cm"><img src="img/logo-qorvex-${App.ui && App.ui.isLight && App.ui.isLight() ? 'claro' : 'oscuro'}.png" alt="QORVEX"></span></div>
        <div class="lg-pane" style="width:100%">
          <h2>Iniciar sesión</h2>
          <p class="muted">Primero conecta la carpeta compartida raíz <b>QORVEX</b>: ahí se validan los usuarios globales y se abre automáticamente <b>Manager Sequence</b>.</p>
          ${gone ? `<div class="banner warn" style="margin:0 0 12px">La carpeta <b>«${esc(saved.name)}»</b> ya no está disponible (se movió, se renombró o ya no está sincronizada). Selecciona la carpeta Data Base.</div>` : ''}
          ${saved && S.probe === 'prompt' ? `<p class="muted" style="margin:-4px 0 10px">El navegador pide confirmar el permiso de lectura y escritura de la carpeta guardada.</p>` : ''}
          ${saved && !gone ? `<button class="btn primary big" id="gRe" type="button">Reconectar «${esc(saved.name)}»</button><p class="muted" style="font-size:12.5px;margin-top:8px">¿Otra carpeta (proyecto nuevo)? Un Supervisor / Admin la cambia ya dentro de QORVEX.</p>`
            : '<button class="btn primary big" id="gPick" type="button">Seleccionar carpeta raíz QORVEX</button>'}
        </div>
        <div class="lg-foot"><a href="#" data-legal>Aviso legal · Términos · Privacidad</a><span>${esc(App.legal.FOOT)}</span></div>
      </div></div>`;
    $$('[data-legal]').forEach((a) => (a.onclick = (e) => { e.preventDefault(); App.legal.open(); }));
    const go = async (useSaved) => { await App.quickStart(useSaved); if (!ME) gate(); };
    if ($('#gRe')) $('#gRe').onclick = () => go(true);
    if ($('#gPick')) $('#gPick').onclick = () => go(false);
  }

  /** V 14.9: permiso «Exportar a Excel» (avisa si no lo tiene) */
  App.xlsOk = () => { if (!ME || can("a_xls")) return true; App.toast(window.QXperm.deny("a_xls"), "warn", 5000); return false; };
  App.auth = { gate, TAMPER, user, isAdmin, canEditor, can, canCfg, roleNow, ensure, show, logout, roleTxt, wall };
})(window.App);
