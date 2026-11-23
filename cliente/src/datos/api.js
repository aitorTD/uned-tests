/**
 * La capa de datos: la única puerta entre la interfaz y el almacenamiento.
 *
 * REGLA: ningún componente de `pantallas/` importa `db.js` ni `orden.js`. Si
 * alguno lo necesita, es que falta una función aquí.
 *
 * Es lo que permite sustituir la heurística de orden por `ts-fsrs` cambiando una
 * función, y lo que mantiene la política de orden en un solo sitio.
 */

import * as db from './db.js';
import { validarLote, aImportar } from '../dominio/esquema-importacion.js';
import { componerOrden } from '../dominio/orden.js';
import { recalcular } from '../dominio/programacion.js';
import { cobertura as calcularCobertura } from '../dominio/cobertura.js';
import { calcularNota, contar } from '../dominio/calificacion.js';
import { diaLogico } from '../dominio/dia-logico.js';
import { nuevaSemilla, barajarOpciones, barajar } from '../dominio/barajar.js';

const uuid = () => crypto.randomUUID();

/** Colecciones que viajan al servidor, en orden de dependencia. */
export const COLECCIONES = ['asignatura', 'tema', 'pregunta', 'evento'];

/**
 * Apunta un documento como pendiente de empujar.
 *
 * Se hace en la misma capa que lo escribe, para que no exista un camino que
 * guarde algo y se olvide de sincronizarlo.
 */
async function marcarPendiente(coleccion, ids) {
  const filas = (Array.isArray(ids) ? ids : [ids]).map((id) => ({ clave: `${coleccion}:${id}`, coleccion, id }));
  if (filas.length > 0) await db.guardarVarios('pendiente', filas);
}

/**
 * Visibilidad derivada del registro de eventos.
 *
 * Antes `cuarentena` vivia dentro de la fila de la pregunta, y eso rompia la
 * sincronizacion sin dar ningun sintoma: con INSERT OR IGNORE la primera
 * version de la fila gana para siempre, asi que retirar una pregunta en el
 * movil no llegaria nunca al portatil. Derivarla del log deja la pregunta
 * inmutable y la union de conjuntos pasa a ser correcta de verdad.
 */
export function visibilidadDesde(eventos) {
  const porPregunta = new Map();
  const ordenados = [...eventos].sort((a, b) => Date.parse(a.ts_utc) - Date.parse(b.ts_utc));
  for (const e of ordenados) {
    if (e.tipo === 'cuarentena') porPregunta.set(e.pregunta_id, { cuarentena: true, motivo: e.nota ?? '', aprobada: false });
    else if (e.tipo === 'reactivacion' || e.tipo === 'aprobacion_revision') {
      porPregunta.set(e.pregunta_id, { cuarentena: false, motivo: null, aprobada: true });
    }
  }
  return porPregunta;
}

/** Una pregunta con su visibilidad ya resuelta. */
function conVisibilidad(pregunta, visibilidad) {
  const v = visibilidad.get(pregunta.id);
  return {
    ...pregunta,
    cuarentena: v?.cuarentena ?? false,
    motivo_cuarentena: v?.motivo ?? null,
    // `revisar` lo marca el importador y solo lo levanta una aprobacion.
    revisar: pregunta.revisar === true && !(v?.aprobada ?? false)
  };
}

/** Preguntas con su visibilidad resuelta, que es como hay que leerlas siempre. */
export async function preguntasVisibles() {
  const [preguntas, eventos] = await Promise.all([db.leerTodo('pregunta'), db.leerTodo('evento')]);
  const visibilidad = visibilidadDesde(eventos);
  return { preguntas: preguntas.map((p) => conVisibilidad(p, visibilidad)), eventos };
}

export async function catalogo() {
  const [asignaturas, temas] = await Promise.all([db.leerTodo('asignatura'), db.leerTodo('tema')]);
  return { asignaturas, temas };
}

/**
 * El catálogo en texto, para pegarlo en el prompt del modelo.
 *
 * Convierte «pondré siempre el mismo identificador» en un hecho: el modelo
 * elige de una lista cerrada en vez de teclear de memoria.
 */
