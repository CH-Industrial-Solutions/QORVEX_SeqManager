/*! QORVEX · Módulo Unificado de Usuarios y Permisos para OneDrive (v1.1)
 *  Compartido por QORVEX Manager, QORVEX Mobile y QORVEX Surtido.
 *
 *  Estructura en la carpeta raíz seleccionada (ej. OneDrive/QORVEX/):
 *    QORVEX/
 *    ├── usuarios/
 *    │   ├── cuentas/<USUARIO>.json                (cuenta única, contraseña PBKDF2 y permisos por programa)
 *    │   └── solicitudes/<USUARIO>__<PROGRAMA>.json (cola sin conflictos en OneDrive)
 *    ├── Manager Sequence/                         (carpeta de trabajo de QORVEX Manager y QORVEX Mobile)
 *    └── Surtido ESC/                              (carpeta de trabajo de QORVEX Surtido)
 */
(function (G) {
  'use strict';

  const DIR_USUARIOS = 'usuarios';
  const DIR_CUENTAS = 'cuentas';
  const DIR_SOLICITUDES = 'solicitudes';
  const SUB_APP = {
    motor: 'Manager Sequence',
    mobile: 'Manager Sequence',
    surtido: 'Surtido ESC'
  };

  const ITER = 120000;
  const enc = new TextEncoder();

  /* ---------- Criptografía PBKDF2-SHA256 (compatible con qxsec.js) ---------- */
  const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
  const b64 = (u8) => { let s = ''; u8.forEach((c) => { s += String.fromCharCode(c); }); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(String(s || '')), (c) => c.charCodeAt(0));

  async function pbkdf2(pw, salt, iter) {
    const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, k, 256));
  }

  function normUser(u) {
    return String(u || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  }

  async function hashPassword(usuario, password) {
    const u = normUser(usuario);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const derived = await pbkdf2(`${u}|${password}`, salt, ITER);
    return `p2$${ITER}$${b64(salt)}$${hex(derived)}`;
  }

  async function verifyPassword(usuario, password, storedHash) {
    const u = normUser(usuario);
    const stored = String(storedHash || '');
    if (!u || !password) return false;
    if (stored.startsWith('p2$')) {
      const [, it, s, h] = stored.split('$');
      const derived = await pbkdf2(`${u}|${password}`, unb64(s), +it || ITER);
      return hex(derived) === h;
    }
    // Compatibilidad con hash SHA-256 legado de QORVEX
    const digest = await crypto.subtle.digest('SHA-256', enc.encode(`vm|${u}|${password}`));
    return hex(digest) === stored;
  }

  /* ---------- Helpers File System Access API ---------- */
  const isNF = (e) => e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError');

  async function getSub(dir, name, create = false) {
    try {
      return await dir.getDirectoryHandle(name, { create: !!create });
    } catch (e) {
      if (isNF(e) || !create) return null;
      throw e;
    }
  }

  async function ensureStructure(rootDir) {
    const uDir = await getSub(rootDir, DIR_USUARIOS, true);
    const cDir = await getSub(uDir, DIR_CUENTAS, true);
    const sDir = await getSub(uDir, DIR_SOLICITUDES, true);
    return { uDir, cDir, sDir };
  }

  /**
   * Dada la carpeta raíz QORVEX seleccionada por el usuario, devuelve la subcarpeta
   * operativa correspondiente al programa ('Manager Sequence' o 'Surtido ESC').
   * Si el usuario seleccionó directamente 'Manager Sequence' o 'Surtido ESC', lanza un aviso claro
   * para que seleccione la carpeta raíz QORVEX.
   */
  async function resolveWorkDir(selectedDir, programKey, createSub = true) {
    if (!selectedDir) throw new Error('No se ha seleccionado ninguna carpeta.');
    const targetName = SUB_APP[programKey];
    if (!targetName) return selectedDir;

    const selName = String(selectedDir.name || '').trim().toLowerCase();
    if (selName === 'manager sequence' || selName === 'surtido esc' || selName === 'usuarios') {
      throw new Error(`Seleccionaste la subcarpeta "${selectedDir.name}". Por favor selecciona la carpeta raíz principal (ej. QORVEX) para compartir usuarios entre todos los programas.`);
    }

    await ensureStructure(selectedDir);
    const workDir = await getSub(selectedDir, targetName, createSub);
    return workDir;
  }

  async function readJson(dir, filename) {
    try {
      const fh = await dir.getFileHandle(filename);
      const file = await fh.getFile();
      const text = (await file.text()).replace(/^\uFEFF/, '');
      return JSON.parse(text);
    } catch (e) {
      if (isNF(e)) return null;
      throw e;
    }
  }

  async function writeJson(dir, filename, obj) {
    const fh = await dir.getFileHandle(filename, { create: true });
    const w = await fh.createWritable();
    try {
      await w.write(JSON.stringify(obj, null, 2));
      await w.close();
    } catch (e) {
      try { await w.abort(); } catch (_) {}
      throw e;
    }
  }

  async function removeFile(dir, filename) {
    try { await dir.removeEntry(filename); } catch (_) {}
  }

  async function hasAnyAccount(cDir) {
    for await (const entry of cDir.values()) {
      if (entry.kind === 'file' && entry.name.endsWith('.json')) return true;
    }
    return false;
  }

  /* ---------- API Pública ---------- */
  const QXAuth = {
    SUB_APP,
    normUser,
    hashPassword,
    verifyPassword,
    ensureStructure,
    resolveWorkDir,

    async needsFirst(rootDir) {
      if (!rootDir) return false;
      const { cDir } = await ensureStructure(rootDir);
      return !(await hasAnyAccount(cDir));
    },

    async getAccount(rootDir, usuario) {
      const u = normUser(usuario);
      if (!u) return null;
      const { cDir } = await ensureStructure(rootDir);
      return await readJson(cDir, `${u}.json`);
    },

    async listAccounts(rootDir) {
      const { cDir } = await ensureStructure(rootDir);
      const list = [];
      for await (const entry of cDir.values()) {
        if (entry.kind === 'file' && entry.name.endsWith('.json')) {
          const data = await readJson(cDir, entry.name);
          if (data && data.usuario) list.push(data);
        }
      }
      return list.sort((a, b) => {
        if (a.rol_global === 'admin_master') return -1;
        if (b.rol_global === 'admin_master') return 1;
        return String(a.usuario).localeCompare(String(b.usuario));
      });
    },

    async saveAccount(rootDir, cuenta) {
      const u = normUser(cuenta.usuario);
      if (!u) throw new Error('Usuario inválido.');
      cuenta.usuario = u;
      cuenta.updated = new Date().toISOString();
      const { cDir } = await ensureStructure(rootDir);
      await writeJson(cDir, `${u}.json`, cuenta);
      return cuenta;
    },

    async deleteAccount(rootDir, usuario) {
      const u = normUser(usuario);
      if (!u) return;
      const { cDir } = await ensureStructure(rootDir);
      const acc = await readJson(cDir, `${u}.json`);
      if (acc && acc.rol_global === 'admin_master') throw new Error('No se puede eliminar al Admin Master.');
      await removeFile(cDir, `${u}.json`);
    },

    /**
     * Valida acceso para 'motor' | 'mobile' | 'surtido'
     */
    async login(rootDir, usuario, password, programa) {
      const u = normUser(usuario);
      if (!u || !password) return { ok: false, code: 'INVALID_INPUT', msg: 'Ingresa usuario y contraseña.' };

      const { cDir } = await ensureStructure(rootDir);
      const cuenta = await readJson(cDir, `${u}.json`);

      if (!cuenta) {
        return { ok: false, code: 'NOT_FOUND', msg: 'Usuario no registrado. Puedes solicitar tu registro en la pestaña Registrarse.' };
      }

      const passOk = await verifyPassword(u, password, cuenta.password_hash);
      if (!passOk) {
        return { ok: false, code: 'BAD_PASSWORD', msg: 'Usuario o contraseña incorrectos.' };
      }

      if (cuenta.estado_cuenta === 'suspendido' || cuenta.activo === false) {
        return { ok: false, code: 'SUSPENDED', msg: 'Tu cuenta está desactivada. Consulta al Admin Master.' };
      }

      if (cuenta.estado_cuenta === 'pendiente') {
        return { ok: false, code: 'PENDING_ACCOUNT', msg: 'Tu cuenta está pendiente de aprobación por el Admin Master.' };
      }

      // Admin Master siempre tiene acceso total en los 3 programas
      if (cuenta.rol_global === 'admin_master') {
        const defaultMasterRoles = { motor: 'admin', mobile: 'admin', surtido: 'master' };
        return { ok: true, user: cuenta, rol_programa: defaultMasterRoles[programa] || 'admin' };
      }

      const perm = cuenta.permisos && cuenta.permisos[programa];
      if (!perm || perm.estado === 'pendiente') {
        return {
          ok: false,
          code: 'NO_PROGRAM_ACCESS',
          canRequest: !perm,
          cuenta,
          msg: perm
            ? `Tu solicitud de acceso a "${SUB_APP[programa] || programa}" está pendiente de aprobación.`
            : `Tu usuario (${u}) existe, pero aún no tiene permiso para "${SUB_APP[programa] || programa}".`
        };
      }

      if (perm.estado === 'denegado') {
        return { ok: false, code: 'DENIED', msg: `No tienes autorización para usar "${SUB_APP[programa] || programa}".` };
      }

      return { ok: true, user: cuenta, rol_programa: perm.rol || 'capturista' };
    },

    /**
     * Registra un usuario nuevo (el primero se vuelve Admin Master automáticamente)
     * o crea una solicitud de acceso a un programa adicional si el usuario ya existe.
     */
    async solicitarAcceso(rootDir, { usuario, nombre, password, programa }) {
      const u = normUser(usuario);
      if (!u || u.length < 2) throw new Error('Usuario inválido (mínimo 2 caracteres alfanuméricos).');
      if (u === 'ADMIN' || u === 'MAESTRA') throw new Error('Ese usuario está reservado.');

      const { cDir, sDir } = await ensureStructure(rootDir);
      const existe = await readJson(cDir, `${u}.json`);

      // Caso 1: Carpeta virgen sin cuentas -> crear primer Admin Master activo en los 3 programas
      if (!existe && !(await hasAnyAccount(cDir))) {
        if (!nombre || String(nombre).trim().length < 3) throw new Error('Escribe tu nombre completo.');
        if (!password || password.length < 4) throw new Error('La contraseña debe tener al menos 4 caracteres.');
        const master = {
          usuario: u,
          nombre: String(nombre).trim(),
          password_hash: await hashPassword(u, password),
          rol_global: 'admin_master',
          estado_cuenta: 'activo',
          activo: true,
          must: false,
          permisos: {
            motor: { estado: 'aprobado', rol: 'admin' },
            mobile: { estado: 'aprobado', rol: 'admin' },
            surtido: { estado: 'aprobado', rol: 'master' }
          },
          creado: new Date().toISOString()
        };
        await writeJson(cDir, `${u}.json`, master);
        return { status: 'MASTER_CREATED', msg: 'Admin Master creado en la carpeta raíz. Ya puedes iniciar sesión en los 3 programas.' };
      }

      // Caso 2: Usuario nuevo -> crea archivo único en usuarios/solicitudes/
      if (!existe) {
        if (!nombre || String(nombre).trim().length < 3) throw new Error('Escribe tu nombre completo.');
        if (!password || password.length < 4) throw new Error('La contraseña debe tener al menos 4 caracteres.');
        const reqFile = `${u}__${programa}.json`;
        await writeJson(sDir, reqFile, {
          tipo: 'nuevo_usuario',
          usuario: u,
          nombre: String(nombre).trim(),
          password_hash: await hashPassword(u, password),
          programa,
          programa_nombre: SUB_APP[programa] || programa,
          fecha: new Date().toISOString()
        });
        return { status: 'PENDING', msg: 'Registro enviado. Un Admin Master debe aprobar tu cuenta.' };
      }

      // Caso 3: Usuario ya existe -> valida su contraseña y solicita permiso para este programa
      const passOk = await verifyPassword(u, password, existe.password_hash);
      if (!passOk) throw new Error('Contraseña incorrecta para el usuario existente.');

      const reqFile = `${u}__${programa}.json`;
      await writeJson(sDir, reqFile, {
        tipo: 'nuevo_programa',
        usuario: u,
        nombre: existe.nombre,
        programa,
        programa_nombre: SUB_APP[programa] || programa,
        fecha: new Date().toISOString()
      });
      return { status: 'PENDING', msg: `Solicitud enviada para "${SUB_APP[programa] || programa}". El Admin Master puede aprobarla desde cualquier programa.` };
    },

    async listarSolicitudes(rootDir) {
      const { sDir } = await ensureStructure(rootDir);
      const list = [];
      for await (const entry of sDir.values()) {
        if (entry.kind === 'file' && entry.name.endsWith('.json')) {
          const data = await readJson(sDir, entry.name);
          if (data) list.push({ file: entry.name, ...data });
        }
      }
      return list.sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
    },

    async aprobarSolicitud(rootDir, filename, rolesPorPrograma) {
      const { cDir, sDir } = await ensureStructure(rootDir);
      const sol = await readJson(sDir, filename);
      if (!sol) throw new Error('La solicitud ya fue procesada o no existe.');

      let cuenta = await readJson(cDir, `${sol.usuario}.json`);
      if (!cuenta) {
        cuenta = {
          usuario: sol.usuario,
          nombre: sol.nombre,
          password_hash: sol.password_hash,
          rol_global: 'usuario',
          estado_cuenta: 'activo',
          activo: true,
          must: false,
          permisos: {},
          creado: sol.fecha || new Date().toISOString()
        };
      }

      cuenta.estado_cuenta = 'activo';
      cuenta.activo = true;
      cuenta.permisos = cuenta.permisos || {};

      // rolesPorPrograma puede ser un objeto { motor: 'capturista', mobile: 'validador', surtido: 'capturista' }
      // o un string simple para aprobar solo el programa solicitado
      if (typeof rolesPorPrograma === 'object' && rolesPorPrograma !== null) {
        for (const [prog, rol] of Object.entries(rolesPorPrograma)) {
          if (rol) {
            cuenta.permisos[prog] = { estado: 'aprobado', rol };
          }
        }
      } else {
        const defaultRoles = { motor: 'capturista', mobile: 'validador', surtido: 'capturista' };
        cuenta.permisos[sol.programa] = {
          estado: 'aprobado',
          rol: rolesPorPrograma || defaultRoles[sol.programa] || 'capturista'
        };
      }

      await writeJson(cDir, `${sol.usuario}.json`, cuenta);
      await removeFile(sDir, filename);
      return cuenta;
    },

    async rechazarSolicitud(rootDir, filename) {
      const { cDir, sDir } = await ensureStructure(rootDir);
      const sol = await readJson(sDir, filename);
      if (sol) {
        const cuenta = await readJson(cDir, `${sol.usuario}.json`);
        if (cuenta) {
          cuenta.permisos = cuenta.permisos || {};
          cuenta.permisos[sol.programa] = { estado: 'denegado', rol: '' };
          await writeJson(cDir, `${sol.usuario}.json`, cuenta);
        }
      }
      await removeFile(sDir, filename);
    }
  };

  G.QXAuth = QXAuth;
})(window);
