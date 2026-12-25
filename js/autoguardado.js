/* ===================== V 14.9.16 · Autoguardado + Ctrl + S =====================
   · «Sin guardar» solo cuando hay ediciones hechas en el Manager (celdas, capturas integradas,
     correcciones, duplicados, Pulls). El cruce solo NO cuenta.
   · El cruce se guarda solo: se compara fila por fila (huella) con Planes_Generales.txt;
     si cambió se escribe sin avisar, si no cambió no se toca el archivo.
   · Se guarda 10 s después del último cambio (cada cambio reinicia la cuenta), solo en modo Editor.
   · Ctrl + S: guarda al momento todo lo pendiente, sin ventanas.
   · Copia de seguridad: una por archivo, la primera vez que se guarda cada día.
   · Choque con otra PC: aparece la ventana de siempre; si se cancela, el autoguardado se pausa.
   · Si falla (Excel abierto, OneDrive sincronizando…): nota en rojo, se reintenta cada minuto.
   ============================================================================== */
(function (App) {
  'use strict';
  const { $, esc, toast } = App;
  const WAIT = 10000, RETRY = 60000, SHOW_OK = 4000;
  const A = { st: '', err: '', due: 0, sigE: '', res: null, running: false, again: false, paused: false, savedAt: 0, lastKey: 0, html: null };
  const S = () => App.S;
  const hhmm = (t) => { const d = new Date(t); return `${App.pad(d.getHours())}:${App.pad(d.getMinutes())}`; };
  const corrN = (k) => (App.corr && App.corr.count ? App.corr.count(k) : 0);

  /** Ediciones reales hechas en el Manager (lo que se muestra como «Sin guardar») */
  function pending() {
    const s = S(); if (!s) return false;
    return !!(s.planesEdit || s.pullsDirty || (s.dirty && (s.dirty.val || s.dirty.seq)) || corrN());
  }
  /** El cruce puede tener algo distinto al archivo de Planes (se revisa al guardar) */
  const cruceMaybe = () => { const s = S(); return !!(s.planesDirty && s.result && s.L.planes && s.L.planes.ptxt); };
  const sigE = () => { const s = S(); return [s.edits ? s.edits.length : 0, +!!s.planesEdit, +!!s.pullsDirty, +!!(s.dirty || {}).val, +!!(s.dirty || {}).seq, corrN()].join('|'); };

  /** ¿El cruce cambió alguna fila respecto a Planes_Generales.txt?
      La huella del TXT solo cubre las columnas del plan; aquí se comparan las 20 columnas
      tal como quedarían escritas contra como se leyeron del archivo. */
  let cache = { r: null, v: false };
  function cruceChanged() {
    const s = S(), P = s.L.planes;
    if (!P || !P.ptxt || !s.result) return false;
    if (cache.r === s.result && cache.P === P) return cache.v;
    let v = true;
    try {
      const wb = { ...P.wb, Sheets: { ...P.wb.Sheets, [P.sheet]: { ...P.wb.Sheets[P.sheet] } } };
      App.motor.applyToSheet(wb.Sheets[P.sheet], P.t, s.result);
      const t2 = App.xl.table(wb.Sheets[P.sheet], App.motor.SPEC.planes, App.motor.ANCHOR.planes, App.motor.PLANES_POS);
      const line = (t, row) => App.ptxt.rowOf(t, row).join('\t');
      v = t2.rows.length !== P.t.rows.length || t2.rows.some((row, i) => line(t2, row) !== line(P.t, P.t.rows[i]));
    } catch (e) { console.warn('Autoguardado: no se pudo comparar el cruce', e); }
    cache = { r: s.result, P, v };
    return v;
  }

  /** Archivos que hay que escribir ahora */
  function targets() {
    const s = S(), t = [];
    ['val', 'seq'].forEach((k) => { if (s.L[k] && ((s.dirty || {})[k] || corrN(k))) t.push(k); });
    if (s.L.pulls && s.pullsDirty) t.push('pulls');
    if (s.L.planes && s.result) {
      if (s.planesEdit) t.push('planes');
      else if (cruceMaybe()) { if (cruceChanged()) t.push('planes'); else s.planesDirty = false; }
    }
    return t;
  }

  /* ---------- Copia de seguridad: una por archivo y por día ---------- */
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${App.pad(d.getMonth() + 1)}-${App.pad(d.getDate())}`; };
  const bkKey = (name) => `qx_bk_dia:${(S().dir && S().dir.name) || ''}:${name}`;
  const needBk = (name) => { try { return localStorage.getItem(bkKey(name)) !== today(); } catch (e) { return true; } };
  const markBk = (name) => { try { localStorage.setItem(bkKey(name), today()); } catch (e) {} };

  /* ---------- No interrumpir: ventanas abiertas o alguien escribiendo ---------- */
  function blocked() {
    if (document.querySelector('.m-bg, .busy, #qxNov, .login-page, .lg-page')) return true;
    const a = document.activeElement;
    const typing = a && a !== document.body && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
    return !!(typing && Date.now() - A.lastKey < 8000);
  }

  /** Vuelve a pintar la vista conservando el desplazamiento y el campo con el cursor */
  const KEEP = ['home', 'planes', 'dash', 'val', 'seq', 'files'];
  function renderKeep() {
    const tab = App.ui.tab ? App.ui.tab() : 'planes';
    if (!KEEP.includes(tab)) return paint();
    const a = document.activeElement, id = a && a.id, sel = id && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null;
    const sc = ['#tw', '#main'].map((q) => { const e = $(q); return e ? [e.scrollTop, e.scrollLeft] : null; });
    App.ui.render();
    const back = () => ['#tw', '#main'].forEach((q, i) => { const e = $(q); if (e && sc[i]) { e.scrollTop = sc[i][0]; e.scrollLeft = sc[i][1]; } });
    back(); requestAnimationFrame(back);
    if (id) { const e = document.getElementById(id); if (e) { e.focus({ preventScroll: true }); if (sel) try { e.setSelectionRange(sel[0], sel[1]); } catch (x) {} } }
    paint();
  }

  /* ---------- Guardar ---------- */
  async function run(manual) {
    const s = S();
    if (!s || !s.dir) return;
    if (A.running) { if (manual) A.again = true; return; }
    if (!App.lock.canEdit()) { A.due = 0; if (manual) App.lock.need(); return; }
    if (!manual && blocked()) { A.due = Date.now() + 5000; return; }
    A.due = 0;
    let t;
    try { t = targets(); } catch (e) { t = []; console.warn(e); }
    if (!t.length) {
      if (manual) toast(A.st === 'err' ? 'No hay nada pendiente de guardar' : 'Sin cambios por guardar', 'info', 2500);
      if (A.st === 'err') A.st = '';
      A.sigE = sigE(); A.res = s.result; paint(); return;
    }
    const wasErr = A.st === 'err';
    A.running = true; A.st = 'saving'; paint();
    let res = [];
    try { res = await App.save(t, needBk, { quiet: true }) || []; }
    catch (e) { res = [{ name: 'Guardado', ok: false, msg: App.fs && App.fs.explain ? App.fs.explain(e) : (e.message || String(e)) }]; }
    finally { A.running = false; }
    res.forEach((r) => { if (r.ok && r.backup) markBk(r.name); });
    const bad = res.filter((r) => !r.ok);
    const s2 = S();
    A.sigE = sigE(); A.res = s2.result;
    if (bad.length) {
      A.st = 'err';
      A.err = bad.map((r) => `${r.name}: ${r.msg}`).join(' · ');
      A.paused = bad.some((r) => r.clash);
      A.due = A.paused ? 0 : Date.now() + RETRY;
    } else {
      A.st = 'ok'; A.savedAt = Date.now(); A.paused = false; A.err = '';
      setTimeout(paint, SHOW_OK + 50);
    }
    if (res.some((r) => r.written || r.ok)) renderKeep(); else paint();
    if (bad.length) { if (manual || !wasErr) toast(`No se pudo guardar · ${A.err}`, 'err', 9000); }
    else if (manual) toast(`Guardado ${hhmm(A.savedAt)}`, 'ok', 2500);
    const took = res.reduce((n, r) => n + (r.took || 0), 0);
    if (took) toast(`Se tomaron ${App.fmtN(took)} fila(s) del Planes que otra PC cambió`, 'info', 6000);
    if (A.again) { A.again = false; run(true); }
  }

  /* ---------- Nota junto al título ---------- */
  function html() {
    const s = S(); if (!s || !s.dir) return '';
    if (A.st === 'saving') return '<span class="pill info as-p">Guardando…</span>';
    if (A.st === 'err') return `<button type="button" class="pill bad as-p as-retry" title="${esc(A.err)}${A.paused ? ' · Autoguardado en pausa: presiona para reintentar' : ' · Se reintenta cada minuto (o Ctrl + S)'}">No se pudo guardar · reintentar</button>`;
    if (pending()) {
      const n = (s.edits || []).length, ed = App.lock.canEdit();
      return `<span class="pill warn as-p" title="${ed ? 'Se guarda solo 10 s después del último cambio · Ctrl + S para guardar ya' : 'Modo Consulta: entra como Editor para guardar'}">${n ? `${App.fmtN(n)} edición(es) sin guardar` : 'Sin guardar'}</span>`;
    }
    if (A.st === 'ok' && Date.now() - A.savedAt < SHOW_OK) return `<span class="pill ok as-p">Guardado ${hhmm(A.savedAt)}</span>`;
    return '';
  }
  function paint() {
    const el = document.getElementById('asNote'); if (!el) return;
    const h = html();
    if (el._h === h) return;
    el._h = h; el.innerHTML = h;
    const r = el.querySelector('.as-retry'); if (r) r.onclick = () => run(true);
  }

  /* ---------- Reloj: detecta cambios y dispara el guardado ---------- */
  function tick() {
    const s = S(); if (!s || !s.dir) return;
    const e = sigE(), cr = s.result !== A.res;
    if (e !== A.sigE || cr) {
      if (e !== A.sigE) A.paused = false;            // una edición nueva quita la pausa por choque
      A.sigE = e; A.res = s.result;
      if (!A.paused && (pending() || cruceMaybe())) A.due = Date.now() + WAIT;
    }
    if (A.due && Date.now() >= A.due && !A.paused) run(false);
    paint();
  }
  setInterval(tick, 1000);

  /* ---------- Ctrl + S ---------- */
  document.addEventListener('keydown', (e) => {
    A.lastKey = Date.now();
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || (e.key || '').toLowerCase() !== 's') return;
    e.preventDefault();                                // nunca «Guardar página como…» del navegador
    if (document.querySelector('.m-bg, .busy')) return; // hay una ventana del programa abierta
    if (!S() || !S().dir) return;
    A.paused = false;
    run(true);
  }, true);

  App.autosave = { pending, html, paint, saveNow: () => run(true), _t: { cruceChanged, targets } };
})(window.App);
