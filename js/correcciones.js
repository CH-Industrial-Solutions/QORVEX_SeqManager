/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   correcciones.js — Correcciones_Motor.txt (separado por tabulador)
   Los archivos de las tabletas (Validacion_TAB1_2026-11.txt, Secuencia_TAB2_…)
   SOLO los escribe QORVEX MOBILE. Cuando el Manager corrige una captura que
   vive en uno de ellos, NO toca ese archivo: agrega una fila en su propio
   archivo Correcciones_Motor.txt (archivo, ID, campo, valor anterior y
   nuevo). Al cargar, el Manager aplica esas correcciones en memoria encima
   de lo que capturaron las tabletas. Así nunca hay dos equipos escribiendo
   el mismo archivo y OneDrive/SharePoint no genera copias en conflicto.
   El archivo solo crece: nunca se borra ni se cambia una corrección.
   ===================================================================== */
(function (App) {
  const { normTxt, pad } = App;
  const NAME = 'Correcciones_Motor.txt';
  const HEAD = ['Fecha', 'Hora', 'Tipo', 'Archivo', 'ID', 'Fila', 'Job', 'Componente', 'Campo', 'Valor anterior', 'Valor nuevo', 'Equipo'];
  const FIELD = { contenedor: 'cont', job: 'job', componente: 'comp', turno: 'turno', placas: 'plates' };
  const TIPO = { val: 'Validación', seq: 'Secuencia' };
  const C = { file: null, rows: [], pending: [] }; // file: { handle, lastModified }

  const roleOf = (tipo) => (normTxt(tipo).startsWith('secu') ? 'seq' : 'val');
  const idCol = (L) => L.t.headers.map(normTxt).indexOf('id');
  const idOf = (L, row) => { const i = idCol(L); return i >= 0 && row.v[i] != null && row.v[i] !== '' ? row.v[i] : ''; };

  /** Lee Correcciones_Motor.txt de la carpeta (si existe) */
  async function load() {
    C.rows = []; C.file = null;
    const raw = await App.txt.readOpt(App.S.dir, NAME);
    if (!raw) return;
    const P = App.txt.parse(raw.text);
    C.rows = P.rows.map((r) => { const o = App.txt.objOf(P.head, r); return { fecha: o.fecha, hora: o.hora, tipo: o.tipo, file: o.archivo, id: o.id, fila: o.fila, job: o.job, comp: o.componente, campo: o.campo, antes: o.valoranterior, despues: o.valornuevo, equipo: o.equipo }; });
    C.file = { lastModified: raw.lastModified };
  }

  function setSheetCell(L, row, i, val) {
    if (!L || !L.wb || !L.sheet || !L.wb.Sheets[L.sheet] || row.r == null || i < 0) return;
    const ws = L.wb.Sheets[L.sheet];
    const c0 = (L.t && L.t.c0 != null) ? L.t.c0 : 0;
    const ref = XLSX.utils.encode_cell({ r: row.r, c: c0 + i });
    if (val === '' || val == null) { delete ws[ref]; }
    else { ws[ref] = { t: typeof val === 'number' ? 'n' : 's', v: val, w: String(val) }; }
  }

  /** Aplica en memoria las correcciones guardadas + las pendientes a las filas de tabletas y Manager */
  function applyTo(role) {
    const X = [...((App.S.X && App.S.X[role]) || []), ...(App.S.L && App.S.L[role] ? [App.S.L[role]] : [])];
    let ok = 0, miss = 0;
    [...C.rows, ...C.pending].filter((c) => roleOf(c.tipo) === role).forEach((c) => {
      const L = X.find((x) => x.name.toLowerCase() === String(c.file || '').toLowerCase());
      if (!L || !L.t) { miss++; return; }
      const ci = idCol(L);
      const row = c.id !== '' && c.id != null && ci >= 0 ? L.t.rows.find((r) => String(r.v[ci]) === String(c.id)) : L.t.rows.find((r) => r.r + 1 === Number(c.fila));
      if (!row) { miss++; return; }
      if (normTxt(c.campo) === 'eliminado') { row._deleted = true; ok++; return; }
      const k = FIELD[normTxt(c.campo)];
      const i = k && L.t.cols[k] != null && L.t.cols[k] >= 0 ? L.t.cols[k] : L.t.headers.map(normTxt).indexOf(normTxt(c.campo));
      if (i < 0) { miss++; return; }
      while (row.v.length <= i) row.v.push(null);
      const nv = c.despues === '' ? null : c.despues;
      row.v[i] = nv;
      setSheetCell(L, row, i, nv);
      ok++;
    });
    return { ok, miss };
  }

  function addField(role, L, row, k, campoLabel, v, info) {
    const i = k && L.t.cols[k] != null && L.t.cols[k] >= 0 ? L.t.cols[k] : L.t.headers.map(normTxt).indexOf(normTxt(campoLabel));
    if (i < 0) return;
    const d = new Date(), antes = row.v[i];
    while (row.v.length <= i) row.v.push(null);
    const nv = v === '' ? null : v;
    row.v[i] = nv;
    setSheetCell(L, row, i, nv);
    C.pending.push({
      fecha: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`, hora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
      tipo: TIPO[role], file: L.name, id: idOf(L, row), fila: row.r + 1, job: info.job || '', comp: info.comp || '', campo: campoLabel,
      antes: antes ?? '', despues: v ?? '', equipo: `QORVEX Manager${App.auth && App.auth.user() ? ' · ' + App.auth.user().name : ''}`,
    });
  }

  function add(role, L, row, k, v, info) {
    return addField(role, L, row, k, 'Contenedor', v, info);
  }

  function removeRow(role, L, row, info) {
    const d = new Date();
    row._deleted = true;
    C.pending.push({
      fecha: `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`, hora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
      tipo: TIPO[role], file: L.name, id: idOf(L, row), fila: row.r + 1, job: info.job || '', comp: info.comp || '', campo: 'ELIMINADO',
      antes: info.job || '', despues: 'ELIMINADO', equipo: `QORVEX Manager${App.auth && App.auth.user() ? ' · ' + App.auth.user().name : ''}`,
    });
  }
  const count = (role) => C.pending.filter((c) => !role || roleOf(c.tipo) === role).length;

  /** Agrega las correcciones pendientes al final de Correcciones_Motor.txt (lo crea si no existe) */
  async function save() {
    const res = { role: 'corr', name: NAME, ok: false, msg: '', backup: '' };
    if (!C.pending.length) return null;
    try {
      if (!(await App.fs.ensurePermission(App.S.dir))) throw new Error('No se autorizó la escritura en la carpeta.');
      const lines = C.pending.map((c) => App.txt.toLine([c.fecha, c.hora, c.tipo, c.file, c.id, c.fila, c.job, c.comp, c.campo, c.antes, c.despues, c.equipo]));
      await App.txt.append(App.S.dir, NAME, HEAD, lines);
      res.ok = true; res.msg = `${App.fmtN(C.pending.length)} corrección(es) agregadas al final · los archivos de las tabletas no se tocaron`;
      C.pending = [];
      await load();
    } catch (e) { res.msg = App.fs.explain(e); }
    return res;
  }

  const reset = () => { C.pending = []; };
  App.corr = { NAME, load, applyTo, add, addField, removeRow, count, save, reset, get rows() { return C.rows; } };
})(window.App);
