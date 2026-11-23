<script>
  import { componerSesion, registrarEvento, reportarPregunta } from '../datos/api.js';
  import Icono from './Icono.svelte';
  import FinSesion from './FinSesion.svelte';

  let { ir, filtros } = $props();

  let cargando = $state(true);
  let fallo = $state(null);
  let sesion = $state(null);
  let preguntas = $state([]);
  let pedidas = $state(0);
  let i = $state(0);

  let elegida = $state(null);
  let corregida = $state(false);
  let empezadaEn = $state(0);
  let reportando = $state(false);
  let motivo = $state('');
  let reportada = $state(false);

  // Lo que la pantalla de fin necesita. Antes la sesión terminaba en una frase
  // vacía justo cuando acabas de fallar algo y todavía te importa.
  let resultados = $state([]);

  const actual = $derived(preguntas[i] ?? null);
  const terminada = $derived(!cargando && preguntas.length > 0 && i >= preguntas.length);
  const faltan = $derived(pedidas - preguntas.length);

  $effect(() => {
    (async () => {
      try {
        const r = await componerSesion(filtros ?? { n: 10 });
        sesion = r.sesion;
        preguntas = r.preguntas;
        pedidas = r.pedidas;
        cargando = false;
        empezadaEn = performance.now();
      } catch (e) {
        fallo = e?.message ?? String(e);
        cargando = false;
      }
    })();
  });

  async function responder(opcionId) {
    if (corregida) return;
    elegida = opcionId;
    corregida = true;
    const resultado = opcionId === null ? 'blanco' : opcionId === actual.correcta_id ? 'acierto' : 'fallo';
    resultados = [...resultados, { pregunta: actual, resultado }];
    // Se persiste EN EL MOMENTO de marcarla, nunca al terminar la sesión.
    await registrarEvento({
      pregunta_id: actual.id,
      sesion_id: sesion.id,
      tipo_sesion: sesion.tipo,
      opcion_elegida_id: opcionId,
      resultado,
      ms: Math.round(performance.now() - empezadaEn)
    });
  }

  async function confirmarReporte() {
    await reportarPregunta(actual.id, motivo);
    // El fallo era del modelo: fuera también del resumen de la sesión.
    resultados = resultados.filter((r) => r.pregunta.id !== actual.id);
    reportada = true;
    reportando = false;
    motivo = '';
  }

  function siguiente() {
    elegida = null;
    corregida = false;
    reportando = false;
    reportada = false;
    i += 1;
    empezadaEn = performance.now();
  }

  const claseOpcion = (o) => {
    if (!corregida) return 'opcion';
    // La correcta se invierte siempre, la hayas marcado o no.
    if (o.id === actual.correcta_id) return 'opcion correcta';
    if (o.id === elegida) return 'opcion fallada';
    return 'opcion descartada';
  };

  const claseCelda = (n) => {
    const r = resultados[n];
    if (r) return r.resultado === 'acierto' ? 'celda bien' : 'celda mal';
    return n === i ? 'celda actual' : 'celda';
  };
</script>

