/*! QORVEX · © 2026 CH Industrial Solutions · Ing. Carlos Alberto Hernández Hernández · Todos los derechos reservados. Software propietario: prohibida su copia, modificación o distribución sin autorización por escrito. Ver LEGAL.md y LICENSE.txt. */
/* =====================================================================
   capturas.js — Validación y Secuencia desde los TXT de la carpeta
   - V 14.5: cada USUARIO escribe sus propios archivos, uno por mes, en la
     carpeta de su tipo (ver qxfiles.js):
       Validation\Validacion_25164_2026-12.txt, Sequence\Secuencia_25164_2026-12.txt
       Validation\Validacion_MOTOR_2026-12.txt  (lo que el Manager integra)
     Los de versiones anteriores (TAB1, TAB2… en la raíz) se siguen leyendo.
   - Cada línea trae ID y Movimiento (Alta / Edición / Baja). Al leer se
     toma el ÚLTIMO movimiento de cada ID: una Edición reemplaza al Alta y
     una Baja lo quita. Así los archivos solo crecen y nada se reescribe.
   - Por equipo se arma una tabla en memoria (misma forma que un Excel),
     para que el cruce, las vistas y las exportaciones funcionen igual.
   ===================================================================== */
(function (App) {
  const { normTxt } = App;
  const PRE = { val: 'Validacion', seq: 'Secuencia' };
  const TIPO = { val: 'Validación', seq: 'Secuencia' };
  const MOTOR = 'MOTOR';
  const C = { recs: { val: [], seq: [] }, files: { val: [], seq: [] } };

  const H = App.txt.HEAD, HN = H.map(normTxt);
  const num = (s) => (/^\d+$/.test(String(s).trim()) ? Number(s) : s);

  /** Fecha dd/mm/aaaa + hora → marca de tiempo local */
  function tsOf(f, h) {
    const m = String(f || '').match(/(\d{1,4})[/.-](\d{1,2})[/.-](\d{1,4})/);
    if (!m) return null;
    let [a, b, c] = m.slice(1).map(Number);
    const d = a > 31 ? new Date(a, b - 1, c) : new Date(c < 100 ? 2000 + c : c, b - 1, a);
    const t = String(h || '').match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
    if (t) d.setHours(+t[1], +t[2], +(t[3] || 0), 0);
    return d.getTime();
  }

  /** Lee todos los TXT de un tipo (V 14.5: carpeta Validation / Sequence, raíz anterior y copias en conflicto) y arma una tabla por usuario o equipo */
  async function loadRole(role) {
    const S = App.S, dir = S.dir, QF = window.QXfiles;
    const byDev = QF.byOwner(await QF.listKind(dir, PRE[role]));
    if (!byDev.has(MOTOR)) byDev.set(MOTOR, []);
    const Ls = [], recs = [], files = [];
    const FC = App.cap._fc = App.cap._fc || new Map();
    for (const [dev, list] of byDev) {
      const fold = new Map(), seen = new Set(); let lm = 0, size = 0, lines = 0;
      for (const f of list) {
        const ck = `${f.inRoot ? '' : QF.FOLDER[PRE[role]] + '/'}${f.name}`;
        let meta = null;
        try { const gf = await f.handle.getFile(); meta = { lm: gf.lastModified, sz: gf.size }; } catch (e) { if (QF.isNF(e)) continue; throw e; }
        let ent = FC.get(ck);
        if (!ent || ent.lm !== meta.lm || ent.sz !== meta.sz) {
          const raw = await App.txt.readText(f.handle);
          const P = QF.parse(raw.text); // tolerante: ignora una línea cortada a medias
          const parsed = [];
          P.rows.forEach((row) => {
            const o = App.txt.objOf(P.head, row), id = String(o.id || '').trim();
            if (id) parsed.push([id, o, QF.rowKey(row, P.nData)]);
          });
          ent = { lm: raw.lastModified, sz: raw.size, n: P.rows.length, bad: P.bad, parsed };
          FC.set(ck, ent);
        }
        lm = Math.max(lm, ent.lm); size += ent.sz;
        ent.parsed.forEach(([id, o, k]) => {
          if (seen.has(k)) return; seen.add(k); // la misma línea en el archivo y en su copia en conflicto
          lines++;
          if (normTxt(o.movimiento) === 'baja') fold.delete(id); else { fold.delete(id); fold.set(id, o); }
        });
        files.push({ name: f.name, dev, ym: f.ym, lastModified: ent.lm, size: ent.sz, n: ent.n, bad: ent.bad, inRoot: f.inRoot, conflict: f.conflict });
      }
      const objs = [...fold.values()];
      const aoa = [H, ...objs.map((o) => HN.map((h) => { const v = o[h] ?? ''; return h === 'id' || h === 'lote' ? num(v) : v; }))];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      const wb = { SheetNames: ['Captura'], Sheets: { Captura: ws } };
      const t = App.xl.table(ws, App.motor.SPEC.captura, App.motor.ANCHOR.captura);
      const L = { name: `${PRE[role]}_${dev}`, dev, files: list.map((f) => f.name), wb, sheet: 'Captura', t, lastModified: lm || Date.now(), size, lines, extra: true, txt: true, n0: t.rows.length };
      t.rows.forEach((row) => { row._L = L; });
      Ls.push(L);
      objs.forEach((o) => recs.push({ dev, id: o.id, ts: tsOf(o.fecha, o.hora), fecha: o.fecha, hora: o.hora, turno: o.turno, tipo: role, job: o.job, cont: o.contenedor, comp: o.componente, emp: String(o.noempleado || '').toUpperCase(), name: o.nombre, sup: o.supervisor || '' }));
    }
    const motor = Ls.find((L) => L.dev === MOTOR);
    S.L[role] = motor;
    S.X[role] = Ls.filter((L) => L !== motor).sort((a, b) => a.dev.localeCompare(b.dev));
    C.recs[role] = recs; C.files[role] = files;
    S.dirty[role] = false;
  }

  /** Escribe en Validacion_MOTOR_aaaa-mm.txt las filas que el Manager integró (importar / complemento) */
  async function writeNew(role) {
    const L = App.S.L[role];
    const rows = L.t.rows.slice(L.n0);
    if (!rows.length) return { n: 0, name: '' };
    const Hn = L.t.headers.map(normTxt), now = App.txt.nowTxt();
    const lines = rows.map((row) => App.txt.toLine(HN.map((h) => {
      if (h === 'movimiento') return 'Alta';
      if (h === 'registrado') return now;
      if (h === 'tipo') { const i = Hn.indexOf(h), v = i < 0 ? '' : row.v[i]; return v || TIPO[role]; }
      const i = Hn.indexOf(h); const v = i < 0 ? '' : row.v[i];
      return v == null ? '' : h === 'fecha' && typeof v === 'number' ? App.fSerial(v) : v;
    })));
    if (!(await App.fs.ensurePermission(App.S.dir))) throw new Error('No se autorizó la escritura en la carpeta.');
    // V 14.5: Validation\Validacion_MOTOR_aaaa-mm.txt · Sequence\Secuencia_MOTOR_aaaa-mm.txt
    let name;
    try { name = await window.QXfiles.appendKind(App.S.dir, PRE[role], MOTOR, H, lines); } catch (e) { throw new Error(App.fs.explain(e)); }
    L.dirty = false;
    return { n: lines.length, name };
  }

  App.cap = { loadRole, writeNew, PRE, MOTOR, tsOf, get recs() { return C.recs; }, get files() { return C.files; } };
})(window.App);
