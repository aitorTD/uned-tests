import { describe, it, expect } from 'vitest';
import { recalcular, eventosQueCuentan } from './programacion.js';

let n = 0;
const ev = (campos) => ({
  id: `e${++n}`,
  tipo: 'respuesta',
  pregunta_id: 'p1',
  tipo_sesion: 'a_medida',
  resultado: 'acierto',
  ...campos
});

const AHORA = '2026-11-23T12:00:00Z';

describe('eventosQueCuentan', () => {
  it('la segunda respuesta del mismo día no cuenta', () => {
    // Es la regla que resuelve la contradicción central: machacar un tema es
    // gratis porque las repeticiones del día son refuerzo, no espaciado.
    const eventos = [
      ev({ ts_utc: '2026-11-20T10:00:00Z', dia_logico: '2026-11-20', resultado: 'fallo' }),
      ev({ ts_utc: '2026-11-20T10:05:00Z', dia_logico: '2026-11-20', resultado: 'acierto' }),
      ev({ ts_utc: '2026-11-20T10:09:00Z', dia_logico: '2026-11-20', resultado: 'acierto' })
    ];
    const cuentan = eventosQueCuentan(eventos);
    expect(cuentan).toHaveLength(1);
    expect(cuentan[0].resultado).toBe('fallo');
  });

  it('cuarenta respuestas en una noche mueven la planificación una sola vez', () => {
    const eventos = Array.from({ length: 40 }, (_, i) =>
      ev({ ts_utc: `2026-11-20T10:${String(i).padStart(2, '0')}:00Z`, dia_logico: '2026-11-20' })
    );
    expect(eventosQueCuentan(eventos)).toHaveLength(1);
  });

  it('un día distinto sí cuenta', () => {
    const eventos = [
      ev({ ts_utc: '2026-11-20T10:00:00Z', dia_logico: '2026-11-20' }),
      ev({ ts_utc: '2026-11-21T10:00:00Z', dia_logico: '2026-11-21' })
    ];
    expect(eventosQueCuentan(eventos)).toHaveLength(2);
  });

  it('los eventos de simulacro no cuentan nunca', () => {
    const eventos = [
      ev({ ts_utc: '2026-11-20T10:00:00Z', dia_logico: '2026-11-20', tipo_sesion: 'simulacro', resultado: 'fallo' })
    ];
    expect(eventosQueCuentan(eventos)).toHaveLength(0);
  });

  it('calcula el día lógico si el evento no lo trae', () => {
    const eventos = [ev({ ts_utc: '2026-11-23T02:00:00Z' })];
    expect(eventosQueCuentan(eventos)).toHaveLength(1);
    const estado = recalcular('p1', eventos, AHORA);
    expect(estado.dia_ultimo).toBe('2026-11-22');
  });
});

describe('recalcular', () => {
  it('una pregunta sin eventos sale como nunca vista, no como error', () => {
    const estado = recalcular('p1', [], AHORA);
    expect(estado.vista).toBe(false);
    expect(estado.ultimo_resultado).toBeNull();
    expect(estado.dias_desde).toBeNull();
  });

  it('una anulación deja el estado como estaba antes del evento anulado', () => {
    // Es el mecanismo de la cuarentena: no hay operación inversa, se recalcula
    // desde cero sin el evento malo.
    const bueno = ev({ ts_utc: '2026-11-20T10:00:00Z', dia_logico: '2026-11-20', resultado: 'acierto' });
    const malo = ev({ ts_utc: '2026-11-21T10:00:00Z', dia_logico: '2026-11-21', resultado: 'fallo' });

    const conFalloMalo = recalcular('p1', [bueno, malo], AHORA);
    expect(conFalloMalo.ultimo_resultado).toBe('fallo');
    expect(conFalloMalo.fallos).toBe(1);

    const anulacion = { id: 'a1', tipo: 'anulacion', pregunta_id: 'p1', anula_evento_id: malo.id, ts_utc: '2026-11-21T10:01:00Z' };
    const revertido = recalcular('p1', [bueno, malo, anulacion], AHORA);

    const soloBueno = recalcular('p1', [bueno], AHORA);
    expect(revertido.ultimo_resultado).toBe(soloBueno.ultimo_resultado);
    expect(revertido.fallos).toBe(0);
    expect(revertido.repeticiones).toBe(soloBueno.repeticiones);
    expect(revertido.dia_ultimo).toBe(soloBueno.dia_ultimo);
  });

  it('anular la primera del día ascasciende a la siguiente, no deja el día vacío', () => {
    const primera = ev({ ts_utc: '2026-11-20T10:00:00Z', dia_logico: '2026-11-20', resultado: 'fallo' });
    const segunda = ev({ ts_utc: '2026-11-20T10:05:00Z', dia_logico: '2026-11-20', resultado: 'acierto' });
    const anulacion = { id: 'a2', tipo: 'anulacion', pregunta_id: 'p1', anula_evento_id: primera.id, ts_utc: '2026-11-20T10:06:00Z' };

    const estado = recalcular('p1', [primera, segunda, anulacion], AHORA);
    expect(estado.repeticiones).toBe(1);
    expect(estado.ultimo_resultado).toBe('acierto');
  });

  it('recalcular dos veces da lo mismo: es una función del historial', () => {
    const eventos = [
      ev({ ts_utc: '2026-11-20T10:00:00Z', dia_logico: '2026-11-20', resultado: 'fallo' }),
      ev({ ts_utc: '2026-11-21T10:00:00Z', dia_logico: '2026-11-21', resultado: 'acierto' })
    ];
    expect(recalcular('p1', eventos, AHORA)).toEqual(recalcular('p1', [...eventos].reverse(), AHORA));
  });

  it('cuenta los días desde la última vez que la respondiste', () => {
    const eventos = [ev({ ts_utc: '2026-11-20T10:00:00Z', dia_logico: '2026-11-20' })];
    expect(recalcular('p1', eventos, AHORA).dias_desde).toBe(3);
  });

  it('v1 no programa fechas: no hay vencimiento que calcular', () => {
    // ts-fsrs está aplazado y los tres cubos no calculan intervalos, así que
    // el estado no puede inventarse un vence_el que nadie produce.
    const estado = recalcular('p1', [ev({ ts_utc: '2026-11-20T10:00:00Z', dia_logico: '2026-11-20' })], AHORA);
    expect(estado).not.toHaveProperty('vence_el');
    expect(estado).not.toHaveProperty('intervalo_dias');
    expect(estado.algoritmo).toBe('tres-cubos');
  });
});