{#if terminada}
  <FinSesion {ir} {resultados} filtrosSesion={filtros} />
{:else}
<div class="pantalla">
  <header style="flex-shrink:0; border-bottom:2px solid var(--tinta)">
    <div style="min-height:60px; padding:0 8px 0 16px; display:flex; align-items:center; justify-content:space-between">
      <span style="font-family:var(--pixel); font-size:15px; letter-spacing:0.5px">PREGUNTA&nbsp;<strong>{Math.min(i + 1, preguntas.length || 1)}</strong><span style="color:var(--tinta-2)">&nbsp;/&nbsp;{preguntas.length || '—'}</span></span>
      <button class="sutil" style="min-width:60px; text-decoration:none" onclick={() => ir('inicio')}>SALIR</button>
    </div>
    {#if preguntas.length > 0}
      <div class="barra" style="padding:0 16px 10px">
        {#each preguntas as _, n}
          <span class={claseCelda(n)}></span>
        {/each}
      </div>
    {/if}
  </header>

  {#if fallo}
    <div class="cuerpo">
      <div class="caja trama">
        <strong>No se ha podido componer la sesión.</strong>
        <p style="margin:6px 0 0">{fallo}</p>
      </div>
    </div>
    <div class="controles"><button class="principal" onclick={() => ir('inicio')}>VOLVER AL INICIO</button></div>
  {:else if cargando}
    <div class="cuerpo"><p class="apagado">Componiendo la sesión…</p></div>
  {:else if preguntas.length === 0}
    <div class="cuerpo">
      <p>No hay preguntas que cumplan esos filtros.</p>
    </div>
    <div class="controles"><button class="principal" onclick={() => ir('inicio')}>VOLVER AL INICIO</button></div>
  {:else}
    <div class="cuerpo">
      {#if i === 0 && faltan > 0 && !corregida}
        <div class="caja trama" style="margin-bottom:14px">
          <p style="margin:0; font-size:14px">
            Pediste {pedidas} y hay {preguntas.length}. Te las doy todas.
          </p>
        </div>
      {/if}

      <h1 style="margin:4px 0 16px; font-size:{corregida ? 19 : 21}px; font-weight:600; line-height:1.35">
        {actual.enunciado}
      </h1>

      {#if corregida && !reportada}
        <div class="caja" style="display:flex; gap:10px; align-items:flex-start">
          <span style="flex-shrink:0; width:26px; height:26px; display:grid; place-items:center; background:var(--tinta); color:var(--papel)">
            {#if elegida === actual.correcta_id}
              <Icono tipo="visto" tam={14} />
            {:else}
              <Icono tipo="aviso" tam={14} />
            {/if}
          </span>
          <div style="flex-grow:1; min-width:0">
            <div class="veredicto" style="margin-bottom:4px">
              {elegida === null ? 'En blanco' : elegida === actual.correcta_id ? 'Correcta' : 'Incorrecta'}
            </div>
            <p style="margin:0; font-size:15px; line-height:1.45">{actual.justificacion}</p>
          </div>
        </div>
      {/if}

      {#if reportada}
        <div class="caja trama">
          <p style="margin:0; font-size:15px; line-height:1.45">
            Retirada de circulación, y <strong>el repaso que acabas de registrar se ha revertido</strong>.
            Ese fallo era del modelo, no tuyo.
          </p>
        </div>
      {/if}
    </div>

    <div class="controles">
      {#if reportando}
        <label for="motivo">QUÉ ESTÁ MAL, EN UNA LÍNEA</label>
        <input id="motivo" bind:value={motivo} autocomplete="off" placeholder="La justificación no sostiene la opción" />
        <button class="principal" onclick={confirmarReporte} disabled={motivo.trim() === ''}>RETIRAR Y REVERTIR</button>
        <button class="secundaria" onclick={() => (reportando = false)}>CANCELAR</button>
      {:else}
        {#each actual.opciones_mostradas as o, n (o.id)}
          <button class={claseOpcion(o)} onclick={() => responder(o.id)} disabled={corregida}>
            <span class="tecla">{String.fromCharCode(65 + n)}</span>
            <span class="texto">{o.texto}</span>
            {#if corregida && o.id === elegida}
              <span class="marca">TU RESPUESTA</span>
            {:else if corregida && o.id === actual.correcta_id}
              <span class="marca">ERA ESTA</span>
            {/if}
          </button>
        {/each}

        {#if corregida}
          <button class="principal" onclick={siguiente}>
            {i + 1 === preguntas.length ? 'TERMINAR' : 'SIGUIENTE'}
          </button>
          {#if !reportada}
            <button class="sutil" onclick={() => (reportando = true)}>Esta pregunta está mal</button>
          {/if}
        {:else}
          <button class="punteada" onclick={() => responder(null)}>NO LA SÉ · EN BLANCO</button>
        {/if}
      {/if}
    </div>
  {/if}
</div>
{/if}