export async function catalogoComoTexto() {
  const { asignaturas, temas } = await catalogo();
  if (asignaturas.length === 0) return 'Todavía no hay ninguna asignatura. El primer lote la creará.';

  const lineas = ['Asignaturas y temas existentes. Usa EXACTAMENTE estos identificadores:'];
  for (const a of asignaturas) {
    lineas.push(`  ${a.id} — ${a.nombre}`);
    for (const t of temas.filter((t) => t.asignatura_id === a.id)) {
      lineas.push(`    ${t.id.padEnd(20)} ${t.nombre}`);
    }
  }
  return lineas.join('\n');
}

/**
 * Previsualiza o importa un lote.
 *
 * Sin `confirmar`, solo valida y devuelve el informe: es la previsualización.
 * Con `confirmar`, escribe TODO en una sola transacción: entran todas o no entra
 * ninguna. Sin esto puedes importar 40 de 60 y creer que están las 60.
 */
export async function importarLote(texto, { confirmar = false } = {}) {
  const { asignaturas, temas } = await catalogo();
  const preguntasExistentes = await db.leerTodo('pregunta');

  const informe = validarLote(texto, {
    hashesExistentes: new Set(preguntasExistentes.map((p) => p.hash_enunciado)),
    catalogo: {
      asignaturas: new Set(asignaturas.map((a) => a.id)),
      temas: new Set(temas.map((t) => `${t.asignatura_id}\u0000${t.id}`))
    }
  });

  if (!confirmar) return { ...informe, importadas: 0 };

  const aGuardar = aImportar(informe);
  if (aGuardar.length === 0) return { ...informe, importadas: 0 };

  const { asignatura, tema } = informe.cabecera;
  const loteId = uuid();
  const ahora = new Date().toISOString();
  const idsNuevos = [];

  await db.enTransaccion(['asignatura', 'tema', 'pregunta'], 'readwrite', async (s, esp) => {
    if (informe.crear.asignatura) {
      await esp(s.asignatura.put(db.plano({
        id: asignatura.id,
        nombre: asignatura.nombre,
        fecha_examen: asignatura.fecha_examen,
        duracion_examen_min: asignatura.duracion_examen_min ?? null,
        calificacion: asignatura.calificacion
      })));
    }
    if (informe.crear.tema) {
      await esp(s.tema.put(db.plano({ id: tema.id, asignatura_id: asignatura.id, nombre: tema.nombre })));
    }
    for (const p of aGuardar) {
      const id = uuid();
      idsNuevos.push(id);
      await esp(s.pregunta.put(db.plano({
        ...p,
        id,
        asignatura_id: asignatura.id,
        tema_id: tema.id,
        lote_id: loteId,
        importado_en: ahora
      })));
    }
  });

  await marcarPendiente('pregunta', idsNuevos);
  if (informe.crear.asignatura) await marcarPendiente('asignatura', asignatura.id);
  if (informe.crear.tema) await marcarPendiente('tema', tema.id);

  return { ...informe, importadas: aGuardar.length };
}

/** Las preguntas que pueden salir en una sesión normal. */
function jugables(preguntas) {
  return preguntas.filter((p) => !p.cuarentena && !p.revisar && !p.reserva);
}

async function estadosDe(preguntas) {
  const estados = new Map();
  for (const p of preguntas) {
    const estado = await db.obtener('estado_programacion', p.id);
    if (estado) estados.set(p.id, estado);
  }
  return estados;
}

/**
 * Compone una sesión: ordena el conjunto candidato ENTERO y coge N.
 *
 * El orden es prioridad, no filtro: casi nunca habrá exactamente N preguntas
 * que «toquen», así que pedir más de las que hay te da todas las que hay y se
 * dice antes de empezar, en vez de fallar o darte menos en silencio.
 */
