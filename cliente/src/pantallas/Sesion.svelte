<script>
  import { componerSesion, registrarEvento, reportarPregunta } from '../datos/api.js';

  let { ir, filtros } = $props();

  let cargando = $state(true);
  let sesion = $state(null);
  let preguntas = $state([]);
  let pedidas = $state(0);
  let disponibles = $state(0);
  let i = $state(0);

  let elegida = $state(null);        // id de opción marcada, o null
  let corregida = $state(false);
  let empezadaEn = $state(0);
  let reportando = $state(false);
  let motivo = $state('');
  let reportada = $state(false);

  const actual = $derived(preguntas[i] ?? null);
  // Se avisa ANTES de empezar si pides más de las que hay, en vez de darte
  // menos en silencio.
  const faltan = $derived(pedidas - preguntas.length);

  $effect(() => {
    componerSesion(filtros ?? { n: 10 }).then((r) => {
      sesion = r.sesion;
      preguntas = r.preguntas;
      pedidas = r.pedidas;
      disponibles = r.disponibles;
      cargando = false;
      empezadaEn = performance.now();
    });
  });

  async function responder(opcionId) {
    if (corregida) return;
    elegida = opcionId;
    corregida = true;
    // Se persiste EN EL MOMENTO de marcarla, nunca al terminar la sesión.
    await registrarEvento({
      pregunta_id: actual.id,
      sesion_id: sesion.id,
      tipo_sesion: sesion.tipo,
      opcion_elegida_id: opcionId,
      resultado: opcionId === null ? 'blanco' : opcionId === actual.correcta_id ? 'acierto' : 'fallo',
      ms: Math.round(performance.now() - empezadaEn)
    });
  }

  async function confirmarReporte() {
    await reportarPregunta(actual.id, motivo);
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
    if (o.id === elegida) return o.id === actual.correcta_id ? 'opcion elegida-bien' : 'opcion elegida-mal';
    if (o.id === actual.correcta_id) return 'opcion era-la-buena';
    return 'opcion';
  };
</script>

<div class="pantalla">
  <div class="cabecera">
    <span class="progreso">{preguntas.length === 0 ? '' : `${Math.min(i + 1, preguntas.length)} / ${preguntas.length}`}</span>
    <span style="flex:1"></span>
    <button class="sutil" onclick={() => ir('inicio')}>Salir</button>
  </div>

  {#if cargando}
    <div class="cuerpo"><p class="apagado">Componiendo la sesión…</p></div>
  {:else if preguntas.length === 0}
    <div class="cuerpo">
      <p>No hay preguntas que cumplan esos filtros.</p>
      <p class="apagado">Hay {disponibles} preguntas jugables en total.</p>
    </div>
    <div class="controles">
      <button class="principal" onclick={() => ir('inicio')}>Volver al inicio</button>
    </div>
  {:else if i >= preguntas.length}
    <div class="cuerpo">
      <h2>Sesión terminada</h2>
      <p class="apagado">Respondiste {preguntas.length} preguntas. Cada una se guardó al marcarla.</p>
    </div>
    <div class="controles">
      <button class="principal" onclick={() => ir('inicio')}>Volver al inicio</button>
    </div>
  {:else}
    <div class="cuerpo">
      {#if i === 0 && faltan > 0}
        <div class="aviso">
          Pediste {pedidas} y hay {preguntas.length} que cumplen los filtros. Te las
          doy todas; no te quito ninguna en silencio.
        </div>
      {/if}

      <p style="font-size:19px;font-weight:550;margin:4px 0 18px">{actual.enunciado}</p>

      {#if corregida}
        <div class="aviso">
          <b>{elegida === actual.correcta_id ? 'Correcta.' : 'Incorrecta.'}</b>
          {actual.justificacion}
        </div>
      {/if}

      {#if reportada}
        <div class="aviso malo">
          Pregunta retirada de circulación, y <b>el repaso que acabas de registrar
          se ha revertido</b>: ese fallo era del modelo, no tuyo.
        </div>
      {/if}
    </div>

    <div class="controles">
      {#each actual.opciones_mostradas as o (o.id)}
        <button class={claseOpcion(o)} onclick={() => responder(o.id)} disabled={corregida}>
          {o.texto}
        </button>
      {/each}

      {#if corregida && !reportando && !reportada}
        <button class="principal" onclick={siguiente}>
          {i + 1 === preguntas.length ? 'Terminar' : 'Siguiente'}
        </button>
        <button class="sutil" onclick={() => (reportando = true)}>Esta respuesta está mal</button>
      {:else if reportando}
        <input
          bind:value={motivo}
          placeholder="Qué está mal, en una línea"
          autocomplete="off"
        />
        <button class="principal" onclick={confirmarReporte} disabled={motivo.trim() === ''}>
          Retirar y revertir el repaso
        </button>
        <button class="sutil" onclick={() => (reportando = false)}>Cancelar</button>
      {:else if reportada}
        <button class="principal" onclick={siguiente}>
          {i + 1 === preguntas.length ? 'Terminar' : 'Siguiente'}
        </button>
      {:else}
        <button class="sutil" onclick={() => responder(null)}>Dejar en blanco</button>
      {/if}
    </div>
  {/if}
</div>
