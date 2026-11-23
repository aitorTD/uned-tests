/**
 * Nota del simulacro, con la fórmula de cada asignatura.
 *
 * Los blancos nunca puntúan ni penalizan, y se cuentan y se muestran aparte de
 * los fallos. Esa separación es la mitad del valor del simulacro: te dice si tu
 * problema es que no sabes o que no te arriesgas.
 */

export function contar(respuestas) {
  let aciertos = 0;
  let fallos = 0;
  let blancos = 0;
  for (const r of respuestas) {
    if (r.resultado === 'acierto') aciertos++;
    else if (r.resultado === 'fallo') fallos++;
    else blancos++;
  }
  return { aciertos, fallos, blancos, total: respuestas.length };
}

/**
 * @returns {{nota: number|null, aciertos, fallos, blancos, total, descripcion?: string}}
 *   `nota` es null cuando la regla es `otra`: se guarda el texto y se muestran
 *   los recuentos, en vez de bloquear la importación de la asignatura.
 */
export function calcularNota(recuento, regla) {
  const { aciertos, fallos, blancos, total } = recuento;
  const base = { aciertos, fallos, blancos, total };

  if (total === 0) return { ...base, nota: null };

  switch (regla?.tipo) {
    case 'fraccion_errores': {
      const divisor = Number(regla.divisor);
      if (!Number.isFinite(divisor) || divisor <= 0) {
        throw new RangeError('calcularNota: divisor inválido en fraccion_errores');
      }
      const bruto = ((aciertos - fallos / divisor) / total) * 10;
      return { ...base, nota: Math.max(0, bruto) };
    }
    case 'sin_penalizacion':
      return { ...base, nota: (aciertos / total) * 10 };
    case 'otra':
      return { ...base, nota: null, descripcion: regla.descripcion ?? '' };
    default:
      throw new RangeError(`calcularNota: tipo de calificación desconocido (${regla?.tipo})`);
  }
}
