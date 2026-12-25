/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   permisos.js — Roles y permisos por rol (MISMO archivo en QORVEX y QORVEX MOBILE)
   - Roles (puesto): Administrador · Supervisor · Capturista · Validador.
   - Admin master: el primer usuario de la carpeta (Data Base\Seguridad).
     Siempre tiene todo y es el ÚNICO que otorga o quita permisos a cada rol.
   - Un permiso NO cambia el puesto: el usuario sigue siendo Capturista,
     Supervisor, etc., solo que su rol puede hacer esa configuración extra.
   - Se guarda en Config_QORVEX.json → "perms" (va dentro del sello).
   ===================================================================== */
(function () {
  'use strict';
  const ROLES = [
    ['admin', 'Administrador'],
    ['supervisor', 'Supervisor'],
    ['capturista', 'Capturista'],
    ['validador', 'Validador'],
  ];
  const ROLE_N = Object.fromEntries(ROLES);
  /** [clave, nombre corto, descripción] */
  const PERMS = [
    ['turnos', 'Turnos y metas', 'Turnos, horarios, días laborables, festivos y metas'],
    ['carpeta', 'Reelegir carpeta', 'Cambiar o volver a elegir la carpeta Data Base'],
    ['verTodo', 'Ver la captura de todos', 'Registros de todos los usuarios y de cualquier fecha'],
    ['editTodo', 'Editar la captura de todos', 'Editar y eliminar filas capturadas por otros'],
    ['usuarios', 'Usuarios', 'Aprobar registros, dar de alta, roles y contraseñas'],
    ['config', 'Resto de la configuración', 'Etiquetas, reportes, logos, seguridad y respaldo'],
  ];
  /* V 14.9: módulos de Manager, funciones de Mobile y acciones sensibles. De fábrica todos los roles abren
     todos los módulos y funciones (como antes); las acciones sensibles conservan quién las podía hacer. */
  const MOTOR = [
    ['m_planes', 'DATA', 'Cruce de información'], ['m_dash', 'DASHBOARD', 'Material disponible'], ['m_inv', 'INVENTARIO', 'Confirmación física'],
    ['m_foleado', 'FOLEADO', 'Material urgente a operación'], ['m_lbl', 'ETIQUETAS', 'Impresión 6 × 4'], ['m_prod', 'PRODUCTIVIDAD', 'Turnos y personas'],
    ['m_rep', 'REPORTES', 'External Sequence Status'], ['m_val', 'VALIDATE', 'Excel de Validación'], ['m_seq', 'SEQUENCE', 'Excel de Secuencia'],
    ['m_dev', 'DEVOLUCIONES', 'Registros de devoluciones'], ['m_files', 'ARCHIVOS', 'Archivos y carpeta de trabajo'], ['m_config', 'CONFIG', 'Pantalla de configuración'],
  ];
  const MOBILE = [
    ['f_val', 'Validación', 'Validar materiales'], ['f_seq', 'Secuencia', 'Secuenciar componentes'], ['f_dev', 'Devolución', 'Material que regresa de línea'],
    ['f_ecn', 'Entrega por contenedor', 'Etiquetas activas con jobs'], ['f_ent', 'Entrega por job', 'Excepción: job y componente'], ['f_mov', 'Mover', 'Cambio de contenedor'], ['f_lbl', 'Etiquetas', 'Impresión 6 × 4'],
    ['f_fol', 'Foleado', 'Material urgente a operación'], ['f_reg', 'Registros', 'Validate, Sequence, Returns, Delivery y Log'],
    ['f_prod', 'Mi turno', 'Productividad propia'], ['f_dash', 'Dashboard', 'Avance por turno'], ['f_cfg', 'Configuración', 'Backup, Config y System'],
  ];
  const ACC = [
    ['a_anular', 'Anular etiquetas', 'Anular etiquetas ya generadas'], ['a_reimp', 'Reimprimir etiquetas', 'Volver a imprimir una etiqueta'],
    ['a_del', 'Eliminar registros', 'Borrar filas capturadas (las de otros además piden «Editar la captura de todos»)'],
    ['a_xls', 'Exportar a Excel', 'Descargar registros y reportes en Excel'], ['a_entregar', 'Entregar contenedores', 'Manager: entregar contenedores · Mobile: cancelar entregas de otros'],
  ];
  /** Grupos para las tablas: [clave, título, lista, programas donde aplica] */
  const GROUPS = [['cfg', 'Configuración', PERMS, ['motor', 'mobile']], ['motor', 'Módulos de Manager', MOTOR, ['motor']], ['mobile', 'Funciones de Mobile', MOBILE, ['mobile']], ['acc', 'Acciones sensibles', ACC, ['motor', 'mobile']]];
  const ALL = [...PERMS, ...MOTOR, ...MOBILE, ...ACC];
  const KEYS = ALL.map((p) => p[0]);
  const NAME = Object.fromEntries(ALL.map((p) => [p[0], p[1]]));
  const allOn = (L) => Object.fromEntries(L.map((p) => [p[0], true]));
  const OPEN = { ...allOn(MOTOR), ...allOn(MOBILE), a_reimp: true, a_del: true, a_xls: true };
  // Valores de fábrica: el Administrador conserva todo lo que ya tenía el antiguo «Supervisor / Admin»
  const DEF = {
    admin: { turnos: true, carpeta: true, verTodo: true, editTodo: true, usuarios: true, config: true, ...OPEN, a_anular: true, a_entregar: true },
    supervisor: { turnos: true, verTodo: true, editTodo: true, ...OPEN, a_entregar: true },
    capturista: { ...OPEN },
    validador: { ...OPEN },
  };
  /** Roles anteriores (ambos, secuenciador, verificador…) → Validador */
  const roleOf = (r) => (ROLE_N[r] ? r : 'validador');
  /** Matriz completa rol × permiso (true / false). Lo que no está guardado toma el valor de fábrica (V 14.9) */
  function norm(p) {
    p = p && typeof p === 'object' ? p : {};
    const o = {};
    ROLES.forEach(([r]) => {
      const src = p[r] && typeof p[r] === 'object' ? p[r] : {};
      o[r] = {};
      KEYS.forEach((k) => { o[r][k] = typeof src[k] === 'boolean' ? src[k] : DEF[r][k] === true; });
    });
    return o;
  }
  /** Lo que da el rol, sin ajustes personales */
  function roleCan(perms, role, key) {
    if (!role) return false;
    const m = norm(perms);
    return !!(m[roleOf(role)] && m[roleOf(role)][key]);
  }
  /* ---------- V 14.9: ajustes por usuario ----------
     Se guardan en la cuenta central (QORVEX/usuarios/cuentas/<USUARIO>.json → ajustes.motor / ajustes.mobile)
     solo con lo que difiere del rol: { m_inv: false, a_anular: true }. Los cambian el Admin master y los Administradores. */
  const PROGS = ['motor', 'mobile'];
  /* V 14.9: un permiso extra puede ser temporal → ajustes.vence.<programa>.<clave> = 'AAAA-MM-DD'
     (vale hasta que termina ese día). Al pasar la fecha se ignora y el usuario vuelve a lo de su rol. */
  const p2 = (n) => String(n).padStart(2, '0');
  const isoD = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const hoy = () => isoD(new Date());
  const manana = () => { const d = new Date(); d.setDate(d.getDate() + 1); return isoD(d); };
  const okDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  /** Fecha AAAA-MM-DD → 19-dic-2026 */
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const fDia = (s) => (okDate(s) ? `${s.slice(8, 10)}-${MES[+s.slice(5, 7) - 1]}-${s.slice(0, 4)}` : '');
  function ajNorm(a, today) {
    const t = today || hoy(), o = { vence: {} };
    const V = a && a.vence && typeof a.vence === 'object' ? a.vence : {};
    PROGS.forEach((p) => {
      o[p] = {}; o.vence[p] = {};
      const s = a && a[p] && typeof a[p] === 'object' ? a[p] : {}, v = V[p] && typeof V[p] === 'object' ? V[p] : {};
      KEYS.forEach((k) => {
        if (typeof s[k] !== 'boolean') return;
        if (s[k] === true && okDate(v[k])) { if (v[k] < t) return; o.vence[p][k] = v[k]; } // vencido: ya no cuenta
        o[p][k] = s[k];
      });
    });
    return o;
  }
  /** Valor final para un usuario: su ajuste si lo tiene; si no, lo del rol */
  const effective = (perms, role, aj, key) => (aj && typeof aj[key] === 'boolean' ? aj[key] : roleCan(perms, role, key));
  const ME = { aj: null, ven: {}, key: '', at: 0, sig: '' }; // ajustes del usuario con sesión en este programa
  function setUser(cuenta, prog) {
    const n = cuenta ? ajNorm(cuenta.ajustes) : null, aj = n ? n[prog] : null, ven = n ? n.vence[prog] : {};
    const sig = JSON.stringify([aj, ven]);
    ME.aj = aj; ME.ven = ven; ME.at = Date.now();
    if (sig !== ME.sig) { ME.sig = sig; try { window.dispatchEvent(new CustomEvent('qxperm-change')); } catch (e) {} }
    if (cuenta) avisoVence(cuenta.usuario || '', aj, ven);
  }
  /** Aviso al usuario: su permiso temporal vence mañana o hoy (una vez por día y por permiso) */
  function avisoVence(emp, aj, ven) {
    const t = hoy(), m = manana(), list = Object.keys(ven || {}).filter((k) => aj && aj[k] === true && (ven[k] === t || ven[k] === m));
    const nuevos = list.filter((k) => { try { return !localStorage.getItem(`qxperm-aviso|${emp}|${k}|${ven[k]}|${t}`); } catch (e) { return true; } });
    if (!nuevos.length || !document.body) return;
    nuevos.forEach((k) => { try { localStorage.setItem(`qxperm-aviso|${emp}|${k}|${ven[k]}|${t}`, '1'); } catch (e) {} });
    let box = document.getElementById('qxpVence');
    if (!box) { box = document.createElement('div'); box.id = 'qxpVence'; box.setAttribute('role', 'alert'); document.body.append(box); }
    box.innerHTML = `<button type="button" aria-label="Cerrar">✕</button><b>⏳ Permiso temporal por vencer</b>
      <ul>${list.map((k) => `<li><b>${NAME[k] || k}</b> · ${ven[k] === t ? 'vence <b>hoy</b> al terminar el día' : `vence <b>mañana</b> (${fDia(ven[k])})`}</li>`).join('')}</ul>
      <div>Si lo sigues necesitando, pídelo a un Administrador o al 👑 Admin master.</div>`;
    box.querySelector('button').onclick = () => box.remove();
  }
  /** Lee los ajustes del usuario con sesión: al cambiar de usuario y luego cada minuto (aplican sin volver a entrar) */
  function watch(getCtx) {
    let busy = false;
    setInterval(async () => {
      if (busy) return;
      let c = null; try { c = getCtx(); } catch (e) { c = null; }
      if (!c || !c.emp || !c.root || !window.QXAuth) { if (ME.key) { ME.key = ''; setUser(null); } return; }
      const k = `${c.prog}|${c.emp}`;
      if (k === ME.key && Date.now() - ME.at < 60000) return;
      busy = true;
      try { const acc = await window.QXAuth.getAccount(c.root, c.emp); ME.key = k; setUser(acc, c.prog); }
      catch (e) { ME.at = Date.now(); } finally { busy = false; }
    }, 3000);
  }
  /** ¿El usuario con sesión tiene el permiso? El Admin master siempre sí. Primero su ajuste personal, luego su rol */
  function can(perms, role, master, key) {
    if (master) return true;
    if (!role) return false;
    if (ME.aj && typeof ME.aj[key] === 'boolean') return ME.aj[key];
    return roleCan(perms, role, key);
  }
  /** Supervisores para la tableta: usuarios activos con rol Supervisor o Administrador */
  const isSupRole = (r) => r === 'supervisor' || r === 'admin';

  /** Tabla de permisos por rol. editable = solo el Admin master. cls = clase de la tabla de cada app */
  function table(perms, editable, cls) {
    const m = norm(perms), dis = editable ? '' : 'disabled';
    return `<div class="qxp-wrap"><table class="${cls || 't'} qxp-t"><thead><tr><th>Permiso</th>${ROLES.map(([, t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>
      ${GROUPS.map(([g, gt, L]) => `<tr class="qxp-g"><td colspan="${ROLES.length + 1}">${gt}</td></tr>` + L.map(([k, t, d]) => `<tr><td><b>${t}</b><div class="qxp-d">${d}</div></td>${ROLES.map(([r]) => `<td class="qxp-c"><input type="checkbox" data-qxp="${r}.${k}" ${m[r][k] ? 'checked' : ''} ${dis} aria-label="${t} · ${ROLE_N[r]}"></td>`).join('')}</tr>`).join('')).join('')}
    </tbody></table></div>`;
  }
  /** Lee la tabla (checkboxes data-qxp) y devuelve la matriz */
  function read(el, base) {
    const m = norm(base);
    el.querySelectorAll('[data-qxp]').forEach((i) => { const [r, k] = i.dataset.qxp.split('.'); if (m[r] && k in m[r]) m[r][k] = i.checked; });
    return m;
  }
  const NOTE = 'Solo el <b>👑 Admin master</b> otorga o quita permisos a cada rol. Un permiso no cambia el puesto: el usuario sigue siendo Capturista, Supervisor, etc. El Admin master siempre tiene todo. Para una sola persona usa la subpestaña «Permisos por usuario».';
  /** Aviso estándar cuando falta un permiso */
  const deny = (key) => `Sin permiso: ${NAME[key] || key}. Pídelo a un Administrador o al 👑 Admin master.`;

  const css = document.createElement('style');
  css.textContent = `.qxp-wrap{overflow:auto}.qxp-t td,.qxp-t th{vertical-align:middle}.qxp-t th:not(:first-child),.qxp-c{text-align:center;width:110px}
    .qxp-c input{width:20px;height:20px;cursor:pointer}.qxp-c input:disabled{cursor:not-allowed}.qxp-d{font-size:12px;opacity:.7;font-weight:400}
    .qxp-g td{font-weight:800;letter-spacing:.06em;text-transform:uppercase;font-size:12px;opacity:.85;padding-top:12px!important}
    .qx-lock{opacity:.45;filter:grayscale(.6);position:relative}.qx-lock::after{content:"🔒";position:absolute;top:4px;right:6px;font-size:13px;opacity:1;filter:none}
    .qxu-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px}.qxu-sep{width:1px;height:22px;background:currentColor;opacity:.25;margin:0 4px}.qxu-bar .btn.on{outline:2px solid currentColor;outline-offset:-2px;font-weight:800}
    .qxu-t th:not(:first-child):not(:nth-child(2)){text-align:center;font-size:11px;line-height:1.15;min-width:74px;white-space:normal}.qxu-ov{box-shadow:inset 0 0 0 2px #F59E0B;border-radius:6px}
    .qxu-key{display:inline-block;width:14px;height:14px;border-radius:4px;box-shadow:inset 0 0 0 2px #F59E0B;vertical-align:-2px}
    #qxpVence{position:fixed;right:16px;bottom:16px;z-index:99999;max-width:380px;background:#1f1503;color:#FDE68A;border:1px solid #F59E0B;border-radius:12px;padding:12px 34px 12px 14px;font:13px/1.4 system-ui,Segoe UI,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.45)}
    #qxpVence ul{margin:6px 0;padding-left:18px}#qxpVence button{position:absolute;top:6px;right:8px;background:none;border:0;color:inherit;font-size:16px;cursor:pointer}`;
  document.head.append(css);

  window.QXperm = { ROLES, ROLE_N, PERMS, MOTOR, MOBILE, ACC, GROUPS, KEYS, NAME, DEF, roleOf, norm, roleCan, ajNorm, effective, PROGS, hoy, manana, fDia, okDate, setUser, watch, can, deny, isSupRole, table, read, NOTE };
})();
