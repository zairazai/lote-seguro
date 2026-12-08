/**
 * Componente SEGURIDAD — autenticación, sesiones y control de acceso por rol.
 *
 *  - Contraseñas con scrypt + sal aleatoria (nunca en texto plano).
 *  - Sesiones con token aleatorio de 256 bits, expiración de 8 h.
 *  - Bloqueo temporal tras 5 intentos fallidos (mitiga fuerza bruta).
 *  - Mínimo privilegio: cada rol tiene sólo los permisos de su función.
 */
import crypto from 'node:crypto';
import { ErrorDominio, exigir } from '../../dominio/errores.js';

export const ROLES = Object.freeze({
  ADMIN: 'Administra datos maestros; no mueve mercancía',
  ALMACEN: 'Recibe mercancía y solicita salidas',
  CALIDAD: 'Inspecciona, retira y desecha lotes',
  SUPERVISOR: 'Solicita y autoriza salidas',
  AUDITOR: 'Consulta cumplimiento y bitácora',
});

const TODOS = Object.keys(ROLES);
export const PERMISOS = Object.freeze({
  'inventario.ver': TODOS,
  'maestros.gestionar': ['ADMIN'],
  'entradas.registrar': ['ALMACEN'],
  'calidad.decidir': ['CALIDAD'],
  'lotes.retirar': ['CALIDAD'],
  'lotes.desechar': ['CALIDAD'],
  'cierre.ejecutar': ['CALIDAD', 'SUPERVISOR'],
  'salidas.solicitar': ['ALMACEN', 'SUPERVISOR'],
  'salidas.autorizar': ['SUPERVISOR'],
  'salidas.cancelar': ['ALMACEN', 'SUPERVISOR'],
  'cumplimiento.ver': TODOS,
  'auditoria.ver': ['ADMIN', 'AUDITOR'],
});

const HORAS_SESION = 8;
const MAX_INTENTOS = 5;
const MINUTOS_BLOQUEO = 5;

function hashPassword(password, sal = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, sal, 64).toString('hex');
  return { sal, hash };
}

export function tienePermiso(rol, permiso) {
  return Boolean(PERMISOS[permiso]?.includes(rol));
}

export function crearSeguridad({ repo, auditoria, ahoraMs = () => Date.now() }) {
  const sesiones = new Map(); // token -> { usuario, rol, nombre, expira }
  const intentos = new Map(); // usuario -> { fallos, bloqueadoHasta }

  function crearUsuario({ usuario, nombre, rol, password }, actor = 'sistema') {
    const u = String(usuario ?? '').trim().toLowerCase();
    exigir(/^[a-z0-9._-]{3,30}$/.test(u), 'Usuario inválido (3-30 caracteres: letras, números, . _ -)');
    exigir(ROLES[rol], `Rol inválido: ${rol}`);
    exigir(String(password ?? '').length >= 8, 'La contraseña debe tener al menos 8 caracteres');
    exigir(!repo.listar('usuarios', (x) => x.usuario === u).length, 'El usuario ya existe');
    const { sal, hash } = hashPassword(password);
    const registro = { id: repo.siguienteId('usuarios', 'USR'), usuario: u, nombre: String(nombre ?? u), rol, sal, hash, activo: true };
    repo.guardar('usuarios', registro);
    auditoria.registrar(actor, 'USUARIO_CREADO', { usuario: u, rol });
    return { id: registro.id, usuario: u, nombre: registro.nombre, rol };
  }

  function iniciarSesion(usuario, password) {
    const u = String(usuario ?? '').trim().toLowerCase();
    const estado = intentos.get(u) ?? { fallos: 0, bloqueadoHasta: 0 };
    if (estado.bloqueadoHasta > ahoraMs()) {
      throw new ErrorDominio('Cuenta bloqueada temporalmente por intentos fallidos. Intente más tarde.', { codigo: 'BLOQUEADO', estadoHttp: 429 });
    }
    const reg = repo.listar('usuarios', (x) => x.usuario === u && x.activo)[0];
    const valido = reg && crypto.timingSafeEqual(Buffer.from(hashPassword(String(password ?? ''), reg.sal).hash, 'hex'), Buffer.from(reg.hash, 'hex'));
    if (!valido) {
      estado.fallos += 1;
      if (estado.fallos >= MAX_INTENTOS) {
        estado.bloqueadoHasta = ahoraMs() + MINUTOS_BLOQUEO * 60_000;
        estado.fallos = 0;
      }
      intentos.set(u, estado);
      auditoria.registrar(u || 'anónimo', 'LOGIN_FALLIDO', {});
      throw new ErrorDominio('Usuario o contraseña incorrectos', { codigo: 'NO_AUTENTICADO', estadoHttp: 401 });
    }
    intentos.delete(u);
    const token = crypto.randomBytes(32).toString('hex');
    const sesion = { usuario: reg.usuario, nombre: reg.nombre, rol: reg.rol, expira: ahoraMs() + HORAS_SESION * 3_600_000 };
    sesiones.set(token, sesion);
    auditoria.registrar(reg.usuario, 'LOGIN', { rol: reg.rol });
    return { token, sesion: { usuario: sesion.usuario, nombre: sesion.nombre, rol: sesion.rol } };
  }

  function sesionDe(token) {
    const s = token ? sesiones.get(token) : null;
    if (!s) return null;
    if (s.expira < ahoraMs()) {
      sesiones.delete(token);
      return null;
    }
    return { usuario: s.usuario, nombre: s.nombre, rol: s.rol };
  }

  function cerrarSesion(token) {
    const s = sesiones.get(token);
    sesiones.delete(token);
    if (s) auditoria.registrar(s.usuario, 'LOGOUT', {});
  }

  function exigirPermiso(actor, permiso) {
    if (!actor) throw new ErrorDominio('Inicie sesión para continuar', { codigo: 'NO_AUTENTICADO', estadoHttp: 401 });
    if (!tienePermiso(actor.rol, permiso)) {
      auditoria.registrar(actor, 'ACCESO_DENEGADO', { permiso });
      throw new ErrorDominio(`El rol ${actor.rol} no tiene permiso para: ${permiso}`, { codigo: 'PROHIBIDO', estadoHttp: 403 });
    }
  }

  return { crearUsuario, iniciarSesion, sesionDe, cerrarSesion, exigirPermiso };
}

export const ficha = Object.freeze({
  nombre: 'SEGURIDAD',
  categoria: 'Transversal › Seguridad › Identidad y acceso',
  facetas: { funcionalidad: 'autenticación, sesiones, RBAC', tecnologia: 'node:crypto (scrypt)', origen: 'propio sobre biblioteca estándar', interfaz: 'iniciarSesion(), exigirPermiso()' },
  dependencias: ['PERSISTENCIA', 'AUDITORIA'],
});
