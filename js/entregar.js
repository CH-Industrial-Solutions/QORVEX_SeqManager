/*! QORVEX · © 2026 CH Industrial Solutions · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   entregar.js — V 14.6 · DATA › «Entregar contenedores» (opción 2)
   La opción 1 sigue igual: Entregas.xlsx (lo llena el formulario).
   Aquí un supervisor o administrador escanea o escribe varias etiquetas;
   cada una se valida (activa = con jobs vigentes y sin entregar) y al
   guardar queda en Delivery\EntregaCont_<usuario>_<aaaa-mm>.txt.
   ===================================================================== */
(function (App) {
  'use strict';
  const { $, $$, esc, toast } = App;
  const K = (v) => String(v ?? '').trim().toUpperCase();

  /** V 14.9: permiso «Entregar contenedores» (de fábrica Supervisor y Administrador; se ajusta por rol o por usuario) */
  function can() {
    if (!(App.auth && App.auth.user())) return false;
    return App.auth.can("a_entregar");
  }

  /** Contenido actual de cada contenedor: Validación y Secuencia (con los cambios de contenedor) + Devoluciones */
  function contents() {
    const items = [], moves = new Map();
    ((App.mov && App.mov.recs) || []).forEach((m) => { const k = `${m.job}|${m.comp}|${m.src}`; if (!moves.has(k)) moves.set(k, []); moves.get(k).push(m); });
    const cur = (src, compN, job, cont) => { let c = K(cont); (moves.get(`${job}|${compN}|${src}`) || []).forEach((m) => { if (m.from === c) c = m.to; }); return c; };
    ['val', 'seq'].forEach((src) => ((App.cap && App.cap.recs[src]) || []).forEach((r) => {
      const compN = App.normComp(r.comp), job = App.normKey(r.job); if (!job) return;
      items.push({ cont: cur(src, compN, job, r.cont), comp: App.COMP_N[compN] || r.comp, job });
    }));
    ((App.dev && App.dev.recs) || []).forEach((r) => items.push({ cont: r.cont, comp: App.COMP_N[r.compN] || r.comp, job: r.job }));
    return window.QXentc.index(items);
  }

  async function open() {
    if (!window.QXentc) return toast('Falta el módulo de entregas (entcont.js)', 'err');
    if (!can()) return toast(window.QXperm.deny('a_entregar'), 'warn', 5000);
    const dir = App.S && App.S.dir; if (!dir) return toast('Conecta primero la carpeta Data Base', 'warn');
    await App.busy('Leyendo entregas…', async () => { try { await App.ent.load(true); } catch (e) { /* sigue */ } });
    const idx = contents(), list = [];
    const me = App.auth.user();
    let el = null;
    const draw = () => {
      const tb = $('#ecList', el), n = $('#ecN', el), go = $('[data-i="1"]', el.closest('.m'));
      tb.innerHTML = list.length ? list.map((r, i) => `<tr><td class="mono"><b>${esc(r.cont)}</b></td><td>${esc(r.detail)}</td><td style="text-align:right">${r.jobs}</td><td><button class="btn sm" data-rm="${i}" title="Quitar de la lista">×</button></td></tr>`).join('')
        : '<tr><td colspan="4" class="muted" style="text-align:center;padding:14px">Escanea o escribe la primera etiqueta</td></tr>';
      n.textContent = `${list.length} contenedor(es) · ${list.reduce((a, r) => a + r.jobs, 0)} job(s)`;
      if (go) go.disabled = !list.length;
      $$('[data-rm]', tb).forEach((b) => (b.onclick = () => { list.splice(+b.dataset.rm, 1); draw(); $('#ecIn', el).focus(); }));
    };
    /* V 14.6: últimas entregas hechas en QORVEX, con «Cancelar» (motivo obligatorio) */
    let HIST = [];
    const drawHist = () => {
      const box = el && $('#ecHist', el); if (!box) return;
      HIST = window.QXentc.list.slice(-15).reverse();
      const st = (x) => (x.canc ? `<span class="ec-st cx">Cancelada · ${esc(x.canc.fecha)} ${esc(String(x.canc.hora).slice(0, 5))} · ${esc(x.canc.name || x.canc.emp)}</span><div class="ec-why">${esc(x.canc.com)}</div>`
        : window.QXentc.get(x.cont) === x ? '<span class="ec-st ok">Entregada</span>' : '<span class="ec-st">Se volvió a entregar</span>');
      box.innerHTML = HIST.length ? `<div class="ec-h">Últimas entregas en QORVEX <span class="muted small">· las de ${esc(App.ent.NAME)} se corrigen en el Excel</span></div>
        <div class="tw" style="max-height:30vh"><table class="t"><thead><tr><th>Fecha</th><th>Contenedor</th><th>Jobs</th><th>Quién</th><th>Origen</th><th>Estado</th><th></th></tr></thead><tbody>
        ${HIST.map((x, i) => `<tr><td>${esc(x.fecha)} ${esc(String(x.hora).slice(0, 5))}</td><td class="mono"><b>${esc(x.cont)}</b></td><td>${x.jobs}</td><td>${esc(x.name || x.emp)}</td><td>${esc(x.src)}${x.com ? ` · ${esc(x.com)}` : ''}</td><td>${st(x)}</td>
          <td>${window.QXentc.canCancel(x, me.emp, true).ok ? `<button class="btn sm danger" data-cx="${i}">Cancelar</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '';
      $$('[data-cx]', box).forEach((b) => (b.onclick = () => cancelAsk(HIST[+b.dataset.cx])));
    };
    const cancelAsk = async (d) => {
      let why = '';
      const ok = await App.modal({ title: `Cancelar entrega · ${esc(d.cont)}`,
        body: `<p style="margin-top:0">Entregada el <b>${esc(d.fecha)} ${esc(String(d.hora).slice(0, 5))}</b> por <b>${esc(d.name || d.emp)}</b> (${esc(d.src)}) · ${esc(d.comps)} · ${d.jobs} job(s).</p>
          <p class="note">Al cancelarla, el contenedor vuelve a estar <b>activo</b> (sin entregar) en QORVEX y en Mobile. Queda registrado quién, cuándo y por qué.</p>
          <label class="small" for="cxWhy">Motivo de la cancelación (obligatorio)</label><input class="input" id="cxWhy" maxlength="120" style="width:100%;margin-top:4px" placeholder="Ej. se escaneó por error, no salió a línea"><div class="ec-msg err" id="cxMsg"></div>`,
        onOpen: (m) => setTimeout(() => $('#cxWhy', m).focus(), 30),
        buttons: [{ t: 'Volver', v: false }, { t: 'Cancelar entrega', cls: 'danger', fn: (m) => { why = $('#cxWhy', m).value.trim(); if (!why) { $('#cxMsg', m).textContent = 'Escribe el motivo'; $('#cxWhy', m).focus(); return false; } return true; } }] });
      if (ok !== true) return;
      try {
        if (!(await App.fs.ensurePermission(dir))) throw new Error('No se autorizó la escritura en la carpeta');
        const sh = App.cfg.shiftAt ? App.cfg.shiftAt(Date.now()) : null;
        const f = await window.QXentc.cancel(dir, me.emp, d, { turno: sh ? sh.n : '', emp: me.emp, name: me.name, sup: '', dev: window.QXfiles.device().label, src: 'Manager', motivo: why });
        toast(`Entrega de ${d.cont} cancelada · ${f}`, 'ok', 6000);
        try { await App.ent.load(true); } catch (e) { /* sigue */ }
        if (typeof App.ent.onChange === 'function') App.ent.onChange();
      } catch (e) { toast(`No se canceló: ${e.message || e}`, 'err', 8000); }
      drawHist();
    };
    const add = () => {
      const inp = $('#ecIn', el), msg = $('#ecMsg', el), v = K(inp.value);
      if (!v) return;
      let r;
      if (list.some((x) => x.cont === v)) r = { err: `${v} ya está en esta lista` };
      else r = window.QXentc.check(v, idx, App.ent.getXl);
      if (r.err) { msg.textContent = r.err; msg.className = 'ec-msg err'; inp.select(); return; }
      list.push(r); msg.textContent = `✓ ${r.cont} · ${r.detail}`; msg.className = 'ec-msg ok'; inp.value = ''; inp.focus(); draw();
    };
    await App.modal({
      title: '⇥ Entregar contenedores', wide: true,
      body: `<p class="note" style="margin:0 0 10px">Opción 2 de entrega. La opción 1 sigue igual: <b>${esc(App.ent.NAME)}</b> (formulario). Solo se aceptan etiquetas <b>activas</b>: con jobs capturados de cualquier componente y sin entregar.</p>
        <div class="ec-row"><input class="input grow" id="ecIn" placeholder="Escanea o escribe la etiqueta y presiona Enter" autocomplete="off" spellcheck="false"><button class="btn" id="ecAdd">Agregar</button></div>
        <div class="ec-msg" id="ecMsg"></div>
        <div class="tw" style="max-height:44vh;margin-top:8px"><table class="t"><thead><tr><th>Contenedor</th><th>Componentes</th><th style="text-align:right">Jobs</th><th></th></tr></thead><tbody id="ecList"></tbody></table></div>
        <div class="ec-row" style="margin-top:10px"><input class="input grow" id="ecCom" maxlength="120" placeholder="Comentario (opcional): línea, quién recibe…"><span class="muted small" id="ecN"></span></div>
        <div id="ecHist" style="margin-top:14px"></div>`,
      onOpen: (m) => {
        el = m; draw(); drawHist();
        const inp = $('#ecIn', m);
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); add(); } });
        $('#ecAdd', m).onclick = add;
        setTimeout(() => inp.focus(), 30);
      },
      buttons: [{ t: 'Cerrar', v: false }, { t: 'Guardar entrega', cls: 'primary', fn: async () => {
        if (!list.length) return false;
        if (!(await App.fs.ensurePermission(dir))) { toast('No se autorizó la escritura en la carpeta', 'err'); return false; }
        // vuelve a revisar justo antes de guardar (otro equipo pudo entregar alguno)
        try { await App.ent.load(true); } catch (e) { /* sigue */ }
        const late = list.filter((r) => window.QXentc.check(r.cont, idx, App.ent.getXl).err);
        if (late.length) { toast(`Ya se entregaron en otro equipo: ${late.map((r) => r.cont).join(', ')}. Se quitaron de la lista.`, 'warn', 8000); late.forEach((r) => list.splice(list.indexOf(r), 1)); draw(); return false; }
        const sh = App.cfg.shiftAt ? App.cfg.shiftAt(Date.now()) : null;
        const f = await window.QXentc.save(dir, me.emp, list, { turno: sh ? sh.n : '', emp: me.emp, name: me.name, sup: '', dev: window.QXfiles.device().label, src: 'Manager', com: $('#ecCom', el).value.trim() });
        toast(`Entrega registrada: ${list.length} contenedor(es) · ${f}`, 'ok', 6000);
        try { await App.ent.load(true); } catch (e) { /* sigue */ }
        if (typeof App.ent.onChange === 'function') App.ent.onChange();
        return true;
      } }],
    });
  }

  const css = document.createElement('style');
  css.textContent = `.ec-row{display:flex;gap:10px;align-items:center}.ec-row .grow{flex:1}
  .ec-msg{min-height:20px;margin-top:6px;font-size:13.5px;font-weight:600}.ec-msg.err{color:#E5484D}.ec-msg.ok{color:#2FBF71}
  html[data-theme="light"] .ec-msg.err{color:#B42318}html[data-theme="light"] .ec-msg.ok{color:#146C43}
  .ec-h{font-weight:700;margin:0 0 6px}.ec-st{display:inline-block;padding:2px 9px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap;background:rgba(255,255,255,.08);color:#C9D6EA}
  .ec-st.ok{background:rgba(47,191,113,.16);color:#5BE09A}.ec-st.cx{background:rgba(229,72,77,.18);color:#FF9A9E}.ec-why{font-size:12px;margin-top:3px;opacity:.85}
  html[data-theme="light"] .ec-st{background:#EEF3FA;color:#475569}html[data-theme="light"] .ec-st.ok{background:#E3F5EC;color:#146C43}html[data-theme="light"] .ec-st.cx{background:#FDECEC;color:#B42318}`;
  document.head.append(css);
  App.entc = { can, open, contents };
})(window.App);
