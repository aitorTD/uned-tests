import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { validarLote, limpiar, aImportar } from './esquema-importacion.js';
import { hashEnunciado } from './hash-enunciado.js';

const raiz = fileURLToPath(new URL('../../../', import.meta.url));
const leer = (ruta) => readFileSync(raiz + ruta, 'utf8');

const SAMPLE = leer('ejemplos/sample.json');
const ERRORES = leer('ejemplos/sample-errores.json');

describe('limpiar', () => {
  it('quita las vallas de código, que es el fallo número uno al pegar', () => {
    const pegado = '```json\n{"a":1}\n```';
    expect(limpiar(pegado)).toBe('{"a":1}');
  });

  it('quita el texto de cortesía de alrededor', () => {
    const pegado = 'Claro, aquí tienes las preguntas:\n{"a":1}\n¡Espero que te sirvan!';
    expect(limpiar(pegado)).toBe('{"a":1}');
  });

  it('deja en paz un JSON limpio', () => {
    expect(limpiar('{"a":1}')).toBe('{"a":1}');
  });
});

describe('sample.json — el caso de aceptación', () => {
  const informe = validarLote(SAMPLE);

  it('entra entero: 12 preguntas, 0 rechazos, 0 duplicadas', () => {
    expect(informe.erroresFichero).toEqual([]);
    expect(informe.rechazadas).toEqual([]);
    expect(informe.duplicadas).toEqual([]);
    expect(informe.aceptadas).toHaveLength(12);
    expect(informe.ok).toBe(true);
  });

  it('acepta los casos límite legales: 2 opciones y 6 opciones', () => {
    const tamanos = informe.aceptadas.map((p) => p.opciones.length);
    expect(Math.min(...tamanos)).toBe(2);
    expect(Math.max(...tamanos)).toBe(6);
  });

  it('respeta el orden bloqueado y la reserva declarados en el fichero', () => {
    expect(informe.aceptadas.filter((p) => p.bloquear_orden)).toHaveLength(2);
    expect(informe.aceptadas.filter((p) => p.reserva)).toHaveLength(2);
  });

  it('convierte el índice en identificador de opción una sola vez', () => {
    const primera = informe.aceptadas[0];
    expect(primera.correcta_id).toBe('o1');
    expect(primera.opciones.find((o) => o.id === primera.correcta_id).texto).toBe('París');
    expect(primera).not.toHaveProperty('correcta');
  });

  it('anuncia que hay que crear la asignatura y el tema', () => {
    expect(informe.crear.asignatura.id).toBe('zz-fixtures');
    expect(informe.crear.tema.id).toBe('t01-formas-validas');
  });

  it('reutiliza asignatura y tema si ya están en el catálogo', () => {
    const conCatalogo = validarLote(SAMPLE, {
      catalogo: {
        asignaturas: new Set(['zz-fixtures']),
        temas: new Set(['zz-fixtures\u0000t01-formas-validas'])
      }
    });
    expect(conCatalogo.crear.asignatura).toBeNull();
    expect(conCatalogo.crear.tema).toBeNull();
  });

  it('ninguna de sus 12 preguntas se marca por contexto ausente', () => {
    // El detector tiene que ser estrecho: "¿cuáles de los siguientes son
    // primos: 2, 3 y 5?" es respondible y no debe marcarse.
    expect(informe.aceptadas.filter((p) => p.revisar)).toHaveLength(0);
  });
});