export async function componerSesion({ asignatura_id, temas = [], n = 20, tipo = 'a_medida' }) {
  let { preguntas } = await preguntasVisibles();
  if (asignatura_id) preguntas = preguntas.filter((p) => p.asignatura_id === asignatura_id);
  if (temas.length > 0) preguntas = preguntas.filter((p) => temas.includes(p.tema_id));

  const candidatas = jugables(preguntas);
  const estados = await estadosDe(candidatas);
  const elegidas = componerOrden(candidatas, estados, n, { semilla: nuevaSemilla() });

  const sesion = {
    id: uuid(),
    tipo,
    filtros: { asignatura_id, temas, n },
    semilla_barajado: nuevaSemilla(),
    iniciada_en: new Date().toISOString(),
    terminada_en: null,
    orden_preguntas: elegidas.map((p) => p.id)
  };
  await db.guardar('sesion', sesion);

  return {
    sesion,
    preguntas: elegidas.map((p, i) => ({
      ...p,
      // El orden de opciones se fija al empezar para que no se reordene
      // mientras respondes, y es reproducible por la semilla de la sesión.
      opciones_mostradas: barajarOpciones(p, sesion.semilla_barajado + i)
    })),
    pedidas: n,
    disponibles: candidatas.length
  };
}

/**
 * Compone un simulacro.
 *
 * Sale de la RESERVA, que las sesiones normales no muestran nunca. Sin reserva,
 * a partir del tercer o cuarto simulacro reconocerías las preguntas y la nota
 * estaría inflada. La reserva retrasa ese momento; no lo elimina, porque el
 * banco es finito.
 */
export async function componerSimulacro({ asignatura_id, n = 20 }) {
  const asignatura = await db.obtener('asignatura', asignatura_id);
  if (!asignatura) throw new Error(`No existe la asignatura ${asignatura_id}`);

  const { preguntas: todas } = await preguntasVisibles();
  const reserva = todas.filter(
    (p) => p.asignatura_id === asignatura_id && p.reserva && !p.cuarentena && !p.revisar
  );

  const semilla = nuevaSemilla();
  const elegidas = barajar(reserva, semilla).slice(0, n);

  const sesion = {
    id: uuid(),
    tipo: 'simulacro',
    asignatura_id,
    filtros: { asignatura_id, n },
    semilla_barajado: semilla,
    iniciada_en: new Date().toISOString(),
    terminada_en: null,
    duracion_limite_min: asignatura.duracion_examen_min ?? null,
    orden_preguntas: elegidas.map((p) => p.id)
  };
  await db.guardar('sesion', sesion);
  await db.guardar('meta', { clave: 'simulacro_activo', valor: sesion.id });

  return { sesion, asignatura, preguntas: conOpciones(elegidas, semilla), disponibles: reserva.length };
}

function conOpciones(preguntas, semilla) {
  return preguntas.map((p, i) => ({ ...p, opciones_mostradas: barajarOpciones(p, semilla + i) }));
}

/**
 * Reanuda un simulacro a medias.
 *
 * Mismo orden de preguntas y de opciones, porque los dos salen de la semilla
 * guardada. El cronómetro se calcula desde `iniciada_en`, así que matar la app
 * no te regala tiempo.
 */
export async function reanudarSimulacro() {
  const marca = await db.obtener('meta', 'simulacro_activo');
  if (!marca?.valor) return null;

  const sesion = await db.obtener('sesion', marca.valor);
  if (!sesion || sesion.terminada_en) return null;

  const todas = await db.leerTodo('pregunta');
  const porId = new Map(todas.map((p) => [p.id, p]));
  const preguntas = sesion.orden_preguntas.map((id) => porId.get(id)).filter(Boolean);
  const asignatura = await db.obtener('asignatura', sesion.asignatura_id);

  const eventos = await db.leerTodo('evento');
  const respondidas = eventos.filter((e) => e.sesion_id === sesion.id && e.tipo === 'respuesta');

  return {
    sesion,
    asignatura,
    preguntas: conOpciones(preguntas, sesion.semilla_barajado),
    respondidas: respondidas.length
  };
}

