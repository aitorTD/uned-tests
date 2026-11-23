/**
 * Cobertura: la única vista que mira el programa, no el banco de preguntas.
 *
 * El examen muestrea el programa. El planificador ordena lo que existe: si de un
 * tema solo se generaron ocho preguntas, las ocho estarán perfectamente
 * programadas y el tema seguirá sin estudiar. Esa ceguera no la cubre ninguna
 * otra pieza.
 *
 * Las tres columnas van juntas o no van. Un porcentaje único de cobertura sube
 * mientras aprendes menos —ves una pregunta de cada tema y marcas el 100 %— y es
 * la peor clase de métrica que puede tener un sistema de estudio. Este módulo
 * NO devuelve nunca un agregado de cobertura.
 */

import { diaLogico, diasEntre } from './dia-logico.js';

export function cobertura(preguntas, eventos, ahora = new Date()) {
  const hoy = diaLogico(ahora);

  // Último evento por pregunta. Los de simulacro SÍ cuentan como vista: viste
  // la pregunta. Lo que no cuentan es para la programación, y de eso se ocupa
  // programacion.js.
  const ultimoPorPregunta = new Map();
  for (const e of eventos) {
    if (e.tipo !== 'respuesta') continue;
    const previo = ultimoPorPregunta.get(e.pregunta_id);
    if (!previo || Date.parse(e.ts_utc) > Date.parse(previo.ts_utc)) {
      ultimoPorPregunta.set(e.pregunta_id, e);
    }
  }

  const porTema = new Map();
  for (const p of preguntas) {
    // La reserva no entra en el total: nunca se puede cubrir desde una sesión
    // normal, así que si contara, ningún tema llegaría al 100 %.
    if (p.reserva) continue;

    const clave = `${p.asignatura_id}\u0000${p.tema_id}`;
    if (!porTema.has(clave)) {
      porTema.set(clave, {
        asignatura_id: p.asignatura_id,
        tema_id: p.tema_id,
        total: 0,
        vistas: 0,
        aciertos_ultima: 0,
        dia_ultimo: null
      });
    }
    const fila = porTema.get(clave);
    fila.total++;

    const ultimo = ultimoPorPregunta.get(p.id);
    if (!ultimo) continue;

    fila.vistas++;
    if (ultimo.resultado === 'acierto') fila.aciertos_ultima++;

    const dia = ultimo.dia_logico ?? diaLogico(ultimo.ts_utc);
    if (fila.dia_ultimo === null || dia > fila.dia_ultimo) fila.dia_ultimo = dia;
  }

  return [...porTema.values()].map((f) => ({
    asignatura_id: f.asignatura_id,
    tema_id: f.tema_id,
    total: f.total,
    vistas: f.vistas,
    // El acierto es el del ÚLTIMO evento de cada pregunta, no la media
    // histórica. La media esconde justo lo que buscas: un tema que dominabas en
    // octubre y se te ha caído.
    acierto_ultima_pasada: f.vistas === 0 ? null : f.aciertos_ultima / f.vistas,
    dias_desde: f.dia_ultimo === null ? null : diasEntre(f.dia_ultimo, hoy)
  }));
}
