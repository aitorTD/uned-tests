<script>
  /**
   * Iconos de 7x7 píxeles, dibujados con rects y shape-rendering crispEdges.
   * Nada de emoji: en una pantalla de tinta electrónica se ven como un borrón,
   * y además cambian de forma según el sistema.
   */
  let { tipo, tam = 20, etiqueta = null } = $props();

  const trazos = {
    atras: [[3,0,1,1],[2,1,1,1],[1,2,1,1],[0,3,1,1],[1,4,1,1],[2,5,1,1],[3,6,1,1],[1,3,6,1]],
    adelante: [[3,0,1,1],[4,1,1,1],[5,2,1,1],[6,3,1,1],[5,4,1,1],[4,5,1,1],[3,6,1,1],[0,3,6,1]],
    aviso: [[3,0,1,4],[3,5,1,1]],
    visto: [[0,3,1,1],[1,4,1,1],[2,5,1,1],[3,4,1,1],[4,3,1,1],[5,2,1,1],[6,1,1,1]]
  };
</script>

<svg
  width={tam}
  height={tam}
  viewBox="0 0 7 7"
  shape-rendering="crispEdges"
  fill="currentColor"
  role={etiqueta ? 'img' : null}
  aria-label={etiqueta}
  aria-hidden={etiqueta ? null : 'true'}
>
  {#each trazos[tipo] as [x, y, w, h]}
    <rect {x} {y} width={w} height={h} />
  {/each}
</svg>