export async function terminarSesion(sesionId) {
  const sesion = await db.obtener('sesion', sesionId);
  if (!sesion) return null;
  const terminada = { ...sesion, terminada_en: new Date().toISOString() };
  await db.guardar('sesion', terminada);
  if (sesion.tipo === 'simulacro') await db.guardar('meta', { clave: 'simulacro_activo', valor: null });
  return terminada;
}

/** La nota de un simulacro, con la fórmula de su asignatura. */
export async function resultadoDe(sesionId) {
  const sesion = await db.obtener('sesion', sesionId);
  const asignatura = await db.obtener('asignatura', sesion.asignatura_id);
  const eventos = await db.leerTodo('evento');
  const respuestas = eventos.filter((e) => e.sesion_id === sesionId && e.tipo === 'respuesta');

  // Las preguntas que no llegaste a tocar cuentan como blancos: agotar el
  // tiempo no es lo mismo que acertarlas.
  const sinTocar = sesion.orden_preguntas.length - respuestas.length;
  const todas = [...respuestas, ...Array(Math.max(0, sinTocar)).fill({ resultado: 'blanco' })];

  return { sesion, asignatura, ...calcularNota(contar(todas), asignatura.calificacion) };
}

/** Persiste una respuesta EN EL MOMENTO de marcarla, nunca al terminar. */
export async function registrarEvento(parcial) {
  const ahora = new Date();
  const evento = {
    id: uuid(),
    tipo: 'respuesta',
    ts_utc: ahora.toISOString(),
    dia_logico: diaLogico(ahora),
    ...parcial
  };
  await db.guardar('evento', evento);
  await marcarPendiente('evento', evento.id);
  await recalcularPregunta(evento.pregunta_id, ahora);
  return evento;
}

async function recalcularPregunta(preguntaId, ahora = new Date()) {
  const eventos = await db.leerPorIndice('evento', 'por_pregunta', preguntaId);
  const estado = recalcular(preguntaId, eventos, ahora);
  await db.guardar('estado_programacion', estado);
  return estado;
}

/**
 * Pone una pregunta en cuarentena Y revierte el repaso que la acompañaba.
 *
 * Los dos efectos, no uno: ese fallo es del modelo y no tuyo, y si no se
 * deshace, cada pregunta mala envenena la planificación. No hay operación
 * inversa: se añade un evento de anulación y se recalcula desde cero sin él.
 */
export async function reportarPregunta(preguntaId, nota) {
  const ahora = new Date();
  const eventos = await db.leerPorIndice('evento', 'por_pregunta', preguntaId);
  const respuestas = eventos
    .filter((e) => e.tipo === 'respuesta')
    .sort((a, b) => Date.parse(a.ts_utc) - Date.parse(b.ts_utc));
  const ultima = respuestas[respuestas.length - 1];

  const nuevos = [{
    id: uuid(),
    tipo: 'cuarentena',
    pregunta_id: preguntaId,
    ts_utc: ahora.toISOString(),
    dia_logico: diaLogico(ahora),
    nota: nota ?? ''
  }];
  if (ultima) {
    nuevos.push({
      id: uuid(),
      tipo: 'anulacion',
      pregunta_id: preguntaId,
      anula_evento_id: ultima.id,
      ts_utc: ahora.toISOString(),
      dia_logico: diaLogico(ahora)
    });
  }

  // NO se toca la fila de la pregunta: la cuarentena es un evento, y por eso
  // viaja entre dispositivos como cualquier otra respuesta.
  await db.guardarVarios('evento', nuevos);
  await marcarPendiente('evento', nuevos.map((e) => e.id));
  await recalcularPregunta(preguntaId, ahora);
}

export async function reactivarPregunta(preguntaId) {
  const ahora = new Date();
  const evento = {
    id: uuid(),
    tipo: 'reactivacion',
    pregunta_id: preguntaId,
    ts_utc: ahora.toISOString(),
    dia_logico: diaLogico(ahora)
  };
  await db.guardar('evento', evento);
  await marcarPendiente('evento', evento.id);
  await recalcularPregunta(preguntaId, ahora);
}

