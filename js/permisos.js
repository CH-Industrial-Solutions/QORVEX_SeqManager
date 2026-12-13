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
  const KEYS = PERMS.map((p) => p[0]);
  // Valores de fábrica: el Administrador conserva todo lo que ya tenía el antiguo «Supervisor / Admin»
  const DEF = {
    admin: { turnos: true, carpeta: true, verTodo: true, editTodo: true, usuarios: true, config: true },
    supervisor: { turnos: true, verTodo: true, editTodo: true },
    capturista: {},
    validador: {},
  };
  /** Roles anteriores (ambos, secuenciador, verificador…) → Validador */
  const roleOf = (r) => (ROLE_N[r] ? r : 'validador');
  /** Matriz completa rol × permiso (true / false) */
  function norm(p) {
    p = p && typeof p === 'object' ? p : {};
    const o = {};
    ROLES.forEach(([r]) => {
      const src = p[r] && typeof p[r] === 'object' ? p[r] : DEF[r];
      o[r] = {};
      KEYS.forEach((k) => { o[r][k] = src[k] === true; });
    });
    return o;
  }
  /** ¿Ese rol tiene el permiso? El Admin master siempre sí */
  function can(perms, role, master, key) {
    if (master) return true;
    if (!role) return false;
    const m = norm(perms);
    return !!(m[roleOf(role)] && m[roleOf(role)][key]);
  }
  /** Supervisores para la tableta: usuarios activos con rol Supervisor o Administrador */
  const isSupRole = (r) => r === 'supervisor' || r === 'admin';

  /** Tabla de permisos. editable = solo el Admin master. cls = clase de la tabla de cada app */
  function table(perms, editable, cls) {
    const m = norm(perms), dis = editable ? '' : 'disabled';
    return `<div class="qxp-wrap"><table class="${cls || 't'} qxp-t"><thead><tr><th>Permiso</th>${ROLES.map(([, t]) => `<th>${t}</th>`).join('')}</tr></thead><tbody>
      ${PERMS.map(([k, t, d]) => `<tr><td><b>${t}</b><div class="qxp-d">${d}</div></td>${ROLES.map(([r]) => `<td class="qxp-c"><input type="checkbox" data-qxp="${r}.${k}" ${m[r][k] ? 'checked' : ''} ${dis} aria-label="${t} · ${ROLE_N[r]}"></td>`).join('')}</tr>`).join('')}
    </tbody></table></div>`;
  }
  /** Lee la tabla (checkboxes data-qxp) y devuelve la matriz */
  function read(el, base) {
    const m = norm(base);
    el.querySelectorAll('[data-qxp]').forEach((i) => { const [r, k] = i.dataset.qxp.split('.'); if (m[r] && k in m[r]) m[r][k] = i.checked; });
    return m;
  }
  const NOTE = 'Solo el <b>👑 Admin master</b> otorga o quita permisos. Un permiso no cambia el puesto: el usuario sigue siendo Capturista, Supervisor, etc. El Admin master siempre tiene todo.';

  const css = document.createElement('style');
  css.textContent = `.qxp-wrap{overflow:auto}.qxp-t td,.qxp-t th{vertical-align:middle}.qxp-t th:not(:first-child),.qxp-c{text-align:center;width:110px}
    .qxp-c input{width:20px;height:20px;cursor:pointer}.qxp-c input:disabled{cursor:not-allowed}.qxp-d{font-size:12px;opacity:.7;font-weight:400}`;
  document.head.append(css);

  window.QXperm = { ROLES, ROLE_N, PERMS, KEYS, DEF, roleOf, norm, can, isSupRole, table, read, NOTE };
})();
