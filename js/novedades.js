/* QORVEX · Aviso de nueva versión («Novedades»)
 * Mismo archivo en QORVEX Manager y QORVEX MOBILE.
 * Se muestra una vez por usuario y por equipo, después de iniciar sesión,
 * cuando no hay otra ventana (modal) abierta.
 * Para una versión nueva: cambia VERSION y las listas de NOV. */
(function () {
  'use strict';
  const VERS = { motor: '14.9', mobile: '14.9' }; // versión de cada programa
  const ver = () => VERS[appId()] || VERS.motor;
  const FRASE = 'Esta actualización agrega el respaldo diario de todo QORVEX.';
  const NOV = {
    motor: [
      ['🔤', 'IDs sin I, O ni Q', 'En las etiquetas, después de la inicial del componente ya no se usan la I, la O ni la Q para que no se confundan con 1 y 0 al leer (AAH9999 → AAJ0001). Las etiquetas ya impresas siguen funcionando.'],
      ['🚪', 'Cerrar sesión más claro', 'Al salir vuelves directo al inicio de sesión. Si tienes algo sin guardar (archivos, Configuración o Permisos por usuario; Planes solo cuenta si lo editaste, no por el cruce automático) te pregunta: Guardar y cerrar sesión, Salir sin guardar o Cancelar. Por inactividad, si hay pendientes, solo pasa a modo Consulta sin cerrar tu sesión.'],
      ['🗂', 'Configuración por carpetas', 'CONFIG abre 7 carpetas: Usuarios y permisos, Turnos y calendario, Etiquetas e impresión, Reportes, Apariencia, Seguridad y sesiones, y Carpeta y respaldos. Un solo «Guardar configuración» en la banda.'],
      ['👥', 'Permisos por usuario', 'Usuarios y permisos › Permisos por usuario: eliges a la persona y en su ficha le das o quitas módulos, funciones de Mobile, configuración y acciones sin cambiar su rol. Puedes sumarle los permisos de otro rol, copiar los de otro usuario y poner fecha «hasta» a un permiso extra. Lo cambian el Admin master y los Administradores.'],
      ['🏷', 'Etiquetas con la letra de la operación', 'El ID empieza con V (Validación), S (Secuencia) o R (Devolución): VAAA0006. El número sigue la serie de antes y las etiquetas viejas se siguen aceptando.'],
      ['🖨', 'Nuevo diseño de etiqueta', 'Más limpio y legible: la Q, la operación y la línea arriba (o el engrane CH), el ID grande y angosto, y abajo el componente, el consecutivo, la fecha y el código de barras.'],
      ['📐', 'Márgenes de impresión', 'Configuración → Etiquetas (solo Admin master): margen de cada lado en mm para la etiqueta 6 × 4 y la hoja de secuencia, con impresión de prueba. Aplica a todas las computadoras.'],
      ['🗄', 'Respaldo diario de todo QORVEX', 'El primer programa que se abre en el día guarda un .zip con todo: usuarios, configuración, capturas, Excel y Surtido. Se conservan 60 días.'],
      ['📁', 'Carpeta de respaldos', 'Configuración → Respaldos (solo Admin master): elige una carpeta fuera de QORVEX, respalda al momento o restaura un respaldo.'],
      ['🧹', 'Empezar de cero', 'El Admin master puede purgar la operación; antes se guarda un respaldo. Usuarios, configuración, catálogos y Excel se conservan.'],
      ['👁', 'Ver contraseña', 'Todos los campos de contraseña tienen un botón con un ojo.'],
    ],
    mobile: [
      ['🔤', 'IDs sin I, O ni Q', 'Las etiquetas nuevas ya no usan I, O ni Q después de la inicial del componente, para leerlas sin confundirlas con 1 y 0. Las anteriores se siguen escaneando igual.'],
      ['🔒', 'Permisos por usuario', 'El Administrador puede darte o quitarte funciones (Validación, Mover, Etiquetas, Registros…) y acciones (eliminar, Excel, cancelar entregas) sin cambiar tu rol. Lo que no tengas se ve con candado; los cambios aplican en menos de un minuto. Si un permiso es temporal, un día antes te sale un aviso.'],
      ['🏷', 'Etiquetas por operación', 'Si escaneas una etiqueta de otra operación (por ejemplo una S en Validación), suena la alerta y no deja seguir. Las etiquetas viejas se aceptan como siempre.'],
      ['▦', 'BCM y Llaves: escanea la caja o la PC', 'Sin elegir modo: si escaneas el código de la PC, Mobile saca el JOB solo (BCM: letra + lote + job · Llaves: fecha + job + lote). Un código que no se reconoce se rechaza.'],
      ['🗄', 'Respaldo diario de todo QORVEX', 'Si Mobile es el primero en abrirse en el día, guarda el respaldo de todo el ecosistema.'],
      ['📁', 'Carpeta corregida', 'Las capturas se guardan siempre en Manager Sequence; lo que quedó en la raíz se acomodó solo.'],
      ['🧹', 'Después de una purga o restauración', 'Al abrir, la tableta descarta sus capturas pendientes y copias locales para no subir datos viejos.'],
      ['👁', 'Ver contraseña', 'Todos los campos de contraseña tienen un botón con un ojo.'],
    ],
  };

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isMotor = () => !!(window.App && window.App.auth && typeof window.App.auth.user === 'function');
  const appId = () => (isMotor() ? 'motor' : 'mobile');
  function who() {
    try {
      if (isMotor()) return window.App.auth.user();
      return typeof ME !== 'undefined' ? ME : null; // eslint-disable-line no-undef
    } catch (e) { return null; }
  }
  const key = (u) => `qx_nov_${appId()}_${String(u.emp || '').toUpperCase()}`;
  const seen = (u) => { try { return localStorage.getItem(key(u)) === ver(); } catch (e) { return true; } };
  const mark = (u) => { try { localStorage.setItem(key(u), ver()); } catch (e) {} };

  /** ¿La app ya está en su pantalla principal y libre? */
  function ready() {
    if (document.hidden) return false;
    if (document.querySelector('#qxNov, #qxOneWin, .m-bg, .modal-bg, .busy, .login-page, .lg-page')) return false;
    return isMotor() ? !!document.querySelector('header.top') : !!document.querySelector('#meChip');
  }

  function show(u) {
    mark(u);
    const items = NOV[appId()] || [];
    const name = appId() === 'motor' ? 'QORVEX' : 'QORVEX MOBILE';
    const bg = document.createElement('div');
    bg.id = 'qxNov';
    bg.innerHTML = `<div class="qn-card" role="dialog" aria-modal="true" aria-labelledby="qnT">
      <div class="qn-spark" aria-hidden="true">✨</div>
      <h2 id="qnT">${esc(name)} se actualizó a la <span>V ${esc(ver())}</span></h2>
      <p class="qn-hi">Hola <b>${esc(String(u.name || '').split(' ')[0] || u.emp)}</b>. ${esc(FRASE)}</p>
      <ul class="qn-list">${items.map(([ic, t, d]) => `<li><span class="qn-ic" aria-hidden="true">${ic}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span></li>`).join('')}</ul>
      <div class="qn-f"><button type="button" class="qn-ok" id="qnOk">Entendido</button></div>
    </div>`;
    document.body.append(bg);
    const close = () => { bg.classList.add('out'); document.removeEventListener('keydown', onKey); setTimeout(() => bg.remove(), 180); };
    const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); close(); } };
    document.addEventListener('keydown', onKey);
    bg.querySelector('#qnOk').onclick = close;
    bg.onclick = (e) => { if (e.target === bg) close(); };
    setTimeout(() => { const b = bg.querySelector('#qnOk'); if (b) b.focus(); }, 50);
  }

  function tick() {
    const u = who();
    if (!u || !u.emp || seen(u) || !ready()) return;
    show(u);
  }

  const css = document.createElement('style');
  css.textContent = `
    #qxNov{position:fixed;inset:0;z-index:9000;display:grid;place-items:center;padding:18px;background:rgba(2,10,28,.62);backdrop-filter:blur(3px);animation:qnIn .2s ease-out}
    #qxNov.out{opacity:0;transition:opacity .18s}
    #qxNov .qn-card{width:min(520px,100%);max-height:calc(100vh - 36px);overflow:auto;background:#0E1A33;color:#E8EEF9;border:1px solid rgba(120,160,255,.28);border-radius:20px;box-shadow:0 24px 70px rgba(0,0,0,.5);padding:24px 26px 18px;text-align:left;font-family:inherit}
    #qxNov .qn-spark{font-size:34px;line-height:1;margin-bottom:6px}
    #qxNov h2{margin:0 0 8px;font-size:21px;line-height:1.25;font-weight:800;color:#fff}
    #qxNov h2 span{color:#5EA8FF;white-space:nowrap}
    #qxNov .qn-hi{margin:0 0 14px;font-size:14.5px;line-height:1.45;color:#C9D6EE}
    #qxNov .qn-list{list-style:none;margin:0 0 16px;padding:0;display:flex;flex-direction:column;gap:8px}
    #qxNov .qn-list li{display:flex;gap:12px;align-items:flex-start;padding:9px 12px;border-radius:12px;background:rgba(94,168,255,.08);border:1px solid rgba(94,168,255,.14)}
    #qxNov .qn-ic{flex:0 0 30px;height:30px;border-radius:9px;display:grid;place-items:center;background:rgba(94,168,255,.18);color:#8FC3FF;font-size:16px}
    #qxNov .qn-list b{display:block;font-size:14px;color:#fff}
    #qxNov .qn-list small{display:block;font-size:12.5px;line-height:1.4;color:#A9B8D4;margin-top:2px}
    #qxNov .qn-f{display:flex;justify-content:flex-end}
    #qxNov .qn-ok{appearance:none;border:0;border-radius:12px;padding:11px 26px;font:inherit;font-size:15px;font-weight:800;cursor:pointer;color:#fff;background:linear-gradient(135deg,#1F6FEB,#3B8CFF);box-shadow:0 6px 18px rgba(31,111,235,.35)}
    #qxNov .qn-ok:hover{filter:brightness(1.08)}
    #qxNov .qn-ok:focus-visible{outline:3px solid #9CC8FF;outline-offset:2px}
    html[data-theme="light"] #qxNov{background:rgba(11,42,91,.35)}
    html[data-theme="light"] #qxNov .qn-card{background:#fff;color:#0B2A5B;border-color:#D5E0F2;box-shadow:0 24px 70px rgba(11,42,91,.28)}
    html[data-theme="light"] #qxNov h2{color:#0B2A5B}
    html[data-theme="light"] #qxNov h2 span{color:#1F6FEB}
    html[data-theme="light"] #qxNov .qn-hi{color:#34496E}
    html[data-theme="light"] #qxNov .qn-list li{background:#F3F7FE;border-color:#E0E9F8}
    html[data-theme="light"] #qxNov .qn-ic{background:#E1ECFF;color:#1F6FEB}
    html[data-theme="light"] #qxNov .qn-list b{color:#0B2A5B}
    html[data-theme="light"] #qxNov .qn-list small{color:#506487}
    @keyframes qnIn{from{opacity:0}to{opacity:1}}
    @media (prefers-reduced-motion:reduce){#qxNov{animation:none}}`;
  document.head.append(css);

  setInterval(tick, 1500);
  window.QXnov = { get VERSION() { return ver(); }, NOV, show: () => { const u = who(); if (u) show(u); }, reset: () => { const u = who(); if (u) try { localStorage.removeItem(key(u)); } catch (e) {} } };
})();
