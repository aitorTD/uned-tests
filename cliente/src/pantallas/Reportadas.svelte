<script>
  import { reportadas, reactivarPregunta } from '../datos/api.js';
  import Icono from './Icono.svelte';

  let { ir } = $props();

  let lista = $state([]);
  let cargando = $state(true);
  let abierta = $state(null);

  async function cargar() {
    lista = await reportadas();
    cargando = false;
  }

  $effect(() => { cargar(); });

  async function devolver(id) {
    await reactivarPregunta(id);
    abierta = null;
    await cargar();
  }

  const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '');
</script>

<div class="pantalla">
  <header class="cabecera">
    <button class="icono" aria-label="Volver al inicio" onclick={() => ir('inicio')}><Icono tipo="atras" /></button>
    <h1>RETIRADAS{lista.length > 0 ? ` · ${lista.length}` : ''}</h1>
  </header>

  <div class="cuerpo">
    <p class="apagado" style="margin:0 0 16px">
      Sin esta lista el botón de reportar sería un sumidero: perderías preguntas
      buenas sin enterarte.
    </p>

    {#if cargando}
      <p class="apagado">Cargando…</p>
    {:else if lista.length === 0}
      <p class="apagado">No has retirado ninguna pregunta.</p>
    {:else}
      <div style="display:flex; flex-direction:column; gap:12px">
        {#each lista as p (p.id)}
          <div class="caja" class:trama={p.origen === 'importador'} style="padding:0">
            <div style="padding:12px 12px 10px">
              <p style="margin:0 0 8px; font-size:15px; font-weight:600; line-height:1.35">{p.enunciado}</p>

              <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-bottom:6px">
                <span class="etiqueta" style="border:1px solid var(--tinta-2); padding:1px 5px">
                  {p.origen === 'reportada' ? 'TÚ LA REPORTASTE' : 'LA MARCÓ EL IMPORTADOR'}
                </span>
                {#if p.importado_en}<span class="etiqueta">{fecha(p.importado_en)}</span>{/if}
              </div>

              <p style="margin:0; font-size:14px; line-height:1.45" class:cita={p.origen === 'reportada'}>
                {#if p.origen === 'reportada'}
                  «{p.motivo_cuarentena || 'sin motivo escrito'}»
                {:else}
                  Depende de material que no está delante. Nunca ha entrado en una sesión.
                {/if}
              </p>

              {#if p.lote_total > 1}
                <p class="etiqueta" style="margin:8px 0 0">
                  OTRAS {p.lote_dentro} DEL MISMO LOTE SIGUEN DENTRO
                </p>
              {/if}

              {#if abierta === p.id}
                <div class="caja-apagada" style="margin-top:10px">
                  <div class="etiqueta" style="margin-bottom:6px">OPCIONES</div>
                  <ul style="margin:0; padding-left:18px; font-size:14px; line-height:1.5">
                    {#each p.opciones as o}
                      <li>{o.texto}{o.id === p.correcta_id ? ' — marcada como correcta' : ''}</li>
                    {/each}
                  </ul>
                  <p class="apagado" style="margin:8px 0 0">{p.justificacion}</p>
                </div>
              {/if}
            </div>

            <div style="display:flex; border-top:2px solid var(--tinta)">
              <button
                style="flex-grow:1; border:0; border-right:2px solid var(--tinta); min-height:48px; font-size:13px"
                onclick={() => devolver(p.id)}
              >{p.origen === 'reportada' ? 'DEVOLVER' : 'APROBAR'}</button>
              <button
                class="secundaria"
                style="flex-grow:1; border:0; min-height:48px; font-size:13px"
                onclick={() => (abierta = abierta === p.id ? null : p.id)}
              >{abierta === p.id ? 'CERRAR' : 'VER ENTERA'}</button>
            </div>
          </div>
        {/each}
      </div>
    {/if}
  </div>

  <div class="controles">
    <button class="secundaria" onclick={() => ir('inicio')}>INICIO</button>
  </div>
</div>

<style>
  .cita { font-style: italic; }
</style>
