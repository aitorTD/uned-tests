/**
 * Identidad de una pregunta por su enunciado.
 *
 * El hash es SOLO del enunciado, nunca de las opciones. Si incluyera las
 * opciones, reformular una de ellas crearía una pregunta "nueva" y perderías
 * su historial entero, que es el único dato que no se puede regenerar.
 */

/**
 * Normaliza un enunciado para comparar: minúsculas, sin acentos, espacios
 * colapsados, sin numeración inicial ("12.", "3)") y sin puntuación final.
 */
export function normalizarEnunciado(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\d+\s*[.)–—-]+\s*/, '')
    .replace(/[\s.,;:!?"'`´¡¿()[\]{}…·]+$/, '')
    .trim();
}

// FNV-1a de 32 bits sobre bytes UTF-8. Dos bases distintas concatenadas dan
// 64 bits, de sobra para un banco de unos pocos miles de preguntas. No se usa
// crypto.subtle porque es asíncrono y esto tiene que poder llamarse en un bucle.
function fnv1a(bytes, base) {
  let h = base >>> 0;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

const codificador = new TextEncoder();

/** @returns {string} 16 caracteres hexadecimales. */
export function hashEnunciado(texto) {
  const bytes = codificador.encode(normalizarEnunciado(texto));
  return fnv1a(bytes, 0x811c9dc5) + fnv1a(bytes, 0x7fffffff);
}
