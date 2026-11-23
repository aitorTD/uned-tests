/**
 * Día lógico.
 *
 * Todo se almacena en UTC. El día lógico va de las 04:00 a las 04:00 hora de
 * Europe/Madrid.
 *
 * De esto depende la regla principal del sistema: de cada pregunta, solo la
 * primera respuesta de cada día alimenta la planificación. Sin el corte, un
 * repaso a las 00:30 contaría como un día distinto del que acabas de vivir y
 * movería los intervalos dos veces.
 *
 * Si este módulo calcula mal, nada revienta: simplemente la planificación se
 * desvía y no te enteras. De ahí que sea puro y que se pruebe primero.
 */

export const ZONA = 'Europe/Madrid';
export const CORTE_HORA = 4;

const MS_POR_DIA = 86400000;

/**
 * @param {Date|string|number} instante Instante en UTC.
 * @returns {string} El día lógico como "AAAA-MM-DD".
 */
export function diaLogico(instante, { zona = ZONA, corteHora = CORTE_HORA } = {}) {
  const d = instante instanceof Date ? instante : new Date(instante);
  if (Number.isNaN(d.getTime())) {
    throw new TypeError(`diaLogico: instante inválido (${String(instante)})`);
  }

  // Intl resuelve el horario de verano por nosotros. hourCycle h23 evita que
  // la medianoche salga como "24", que es lo que hace hour12:false en algunos
  // motores.
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(d);

  const p = {};
  for (const { type, value } of partes) p[type] = value;

  // Aritmética de calendario sobre la fecha local ya resuelta. Se usa Date.UTC
  // a propósito: aquí ya no hay zonas, solo un día que a veces hay que restar.
  let ms = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day));
  if (Number(p.hour) < corteHora) ms -= MS_POR_DIA;

  return new Date(ms).toISOString().slice(0, 10);
}

/** ¿Caen los dos instantes en el mismo día lógico? */
export function mismoDiaLogico(a, b, opciones) {
  return diaLogico(a, opciones) === diaLogico(b, opciones);
}

/** Días completos entre dos días lógicos ("AAAA-MM-DD"). */
export function diasEntre(diaA, diaB) {
  return Math.round((Date.parse(`${diaB}T00:00:00Z`) - Date.parse(`${diaA}T00:00:00Z`)) / MS_POR_DIA);
}