describe('sample-errores.json — la prueba del validador', () => {
  const informe = validarLote(ERRORES);

  it('se rechaza entero: no entra ni una pregunta', () => {
    // Lo que el fixture afirma en su cabecera: "si entra aunque sea una sola
    // pregunta, el validador está mal".
    expect(informe.ok).toBe(false);
    expect(aImportar(informe)).toHaveLength(0);
  });

  it('tres preguntas pasan su validación individual, y aun así no entran', () => {
    // Es la distinción que importa: la 8 solo es duplicada si existe el
    // original, la 9 es un aviso y no un rechazo, y el único defecto de la 10 es
    // ser la décima de un fichero que declara nueve, que es un error de fichero.
    // El descuadre aborta el lote entero de todas formas.
    expect(informe.aceptadas).toHaveLength(3);
    expect(aImportar(informe)).toEqual([]);
  });

  it('detecta el descuadre de "declaradas", que delata un lote cortado', () => {
    expect(informe.erroresFichero.join(' ')).toMatch(/declaradas/);
  });

  it('NO para en el primer error: enumera todos los motivos a la vez', () => {
    // Si parase, arreglarías el descuadre, reimportarías, y descubrirías el
    // siguiente defecto. Nueve veces seguidas.
    expect(informe.rechazadas.length).toBeGreaterThanOrEqual(7);
  });

  const motivos = () => informe.rechazadas.map((r) => `${r.numero}: ${r.motivo}`).join('\n');

  it('una sola opción: el mínimo son dos', () => {
    expect(motivos()).toMatch(/^1: Tiene 1 opciones/m);
  });

  it('siete opciones: el máximo son seis', () => {
    expect(motivos()).toMatch(/^2: Tiene 7 opciones/m);
  });

  it('índice de la correcta fuera de rango', () => {
    expect(motivos()).toMatch(/^3: "correcta" apunta al índice 4 y hay 4 opciones/m);
  });

  it('dos opciones idénticas en la misma pregunta', () => {
    expect(motivos()).toMatch(/^4: Hay dos opciones idénticas/m);
  });

  it('opción vacía', () => {
    expect(motivos()).toMatch(/^5: Alguna opción está vacía/m);
  });

  it('enunciado vacío', () => {
    expect(motivos()).toMatch(/^6: El enunciado está vacío/m);
  });

  it('falta la justificación, que es obligatoria', () => {
    expect(motivos()).toMatch(/^7: Falta "justificacion"/m);
  });

  it('el duplicado se cuenta aparte de los rechazos, no entra y no rompe el lote', () => {
    const conSampleYaImportado = validarLote(ERRORES, {
      hashesExistentes: new Set([hashEnunciado('¿Cuál es la capital de Francia?')])
    });
    const dup = conSampleYaImportado.duplicadas.find((d) => d.numero === 8);
    expect(dup).toBeDefined();
    expect(conSampleYaImportado.rechazadas.some((r) => r.numero === 8)).toBe(false);
  });

  it('el contexto ausente es un aviso, no un rechazo', () => {
    // "Según el texto anterior, ¿qué afirmación es correcta sobre la figura 3?"
    expect(informe.avisos.some((a) => a.numero === 9 && /material que no está delante/.test(a.motivo))).toBe(true);
    expect(informe.rechazadas.some((r) => r.numero === 9)).toBe(false);
  });

  it('corregido el descuadre, la de contexto ausente entra marcada para revisión', () => {
    const corregido = JSON.parse(limpiar(ERRORES));
    corregido.declaradas = corregido.preguntas.length;
    const informe2 = validarLote(JSON.stringify(corregido));
    const marcadas = informe2.aceptadas.filter((p) => p.revisar);
    expect(marcadas).toHaveLength(1);
    expect(marcadas[0].enunciado).toMatch(/Según el texto anterior/);
  });

  it('el desglose por categoría es 7 rechazos + 1 duplicada + 1 aviso de revisión + 1 error de fichero', () => {
    // La pregunta 10 es la décima de un fichero que declara 9: su defecto es
    // de fichero, no de pregunta, así que no aparece como rechazo.
    const conSample = validarLote(ERRORES, {
      hashesExistentes: new Set([hashEnunciado('¿Cuál es la capital de Francia?')])
    });
    expect(conSample.rechazadas).toHaveLength(7);
    expect(conSample.duplicadas).toHaveLength(1);
    expect(conSample.avisos.filter((a) => /material que no está delante/.test(a.motivo))).toHaveLength(1);
    expect(conSample.erroresFichero.some((e) => /declaradas/.test(e))).toBe(true);
  });
});

