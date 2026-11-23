<script>
  /**
   * Antes esta pantalla decía «Sesión terminada» y nada más, justo en el momento
   * en que acabas de fallar dos cosas y todavía te importan. Ahora enseña el
   * resultado y las falladas con su justificación, para releerlas en caliente.
   */
  let { ir, resultados, filtrosSesion } = $props();

  const aciertos = $derived(resultados.filter((r) => r.resultado === 'acierto').length);
  const falladas = $derived(resultados.filter((r) => r.resultado !== 'acierto'));
  const total = $derived(resultados.length);
</script>

<div class="pantalla">
  <header class="cabecera"><h1>SESIÓN TERMINADA</h1></header>

  <div class="cuerpo">
    {#if total === 0}
      <p class="apagado">No quedó ninguna respuesta registrada en esta sesión.</p>
    {:else}
      <div class="barra" style="gap:2px; margin-bottom:14px" role="img" aria-label={`${aciertos} aciertos de ${total}`}>
        {#each resultados as r}
          <span class="celda {r.resultado === 'acierto' ? 'bien' : 'mal'}" style="height:44px"></span>
        {/each}
      </div>

      <div style="display:flex; align-items:baseline; gap:10px; margin-bottom:16px">
        <span class="cifra-grande" style="font-size:46px">{aciertos}</span>
        <span style="font-family:var(--pixel); font-size:18px; color:var(--tinta-2)">de {total}</span>
      </div>

      {#if falladas.length > 0}
        <div style="border-top:2px solid var(--tinta); padding-top:12px">
          <div class="etiqueta" style="margin-bottom:10px; color:var(--tinta)">
            {falladas.length === 1 ? 'LA QUE FALLASTE, PARA LEERLA AHORA' : 'LAS QUE FALLASTE, PARA LEERLAS AHORA'}
          </div>

          <div style="display:flex; flex-direction:column; gap:10px">
            {#each falladas as r (r.pregunta.id)}
              <div class="caja">
                <p style="margin:0 0 8px; font-size:15px; font-weight:600; line-height:1.35">{r.pregunta.enunciado}</p>
                <div style="display:flex; gap:8px; align-items:flex-start; font-size:14px; line-height:1.45">
                  <span class="etiqueta" style="flex-shrink:0; padding-top:2px">
                    {r.resultado === 'blanco' ? 'BLANCO' : 'ERA'}
                  </span>
                  <span style="flex-grow:1">{r.pregunta.justificacion}</span>
                </div>
              </div>
            {/each}
          </div>

          <p class="apagado" style="margin:12px 0 0">
            {falladas.length === 1 ? 'Vuelve' : 'Vuelven'} antes en la próxima sesión del tema. No hay nada que configurar.
          </p>
        </div>
      {:else}
        <p class="apagado" style="margin:0">Todas correctas. Volverán más adelante, no mañana.</p>
      {/if}
    {/if}
  </div>

  <div class="controles">
    <button class="principal" onclick={() => ir('sesion', filtrosSesion ?? { n: 10 })}>OTRAS {total || 10}</button>
    <button class="secundaria" onclick={() => ir('inicio')}>INICIO</button>
  </div>
</div>
