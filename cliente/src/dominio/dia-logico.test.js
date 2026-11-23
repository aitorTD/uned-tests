import { describe, it, expect } from 'vitest';
import { diaLogico, mismoDiaLogico, diasEntre } from './dia-logico.js';

describe('diaLogico', () => {
  it('03:59 locales pertenecen al día anterior', () => {
    // 2026-11-23 03:59 en Madrid (CET, UTC+1) = 02:59 UTC
    expect(diaLogico('2026-11-23T02:59:00Z')).toBe('2026-11-22');
  });

  it('04:01 locales pertenecen al día que empieza', () => {
    expect(diaLogico('2026-11-23T03:01:00Z')).toBe('2026-11-23');
  });

  it('las 00:30 cuentan como el día que acabas de vivir', () => {
    // Es el caso que motiva el corte: repasar de madrugada no debe mover los
    // intervalos dos veces.
    expect(diaLogico('2026-11-22T23:30:00Z')).toBe('2026-11-22');
  });

  it('resuelve el horario de verano sin ayuda', () => {
    // En julio Madrid es CEST (UTC+2): 03:59 locales = 01:59 UTC.
    expect(diaLogico('2027-07-15T01:59:00Z')).toBe('2027-07-14');
    expect(diaLogico('2027-07-15T02:01:00Z')).toBe('2027-07-15');
  });

  it('no depende del reloj ni de la zona del cliente', () => {
    // El mismo instante, escrito con tres desplazamientos distintos.
    const mismoInstante = ['2026-11-23T03:01:00Z', '2026-11-23T04:01:00+01:00', '2026-11-22T22:01:00-05:00'];
    const dias = mismoInstante.map((t) => diaLogico(t));
    expect(new Set(dias).size).toBe(1);
    expect(dias[0]).toBe('2026-11-23');
  });

  it('acepta Date además de cadena', () => {
    expect(diaLogico(new Date('2026-11-23T03:01:00Z'))).toBe('2026-11-23');
  });

  it('rechaza un instante inválido en vez de devolver basura', () => {
    expect(() => diaLogico('no es una fecha')).toThrow(TypeError);
  });
});

describe('mismoDiaLogico', () => {
  it('la noche y la madrugada siguiente son el mismo día lógico', () => {
    expect(mismoDiaLogico('2026-11-22T22:00:00Z', '2026-11-23T02:30:00Z')).toBe(true);
  });

  it('antes y después del corte son días distintos', () => {
    expect(mismoDiaLogico('2026-11-23T02:59:00Z', '2026-11-23T03:01:00Z')).toBe(false);
  });
});

describe('diasEntre', () => {
  it('cuenta días completos', () => {
    expect(diasEntre('2026-11-20', '2026-11-23')).toBe(3);
    expect(diasEntre('2026-11-23', '2026-11-23')).toBe(0);
  });
});
