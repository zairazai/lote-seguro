/**
 * Servidor HTTP de LoteSeguro (API REST + interfaz web), sin dependencias.
 *
 *   npm start              → http://localhost:3000
 *   PORT=4000 npm start    → otro puerto
 *
 * Capa de presentación/adaptador: traduce HTTP ⇄ interfaces de los componentes.
 * No contiene reglas de negocio (éstas viven en src/componentes/*).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearSistema, CATALOGO_COMPONENTES } from './app.js';
import { RepositorioJson } from './persistencia/repositorioJson.js';
import { crearReloj } from './dominio/fechas.js';
import { ErrorDominio, ViolacionContrato } from './dominio/errores.js';
import { sembrar } from './datos/semilla.js';
import { REGLAS } from './componentes/salidas/contrato.js';
import { ROLES, PERMISOS } from './componentes/seguridad/index.js';
import { compararLegacyVsModerno } from './verificacion/casosCajaNegra.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PUBLICO = path.join(DIR, 'public');
const RUTA_DATOS = process.env.LOTE_DATOS ?? path.join(DIR, '..', 'data', 'almacen.json');

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
const CABECERAS_SEGURIDAD = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; script-src 'self'",
  'Cache-Control': 'no-store',
};

export function crearServidor(sistema) {
  const { seguridad, maestros, inventario, kardex, salidas, trazabilidad, cumplimiento, auditoria } = sistema;
  const rutas = [];
  const ruta = (metodo, patron, permiso, manejador) => {
    const claves = [];
    const re = new RegExp(`^${patron.replace(/:(\w+)/g, (_, k) => { claves.push(k); return '([^/]+)'; })}$`);
    rutas.push({ metodo, re, claves, permiso, manejador });
  };

  // ---- Sesión ----
  ruta('POST', '/api/login', null, ({ cuerpo, res }) => {
    const { token, sesion } = seguridad.iniciarSesion(cuerpo.usuario, cuerpo.password);
    res.setHeader('Set-Cookie', `lote_sesion=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800`);
    return sesion;
  });
  ruta('POST', '/api/logout', null, ({ token, res }) => {
    seguridad.cerrarSesion(token);
    res.setHeader('Set-Cookie', 'lote_sesion=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    return { ok: true };
  });
  ruta('GET', '/api/sesion', null, ({ actor }) => {
    if (!actor) throw new ErrorDominio('Sin sesión', { codigo: 'NO_AUTENTICADO', estadoHttp: 401 });
    const permisos = Object.keys(PERMISOS).filter((p) => PERMISOS[p].includes(actor.rol));
    return { ...actor, descripcionRol: ROLES[actor.rol], permisos };
  });

  // ---- Inventario ----
  const sinDatos = (actor) => !['ADMIN', 'SUPERVISOR'].includes(actor.rol);
  const socios = (col) => ({ actor }) => (sinDatos(actor) ? maestros.proteger(maestros.listar(col)) : maestros.listar(col));
  ruta('GET', '/api/tablero', 'inventario.ver', () => inventario.tablero());
  ruta('GET', '/api/lotes', 'inventario.ver', () => inventario.listarLotes());
  ruta('GET', '/api/lotes/:id/rastreo', 'inventario.ver', ({ params }) => trazabilidad.rastrear(params.id));
  ruta('GET', '/api/kardex', 'inventario.ver', ({ query }) => kardex.listar({ materialId: query.get('material') || null }));
  ruta('POST', '/api/entradas', 'entradas.registrar', ({ cuerpo, actor }) => inventario.registrarEntrada(cuerpo, actor));
  ruta('POST', '/api/lotes/:id/calidad', 'calidad.decidir', ({ params, cuerpo, actor }) => inventario.decidirCalidad(params.id, cuerpo, actor));
  ruta('POST', '/api/lotes/:id/desechar', 'lotes.desechar', ({ params, cuerpo, actor }) => inventario.desechar(params.id, cuerpo.destino, actor));
  ruta('POST', '/api/cierre', 'cierre.ejecutar', ({ actor }) => ({ bloqueados: inventario.cierreDiario(actor) }));

  // ---- Datos maestros ----
  ruta('GET', '/api/materiales', 'inventario.ver', () => maestros.listar('materiales'));
  ruta('GET', '/api/clientes', 'inventario.ver', socios('clientes'));
  ruta('GET', '/api/proveedores', 'inventario.ver', socios('proveedores'));
  ruta('POST', '/api/materiales', 'maestros.gestionar', ({ cuerpo, actor }) => maestros.registrarMaterial(cuerpo, actor));
  ruta('POST', '/api/clientes', 'maestros.gestionar', ({ cuerpo, actor }) => maestros.registrarCliente(cuerpo, actor));
  ruta('POST', '/api/proveedores', 'maestros.gestionar', ({ cuerpo, actor }) => maestros.registrarProveedor(cuerpo, actor));
  ruta('POST', '/api/clientes/:id/estado', 'maestros.gestionar', ({ params, cuerpo, actor }) => maestros.cambiarCliente(params.id, cuerpo.activo, actor));

  // ---- Salidas (módulo crítico) ----
  ruta('GET', '/api/reglas', 'inventario.ver', () => REGLAS);
  ruta('GET', '/api/salidas', 'inventario.ver', () => salidas.listarSalidas());
  ruta('POST', '/api/salidas', 'salidas.solicitar', ({ cuerpo, actor }) => salidas.solicitarSalida(cuerpo, actor));
  ruta('POST', '/api/salidas/:id/autorizar', 'salidas.autorizar', ({ params, actor }) => salidas.autorizarSalida(params.id, actor));
  ruta('POST', '/api/salidas/:id/cancelar', 'salidas.cancelar', ({ params, cuerpo, actor }) => salidas.cancelarSalida(params.id, cuerpo.motivo, actor));

  // ---- Retiros, cumplimiento, auditoría y reingeniería ----
  ruta('GET', '/api/retiros', 'inventario.ver', () => trazabilidad.listarRetiros());
  ruta('POST', '/api/lotes/:id/retirar', 'lotes.retirar', ({ params, cuerpo, actor }) => trazabilidad.retirarLote(params.id, cuerpo, actor));
  ruta('POST', '/api/retiros/:id/recuperacion', 'lotes.retirar', ({ params, cuerpo, actor }) => trazabilidad.registrarRecuperacion(params.id, cuerpo, actor));
  ruta('GET', '/api/cumplimiento', 'cumplimiento.ver', () => cumplimiento.evaluar());
  ruta('GET', '/api/auditoria', 'auditoria.ver', () => ({ cadena: auditoria.verificarCadena(), registros: auditoria.listar({ limite: 300 }) }));
  ruta('GET', '/api/reingenieria', 'inventario.ver', () => compararLegacyVsModerno());
  ruta('GET', '/api/componentes', 'inventario.ver', () => CATALOGO_COMPONENTES);

  async function leerCuerpo(req) {
    if (req.method === 'GET') return {};
    let datos = '';
    for await (const trozo of req) {
      datos += trozo;
      if (datos.length > 100_000) throw new ErrorDominio('Cuerpo de la petición demasiado grande', { estadoHttp: 413 });
    }
    if (!datos) return {};
    try {
      return JSON.parse(datos);
    } catch {
      throw new ErrorDominio('JSON inválido');
    }
  }

  function tokenDe(req) {
    const m = /(?:^|;\s*)lote_sesion=([a-f0-9]{64})/.exec(req.headers.cookie ?? '');
    return m ? m[1] : null;
  }

  function enviar(res, estado, cuerpo) {
    res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8', ...CABECERAS_SEGURIDAD });
    res.end(JSON.stringify(cuerpo));
  }

  function servirEstatico(req, res, pathname) {
    const relativo = pathname === '/' ? 'index.html' : pathname.slice(1);
    const archivo = path.normalize(path.join(PUBLICO, relativo));
    if (!archivo.startsWith(PUBLICO + path.sep) || !fs.existsSync(archivo) || fs.statSync(archivo).isDirectory()) {
      res.writeHead(404, CABECERAS_SEGURIDAD);
      return res.end('No encontrado');
    }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] ?? 'application/octet-stream', ...CABECERAS_SEGURIDAD });
    fs.createReadStream(archivo).pipe(res);
  }

  return http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/')) return servirEstatico(req, res, url.pathname);
    const r = rutas.find((x) => x.metodo === req.method && x.re.test(url.pathname));
    if (!r) return enviar(res, 404, { error: 'Ruta no encontrada' });
    try {
      // Protección CSRF básica: las escrituras deben venir de la propia aplicación.
      if (req.method !== 'GET' && req.headers['x-loteseguro'] !== '1') {
        throw new ErrorDominio('Petición rechazada (falta cabecera de la aplicación)', { estadoHttp: 403 });
      }
      const m = r.re.exec(url.pathname);
      const params = Object.fromEntries(r.claves.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const token = tokenDe(req);
      const actor = seguridad.sesionDe(token);
      if (r.permiso) seguridad.exigirPermiso(actor, r.permiso);
      const cuerpo = await leerCuerpo(req);
      const resultado = await r.manejador({ req, res, params, query: url.searchParams, cuerpo, actor, token });
      enviar(res, 200, resultado);
    } catch (e) {
      if (e instanceof ErrorDominio) return enviar(res, e.estadoHttp, { error: e.message, codigo: e.codigo });
      if (e instanceof ViolacionContrato) {
        console.error(e);
        return enviar(res, 500, { error: 'Operación revertida por violación de contrato (defecto interno).', codigo: 'CONTRATO' });
      }
      console.error(e);
      enviar(res, 500, { error: 'Error interno' });
    }
  });
}

// ---- Arranque ----
const esPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esPrincipal) {
  const repo = new RepositorioJson(RUTA_DATOS);
  const sistema = crearSistema({ repo, reloj: crearReloj() });
  if (!repo.listar('usuarios').length) {
    sembrar(sistema);
    console.log(`Base de datos de demostración creada en ${RUTA_DATOS}`);
  }
  const puerto = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? '127.0.0.1';
  crearServidor(sistema).listen(puerto, host, () => {
    console.log(`LoteSeguro escuchando en http://localhost:${puerto}`);
    console.log('Usuarios demo: ana.almacen, caro.calidad, sam.supervisor, sofi.supervisor, admin, alex.auditor · contraseña: Demo#2026');
  });
}
