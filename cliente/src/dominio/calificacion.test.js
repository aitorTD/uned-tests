import { describe, it, expect } from 'vitest';
import { calcularNota, contar } from './calificacion.js';

const respuestas = (a, f, b) => [
  ...Array(a).fill({ resultado: 'acierto' }),
  ...Array(f).fill({ resultado: 'fallo' }),
  ...Array(b).fill({ resultado: 'blanco' })
];

describe('contar', () => {
  it('cuenta los blancos aparte de los fallos', () => {
    expect(contar(respuestas(5, 3, 2))).toEqual({ aciertos: 5, fallos: 3, blancos: 2, total: 10 });
  });
});

describe('calcularNota', () => {
  const fraccion = { tipo: 'fraccion_errores', divisor: 3, n_opciones: 4 };

  it('aplica la fracción de errores de la UNED', () => {
    // (30 - 9/3) / 40 * 10 = 6.75
    const r = calcularNota(contar(respuestas(30, 9, 1)), fraccion);
    expect(r.nota).toBeCloseTo(6.75, 10);
  });

  it('los blancos no puntúan ni penalizan', () => {
    const sinBlancos = calcularNota(contar(respuestas(10, 5, 0)), fraccion);
    const conBlancos = calcularNota(contar(respuestas(10, 5, 10)), fraccion);
    // La misma cantidad de aciertos y fallos, más blancos: la nota baja solo
    // porque el total crece, nunca porque los blancos resten.
    expect(conBlancos.nota).toBeLessThan(sinBlancos.nota);
    expect(conBlancos.blancos).toBe(10);
    const soloBlancos = calcularNota(contar(respuestas(0, 0, 10)), fraccion);
    expect(soloBlancos.nota).toBe(0);
  });

  it('nunca devuelve una nota negativa', () => {
    const r = calcularNota(contar(respuestas(0, 10, 0)), fraccion);
    expect(r.nota).toBe(0);
  });

  it('sin penalización ignora los fallos', () => {
    const r = calcularNota(contar(respuestas(5, 5, 0)), { tipo: 'sin_penalizacion' });
    expect(r.nota).toBeCloseTo(5, 10);
  });

  it('con la regla "otra" no calcula nota pero sí devuelve los recuentos', () => {
    const r = calcularNota(contar(respuestas(5, 2, 1)), { tipo: 'otra', descripcion: 'Dos partes' });
    expect(r.nota).toBeNull();
    expect(r.descripcion).toBe('Dos partes');
    expect(r.aciertos).toBe(5);
  });

  it('rechaza un divisor inválido en vez de dividir por cero', () => {
    expect(() => calcularNota(contar(respuestas(1, 1, 0)), { tipo: 'fraccion_errores', divisor: 0 })).toThrow(RangeError);
  });

  it('rechaza un tipo desconocido', () => {
    expect(() => calcularNota(contar(respuestas(1, 0, 0)), { tipo: 'inventado' })).toThrow(RangeError);
  });

  it('un simulacro sin responder no revienta', () => {
    expect(calcularNota(contar([]), fraccion).nota).toBeNull();
  });
});
