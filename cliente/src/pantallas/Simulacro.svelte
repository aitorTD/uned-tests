<script>
  import { componerSimulacro, reanudarSimulacro, registrarEvento, terminarSesion } from '../datos/api.js';

  let { ir, filtros } = $props();

  let cargando = $state(true);
  let sesion = $state(null);
  let asignatura = $state(null);
  let preguntas = $state([]);
  let disponibles = $state(0);
  let i = $state(0);
  let reanudado = $state(false);
  let ahora = $state(Date.now());
  let fallo = $state(null);

  // El cronómetro se calcula desde `iniciada_en`, no desde un contador en
  // memoria: matar la app a mitad no te regala tiempo.
  const limiteMs = $derived((sesion?.duracion_limite_min ?? 0) * 60000);
  const transcurrido = $derived(sesion ? ahora - Date.parse(sesion.iniciada_en) : 0);
  const restante = $derived(Math.max(0, limiteMs - transcurrido));
  const agotado = $derived(limiteMs > 0 && restante === 0);
  const actual = $derived(preguntas[i] ?? null);

  const reloj = $derived.by(() => {
    if (cargando) return '';
    if (limiteMs === 0) return 'sin límite';
    const s = Math.floor(restante / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  });

  $effect(() => {
    const t = setInterval(() => (ahora = Date.now()), 1000);
    return () => clearInterval(t);
  });

  $effect(() => {
    (async () => {
      try {
      const previo = await reanudarSimulacro();
      if (previo) {
        sesion = previo.sesion;
        asignatura = previo.asignatura;
        preguntas = previo.preguntas;
        i = previo.respondidas;
        reanudado = true;
      } else {
        const nuevo = await componerSimulacro(filtros);
        sesion = nuevo.sesion;
        asignatura = nuevo.asignatura;
        preguntas = nuevo.preguntas;
        disponibles = nuevo.disponibles;
      }
      cargando = false;
      } catch (e) {
        // Un error aquí dejaría la pantalla cargando para siempre sin decir por
        // qué. Si algo falla, que se vea.
        fallo = e?.message ?? String(e);
        cargando = false;
      }
    })();
  });

  // Al agotarse el tiempo se cierra sola y va al resultado.
  $effect(() => {
    if (agotado && sesion && !cargando) terminar();
  });

  async function responder(opcionId) {
    // Sin corrección hasta el final: no se dice si acierta.
    await registrarEvento({
      pregunta_id: actual.id,
      sesion_id: sesion.id,
      tipo_sesion: 'simulacro',
      opcion_elegida_id: opcionId,
      resultado: opcionId === null ? 'blanco' : opcionId === actual.correcta_id ? 'acierto' : 'fallo',
      ms: 0
    });
    if (i + 1 >= preguntas.length) await terminar();
    else i += 1;
  }

  async function terminar() {
    const id = sesion.id;
    await terminarSesion(id);
    ir('resultado', { sesion_id: id });
  }
</script>

<div class="pantalla">
  <div class="cabecera">
    <span class="progreso">{preguntas.length === 0 ? '' : `${Math.min(i + 1, preguntas.length)} / ${preguntas.length}`}</span>
    <span style="flex:1"></span>
    <span class="progreso" style={restante < 60000 && limiteMs > 0 ? 'color:var(--mal)' : ''}>{reloj}</span>
  </div>

  {#if fallo}
    <div class="cuerpo">
      <div class="aviso malo"><b>No se ha podido preparar el simulacro.</b><p style="margin:6px 0 0">{fallo}</p></div>
    </div>
    <div class="controles">
      <button class="principal" onclick={() => ir('inicio')}>Volver al inicio</button>
    </div>
  {:else if cargando}
    <div class="cuerpo"><p class="apagado">Preparando el simulacro…</p></div>
  {:else if preguntas.length === 0}
    <div class="cuerpo">
      <p>No hay preguntas en reserva para esta asignatura.</p>
      <p class="apagado">
        La reserva es el 15 % que las sesiones normales no muestran nunca. Se
        marca al importar, con <code>"reserva": true</code>. Hay {disponibles}
        disponibles.
      </p>
    </div>
    <div class="controles">
      <button class="principal" onclick={() => ir('inicio')}>Volver al inicio</button>
    </div>
  {:else}
    <div class="cuerpo">
      {#if reanudado && i > 0}
        <div class="aviso">
          Sigues donde lo dejaste, con el mismo orden de preguntas y de opciones.
          El tiempo ha seguido corriendo.
        </div>
      {/if}
      <p style="font-size:19px;font-weight:550;margin:4px 0 18px">{actual.enunciado}</p>
      <p class="apagado">
        Sin corrección hasta el final. Los blancos no puntúan ni penalizan.
      </p>
    </div>

    <div class="controles">
      {#each actual.opciones_mostradas as o (o.id)}
        <button onclick={() => responder(o.id)}>{o.texto}</button>
      {/each}
      <button class="sutil" onclick={() => responder(null)}>Dejar en blanco</button>
      <button class="sutil" onclick={terminar}>Terminar ahora</button>
    </div>
  {/if}
</div>