describe('errores de fichero', () => {
  const base = () => JSON.parse(limpiar(SAMPLE));

  it('rechaza un texto que no es JSON, sin intentar arreglarlo', () => {
    const informe = validarLote('esto no es json, pregunta 1: la capital de Francia es Paris');
    expect(informe.ok).toBe(false);
    expect(informe.erroresFichero.join(' ')).toMatch(/no es JSON válido/);
  });

  it('rechaza un formato desconocido', () => {
    const d = base();
    d.formato = 'otra-cosa';
    expect(validarLote(JSON.stringify(d)).erroresFichero.join(' ')).toMatch(/formato/);
  });

  it('rechaza una versión no reconocida', () => {
    const d = base();
    d.version = 2;
    expect(validarLote(JSON.stringify(d)).erroresFichero.join(' ')).toMatch(/Versión de formato/);
  });

  it('rechaza un id de tema con la forma incorrecta', () => {
    const d = base();
    d.tema.id = 'Tema 3: Memoria';
    expect(validarLote(JSON.stringify(d)).erroresFichero.join(' ')).toMatch(/tema\.id/);
  });

  it('rechaza una fecha de examen que no es AAAA-MM-DD', () => {
    const d = base();
    d.asignatura.fecha_examen = '20 de enero';
    expect(validarLote(JSON.stringify(d)).erroresFichero.join(' ')).toMatch(/fecha_examen/);
  });

  it('un texto vacío no revienta', () => {
    expect(validarLote('').ok).toBe(false);
  });
});

describe('normalizaciones que avisan pero no rechazan', () => {
  const base = () => JSON.parse(limpiar(SAMPLE));

  it('traduce la letra de "correcta" al índice', () => {
    const d = base();
    d.preguntas[0].correcta = 'b';
    const informe = validarLote(JSON.stringify(d));
    expect(informe.aceptadas[0].correcta_id).toBe('o1');
    expect(informe.avisos.some((a) => /letra "b"/.test(a.motivo))).toBe(true);
  });

  it('quita el prefijo de letra del texto de la opción', () => {
    // Si no, al barajar verías "c) a) Madrid".
    const d = base();
    d.preguntas[0].opciones = ['a) Lyon', 'b) París', 'c) Marsella', 'd) Burdeos'];
    const informe = validarLote(JSON.stringify(d));
    expect(informe.aceptadas[0].opciones.map((o) => o.texto)).toEqual(['Lyon', 'París', 'Marsella', 'Burdeos']);
    expect(informe.avisos.some((a) => /prefijo de letra/.test(a.motivo))).toBe(true);
  });

  it('bloquea el orden al detectar "ninguna de las anteriores"', () => {
    const d = base();
    d.preguntas[0].opciones = ['Lyon', 'Marsella', 'Burdeos', 'Ninguna de las anteriores'];
    d.preguntas[0].correcta = 3;
    delete d.preguntas[0].bloquear_orden;
    const informe = validarLote(JSON.stringify(d));
    expect(informe.aceptadas[0].bloquear_orden).toBe(true);
    expect(informe.avisos.some((a) => /se bloquea el orden/.test(a.motivo))).toBe(true);
  });

  it('avisa de Markdown sin rechazar', () => {
    const d = base();
    d.preguntas[0].enunciado = '¿Cuál es la capital de **Francia**?';
    const informe = validarLote(JSON.stringify(d));
    expect(informe.aceptadas).toHaveLength(12);
    expect(informe.avisos.some((a) => /Markdown o LaTeX/.test(a.motivo))).toBe(true);
  });

  it('detecta duplicados dentro del propio lote', () => {
    const d = base();
    d.preguntas.push({ ...d.preguntas[0] });
    d.declaradas = d.preguntas.length;
    const informe = validarLote(JSON.stringify(d));
    expect(informe.duplicadas).toHaveLength(1);
    expect(informe.duplicadas[0].motivo).toMatch(/dentro del propio lote/);
    expect(informe.aceptadas).toHaveLength(12);
  });

  it('ignora campos que no conoce, como el "_defecto" de los fixtures', () => {
    const d = base();
    d.preguntas[0]._defecto = 'una nota cualquiera';
    expect(validarLote(JSON.stringify(d)).aceptadas).toHaveLength(12);
  });
});
