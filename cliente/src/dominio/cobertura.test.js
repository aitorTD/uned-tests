import { describe, it, expect } from 'vitest';
import { cobertura } from './cobertura.js';

const AHORA = '2026-11-23T12:00:00Z';
const p = (id, campos = {}) => ({ id, asignatura_id: 'a', tema_id: 't1', reserva: false, ...campos });
const resp = (preguntaId, resultado, dia, tipoSesion = 'a_medida') => ({
  id: `e-${preguntaId}-${dia}`,
  tipo: 'respuesta',
  pregunta_id: preguntaId,
  resultado,
  dia_logico: dia,
  ts_utc: `${dia}T10:00:00Z`,
  tipo_sesion: tipoSesion
});

describe('cobertura', () => {
  it('cuenta vistas sobre el total del tema', () => {
    const preguntas = [p('1'), p('2'), p('3'), p('4')];
    const eventos = [resp('1', 'acierto', '2026-11-20'), resp('2', 'fallo', '2026-11-20')];
    const [fila] = cobertura(preguntas, eventos, AHORA);
    expect(fila.total).toBe(4);
    expect(fila.vistas).toBe(2);
  });

  it('el acierto es el del ÚLTIMO evento, no la media histórica', () => {
    // Un tema que dominabas en octubre y se te ha caído tiene que salir mal
    // ahora, no aprobado de media.
    const preguntas = [p('1')];
    const eventos = [
      resp('1', 'acierto', '2026-10-01'),
      resp('1', 'acierto', '2026-10-15'),
      resp('1', 'fallo', '2026-11-20')
    ];
    const [fila] = cobertura(preguntas, eventos, AHORA);
    expect(fila.acierto_ultima_pasada).toBe(0);
  });

  it('las preguntas de reserva no entran en el total', () => {
    // Si contaran, ningún tema llegaría nunca al 100 %, porque no se pueden
    // cubrir desde una sesión normal.
    const preguntas = [p('1'), p('2'), p('r', { reserva: true })];
    const [fila] = cobertura(preguntas, [resp('1', 'acierto', '2026-11-20')], AHORA);
    expect(fila.total).toBe(2);
  });

  it('los eventos de simulacro sí cuentan como vistas', () => {
    // No alimentan la planificación, pero la pregunta la viste.
    const preguntas = [p('1')];
    const eventos = [resp('1', 'acierto', '2026-11-20', 'simulacro')];
    const [fila] = cobertura(preguntas, eventos, AHORA);
    expect(fila.vistas).toBe(1);
  });

  it('un tema sin ninguna pregunta respondida sale con vistas 0, no con un error', () => {
    const [fila] = cobertura([p('1'), p('2')], [], AHORA);
    expect(fila.vistas).toBe(0);
    expect(fila.acierto_ultima_pasada).toBeNull();
    expect(fila.dias_desde).toBeNull();
  });

  it('dias_desde es el del evento más reciente del tema', () => {
    const preguntas = [p('1'), p('2')];
    const eventos = [resp('1', 'acierto', '2026-11-10'), resp('2', 'fallo', '2026-11-21')];
    const [fila] = cobertura(preguntas, eventos, AHORA);
    expect(fila.dias_desde).toBe(2);
  });

  it('separa por tema y por asignatura', () => {
    const preguntas = [p('1'), p('2', { tema_id: 't2' }), p('3', { asignatura_id: 'b', tema_id: 't1' })];
    expect(cobertura(preguntas, [], AHORA)).toHaveLength(3);
  });

  it('nunca devuelve un porcentaje único de cobertura', () => {
    // Un agregado sube mientras aprendes menos: ves una pregunta de cada tema
    // y marcas el 100 %. Las tres columnas van juntas o no van.
    const filas = cobertura([p('1')], [], AHORA);
    expect(Array.isArray(filas)).toBe(true);
    for (const fila of filas) {
      expect(Object.keys(fila).sort()).toEqual(
        ['acierto_ultima_pasada', 'asignatura_id', 'dias_desde', 'tema_id', 'total', 'vistas'].sort()
      );
    }
  });
});
