/**
 * Validador del formato de importación.
 *
 * Especificación normativa: docs/formato-importacion.md. Si este fichero y ese
 * documento divergen, manda el documento.
 *
 * Tres pasos. El tercero es el que atrapa la basura de verdad, y JSON.parse no
 * lo hace:
 *   1. limpieza previa: vallas de código y texto de cortesía;
 *   2. JSON válido. Si no lo es, no se importa nada y se muestra el error. NO
 *      hay parser tolerante: volver a pedírselo al modelo cuesta segundos, un
 *      parser heurístico cuesta horas y falla en silencio;
 *   3. validación semántica, pregunta a pregunta.
 *
 * REGLA QUE LO DISTINGUE de un validador normal: no para en el primer error.
 * Aunque `declaradas` no cuadre y el fichero ya esté rechazado, recorre todas
 * las preguntas y devuelve todos los motivos. Sin esto arreglas un defecto,
 * reimportas, y descubres el siguiente, una y otra vez.
 */

import { hashEnunciado } from './hash-enunciado.js';

/**
 * `aceptadas` son las preguntas que pasaron SU validación individual.
 * `ok` dice si la importación puede seguir adelante.
 *
 * No es lo mismo, y confundirlos es un error con consecuencias: un fichero con
 * `declaradas` descuadrado tiene preguntas perfectamente válidas y aun así no
 * entra ninguna, porque el descuadre delata que el lote viene cortado. Usa
 * `aImportar()` para saber qué se guarda de verdad; `aceptadas` es para la
 * previsualización.
 */
export function aImportar(informe) {
  return informe.ok ? informe.aceptadas : [];
}

export const FORMATO = 'uned-tests/importacion';
export const VERSION = 1;
export const MAX_PREGUNTAS = 200;

