import { describe, it, expect } from 'vitest';
import { ordenarSeleccion, componerOrden } from './orden.js';

const pregunta = (id) => ({ id, asignatura_id: 'a', tema_id: 't' });

const estado = (campos = {}) => ({
  vista: true,
  repeticiones: 1,
  fallos: 0,
  ultimo_resultado: 'acierto',
  dias_desde: 0,
  ...campos
});

describe('ordenarSeleccion', () => {
  it('pone las falladas primero, luego las nunca vistas, luego las vistas', () => {
    const preguntas = [pregunta('vista'), pregunta('nueva'), pregunta('fallada')];
    const estados = new Map([
      ['vista', estado({ dias_desde: 1 })],
      ['fallada', estado({ ultimo_resultado: 'fallo', fallos: 1 })]
    ]);
    const orden = ordenarSeleccion(preguntas, estados, { semilla: 1 }).map((p) => p.id);
    expect(orden).toEqual(['fallada', 'nueva', 'vista']);
  });

  it('entre las falladas, primero la que has fallado más veces', () => {
    const preguntas = [pregunta('una'), pregunta('tres')];
    const estados = new Map([
      ['una', estado({ ultimo_resultado: 'fallo', fallos: 1 })],
      ['tres', estado({ ultimo_resultado: 'fallo', fallos: 3 })]
    ]);
    expect(ordenarSeleccion(preguntas, estados, { semilla: 5 }).map((p) => p.id)).toEqual(['tres', 'una']);
  });

  it('entre las vistas, primero la que lleva más tiempo sin verse', () => {
    const preguntas = [pregunta('reciente'), pregunta('antigua')];
    const estados = new Map([
      ['reciente', estado({ dias_desde: 1 })],
      ['antigua', estado({ dias_desde: 20 })]
    ]);
    expect(ordenarSeleccion(preguntas, estados, { semilla: 5 }).map((p) => p.id)).toEqual(['antigua', 'reciente']);
  });

  it('una pregunta sin estado cuenta como nunca vista', () => {
    const preguntas = [pregunta('vista'), pregunta('sin-estado')];
    const estados = new Map([['vista', estado({ dias_desde: 1 })]]);
    expect(ordenarSeleccion(preguntas, estados, { semilla: 1 }).map((p) => p.id)).toEqual(['sin-estado', 'vista']);
  });

  it('con la misma semilla el orden es reproducible', () => {
    const preguntas = Array.from({ length: 12 }, (_, i) => pregunta(`p${i}`));
    const estados = new Map();
    expect(ordenarSeleccion(preguntas, estados, { semilla: 77 })).toEqual(
      ordenarSeleccion(preguntas, estados, { semilla: 77 })
    );
  });

  it('no pierde ni duplica preguntas', () => {
    const preguntas = Array.from({ length: 30 }, (_, i) => pregunta(`p${i}`));
    const estados = new Map(
      preguntas.slice(0, 10).map((p, i) => [p.id, estado({ ultimo_resultado: i % 2 ? 'fallo' : 'acierto', dias_desde: i })])
    );
    const orden = ordenarSeleccion(preguntas, estados, { semilla: 3 });
    expect(orden).toHaveLength(30);
    expect(new Set(orden.map((p) => p.id)).size).toBe(30);
  });
});

describe('componerOrden', () => {
  it('el vencimiento es prioridad, no filtro: ordena el conjunto entero y coge N', () => {
    // Pides 3 y solo hay 1 fallada: te da la fallada y completa con el resto,
    // sin fallar ni devolverte menos en silencio.
    const preguntas = [pregunta('a'), pregunta('b'), pregunta('fallada'), pregunta('c')];
    const estados = new Map([['fallada', estado({ ultimo_resultado: 'fallo', fallos: 2 })]]);
    const tres = componerOrden(preguntas, estados, 3, { semilla: 1 });
    expect(tres).toHaveLength(3);
    expect(tres[0].id).toBe('fallada');
  });

  it('pedir más de las que hay devuelve todas, no falla', () => {
    const preguntas = [pregunta('a'), pregunta('b')];
    expect(componerOrden(preguntas, new Map(), 50, { semilla: 1 })).toHaveLength(2);
  });
});
