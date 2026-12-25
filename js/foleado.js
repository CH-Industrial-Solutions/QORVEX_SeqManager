/*! QORVEX · © 2026 CH Industrial Solutions · Material Foleado (Urgente a Operación) */
(function (App) {
  const { $, $$, esc, fmtN, toast, normKey, normComp, normTxt, pad } = App;
  const NAME = 'Material_Foleado.txt';
  const HEAD = ['Folio', 'Fecha', 'Hora', 'Job', 'Componente', 'Entrega', 'Recibe', 'Capturo'];
  const COMPS = ['Switch Gde', 'Switch Ch', 'Cluster', 'Llaves', 'BCM', 'Arnés'];
  const COMP_COLS = {
    KEY: { id: 'idKey', sec: 'secKey' },
    BCM: { id: 'idBcm', sec: 'secBcm' },
    CLUSTER: { id: 'idCluster', sec: 'secCluster' },
    SWGDE: { id: 'idSwGde', sec: 'secSwGde' },
    SWCH: { id: 'idSwCh', sec: 'secSwCh' },
    ARNES: { id: 'idArnes', sec: null },
  };
  const ST = { rows: [], lastModified: 0, q: '', fecha: '' };

  function todayIso() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }
  function isoToDisp(iso) {
    if (!iso || !iso.includes('-')) return iso || '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }
  function nextFolio() {
    let max = 0;
    ST.rows.forEach((r) => {
      const m = String(r.folio || '').match(/(\d+)$/);
      if (m) max = Math.max(max, Number(m[1]));
    });
    return `FOL-${String(max + 1).padStart(4, '0')}`;
  }

  async function load() {
    ST.rows = [];
    if (!App.S.dir) return;
    try {
      // V 14.5: Foleado\Foleado_<usuario>_aaaa-mm.txt (uno por usuario) + el Material_Foleado.txt anterior
      const QF = window.QXfiles, files = await QF.listKind(App.S.dir, 'Foleado');
      if (!files.length) return;
      const items = []; let lm = 0;
      for (const [, list] of QF.byOwner(files)) { const G = await QF.readGroup(list); lm = Math.max(lm, G.lastModified); G.items.forEach((it) => items.push(it)); }
      const map = new Map();
      items.forEach(({ head, row }) => {
        const o = App.txt.objOf(head, row);
        const folio = String(o.folio || '').trim();
        if (!folio) return;
        const key = `${folio}|${normKey(o.job)}|${normComp(o.componente)}`;
        if (normTxt(o.recibe) === 'eliminado') { map.delete(key); return; }
        map.set(key, {
          folio,
          fecha: o.fecha || '',
          hora: o.hora || '',
          job: String(o.job || '').trim().toUpperCase(),
          jobKey: normKey(o.job),
          comp: o.componente || '',
          compN: normComp(o.componente),
          entrega: o.entrega || '',
          recibe: o.recibe || '',
          capturo: o.capturo || '',
        });
      });
      ST.rows = [...map.values()];
      ST.lastModified = lm || Date.now();
    } catch (e) { console.warn('foleado.load', e); }
  }

  function index() {
    const m = new Map();
    ST.rows.forEach((r) => {
      if (!r.jobKey || !r.compN) return;
      m.set(`${r.jobKey}|${r.compN}`, r);
    });
    return m;
  }

  async function saveRows(newRows) {
    if (!App.S.dir) throw new Error('Conecta primero la carpeta de trabajo en Archivos');
    if (!(await App.fs.ensurePermission(App.S.dir))) throw new Error('No se autorizó escritura en la carpeta');
    const lines = newRows.map((r) => App.txt.toLine([r.folio, r.fecha, r.hora, r.job, r.comp, r.entrega, r.recibe, r.capturo]));
    const me = App.auth.user && App.auth.user();
    try { await window.QXfiles.appendKind(App.S.dir, 'Foleado', (me && me.emp) || 'MOTOR', HEAD, lines); } catch (e) { throw new Error(App.fs.explain(e)); }
    await load();
    if (App.S.L.planes && App.S.result) App.execute();
  }

  function printByDate(fechaDisp) {
    const rows = ST.rows.filter((r) => !fechaDisp || r.fecha === fechaDisp);
    if (!rows.length) return toast('No hay registros de material foleado para esa fecha', 'warn');
    const w = window.open('', '_blank', 'width=1100,height=760');
    if (!w) return toast('Permite las ventanas emergentes para imprimir', 'warn');
    w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8">
      <title>MATERIAL URGENTE A OPERACION</title>
      <style>
        @page { size: letter landscape; margin: 10mm; }
        body { font-family: Arial, sans-serif; color: #111; margin: 0; }
        .hdr { display:flex; justify-content:space-between; align-items:flex-end; border-bottom: 2px solid #0b1f3a; padding-bottom: 6px; margin-bottom: 10px; }
        h1 { font-size: 18px; margin: 0; letter-spacing: .04em; color: #0b1f3a; }
        .meta { font-size: 12px; font-weight: bold; }
        table { width: 100%; border-collapse: collapse; font-size: 12px; }
        th, td { border: 1px solid #333; padding: 6px 8px; text-align: left; }
        th { background: #0b1f3a; color: #fff; font-size: 11px; text-transform: uppercase; }
        td.sig { height: 34px; width: 170px; }
        .mono { font-family: Consolas, monospace; font-weight: bold; }
      </style></head><body>
      <div class="hdr">
        <div><h1>MATERIAL URGENTE A OPERACION</h1><div style="font-size:11px;color:#444">QORVEX · Registro de Material Foleado</div></div>
        <div class="meta">Fecha: ${esc(fechaDisp || 'Todas')} · Total: ${rows.length} registro(s)</div>
      </div>
      <table>
        <thead><tr><th>Folio</th><th>Job</th><th>Componentes</th><th>Persona entrega</th><th>Persona recibe</th><th>Firma entrega</th><th>Firma recibe</th></tr></thead>
        <tbody>
          ${rows.map((r) => `<tr>
            <td class="mono">${esc(r.folio)}</td>
            <td class="mono">${esc(r.job)}</td>
            <td>${esc(r.comp)}</td>
            <td>${esc(r.entrega)}</td>
            <td>${esc(r.recibe)}</td>
            <td class="sig"></td>
            <td class="sig"></td>
          </tr>`).join('')}
        </tbody>
      </table>
      <script>window.onload=function(){window.print();};</script>
      </body></html>`);
    w.document.close();
  }

  /* V 14.4: una hoja = un folio con varios jobs. Plantilla en blanco o hoja nueva (se guarda al imprimir) */
  const H = () => window.QXFolHoja;
  const DR = { items: [], folio: '', recibe: '', entrega: '' }; // hoja en captura
  const userName = () => (App.auth.user() && App.auth.user().name) || '';
  const nowHora = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const openWin = () => window.open('', '_blank', 'width=1100,height=800');

  function printBlank() {
    const w = openWin(); if (!w) return toast('Permite las ventanas emergentes para imprimir', 'warn');
    const folio = H().nextFolio(ST.rows);
    H().print({ folio, blank: true }, w);
    toast(`Plantilla con folio ${folio}. Al capturarla, escribe ese folio en el campo Folio.`, 'info', 7000);
  }
  function reprint(folio) {
    const rs = ST.rows.filter((r) => r.folio === folio); if (!rs.length) return;
    const w = openWin(); if (!w) return toast('Permite las ventanas emergentes para imprimir', 'warn');
    H().print({ folio, fecha: rs[0].fecha, hora: rs[0].hora, entrega: rs[0].entrega, recibe: rs[0].recibe, items: H().itemsOf(rs, folio), by: rs[0].capturo }, w);
  }

  function render(m) {
    const canEdit = !!(App.auth && App.auth.canEditor && App.auth.canEditor());
    if (!ST.fecha) ST.fecha = todayIso();
    if (!DR.entrega) DR.entrega = userName();
    const fDisp = isoToDisp(ST.fecha);
    const q = (ST.q || '').trim().toUpperCase();
    const view = ST.rows.filter((r) => {
      if (ST.fecha && r.fecha !== fDisp) return false;
      if (q && ![r.folio, r.job, r.comp, r.entrega, r.recibe].some((v) => String(v || '').toUpperCase().includes(q))) return false;
      return true;
    }).slice().reverse();
    const nf = H().nextFolio(ST.rows);

    m.innerHTML = `
      <div class="ptitle">
        <h1>FOLEADO <small>Material urgente a operación</small></h1>
        <span class="muted">Archivos: <b>Foleado\\Foleado_USUARIO_aaaa-mm.txt</b> · cubre cortos en DATA sin pasar por validación</span>
        <span class="sp"></span>
        <button class="btn" id="flBlank" title="Hoja en blanco con el siguiente folio (${esc(nf)}) para llenado manual">📄 Imprimir plantilla en blanco</button>
        <button class="btn" id="flPrint">🖨 Listado del día (${esc(fDisp || 'Todas')})</button>
      </div>
      ${canEdit ? `
      <div class="dpanel" style="margin-bottom:14px">
        <div class="dph"><h3>Nueva hoja de foleado</h3><span class="muted small">Un folio con varios jobs · se guarda al imprimir · para capturar una plantilla llenada a mano escribe su folio</span></div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;align-items:end;margin-bottom:10px">
          <label class="field"><span>Folio</span><input class="input mono" id="flFol" value="${esc(DR.folio)}" placeholder="${esc(nf)}" title="Vacío = siguiente folio (${esc(nf)})"></label>
          <label class="field"><span>Fecha</span><input class="input" type="date" id="flDate" value="${esc(ST.fecha)}"></label>
          <label class="field"><span>Persona entrega</span><input class="input" id="flEnt" value="${esc(DR.entrega)}"></label>
          <label class="field"><span>Persona recibe <small class="muted">(opcional: vacío = a mano)</small></span><input class="input" id="flRec" value="${esc(DR.recibe)}" placeholder="Se llena a mano si queda vacío"></label>
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center;padding:10px 0;border-top:1px solid var(--line,#334)">
          <label class="field" style="max-width:170px"><span>Job</span><input class="input mono" id="flJob" placeholder="Ej. 205205" style="text-transform:uppercase"></label>
          ${H().COMPS.map((c) => `<label class="chk"><input type="checkbox" name="flc" value="${c}"> ${c}</label>`).join('')}
          <button class="btn" id="flAddJob">＋ Agregar job a la hoja</button>
        </div>
        <table class="t mini"><thead><tr><th>#</th><th>Job</th><th>Componentes</th><th></th></tr></thead><tbody>
          ${DR.items.map((it, i) => `<tr><td>${i + 1}</td><td class="mono">${esc(it.job)}</td><td>${it.comps.map(esc).join(' · ')}</td><td><button class="btn sm" data-fldel="${i}" title="Quitar">✕</button></td></tr>`).join('') || '<tr><td colspan="4" class="muted">Agrega uno o varios jobs (Enter en el campo Job también agrega).</td></tr>'}
        </tbody></table>
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:10px">
          ${DR.items.length ? '<button class="btn" id="flClear">Vaciar hoja</button><button class="btn" id="flSave">Guardar sin imprimir</button>' : ''}
          <button class="btn primary" id="flSavePrint" ${DR.items.length ? '' : 'disabled'}>🖨 Guardar e imprimir para firmas</button>
        </div>
      </div>` : ''}
      <div class="filters">
        <input class="input grow" id="flQ" placeholder="Buscar folio, job, componente, entrega o recibe…" value="${esc(ST.q)}">
        <input class="input" type="date" id="flFDate" value="${esc(ST.fecha)}">
        <button class="btn sm" id="flAllDates">Ver todas las fechas</button>
      </div>
      <div class="tw"><table class="t">
        <thead><tr><th>Folio</th><th>Fecha</th><th>Hora</th><th>Job</th><th>Componente</th><th>Persona entrega</th><th>Persona recibe</th><th>Capturó</th><th></th></tr></thead>
        <tbody>${view.length ? view.map((r, i) => `<tr>
          <td class="mono">${esc(r.folio)}</td><td>${esc(r.fecha)}</td><td>${esc(r.hora)}</td>
          <td class="mono">${esc(r.job)}</td><td><b>${esc(r.comp)}</b></td>
          <td>${esc(r.entrega)}</td><td>${r.recibe ? esc(r.recibe) : '<span class="muted">a mano</span>'}</td><td class="muted">${esc(r.capturo)}</td>
          <td>${i === 0 || view[i - 1].folio !== r.folio ? `<button class="btn sm" data-flrep="${esc(r.folio)}" title="Reimprimir la hoja de ${esc(r.folio)}">🖨</button>` : ''}</td>
        </tr>`).join('') : '<tr><td colspan="9" class="empty">Sin registros de material foleado para el filtro actual.</td></tr>'}</tbody>
      </table></div>`;

    $('#flQ').oninput = (e) => { ST.q = e.target.value; render(m); };
    $('#flFDate').onchange = (e) => { ST.fecha = e.target.value; render(m); };
    $('#flAllDates').onclick = () => { ST.fecha = ''; render(m); };
    $('#flPrint').onclick = () => printByDate(ST.fecha ? isoToDisp(ST.fecha) : '');
    $('#flBlank').onclick = printBlank;
    $$('[data-flrep]', m).forEach((b) => (b.onclick = () => reprint(b.dataset.flrep)));
    if (!canEdit) return;

    const keep = () => { DR.folio = $('#flFol').value.trim(); DR.entrega = $('#flEnt').value.trim(); DR.recibe = $('#flRec').value.trim(); };
    ['#flFol', '#flEnt', '#flRec'].forEach((s) => ($(s).oninput = keep));
    $('#flDate').onchange = (e) => { ST.fecha = e.target.value || todayIso(); };
    const addJob = () => {
      const job = ($('#flJob').value || '').trim().toUpperCase();
      const comps = [...m.querySelectorAll('input[name="flc"]:checked')].map((x) => x.value);
      if (!job) return toast('Captura el número de Job', 'warn');
      if (!comps.length) return toast('Selecciona al menos un componente', 'warn');
      const it = DR.items.find((x) => normKey(x.job) === normKey(job));
      if (it) comps.forEach((c) => { if (!it.comps.includes(c)) it.comps.push(c); }); else DR.items.push({ job, comps });
      keep(); render(m); $('#flJob').focus();
    };
    $('#flAddJob').onclick = addJob;
    $('#flJob').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addJob(); } };
    $$('[data-fldel]', m).forEach((b) => (b.onclick = () => { keep(); DR.items.splice(+b.dataset.fldel, 1); render(m); }));
    if ($('#flClear')) $('#flClear').onclick = () => { DR.items = []; DR.folio = ''; DR.recibe = ''; render(m); };

    const commit = async (doPrint) => {
      keep();
      if (!DR.items.length) return toast('Agrega al menos un job a la hoja', 'warn');
      if (!DR.entrega) return toast('Captura la persona que entrega', 'warn');
      const w = doPrint ? openWin() : null; // se abre ya (al tocar) para que el navegador no la bloquee
      if (doPrint && !w) return toast('Permite las ventanas emergentes para imprimir', 'warn');
      try {
        await load(); // folios que otra PC o tableta acaba de guardar
        const folio = H().normFolio(DR.folio) || H().nextFolio(ST.rows);
        const used = ST.rows.filter((r) => r.folio === folio);
        if (used.length && !(await App.confirmBox('Folio ya usado', `<p>El folio <b>${esc(folio)}</b> ya tiene ${used.length} registro(s) (jobs ${[...new Set(used.map((r) => r.job))].map(esc).join(', ')}).</p><p>¿Agregar estos jobs al mismo folio?</p>`, 'Agregar al folio'))) { if (w) w.close(); return; }
        const fecha = isoToDisp($('#flDate').value || todayIso()), hora = nowHora(), capturo = userName() || 'Manager';
        const batch = DR.items.flatMap((it) => it.comps.map((comp) => ({ folio, fecha, hora, job: it.job, comp, entrega: DR.entrega, recibe: DR.recibe, capturo })));
        await saveRows(batch);
        if (w) H().print({ folio, fecha, hora, entrega: DR.entrega, recibe: DR.recibe, items: H().itemsOf(ST.rows, folio), by: capturo }, w);
        toast(`${folio} guardado · ${DR.items.length} job(s)`, 'ok');
        DR.items = []; DR.folio = ''; DR.recibe = '';
        render(m);
      } catch (e) { if (w) w.close(); toast(`No se pudo guardar: ${e.message}`, 'err', 6000); }
    };
    if ($('#flSave')) $('#flSave').onclick = () => commit(false);
    $('#flSavePrint').onclick = () => commit(true);
  }

  App.foleado = { NAME, COMP_COLS, load, index, render, get rows() { return ST.rows; } };
})(window.App);
