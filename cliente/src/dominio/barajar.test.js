import { describe, it, expect } from 'vitest';
import { barajar, barajarOpciones, nuevaSemilla } from './barajar.js';

const lista = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

describe('barajar', () => {
  it('con la misma semilla da el mismo orden, para poder reanudar', () => {
    expect(barajar(lista, 12345)).toEqual(barajar(lista, 12345));
  });

  it('con semillas distintas da órdenes distintos', () => {
    expect(barajar(lista, 1)).not.toEqual(barajar(lista, 2));
  });

  it('no muta la entrada y conserva todos los elementos', () => {
    const copia = [...lista];
    const salida = barajar(lista, 7);
    expect(lista).toEqual(copia);
    expect([...salida].sort((a, b) => a - b)).toEqual(copia);
  });

  it('nuevaSemilla da un entero sin signo de 32 bits', () => {
    const s = nuevaSemilla();
    expect(Number.isInteger(s)).toBe(true);
    expect(s).toBeGreaterThanOrEqual(0);
    expect(s).toBeLessThan(2 ** 32);
  });
});

describe('barajarOpciones', () => {
  const opciones = [
    { id: 'o0', texto: 'Lyon' },
    { id: 'o1', texto: 'París' },
    { id: 'o2', texto: 'Marsella' },
    { id: 'o3', texto: 'Burdeos' }
  ];

  it('respeta bloquear_orden y devuelve la lista intacta', () => {
    const pregunta = { opciones, bloquear_orden: true };
    expect(barajarOpciones(pregunta, 99)).toEqual(opciones);
  });

  it('la correcta se sigue identificando bien después de barajar', () => {
    // Es la razón de que la correcta sea un identificador y no un índice.
    const pregunta = { opciones, bloquear_orden: false, correcta_id: 'o1' };
    const barajadas = barajarOpciones(pregunta, 4242);
    const correcta = barajadas.find((o) => o.id === pregunta.correcta_id);
    expect(correcta.texto).toBe('París');
  });
});
