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

  /* V 14.9.11: capturas por día (columna Fecha) para las gráficas de VALIDATE y SEQUENCE */
  const EPOCH = Date.UTC(1899, 11, 30), DAY = 864e5;
  function serialOf(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return Number.isFinite(v) ? Math.floor(v) : null;
    const s = String(v).trim(); let m, y, mo, d;
    if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/))) { d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += 2000; }
    else if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) { y = +m[1]; mo = +m[2]; d = +m[3]; }
    else return null;
    if (mo > 12 && d <= 12) [d, mo] = [mo, d];
    if (!(mo >= 1 && mo <= 12 && d >= 1 && d <= 31)) return null;
    return Math.round((Date.UTC(y, mo - 1, d) - EPOCH) / DAY);
  }
  const todaySerial = () => { const t = new Date(); return Math.round((Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()) - EPOCH) / DAY); };
  const dayLbl = (sr) => { const d = new Date(EPOCH + sr * DAY); return `${['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][d.getUTCDay()]} ${App.pad(d.getUTCDate())}/${App.pad(d.getUTCMonth() + 1)}`; };
  /** Últimos n días: registros, jobs y contenedores distintos por día. Si no hay capturas recientes, termina en el último día con capturas */
  function perDay(role, n = 7) {
    const map = new Map();
    App.srcs(role).forEach((L) => {
      let fi = (L.t.headers || []).map(App.normTxt).indexOf('fecha');
      if (fi < 0) fi = -(L.t.c0 || 0); // columna A (Fecha) de las capturas
      if (fi < 0) return;
      L.t.rows.forEach((r) => {
        const sr = serialOf(r.v[fi]); if (sr == null) return;
        let o = map.get(sr); if (!o) map.set(sr, (o = { n: 0, jobs: new Set(), conts: new Set() }));
        o.n++;
        const j = App.normKey(App.xl.val(L.t, r, 'job')); if (j) o.jobs.add(j);
        const c = App.normKey(App.xl.val(L.t, r, 'cont')); if (c) o.conts.add(c);
      });
    });
    if (!map.size) return null;
    let end = todaySerial();
    const days = [...map.keys()];
    if (!days.some((d) => d <= end && d > end - n)) end = days.reduce((a, d) => Math.max(a, d), -Infinity);
    const out = [];
    for (let d = end - n + 1; d <= end; d++) { const o = map.get(d); out.push({ d, n: o ? o.n : 0, jobs: o ? o.jobs.size : 0, conts: o ? o.conts.size : 0 }); }
    return out;
  }

  /* Gráficas de las tarjetas (SVG, sin librerías) */
  const MC_W = 200, MC_H = 60;
  const dotAt = (x, y, cls) => `<path class="${cls}" d="M${x} ${y}h0"/>`;
  function valChart(D) {
    if (!D) return '<div class="mc-empty">Sin fecha en las capturas</div>';
    const n = D.length, bw = MC_W / n, top = 8, base = MC_H - 3;
    const mx = (f) => Math.max(1, ...D.map(f));
    const mN = mx((o) => o.n), mJ = mx((o) => o.jobs), mC = mx((o) => o.conts);
    const y = (v, m) => +(base - (v / m) * (base - top)).toFixed(1);
    const cx = (i) => +(i * bw + bw / 2).toFixed(1);
    const bars = D.map((o, i) => { const yy = y(o.n, mN); return `<rect class="b" x="${(i * bw + bw * 0.24).toFixed(1)}" y="${yy}" width="${(bw * 0.52).toFixed(1)}" height="${Math.max(1, base - yy).toFixed(1)}" rx="1.5"/>`; }).join('');
    const line = (f, m, cls) => `<polyline class="${cls}" points="${D.map((o, i) => `${cx(i)},${y(f(o), m)}`).join(' ')}"/>` + D.map((o, i) => dotAt(cx(i), y(f(o), m), cls + 'd')).join('');
    const tips = D.map((o, i) => `<rect class="tip" x="${(i * bw).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${MC_H}"><title>${dayLbl(o.d)}: ${fmtN(o.n)} registros · ${fmtN(o.jobs)} jobs · ${fmtN(o.conts)} cont.</title></rect>`).join('');
    return `<svg class="mc-svg" viewBox="0 0 ${MC_W} ${MC_H}" preserveAspectRatio="none" aria-label="Validaciones de los últimos ${n} días">${bars}${line((o) => o.conts, mC, 'l2')}${line((o) => o.jobs, mJ, 'l1')}${tips}</svg>`;
  }
  function gauge(p) {
    const a = 'M10 50 A40 40 0 0 1 90 50';
    return `<svg class="mc-gauge" viewBox="0 0 100 58" aria-label="On hand 6/6: ${p}%"><defs><linearGradient id="gg-dash" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8B5CF6"/><stop offset="1" stop-color="#22D3EE"/></linearGradient></defs>
      <path class="gt" d="${a}" pathLength="100"/>${p > 0 ? `<path class="gv" d="${a}" pathLength="100" stroke-dasharray="${Math.min(100, p)} 100"/>` : ''}
      <text class="gp" x="50" y="44">${p}%</text><text class="gs" x="50" y="56">6/6</text></svg>`;
  }
  function seqChart(D, done, pend) {
    const tot = done + pend, pd = tot ? (done / tot) * 100 : 0, pp = tot ? (pend / tot) * 100 : 0;
    let spark = '';
    if (D) {
      const n = D.length, mN = Math.max(1, ...D.map((o) => o.n)), H = 30, x = (i) => +((i / (n - 1)) * MC_W).toFixed(1), y = (v) => +(H - 3 - (v / mN) * (H - 8)).toFixed(1);
      const pts = D.map((o, i) => `${x(i)},${y(o.n)}`).join(' ');
      const bw = MC_W / n, tips = D.map((o, i) => `<rect class="tip" x="${Math.max(0, x(i) - bw / 2).toFixed(1)}" y="0" width="${bw.toFixed(1)}" height="${H}"><title>${dayLbl(o.d)}: ${fmtN(o.n)} registros · ${fmtN(o.jobs)} jobs</title></rect>`).join('');
      spark = `<svg class="mc-spark" viewBox="0 0 ${MC_W} ${H}" preserveAspectRatio="none" aria-label="Secuencia de los últimos ${n} días"><path class="a" d="M0,${H} L${pts} L${MC_W},${H} Z"/><polyline class="l1" points="${pts}"/>${tips}</svg>`;
    }
    return `<div class="mprog" title="${fmtN(done)} jobs secuenciados · ${fmtN(pend)} pendientes"><i style="width:${pd.toFixed(1)}%"></i><em style="width:${pp.toFixed(1)}%"></em></div>${spark || '<div class="mc-empty">Sin fecha en las capturas</div>'}`;
  }

  /* Línea decorativa de las tarjetas DATA y DEVOLUCIONES */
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

    const seqJobs = L.seq ? distinct('seq', 'job') : 0;
    const mods = [
      {
        k: 'planes', c: 'DATA', t: 'Bases de información',
        body: L.planes ? valBlock(fmtN(nJobs), 'Total registros') : `<div class="mval-col">${NONE}<span class="mu">Planes</span></div>`,
        chart: sparkSVG('planes', '#38BDF8', '#1E88FF', '0,34 18,30 34,32 52,20 70,22 88,10 110,16'),
        s: R ? `<span class="okc">▲</span> Cruce ${App.fDT(R.stats.ran)}${S.planesEdit ? ' · <span class="bad">sin guardar</span>' : ''}` : L.planes ? 'Listo para ejecutar el cruce' : 'Carga los archivos para comenzar'
      },
      {
        k: 'val', c: 'VALIDATE', t: 'Validaciones',
        body: L.val ? valBlock(fmtN(nRows('val')), 'Registros validados') : `<div class="mval-col">${NONE}<span class="mu">Validación</span></div>`,
        chart: L.val ? valChart(perDay('val')) : '',
        s: L.val ? `<span class="okc">▲</span> <b>${fmtN(distinct('val', 'job'))}</b> jobs · <b>${fmtN(distinct('val', 'cont'))}</b> cont.` : 'Excel de Validación'
      },
      {
        k: 'dash', c: 'DASHBOARD', t: 'Vistas y reportes',
        body: R ? valBlock(`${pct(full, nJobs)}%`, 'On hand 6/6') : `<div class="mval-col">${NONE}<span class="mu">Disponible</span></div>`,
        chart: R ? gauge(pct(full, nJobs)) : '',
        s: R ? `<span class="okc">▲</span> <b>${fmtN(full)}</b> completos · <span class="${shortRows ? 'bad' : 'okc'}">${fmtN(shortRows)} short</span>` : 'Se calcula con el cruce'
      },
      {
        k: 'seq', c: 'SEQUENCE', t: 'Secuencias activas',
        body: L.seq ? valBlock(fmtN(seqJobs), 'Jobs secuenciados') : `<div class="mval-col">${NONE}<span class="mu">Secuencia</span></div>`,
        chart: L.seq ? seqChart(perDay('seq'), seqJobs, R ? pendRows : 0) : '',
        s: L.seq ? `<b>${fmtN(nRows('seq'))}</b> reg.${R ? ` / <span class="${pendRows ? 'bad' : 'okc'}">${fmtN(pendRows)} pend.</span>` : ''}` : 'Excel de Secuencia'
      },
      {
        k: 'inv', c: 'DEVOLUCIONES', t: 'Devoluciones registradas',
        body: dRecs.length ? valBlock(fmtN(dJobs), 'Total de devoluciones') : valBlock('0', 'Total de devoluciones'),
        chart: sparkSVG('inv', '#38BDF8', '#00D2FF', '0,36 22,34 44,28 66,30 88,16 110,20'),
        s: dRecs.length ? `<span class="okc">▲</span> <b>${fmtN(dRecs.length)}</b> piezas · ver por Kit` : '● Sin cambios recientes'
      },
      {
        k: 'foleado', c: 'FOLEADO', t: 'Material urgente a operación',
        body: fRows.length ? valBlock(fmtN(fJobs), 'jobs') : valBlock('0', 'jobs'),
        chart: `<span class="foleado-alert ${fRows.length ? 'on' : ''}" aria-hidden="true">!</span>`,
        s: fRows.length ? `<span class="okc">▲</span> <b>${fmtN(fRows.length)}</b> entregas foleadas` : 'Capturar cortos / urgente'
      }
    ];

    const cls = (p) => (p >= 100 ? '' : p >= 80 ? 'mid' : 'low');
    const dd = (n) => `${n} día${n === 1 ? '' : 's'}`;
    // V 14.9.11: Cobertura de material (On hand / Secuenciado + por Cia)
    const covRow = (ico, lbl, got, goal, tone) => { const p = pct(got, goal); return `<div class="cv-row cv-${tone}"><span class="cv-ic">${ico}</span><span class="cv-l">${lbl}</span><div class="tr"><i class="${cls(p)}" style="width:${Math.max(2, Math.min(100, p))}%"></i></div><span class="cv-v"><b>${got.toFixed(2)}</b> / ${goal} d</span></div>`; };
    const ciaRows = (list) => list.length ? list.map((r) => { const p = pct(r.ok, r.n); return `<div class="cv-cia"><span class="cv-c">${esc(r.c)}</span><div class="tr"><i class="${cls(p)}" style="width:${Math.max(2, p)}%"></i></div><span class="cv-v"><b>${p}%</b> - ${fmtN(r.ok)}/${fmtN(r.n)}</span></div>`; }).join('') : '<div class="cv-none">Sin jobs en la ventana</div>';

    // Fuentes de datos: dona + tarjetas alrededor
    const planesCnt = L.planes ? L.planes.t.rows.length : 0;
    const valCnt = L.val ? nRows('val') : 0;
    const seqCnt = L.seq ? nRows('seq') : 0;
    const devCnt = dRecs.length;
    const folCnt = fRows.length;
    const FOL_ICO = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/></svg>';
    const srcItems = [
      { k: 'planes', label: 'Materiales Generales', count: planesCnt, color: '#1E88FF', ico: I.cube, side: 'l' },
      { k: 'val', label: 'Validación', count: valCnt, color: '#19C37D', ico: I.check, side: 'r' },
      { k: 'seq', label: 'Secuencia', count: seqCnt, color: '#8B5CF6', ico: I.flow, side: 'l' },
      { k: 'inv', label: 'Devoluciones', count: devCnt, color: '#F59E0B', ico: I.dev, side: 'r' },
      { k: 'foleado', label: 'Foleado', count: folCnt, color: '#22B8F0', ico: FOL_ICO, side: 'l' }
    ];
    const srcTotal = srcItems.reduce((a, x) => a + x.count, 0);
    const R_DONUT = 44;
    const CIRC = 2 * Math.PI * R_DONUT;
    let offset = 0;
    const live = srcItems.filter((x) => x.count > 0), GAP = live.length > 1 ? 1.6 : 0;
    const donutSegs = srcTotal > 0
      ? live.map((x) => {
          const len = (x.count / srcTotal) * CIRC, vis = Math.max(0.6, len - GAP);
          const seg = `<circle cx="60" cy="60" r="${R_DONUT}" fill="none" stroke="${x.color}" stroke-width="15" stroke-dasharray="${vis.toFixed(2)} ${(CIRC - vis).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}"><title>${x.label}: ${fmtN(x.count)}</title></circle>`;
          offset += len;
          return seg;
        }).join('')
      : `<circle cx="60" cy="60" r="${R_DONUT}" fill="none" stroke="rgba(148,180,225,.2)" stroke-width="15"/>`;
    const srcCard = (x) => { const p = srcTotal ? ((x.count / srcTotal) * 100).toFixed(1) : '0.0'; return `<button type="button" class="fx-card fx-${x.side}" style="--fc:${x.color}" data-go="${x.k}" title="Abrir ${x.label}"><span class="fx-ic">${x.ico}</span><span class="fx-tx"><span class="fx-lb">${x.label}</span><span class="fx-nv"><b>${fmtN(x.count)}</b><i></i><em>${p}%</em></span></span></button>`; };
    const online = !!S.dir, upd = R ? App.fDT(R.stats.ran) : '—';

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
        <div class="mbody">${x.body}</div>
        <span class="ms">${x.s}</span>
        <div class="mchart mc-${x.k}">${x.chart}</div>
      </button>`).join('')}</div>
      <div class="h-row">
        <div class="h-panel hp-cov"><h3>${I.cube}Cobertura de material${sm ? `<small class="cv-since">desde ${sm.date.split('-').reverse().join('/')}</small>` : ''}</h3>
          ${sm ? `<div class="cv-top">${covRow(I.cube, 'On Hand', sm.cOn.days, sm.goalOn, 'on')}${covRow(I.cal, 'Secuenciado', sm.cSeq.days, sm.goalSeq, 'seq')}</div>
            <div class="cv-boxes">
              <div class="cv-box"><div class="cv-bh">${I.cube}On Hand por CIA (${dd(sm.goalOn)})</div><div class="cv-bb">${ciaRows(sm.perCia)}</div></div>
              <div class="cv-box"><div class="cv-bh">${I.cal}Secuencia por CIA (${dd(sm.goalSeq)})</div><div class="cv-bb">${ciaRows(sm.perCiaSeq || [])}</div></div>
            </div>`
            : `<div class="h-empty">${I.cube}<span>${R ? 'Ningún job tiene Start Date en Planes.' : 'Aparece aquí en cuanto se ejecuta el cruce.'}</span></div>`}
        </div>
        <div class="h-panel hp-src fx">
          <div class="fx-head"><h3>${I.db}Fuentes de datos</h3>
            <div class="fx-status"><span class="fx-on ${online ? 'ok' : 'off'}" title="${online ? `Carpeta: ${esc(S.dir.name)}` : 'Conecta la carpeta de trabajo'}"><i></i>${online ? 'Sistema en línea' : 'Sin carpeta'}</span><span class="fx-sep"></span><span class="fx-upd" title="Último cruce">${I.clock}Actualizado: ${upd}</span></div>
          </div>
          <div class="fx-body">
            <div class="fx-col fx-cl">${srcItems.filter((x) => x.side === 'l').map(srcCard).join('')}</div>
            <div class="fx-donut">
              <svg class="donut-svg" viewBox="0 0 120 120" aria-hidden="true">${donutSegs}</svg>
              <div class="donut-center">${I.db}<b>${fmtN(srcTotal)}</b><small>TOTAL</small></div>
            </div>
            <div class="fx-col fx-cr">${srcItems.filter((x) => x.side === 'r').map(srcCard).join('')}</div>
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