const RE_ID = /^[a-z0-9][a-z0-9-]{1,48}$/;
const RE_LETRA = /^[a-f]$/i;
const RE_PREFIJO_OPCION = /^\s*[a-f]\s*[).\-–]\s+/i;
const RE_MARCADO = /(\*\*|__|\$\$|\\\(|\\frac|\\begin\{|`)/;

// Fórmulas que delatan una pregunta imposible de responder sin material que no
// está delante. Lista corta a propósito: un detector amplio marcaría preguntas
// buenas ("¿cuáles de los siguientes son primos: 2, 3 y 5?" es respondible).
const RE_CONTEXTO_AUSENTE = [
  /seg[úu]n el (texto|fragmento|enunciado|p[áa]rrafo) anterior/i,
  /\b(la|el) (figura|gr[áa]fico|imagen|il?ustraci[óo]n)\b/i,
  /\b(tabla|cuadro) anterior\b/i,
  /como se (vio|indic[óo]|vi[óo]) en la pregunta/i,
  /\bpregunta anterior\b/i,
  /\bm[áa]s arriba\b/i
];

const RE_ORDEN_BLOQUEADO = [
  /todas las anteriores/i,
  /ninguna de las anteriores/i,
  /todas (son|las opciones son) correctas/i,
  /ninguna (es|de las opciones es) correcta/i,
  /\b[a-f] y [a-f] son correctas\b/i
];

/**
 * Paso 1: quitar vallas de código y texto de cortesía antes y después.
 * Es el fallo número uno al pegar la salida de un modelo.
 */
export function limpiar(texto) {
  let t = String(texto ?? '').trim();

  const valla = t.match(/```(?:json|JSON)?\s*([\s\S]*?)```/);
  if (valla) t = valla[1].trim();

  // Texto de cortesía: recortar a la primera llave de apertura y a la última
  // de cierre. No se "arregla" el JSON, solo se encuadra.
  const inicio = t.indexOf('{');
  const fin = t.lastIndexOf('}');
  if (inicio > 0 || (fin !== -1 && fin < t.length - 1)) {
    if (inicio !== -1 && fin > inicio) t = t.slice(inicio, fin + 1);
  }
  return t.trim();
}

function esTextoNoVacio(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

/**
 * @param {string} texto El JSON pegado, tal cual salió del modelo.
 * @param {object} opciones
 * @param {Set<string>} opciones.hashesExistentes Hashes ya importados.
 * @param {object} opciones.catalogo {asignaturas: Set, temas: Set de "asig\0tema"}
 */
export function validarLote(texto, { hashesExistentes = new Set(), catalogo = {} } = {}) {
  const informe = {
    ok: false,
    erroresFichero: [],
    cabecera: null,
    crear: { asignatura: null, tema: null },
    aceptadas: [],
    rechazadas: [],
    avisos: [],
    duplicadas: []
  };

  const limpio = limpiar(texto);
  if (limpio === '') {
    informe.erroresFichero.push('El texto está vacío.');
    return informe;
  }

  let datos;
  try {
    datos = JSON.parse(limpio);
  } catch (error) {
    informe.erroresFichero.push(`El texto no es JSON válido: ${error.message}`);
    return informe;
  }

  if (datos === null || typeof datos !== 'object' || Array.isArray(datos)) {
    informe.erroresFichero.push('La raíz del fichero tiene que ser un objeto JSON.');
    return informe;
  }

  // --- Cabecera ------------------------------------------------------------
  if (datos.formato !== FORMATO) {
    informe.erroresFichero.push(`El campo "formato" tiene que ser "${FORMATO}" y es ${JSON.stringify(datos.formato)}.`);
  }
  if (datos.version !== VERSION) {
    informe.erroresFichero.push(`Versión de formato no reconocida: ${JSON.stringify(datos.version)}. Hoy solo se admite ${VERSION}.`);
  }

  const asignatura = datos.asignatura;
  const tema = datos.tema;

  if (!asignatura || typeof asignatura !== 'object') {
    informe.erroresFichero.push('Falta el objeto "asignatura".');
  } else {
    if (!RE_ID.test(String(asignatura.id ?? ''))) {
      informe.erroresFichero.push(`"asignatura.id" no tiene la forma correcta: ${JSON.stringify(asignatura.id)}.`);
    }
    if (!esTextoNoVacio(asignatura.nombre)) informe.erroresFichero.push('Falta "asignatura.nombre".');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(asignatura.fecha_examen ?? ''))) {
      informe.erroresFichero.push(`"asignatura.fecha_examen" tiene que ser AAAA-MM-DD y es ${JSON.stringify(asignatura.fecha_examen)}.`);
    }
    const cal = asignatura.calificacion;
    if (!cal || typeof cal !== 'object') {
      informe.erroresFichero.push('Falta "asignatura.calificacion".');
    } else if (cal.tipo === 'fraccion_errores') {
      if (!Number.isFinite(Number(cal.divisor)) || Number(cal.divisor) <= 0) {
        informe.erroresFichero.push('"calificacion.divisor" tiene que ser un número mayor que cero.');
      }
    } else if (!['sin_penalizacion', 'otra'].includes(cal.tipo)) {
      informe.erroresFichero.push(`Tipo de calificación desconocido: ${JSON.stringify(cal.tipo)}.`);
    }
  }

  if (!tema || typeof tema !== 'object') {
    informe.erroresFichero.push('Falta el objeto "tema".');
  } else {
    if (!RE_ID.test(String(tema.id ?? ''))) {
      informe.erroresFichero.push(`"tema.id" no tiene la forma correcta: ${JSON.stringify(tema.id)}.`);
    }
    if (!esTextoNoVacio(tema.nombre)) informe.erroresFichero.push('Falta "tema.nombre".');
  }

  const preguntas = datos.preguntas;
  if (!Array.isArray(preguntas)) {
    informe.erroresFichero.push('Falta la lista "preguntas".');
    return informe;
  }
  if (preguntas.length < 1 || preguntas.length > MAX_PREGUNTAS) {
    informe.erroresFichero.push(`La lista "preguntas" tiene ${preguntas.length} elementos; se admiten entre 1 y ${MAX_PREGUNTAS}.`);
  }

  // Lo que detecta que el modelo se quedó sin salida a mitad.
  if (datos.declaradas !== preguntas.length) {
    informe.erroresFichero.push(
      `El lote viene cortado: "declaradas" dice ${JSON.stringify(datos.declaradas)} y hay ${preguntas.length} preguntas. No se importa nada.`
    );
  }

  if (asignatura && tema) {
    informe.cabecera = { asignatura, tema };
    const asigConocida = catalogo.asignaturas?.has?.(asignatura.id);
    const temaConocido = catalogo.temas?.has?.(`${asignatura.id}\u0000${tema.id}`);
    if (!asigConocida) informe.crear.asignatura = { id: asignatura.id, nombre: asignatura.nombre };
    if (!temaConocido) informe.crear.tema = { id: tema.id, nombre: tema.nombre };
  }

  // --- Preguntas, todas, aunque el fichero ya esté rechazado ---------------
  const hashesDelLote = new Map();

  preguntas.forEach((bruta, i) => {
    const numero = i + 1;
    const rechazar = (motivo) => informe.rechazadas.push({ numero, motivo, enunciado: bruta?.enunciado ?? '' });
    const avisar = (motivo) => informe.avisos.push({ numero, motivo });

    if (!bruta || typeof bruta !== 'object' || Array.isArray(bruta)) {
      rechazar('La pregunta no es un objeto.');
      return;
    }

    let fallos = 0;

    if (!esTextoNoVacio(bruta.enunciado)) {
      rechazar('El enunciado está vacío.');
      fallos++;
    }

    if (!Array.isArray(bruta.opciones)) {
      rechazar('Falta la lista "opciones".');
      fallos++;
    } else {
      if (bruta.opciones.length < 2 || bruta.opciones.length > 6) {
        rechazar(`Tiene ${bruta.opciones.length} opciones; se admiten entre 2 y 6.`);
        fallos++;
      }
      if (bruta.opciones.some((o) => !esTextoNoVacio(o))) {
        rechazar('Alguna opción está vacía.');
        fallos++;
      }
      const vistas = new Set();
      for (const o of bruta.opciones) {
        const clave = String(o ?? '').trim().toLowerCase();
        if (vistas.has(clave)) {
          rechazar('Hay dos opciones idénticas en la misma pregunta.');
          fallos++;
          break;
        }
        vistas.add(clave);
      }
    }

    if (!esTextoNoVacio(bruta.justificacion)) {
      rechazar('Falta "justificacion", que es obligatoria.');
      fallos++;
    }

    // `correcta` admite índice o letra. La letra se normaliza avisando.
    let indiceCorrecta = null;
    if (typeof bruta.correcta === 'number' && Number.isInteger(bruta.correcta)) {
      indiceCorrecta = bruta.correcta;
    } else if (typeof bruta.correcta === 'string' && RE_LETRA.test(bruta.correcta.trim())) {
      indiceCorrecta = bruta.correcta.trim().toLowerCase().charCodeAt(0) - 97;
      avisar(`"correcta" venía como letra "${bruta.correcta}" y se ha traducido al índice ${indiceCorrecta}.`);
    } else {
      rechazar(`"correcta" tiene que ser un índice entero o una letra de la "a" a la "f", y es ${JSON.stringify(bruta.correcta)}.`);
      fallos++;
    }

    const nOpciones = Array.isArray(bruta.opciones) ? bruta.opciones.length : 0;
    if (indiceCorrecta !== null && (indiceCorrecta < 0 || indiceCorrecta >= nOpciones)) {
      rechazar(`"correcta" apunta al índice ${indiceCorrecta} y hay ${nOpciones} opciones (válidos: 0 a ${nOpciones - 1}).`);
      fallos++;
    }

    if (fallos > 0) return;

    // --- Normalizaciones que avisan pero no rechazan ----------------------
    const opcionesTexto = bruta.opciones.map((o) => {
      const limpio = String(o).replace(RE_PREFIJO_OPCION, '').trim();
      if (limpio !== String(o).trim()) {
        avisar(`Se ha quitado el prefijo de letra de la opción "${String(o).trim()}". Si no, al barajar verías "c) a) Madrid".`);
      }
      return limpio;
    });

    if (RE_MARCADO.test(bruta.enunciado) || opcionesTexto.some((o) => RE_MARCADO.test(o))) {
      avisar('Se ha detectado Markdown o LaTeX. El texto es texto plano: no se renderiza, se muestra tal cual.');
    }

    let bloquearOrden = bruta.bloquear_orden === true;
    if (!bloquearOrden && opcionesTexto.some((o) => RE_ORDEN_BLOQUEADO.some((re) => re.test(o)))) {
      bloquearOrden = true;
      avisar('Opciones del tipo "todas/ninguna de las anteriores": se bloquea el orden para no barajarlas.');
    }

    const contextoAusente = RE_CONTEXTO_AUSENTE.some((re) => re.test(bruta.enunciado));
    if (contextoAusente) {
      avisar('Parece depender de material que no está delante ("el texto anterior", "la figura"). Entra marcada para revisión y queda fuera de las sesiones hasta que la apruebes.');
    }

    // --- Duplicados, por hash del enunciado normalizado -------------------
    const hash = hashEnunciado(bruta.enunciado);
    if (hashesExistentes.has(hash)) {
      informe.duplicadas.push({ numero, motivo: 'Ya existe una pregunta con este enunciado.', enunciado: bruta.enunciado, hash });
      return;
    }
    if (hashesDelLote.has(hash)) {
      informe.duplicadas.push({
        numero,
        motivo: `Repetida dentro del propio lote (ya aparece en la pregunta ${hashesDelLote.get(hash)}).`,
        enunciado: bruta.enunciado,
        hash
      });
      return;
    }
    hashesDelLote.set(hash, numero);

    // Las opciones pasan a tener identificador estable. La conversión de
    // índice a identificador ocurre UNA SOLA VEZ, aquí.
    const opciones = opcionesTexto.map((texto, j) => ({ id: `o${j}`, texto }));

    informe.aceptadas.push({
      enunciado: String(bruta.enunciado).trim(),
      hash_enunciado: hash,
      opciones,
      correcta_id: opciones[indiceCorrecta].id,
      justificacion: String(bruta.justificacion).trim(),
      fuente: esTextoNoVacio(bruta.fuente) ? String(bruta.fuente).trim() : null,
      bloquear_orden: bloquearOrden,
      reserva: bruta.reserva === true,
      revisar: contextoAusente,
      cuarentena: false,
      motivo_cuarentena: null
    });
  });

  // La importación es atómica: un error de fichero aborta el lote entero,
  // aunque haya preguntas individualmente válidas. Sin esto puedes importar 40
  // de 60 y creer que están las 60.
  informe.ok = informe.erroresFichero.length === 0 && informe.aceptadas.length > 0;
  return informe;
}
