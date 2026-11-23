/**
 * El orden dentro de la selección.
 *
 * ES EL ÚNICO SITIO donde vive la política de orden. Ningún componente de
 * interfaz importa este módulo ni la librería del planificador: la interfaz
 * pide una sesión a la capa de datos y recibe una lista.
 *
 * v1: heurística de tres cubos.
 *   1. falladas       — su último resultado fue un fallo
 *   2. nunca vistas   — sin ningún evento que cuente
 *   3. vistas         — las demás, las más antiguas primero
 *
 * Aleatorio dentro de los cubos 1 y 2. El cubo 3 va por antigüedad, porque es
 * lo que lo define; el azar solo deshace empates del mismo día.
 *
 * Así "lo fallado se prioriza" sale del propio orden, sin lista de falladas ni
 * reglas aparte. El vencimiento es prioridad, no filtro: se ordena el conjunto
 * candidato ENTERO y luego se cogen N, porque casi nunca habrá exactamente N
 * preguntas que "toquen".
 */

import { barajar } from './barajar.js';

export function ordenarSeleccion(preguntas, estados, { semilla = 1 } = {}) {
  const falladas = [];
  const nuevas = [];
  const vistas = [];

  for (const p of preguntas) {
    const estado = estados instanceof Map ? estados.get(p.id) : estados?.[p.id];
    if (!estado || !estado.vista) nuevas.push(p);
    else if (estado.ultimo_resultado === 'fallo') falladas.push({ p, estado });
    else vistas.push({ p, estado });
  }

  // Dentro de las falladas, primero las que has fallado más veces.
  const falladasOrdenadas = barajar(falladas, semilla)
    .sort((a, b) => b.estado.fallos - a.estado.fallos)
    .map((x) => x.p);

  // Las vistas, las más antiguas primero; el barajado previo deshace empates.
  const vistasOrdenadas = barajar(vistas, semilla ^ 0x9e3779b9)
    .sort((a, b) => (b.estado.dias_desde ?? 0) - (a.estado.dias_desde ?? 0))
    .map((x) => x.p);

  return [...falladasOrdenadas, ...barajar(nuevas, semilla ^ 0x85ebca6b), ...vistasOrdenadas];
}

/** Compone la selección: ordena el candidato entero y coge N. */
export function componerOrden(preguntas, estados, n, opciones) {
  const ordenadas = ordenarSeleccion(preguntas, estados, opciones);
  return typeof n === 'number' ? ordenadas.slice(0, n) : ordenadas;
}
