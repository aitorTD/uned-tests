<script>
  import { reportadas, reactivarPregunta } from '../datos/api.js';

  let { ir } = $props();

  let lista = $state([]);
  let cargando = $state(true);

  async function cargar() {
    lista = await reportadas();
    cargando = false;
  }

  $effect(() => { cargar(); });

  async function reactivar(id) {
    await reactivarPregunta(id);
    await cargar();
  }
</script>

<div class="pantalla">
  <div class="cabecera">
    <h1>Retiradas</h1>
    <button class="sutil" onclick={() => ir('inicio')}>Inicio</button>
  </div>

  <div class="cuerpo">
    <p class="apagado" style="margin-top:0">
      Esta pantalla no es opcional: sin ella el botón de reportar es un sumidero
      y perderías preguntas válidas sin enterarte.
    </p>

    {#if cargando}
      <p class="apagado">Cargando…</p>
    {:else if lista.length === 0}
      <p class="apagado">No has retirado ninguna pregunta.</p>
    {:else}
      <div style="display:grid;gap:12px">
        {#each lista as p (p.id)}
          <div class="aviso malo">
            <p style="margin:0 0 6px">{p.enunciado}</p>
            <p class="apagado" style="margin:0">
              {p.cuarentena ? 'Reportada' : 'Marcada para revisión'} ·
              {p.motivo_cuarentena || 'Parece depender de material que no está delante.'}
            </p>
            <button style="margin-top:10px" onclick={() => reactivar(p.id)}>
              Devolverla a circulación
            </button>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <div class="controles">
    <button class="principal" onclick={() => ir('inicio')}>Volver</button>
  </div>
</div>