export async function reportadas() {
  const { preguntas } = await preguntasVisibles();
  const retiradas = preguntas.filter((p) => p.cuarentena || p.revisar);

  // Un fallo del modelo casi nunca es aislado: suele afectar a todo el lote del
  // mismo tema y el mismo prompt. Saber cuántas de ese lote siguen dentro es lo
  // que convierte la cuarentena en la entrada para regenerarlo.
  return retiradas.map((p) => {
    const delLote = preguntas.filter((o) => o.lote_id === p.lote_id);
    return {
      ...p,
      origen: p.cuarentena ? 'reportada' : 'importador',
      lote_total: delLote.length,
      lote_dentro: delLote.filter((o) => !o.cuarentena && !o.revisar).length
    };
  });
}

/** El único dato que no se puede regenerar viaja con todo lo demás. */
export async function exportarTodo() {
  const [asignaturas, temas, preguntas, eventos, sesiones] = await Promise.all([
    db.leerTodo('asignatura'),
    db.leerTodo('tema'),
    db.leerTodo('pregunta'),
    db.leerTodo('evento'),
    db.leerTodo('sesion')
  ]);
  await db.guardar('meta', { clave: 'ultima_exportacion', valor: new Date().toISOString() });
  return {
    formato: 'uned-tests/export',
    version: 1,
    exportado_en: new Date().toISOString(),
    asignaturas,
    temas,
    preguntas,
    sesiones,
    historial: eventos
  };
}

/**
 * Restaura una copia: reemplaza la base local entera.
 *
 * NO pasa por el validador de lotes. Son dos esquemas distintos a propósito: el
 * de importación lleva una asignatura y un tema con `correcta` como índice, y el
 * de exportación lleva el catálogo completo con `correcta_id` y el historial.
 * Fingir que son el mismo camino solo esconde que hay dos.
 */
export async function restaurarCopia(datos) {
  if (datos?.formato !== 'uned-tests/export') {
    throw new Error('Esto no es una copia de uned-tests. No se ha tocado nada.');
  }
  await db.borrarTodo();
  await db.guardarVarios('asignatura', datos.asignaturas ?? []);
  await db.guardarVarios('tema', datos.temas ?? []);
  await db.guardarVarios('pregunta', datos.preguntas ?? []);
  await db.guardarVarios('sesion', datos.sesiones ?? []);
  await db.guardarVarios('evento', datos.historial ?? []);

  // El estado NO se copia: se reconstruye desde los eventos. Es la propiedad
  // que hace que una restauración no pueda traer un estado incoherente.
  const porPregunta = new Map();
  for (const e of datos.historial ?? []) {
    if (!porPregunta.has(e.pregunta_id)) porPregunta.set(e.pregunta_id, []);
    porPregunta.get(e.pregunta_id).push(e);
  }
  for (const [preguntaId, suyos] of porPregunta) {
    await db.guardar('estado_programacion', recalcular(preguntaId, suyos, new Date()));
  }

  // El borrado se lleva `meta` por delante. Si no se repone, la pantalla de
  // datos te diría que nunca has hecho una copia justo después de restaurar
  // una, que es el peor momento para desinformar sobre tus respaldos. La fecha
  // correcta es la de la copia restaurada, no la de ahora.
  if (datos.exportado_en) {
    await db.guardar('meta', { clave: 'ultima_exportacion', valor: datos.exportado_en });
  }

  // Lo restaurado tambien tiene que subir: si no, el servidor se quedaria con
  // una version mas vieja que la que acabas de recuperar.
  await db.guardarVarios('pendiente', [
    ...(datos.asignaturas ?? []).map((d) => ({ clave: `asignatura:${d.id}`, coleccion: 'asignatura', id: d.id })),
    ...(datos.temas ?? []).map((d) => ({ clave: `tema:${d.id}`, coleccion: 'tema', id: d.id })),
    ...(datos.preguntas ?? []).map((d) => ({ clave: `pregunta:${d.id}`, coleccion: 'pregunta', id: d.id })),
    ...(datos.historial ?? []).map((d) => ({ clave: `evento:${d.id}`, coleccion: 'evento', id: d.id }))
  ]);

  return {
    asignaturas: (datos.asignaturas ?? []).length,
    preguntas: (datos.preguntas ?? []).length,
    eventos: (datos.historial ?? []).length,
    estados: porPregunta.size
  };
}

