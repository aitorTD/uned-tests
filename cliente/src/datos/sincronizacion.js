/**
 * Sincronización con el servidor: unión de conjuntos, no fusión.
 *
 * Funciona —y solo funciona— porque los identificadores se generan en el
 * cliente y los documentos no se editan nunca. Lo que cambia viaja como un
 * evento más, así que unir dos conjuntos es idempotente: sin versiones, sin
 * relojes y sin conflictos que resolver.
 *
 * Si falla, se encola y la app sigue. No se enseña un error que no puedes
 * arreglar desde el metro: lo que se enseña es cuándo fue la última vez que
 * salió bien.
 */

import * as db from './db.js';
import { COLECCIONES, preguntasVisibles } from './api.js';
import { recalcular } from '../dominio/programacion.js';

const LOTE_EMPUJE = 400;

function url(ruta) {
  // Mismo origen que la app: la sirve el mismo proceso que guarda.
  return new URL(ruta, window.location.href).toString();
}

async function pedir(ruta, opciones) {
  const respuesta = await fetch(url(ruta), opciones);
  if (!respuesta.ok) {
    let detalle = `HTTP ${respuesta.status}`;
    try {
      const cuerpo = await respuesta.json();
      if (cuerpo?.error) detalle = cuerpo.error;
    } catch { /* cuerpo no JSON */ }
    throw new Error(detalle);
  }
  return respuesta.json();
}

async function leerMeta(clave, porDefecto = null) {
  return (await db.obtener('meta', clave))?.valor ?? porDefecto;
}

/** Lo que todavía no ha llegado al servidor, agrupado por colección. */
async function porEmpujar() {
  const pendientes = await db.leerTodo('pendiente');
  if (pendientes.length === 0) return { colecciones: {}, claves: [] };

  const colecciones = {};
  const claves = [];
  for (const coleccion of COLECCIONES) {
    const suyos = pendientes.filter((p) => p.coleccion === coleccion);
    if (suyos.length === 0) continue;
    const documentos = [];
    for (const { id, clave } of suyos) {
      const doc = await db.obtener(coleccion, id);
      // Si ya no está, deja de estar pendiente: no hay nada que subir.
      if (doc) documentos.push(doc);
      claves.push(clave);
    }
    if (documentos.length > 0) colecciones[coleccion] = documentos;
  }
  return { colecciones, claves };
}

async function empujar() {
  const { colecciones, claves } = await porEmpujar();
  const total = Object.values(colecciones).reduce((n, xs) => n + xs.length, 0);
  if (total === 0) return 0;

  // En lotes: un banco entero son varios megas y el móvil puede tener mala red.
  let subidos = 0;
  for (const coleccion of COLECCIONES) {
    const documentos = colecciones[coleccion] ?? [];
    for (let i = 0; i < documentos.length; i += LOTE_EMPUJE) {
      const trozo = documentos.slice(i, i + LOTE_EMPUJE);
      await pedir('api/documentos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ colecciones: { [coleccion]: trozo } })
      });
      subidos += trozo.length;
    }
  }

  // Solo se limpia la cola cuando TODO ha entrado. Si algo falla a mitad, se
  // reenvía en el siguiente intento, que es inofensivo por ser idempotente.
  await db.enTransaccion(['pendiente'], 'readwrite', async (s, esp) => {
    for (const clave of claves) await esp(s.pendiente.delete(clave));
  });
  return subidos;
}

async function traer() {
  let seq = Number(await leerMeta('sync_seq', 0)) || 0;
  let traidos = 0;
  const preguntasTocadas = new Set();

  for (let vuelta = 0; vuelta < 50; vuelta++) {
    const lote = await pedir(`api/documentos?desde=${seq}`);
    for (const coleccion of COLECCIONES) {
      const documentos = lote.colecciones?.[coleccion] ?? [];
      if (documentos.length === 0) continue;
      await db.guardarVarios(coleccion, documentos);
      traidos += documentos.length;
      if (coleccion === 'evento') {
        for (const e of documentos) preguntasTocadas.add(e.pregunta_id);
      }
    }
    seq = lote.seq ?? seq;
    await db.guardar('meta', { clave: 'sync_seq', valor: seq });
    if (lote.completo) break;
  }

  // El estado del planificador es derivado: si llegan respuestas de otro
  // dispositivo, hay que recalcularlo o seguirías viendo la programación vieja.
  for (const preguntaId of preguntasTocadas) {
    if (!preguntaId) continue;
    const eventos = await db.leerPorIndice('evento', 'por_pregunta', preguntaId);
    await db.guardar('estado_programacion', recalcular(preguntaId, eventos, new Date()));
  }

  return traidos;
}

/**
 * Empuja y trae. Nunca lanza: devuelve el resultado, con `error` si lo hubo.
 */
export async function sincronizar() {
  try {
    const subidos = await empujar();
    const bajados = await traer();
    const momento = new Date().toISOString();
    await db.guardar('meta', { clave: 'sync_ultima', valor: momento });
    await db.guardar('meta', { clave: 'sync_error', valor: null });
    return { ok: true, subidos, bajados, momento };
  } catch (error) {
    const texto = error?.message ?? String(error);
    await db.guardar('meta', { clave: 'sync_error', valor: texto });
    return { ok: false, error: texto };
  }
}

/** Lo que la interfaz enseña: cuándo salió bien y cuánto falta por subir. */
export async function estadoSincronizacion() {
  const [ultima, error, pendientes] = await Promise.all([
    leerMeta('sync_ultima'),
    leerMeta('sync_error'),
    db.leerTodo('pendiente')
  ]);
  return { ultima, error, pendientes: pendientes.length };
}

export { preguntasVisibles };
