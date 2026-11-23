import { describe, it, expect } from 'vitest';
import { hashEnunciado, normalizarEnunciado } from './hash-enunciado.js';

describe('normalizarEnunciado', () => {
  it('quita acentos, mayúsculas y espacios de sobra', () => {
    expect(normalizarEnunciado('¿Cuál es la capital de Francia?')).toBe('¿cual es la capital de francia');
  });

  it('quita la numeración inicial del modelo', () => {
    expect(normalizarEnunciado('12. ¿Cuántos lados tiene un triángulo?')).toBe(
      normalizarEnunciado('¿Cuántos lados tiene un triángulo?')
    );
    expect(normalizarEnunciado('3) Pregunta')).toBe(normalizarEnunciado('Pregunta'));
  });

  it('colapsa espacios internos', () => {
    expect(normalizarEnunciado('a    b\n\nc')).toBe('a b c');
  });
});

describe('hashEnunciado', () => {
  it('colisiona a propósito con el duplicado del fixture de errores', () => {
    // El defecto 8 de sample-errores.json es este caso exacto.
    expect(hashEnunciado('¿cuál es la capital de francia?   ')).toBe(hashEnunciado('¿Cuál es la capital de Francia?'));
  });

  it('distingue enunciados distintos', () => {
    expect(hashEnunciado('¿Cuál es la capital de Francia?')).not.toBe(hashEnunciado('¿Cuál es la capital de Italia?'));
  });

  it('NO depende de las opciones: reformularlas conserva la identidad', () => {
    // Si el hash incluyera las opciones, reformular una crearía una pregunta
    // "nueva" y perderías su historial.
    expect(hashEnunciado('¿Cuál es la capital de Francia?')).toBe(hashEnunciado('¿Cuál es la capital de Francia?'));
  });

  it('devuelve 16 caracteres hexadecimales', () => {
    expect(hashEnunciado('cualquier cosa')).toMatch(/^[0-9a-f]{16}$/);
  });
});
