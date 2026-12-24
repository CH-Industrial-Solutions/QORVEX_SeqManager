/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   modulos.js — INICIO: panel general con indicadores.
   Si aún no hay datos, ofrece conectar la carpeta, cargar los archivos y
   ejecutar el cruce con un solo botón.
   ===================================================================== */
(function (App) {
  const { $, $$, esc, fmtN } = App;
  const CAPS = [['case', 'Job Management'], ['check', 'Data Validation'], ['cube', 'Material Availability'], ['trend', 'Production Sequencing'], ['pin', 'Operational Tracking'], ['bars', 'Automated Reporting']];
  const MOD_ICO = { planes: 'doc', val: 'check', dash: 'dash', seq: 'flow', inv: 'list', foleado: 'doc' };

  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const distinct = (role, k) => { const s = new Set(); App.srcs(role).forEach((L) => L.t.rows.forEach((r) => { const v = App.normKey(App.xl.val(L.t, r, k)); if (v) s.add(v); })); return s.size; };
  const nRows = (role) => App.srcs(role).reduce((a, L) => a + L.t.rows.length, 0);

  /* Gráficas SVG compactas para las 6 tarjetas */
  function sparkSVG(id, stroke, fill, pts) {
    return `<svg class="mod-spark" viewBox="0 0 110 42" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="sg-${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${fill}" stop-opacity="0.45"/>
          <stop offset="100%" stop-color="${fill}" stop-opacity="0.02"/>
        </linearGradient>
      </defs>
      <path d="M0,42 L${pts} L110,42 Z" fill="url(#sg-${id})"/>
      <polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;
  }
  function barsSVG() {
    return `<svg class="mod-bars" viewBox="0 0 72 40" aria-hidden="true">
      <defs>
        <linearGradient id="bg-dash" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#A78BFA"/>
          <stop offset="100%" stop-color="#6D28D9"/>
        </linearGradient>
      </defs>
      <rect x="2" y="24" width="10" height="16" rx="2.5" fill="url(#bg-dash)" opacity="0.72"/>
      <rect x="16" y="18" width="10" height="22" rx="2.5" fill="url(#bg-dash)" opacity="0.82"/>
      <rect x="30" y="12" width="10" height="28" rx="2.5" fill="url(#bg-dash)" opacity="0.9"/>
      <rect x="44" y="6" width="10" height="34" rx="2.5" fill="url(#bg-dash)"/>
      <rect x="58" y="2" width="10" height="38" rx="2.5" fill="url(#bg-dash)"/>
    </svg>`;
  }

  /* V 13.07.04: Fecha · Hora · Turno del encabezado (se actualiza cada minuto; turno según CONFIG) */
  function clockHTML(I) {
    const d = new Date(), pad = (n) => String(n).padStart(2, '0');
    let t = ''; try { const x = App.cfg.shiftAt(d.getTime()); t = x ? x.n : '—'; } catch (e) { t = '—'; }
    return `<span>${I.cal}Fecha: ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}</span><i></i><span>${I.clock}${pad(d.getHours())}:${pad(d.getMinutes())}</span><i></i><span>${I.cube}Turno: ${esc(t)}</span>`;
  }
  setInterval(() => { const c = document.getElementById('hxClock'); if (c) c.innerHTML = clockHTML(App.ui.ICO); }, 20000);

  function home(m) {
    const S = App.S, R = S.result, L = S.L, I = App.ui.ICO, light = App.ui.isLight();
    let sm = null; try { sm = App.dash.summary(); } catch (e) { sm = null; }
    const nJobs = R ? R.rows.length : L.planes ? L.planes.t.rows.length : 0;
    const full = R ? R.rows.filter((x) => x.onHand === 6).length : 0;
    const shortRows = R ? R.rows.filter((x) => Object.values(x.out).includes(App.motor.SHORT)).length : 0;
    const pendRows = R ? R.rows.filter((x) => Object.values(x.out).includes(App.motor.PEND)).length : 0;

    const dRecs = (App.dev && App.dev.recs) || [];
    const dJobs = new Set(dRecs.map((d) => App.normKey(d.job)).filter(Boolean)).size;
    const fRows = (App.foleado && App.foleado.rows) || [];
    const fJobs = new Set(fRows.map((r) => r.jobKey).filter(Boolean)).size;

    const NONE = '<span class="mv none">Sin datos</span>';
    const valBlock = (v, u) => `<div class="mval-col"><span class="mv">${v}</span><span class="mu">${u}</span></div>`;

    const mods = [
      {
        k: 'planes', c: 'DATA', t: 'Bases de información',
        body: L.planes ? valBlock(fmtN(nJobs), 'Total registros') : `<div class="mval-col">${NONE}<span class="mu">Planes</span></div>`,
        viz: sparkSVG('planes', '#38BDF8', '#1E88FF', '0,34 18,30 34,32 52,20 70,22 88,10 110,16'),
        s: R ? `<span class="okc">▲</span> Cruce ${App.fDT(R.stats.ran)}${S.planesDirty ? ' · <span class="bad">sin guardar</span>' : ''}` : L.planes ? 'Listo para ejecutar el cruce' : 'Carga los archivos para comenzar'
      },
      {
        k: 'val', c: 'VALIDATE', t: 'Validaciones',
        body: L.val ? valBlock(fmtN(nRows('val')), 'Registros validados') : `<div class="mval-col">${NONE}<span class="mu">Validación</span></div>`,
        viz: sparkSVG('val', '#34D399', '#19C37D', '0,35 20,28 38,31 58,18 76,20 94,8 110,14'),
        s: L.val ? `<span class="okc">▲</span> <b>${fmtN(distinct('val', 'job'))}</b> jobs · <b>${fmtN(distinct('val', 'cont'))}</b> cont.` : 'Excel de Validación'
      },
      {
        k: 'dash', c: 'DASHBOARD', t: 'Vistas y reportes',
        body: R ? valBlock(`${pct(full, nJobs)}%`, 'On hand 6/6') : `<div class="mval-col">${NONE}<span class="mu">Disponible</span></div>`,
        viz: barsSVG(),
        s: R ? `<span class="okc">▲</span> <b>${fmtN(full)}</b> completos · <span class="${shortRows ? 'bad' : 'okc'}">${fmtN(shortRows)} short</span>` : 'Se calcula con el cruce'
      },
      {
        k: 'seq', c: 'SEQUENCE', t: 'Secuencias activas',
        body: L.seq ? valBlock(fmtN(distinct('seq', 'job')), 'Jobs secuenciados') : `<div class="mval-col">${NONE}<span class="mu">Secuencia</span></div>`,
        viz: sparkSVG('seq', '#FBBF24', '#F59E0B', '0,34 18,26 36,30 56,16 74,22 92,10 110,17'),
        s: L.seq ? `<span class="okc">▲</span> <b>${fmtN(nRows('seq'))}</b> reg.${R ? ` · <span class="${pendRows ? 'bad' : 'okc'}">${fmtN(pendRows)} pend.</span>` : ''}` : 'Excel de Secuencia'
      },
      {
        k: 'inv', c: 'DEVOLUCIONES', t: 'Devoluciones registradas',
        body: dRecs.length ? valBlock(fmtN(dJobs), 'Total de devoluciones') : valBlock('0', 'Total de devoluciones'),
        viz: sparkSVG('inv', '#38BDF8', '#00D2FF', '0,36 22,34 44,28 66,30 88,16 110,20'),
        s: dRecs.length ? `<span class="okc">▲</span> <b>${fmtN(dRecs.length)}</b> piezas · ver por Kit` : '● Sin cambios recientes'
      },
      {
        k: 'foleado', c: 'FOLEADO', t: 'Material urgente a operación',
        body: fRows.length ? valBlock(fmtN(fJobs), 'jobs') : valBlock('0', 'jobs'),
        viz: `<span class="foleado-alert ${fRows.length ? 'on' : ''}" aria-hidden="true">!</span>`,
        s: fRows.length ? `<span class="okc">▲</span> <b>${fmtN(fRows.length)}</b> entregas foleadas` : 'Capturar cortos / urgente'
      }
    ];

    const cls = (p) => (p >= 100 ? '' : p >= 80 ? 'mid' : 'low');
    const cov = (lbl, got, goal) => { const p = pct(got, goal); return `<div class="cbar"><span>${lbl}</span><div class="tr"><i class="${cls(p)}" style="width:${Math.max(2, Math.min(100, p))}%"></i></div><span>${got.toFixed(2)} / ${goal} d</span></div>`; };

    // Fuentes de datos para gráfica de dona + lista
    const planesCnt = L.planes ? L.planes.t.rows.length : 0;
    const valCnt = L.val ? nRows('val') : 0;
    const seqCnt = L.seq ? nRows('seq') : 0;
    const devCnt = dRecs.length;
    const folCnt = fRows.length;
    const srcItems = [
      { k: 'planes', label: 'Materiales Generales', count: planesCnt, color: '#1E88FF', dot: 'c-blue', on: !!L.planes },
      { k: 'val', label: 'Validación', count: valCnt, color: '#19C37D', dot: 'c-green', on: !!L.val },
      { k: 'seq', label: 'Secuencia', count: seqCnt, color: '#8B5CF6', dot: 'c-purple', on: !!L.seq },
      { k: 'inv', label: 'Devoluciones', count: devCnt, color: '#F59E0B', dot: 'c-orange', on: devCnt > 0 },
      { k: 'foleado', label: 'Foleado', count: folCnt, color: '#22B8F0', dot: 'c-cyan', on: folCnt > 0 }
    ];
    const srcTotal = srcItems.reduce((a, x) => a + x.count, 0);
    const R_DONUT = 44;
    const CIRC = 2 * Math.PI * R_DONUT;
    let offset = 0;
    const donutSegs = srcTotal > 0
      ? srcItems.filter((x) => x.count > 0).map((x) => {
          const len = (x.count / srcTotal) * CIRC;
          const seg = `<circle cx="60" cy="60" r="${R_DONUT}" fill="none" stroke="${x.color}" stroke-width="15" stroke-dasharray="${len.toFixed(2)} ${(CIRC - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"/>`;
          offset += len;
          return seg;
        }).join('')
      : `<circle cx="60" cy="60" r="${R_DONUT}" fill="none" stroke="rgba(148,180,225,.2)" stroke-width="15"/>`;

    // Botón principal según el punto en que esté la sesión
    let cta, hint = '';
    if (!S.dir && S.savedDir) { cta = `<button class="btn primary big" id="hGo" data-saved="1">${I.play}Reconectar «${esc(S.savedDir.name)}» y cargar todo</button><button class="btn big" id="hPick">Elegir otra carpeta</button>`; hint = 'Un clic: conecta la carpeta, lee los Excel y ejecuta el cruce.'; }
    else if (!S.dir) { cta = `<button class="btn primary big" id="hPick">${I.play}Seleccionar carpeta de trabajo</button>`; hint = 'Elige la carpeta con Validación, Secuencia y Devoluciones. Planes se carga aparte (reconectar o seleccionar).'; }
    else if (!App.ready()) { cta = `<button class="btn primary big" id="hGo">${I.play}Cargar archivos y ejecutar cruce</button>`; hint = `Carpeta conectada: ${esc(S.dir.name)}`; }
    else if (!R) { cta = `<button class="btn primary big" id="hRun">${I.play}Ejecutar cruce</button>`; }
    else cta = '<button class="btn primary big" data-go="planes">' + I.play + 'Ver cruce</button><button class="btn big" data-go="dash">Ver dashboard</button>';

    m.innerHTML = `<div class="home">
      <section class="h-hero hx">
        <div class="h-photo" style="background-image:url(img/almacen-${light ? 'claro' : 'oscuro'}.jpg)"></div>
        <div class="hx-l">
          <span class="hx-hi">Bienvenido a</span>
          <span class="qx-cm cm-hx"><img class="hx-logo" src="img/logo-qorvex-${light ? 'claro' : 'oscuro'}.png" alt="QORVEX"></span>
          <span class="hx-tag">CONNECT · VALIDATE · SEQUENCE · OPTIMIZE</span>
        </div>
        <div class="hx-sep"></div>
        <div class="hx-r">
          <span class="hx-ttl">Manufacturing <b>Intelligence Engine</b></span>
          <span class="hx-sub">Control, trazabilidad y visibilidad<br>en toda tu operación.</span>
          <div class="hx-meta"><span class="hx-pill" id="hxClock">${clockHTML(I)}</span><div class="h-cta">${cta}</div></div>
          ${hint ? `<span class="h-hint">${I.bulb}${hint}</span>` : ''}
        </div>
      </section>
      <div class="mods">${mods.map((x) => `<button class="mod m-${x.k}${x.body.includes('none') ? ' off' : ''}" data-go="${x.k}">
        <span class="mhead">${I[MOD_ICO[x.k]]}<span><span class="mc">${x.c}</span><span class="mt">${x.t}</span></span></span>
        <div class="mbody">${x.body}<div class="mod-viz">${x.viz}</div></div>
        <span class="ms">${x.s}</span>
      </button>`).join('')}</div>
      <div class="h-row">
        <div class="h-panel hp-cov"><h3>${I.cube}Cobertura de material${sm ? ` · desde ${sm.date.split('-').reverse().join('/')}` : ''}</h3>
          ${sm ? `<div class="cbars">${cov('On hand', sm.cOn.days, sm.goalOn)}${cov('Secuenciado', sm.cSeq.days, sm.goalSeq)}</div>
            <h3 style="margin-top:14px">On hand por Cia · ${sm.goalOn} días</h3>
            <div class="cbars">${sm.perCia.map((r) => { const p = pct(r.ok, r.n); return `<div class="cbar"><span>${esc(r.c)}</span><div class="tr"><i class="${cls(p)}" style="width:${Math.max(2, p)}%"></i></div><span>${p}% · ${fmtN(r.ok)}/${fmtN(r.n)}</span></div>`; }).join('')}</div>`
            : `<div class="h-empty">${I.cube}<span>${R ? 'Ningún job tiene Start Date en Planes.' : 'Aparece aquí en cuanto se ejecuta el cruce.'}</span></div>`}
        </div>
        <div class="h-panel hp-src"><h3>${I.db}Fuentes de datos</h3>
          <div class="fuentes-grid">
            <div class="donut-wrap">
              <svg class="donut-svg" viewBox="0 0 120 120" aria-hidden="true">${donutSegs}</svg>
              <div class="donut-center"><b>${fmtN(srcTotal)}</b><small>Total</small></div>
            </div>
            <div class="flist">
              ${srcItems.map((x) => {
                const p = srcTotal ? ((x.count / srcTotal) * 100).toFixed(1) : '0.0';
                return `<div><span><i class="dot ${x.dot} ${x.on ? 'on' : ''}"></i>${x.label}</span><span class="f-vals"><b>${fmtN(x.count)}</b><small>${p}%</small></span></div>`;
              }).join('')}
              <div><span><i class="dot c-cyan ${S.dir ? 'on' : ''}"></i>Carpeta</span><span class="f-vals"><b>${S.dir ? esc(S.dir.name) : 'sin conectar'}</b></span></div>
            </div>
          </div>
        </div>
      </div>
      <div class="h-caps hx-caps">${CAPS.map(([i, c]) => `<span>${I[i]}${c}</span>`).join('')}</div></div>`;

    $$('[data-go]', m).forEach((b) => (b.onclick = () => App.ui.go(b.dataset.go)));
    if ($('#hGo')) $('#hGo').onclick = () => App.quickStart(!!$('#hGo').dataset.saved);
    if ($('#hPick')) $('#hPick').onclick = () => App.quickStart(false);
    if ($('#hRun')) $('#hRun').onclick = () => { App.execute(); App.ui.render(); };
  }

  App.mods = { home };
})(window.App);