export async function cobertura(asignaturaId) {
  const { preguntas, eventos } = await preguntasVisibles();
  const filtradas = asignaturaId ? preguntas.filter((p) => p.asignatura_id === asignaturaId) : preguntas;
  const visibles = filtradas.filter((p) => !p.cuarentena && !p.revisar);
  const filas = calcularCobertura(visibles, eventos);
  const { temas, asignaturas } = await catalogo();
  return filas.map((f) => ({
    ...f,
    tema_nombre: temas.find((t) => t.id === f.tema_id && t.asignatura_id === f.asignatura_id)?.nombre ?? f.tema_id,
    asignatura_nombre: asignaturas.find((a) => a.id === f.asignatura_id)?.nombre ?? f.asignatura_id
  }));
}

/**
 * Cuántas preguntas jugables hay por tema.
 *
 * La pantalla de filtros lo necesita para avisar ANTES de empezar, en vez de
 * meterte en una sesión y darte menos de las que pediste sin decir nada.
 */
export async function contarPorTema() {
  const { preguntas } = await preguntasVisibles();
  const cuenta = new Map();
  for (const p of jugables(preguntas)) {
    const clave = `${p.asignatura_id}\u0000${p.tema_id}`;
    cuenta.set(clave, (cuenta.get(clave) ?? 0) + 1);
  }
  return cuenta;
}

/** Asignaturas que tienen reserva, con cuántas, para elegir simulacro. */
export async function asignaturasConReserva() {
  const [{ preguntas }, { asignaturas }] = await Promise.all([preguntasVisibles(), catalogo()]);
  return asignaturas.map((a) => ({
    ...a,
    reserva: preguntas.filter((p) => p.asignatura_id === a.id && p.reserva && !p.cuarentena && !p.revisar).length
  }));
}

/**
 * Lo que la pantalla de datos necesita para decirte cuánto te juegas.
 *
 * Una fecha suelta no significa nada. Lo que significa algo es cuántas
 * respuestas existen solo en este teléfono.
 */
export async function resumenDatos() {
  const [preguntas, eventos, meta] = await Promise.all([
    db.leerTodo('pregunta'),
    db.leerTodo('evento'),
    db.obtener('meta', 'ultima_exportacion')
  ]);
  const ultima = meta?.valor ?? null;
  const desde = ultima ? Date.parse(ultima) : null;
  const respuestas = eventos.filter((e) => e.tipo === 'respuesta');

  return {
    ultima_exportacion: ultima,
    dias_sin_copia: desde === null ? null : Math.floor((Date.now() - desde) / 86400000),
    preguntas: preguntas.length,
    respuestas: respuestas.length,
    sin_respaldar: desde === null ? respuestas.length : respuestas.filter((e) => Date.parse(e.ts_utc) > desde).length
  };
}

/** Las dos cifras de la pantalla de inicio, y nada más. */
export async function metricas() {
  const [preguntas, eventos, meta] = await Promise.all([
    db.leerTodo('pregunta'),
    db.leerTodo('evento'),
    db.obtener('meta', 'ultima_exportacion')
  ]);
  const respuestas = eventos.filter((e) => e.tipo === 'respuesta');
  const hoy = diaLogico(new Date());

  const diasConSesion = new Set(respuestas.map((e) => e.dia_logico));
  const deHoy = respuestas.filter((e) => e.dia_logico === hoy);
  const aciertosHoy = deHoy.filter((e) => e.resultado === 'acierto').length;

  return {
    // Cifra 1: cuántas has respondido hoy, y con qué acierto.
    respondidas_hoy: deHoy.length,
    acierto_hoy: deHoy.length === 0 ? null : aciertosHoy / deHoy.length,
    // Cifra 2: la racha de días con sesión.
    dias_con_sesion: diasConSesion.size,
    preguntas_totales: preguntas.length,
    ultima_exportacion: meta?.valor ?? null
  };
}

export const _db = db;
