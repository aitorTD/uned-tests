/**
 * Estado de programación: derivado, no fuente.
 *
 * El registro de eventos es la única fuente de verdad. Este módulo lo recorre
 * y produce el estado que la función de orden necesita. Se puede tirar entero y
 * reconstruir, y eso es lo que hace que:
 *
 *   - la cuarentena revierta un repaso sin inventar una operación inversa:
 *     se añade un evento de anulación y se recalcula sin él;
 *   - cambiar de planificador sea editar una función, no migrar datos.
 *
 * v1 NO calcula fechas de vencimiento. Los tres cubos de `orden.js` ordenan con
 * el último resultado y su fecha, y nada más. `ts-fsrs` entrará después y
 * añadirá sus campos; como el estado es reconstruible, ese día se borra la tabla
 * y se recalcula, sin migración.
 */

import { diaLogico, diasEntre } from './dia-logico.js';

/**
 * Los eventos que de verdad alimentan la planificación.
 *
 * Descarta, en este orden:
 *   1. los anulados por una `anulacion` posterior;
 *   2. todos los de simulacro, siempre: cuarenta respuestas de golpe inflarían
 *      los intervalos sin aprendizaje proporcional;
 *   3. todas las respuestas de un día lógico salvo la primera.
 *
 * El orden importa: se filtran los anulados ANTES de quedarse con la primera
 * del día, para que anular la primera respuesta ascienda a la siguiente en vez
 * de dejar el día sin ninguna.
 */
export function eventosQueCuentan(eventos) {
  const anulados = new Set(
    eventos.filter((e) => e.tipo === 'anulacion' && e.anula_evento_id).map((e) => e.anula_evento_id)
  );

  const respuestas = eventos
    .filter((e) => e.tipo === 'respuesta')
    .filter((e) => !anulados.has(e.id))
    .filter((e) => e.tipo_sesion !== 'simulacro')
    .sort((a, b) => Date.parse(a.ts_utc) - Date.parse(b.ts_utc));

  const primeraDelDia = new Map();
  for (const e of respuestas) {
    const dia = e.dia_logico ?? diaLogico(e.ts_utc);
    if (!primeraDelDia.has(dia)) primeraDelDia.set(dia, e);
  }
  return [...primeraDelDia.values()];
}

/**
 * @param {string} preguntaId
 * @param {object[]} eventos Eventos de ESA pregunta, en cualquier orden.
 * @param {Date|string} ahora
 * @returns {object} estado_programacion
 */
export function recalcular(preguntaId, eventos, ahora = new Date()) {
  const cuentan = eventosQueCuentan(eventos);
  const hoy = diaLogico(ahora);

  let fallos = 0;
  let aciertos = 0;
  let blancos = 0;
  for (const e of cuentan) {
    if (e.resultado === 'fallo') fallos++;
    else if (e.resultado === 'acierto') aciertos++;
    else if (e.resultado === 'blanco') blancos++;
  }

  const ultimo = cuentan[cuentan.length - 1] ?? null;
  const diaUltimo = ultimo ? (ultimo.dia_logico ?? diaLogico(ultimo.ts_utc)) : null;

  return {
    pregunta_id: preguntaId,
    vista: cuentan.length > 0,
    repeticiones: cuentan.length,
    aciertos,
    fallos,
    blancos,
    ultimo_resultado: ultimo ? ultimo.resultado : null,
    dia_ultimo: diaUltimo,
    dias_desde: diaUltimo === null ? null : diasEntre(diaUltimo, hoy),
    algoritmo: 'tres-cubos',
    version_algoritmo: 1,
    recalculado_en: new Date(ahora).toISOString()
  };
}

/** Recalcula el estado de muchas preguntas a la vez. */
export function recalcularTodo(eventos, ahora = new Date()) {
  const porPregunta = new Map();
  for (const e of eventos) {
    if (!porPregunta.has(e.pregunta_id)) porPregunta.set(e.pregunta_id, []);
    porPregunta.get(e.pregunta_id).push(e);
  }
  const estados = new Map();
  for (const [preguntaId, suyos] of porPregunta) {
    estados.set(preguntaId, recalcular(preguntaId, suyos, ahora));
  }
  return estados;
}
