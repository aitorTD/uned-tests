/**
 * Barajado determinista.
 *
 * Determinista a partir de una semilla para poder reanudar una sesión con el
 * mismo orden de preguntas y de opciones.
 *
 * Nunca se devuelven índices: se reordenan objetos con `id` estable. Guardar
 * "índice de la correcta" y barajar el array es la trampa que deja la
 * corrección al revés sin dar ningún síntoma.
 */

/** Generador mulberry32: 32 bits de estado, suficiente y reproducible. */
function prng(semilla) {
  let a = semilla >>> 0;
  return function siguiente() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function nuevaSemilla() {
  return Math.floor(Math.random() * 4294967296) >>> 0;
}

/** Fisher-Yates. Devuelve un array nuevo; no muta la entrada. */
export function barajar(lista, semilla) {
  const siguiente = prng(semilla);
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(siguiente() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

/**
 * Baraja las opciones de una pregunta, respetando `bloquear_orden`.
 *
 * Se bloquea cuando las opciones no se pueden reordenar sin romper el sentido:
 * "todas las anteriores", "ninguna de las anteriores", "a y c son correctas".
 */
export function barajarOpciones(pregunta, semilla) {
  if (pregunta.bloquear_orden) return [...pregunta.opciones];
  return barajar(pregunta.opciones, semilla);
}
