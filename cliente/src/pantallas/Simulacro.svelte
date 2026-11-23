<script>
  import { componerSimulacro, reanudarSimulacro, registrarEvento, terminarSesion, asignaturasConReserva } from '../datos/api.js';
  import Icono from './Icono.svelte';

  let { ir, filtros } = $props();

  let cargando = $state(true);
  let fallo = $state(null);
  let eligiendo = $state(null);
  let sesion = $state(null);
  let asignatura = $state(null);
  let preguntas = $state([]);
  let i = $state(0);
  let reanudado = $state(false);
  let ahora = $state(Date.now());
  let mapaAbierto = $state(false);

  // Una vez respondida, la respuesta queda fija: así navegar libremente no
  // genera un segundo evento por la misma pregunta.
  let respuestas = $state(new Map());

  const AVISO_MS = 5 * 60 * 1000;

  const limiteMs = $derived((sesion?.duracion_limite_min ?? 0) * 60000);
  const restante = $derived(sesion ? Math.max(0, limiteMs - (ahora - Date.parse(sesion.iniciada_en))) : 0);
  const agotado = $derived(limiteMs > 0 && restante === 0);
  const apurado = $derived(limiteMs > 0 && restante > 0 && restante <= AVISO_MS);
  const actual = $derived(preguntas[i] ?? null);
  const sinResponder = $derived(preguntas.length - respuestas.size);

  const reloj = $derived.by(() => {
    if (cargando || !sesion) return '';
    if (limiteMs === 0) return 'SIN LÍMITE';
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
          cargar(previo);
          reanudado = true;
        } else if (filtros?.asignatura_id) {
          cargar(await componerSimulacro(filtros));
        } else {
          // Sin asignatura elegida: se resuelve aquí, sin otra pantalla.
          const conReserva = (await asignaturasConReserva()).filter((a) => a.reserva > 0);
          if (conReserva.length === 1) cargar(await componerSimulacro({ asignatura_id: conReserva[0].id, n: 30 }));
          else eligiendo = conReserva;
        }
        cargando = false;
      } catch (e) {
        fallo = e?.message ?? String(e);
        cargando = false;
      }
    })();
  });

  function cargar(r) {
    sesion = r.sesion;
    asignatura = r.asignatura;
    preguntas = r.preguntas;
    if (r.respondidas) i = Math.min(r.respondidas, r.preguntas.length - 1);
  }

  async function elegir(id) {
    cargando = true;
    eligiendo = null;
    cargar(await componerSimulacro({ asignatura_id: id, n: 30 }));
    cargando = false;
  }

  $effect(() => {
    if (agotado && sesion && !cargando) terminar();
  });

  async function responder(opcionId) {
    if (respuestas.has(i)) return;
    respuestas.set(i, opcionId);
    respuestas = new Map(respuestas);
    // Sin corrección hasta el final: no se dice si acierta.
    await registrarEvento({
      pregunta_id: actual.id,
      sesion_id: sesion.id,
      tipo_sesion: 'simulacro',
      opcion_elegida_id: opcionId,
      resultado: opcionId === null ? 'blanco' : opcionId === actual.correcta_id ? 'acierto' : 'fallo',
      ms: 0
    });
    avanzar();
  }

  function avanzar() {
    // Salta a la siguiente sin responder; si no queda ninguna, a la siguiente.
    const siguiente = preguntas.findIndex((_, n) => n > i && !respuestas.has(n));
    i = siguiente !== -1 ? siguiente : Math.min(i + 1, preguntas.length - 1);
  }

  async function terminar() {
    const id = sesion.id;
    await terminarSesion(id);
    ir('resultado', { sesion_id: id });
  }
</script>

<div class="pantalla">
  {#if fallo}
    <header class="cabecera"><h1>SIMULACRO</h1></header>
    <div class="cuerpo">
      <div class="caja trama"><strong>No se ha podido preparar el simulacro.</strong><p style="margin:6px 0 0">{fallo}</p></div>
    </div>
    <div class="controles"><button class="principal" onclick={() => ir('inicio')}>VOLVER AL INICIO</button></div>

  {:else if cargando}
    <header class="cabecera"><h1>SIMULACRO</h1></header>
    <div class="cuerpo"><p class="apagado">Preparando el simulacro…</p></div>

  {:else if eligiendo}
    <header class="cabecera">
      <button class="icono" aria-label="Volver al inicio" onclick={() => ir('inicio')}><Icono tipo="atras" /></button>
      <h1>SIMULACRO</h1>
    </header>
    <div class="cuerpo">
      {#if eligiendo.length === 0}
        <div class="caja trama">
          <p style="margin:0; line-height:1.5">
            Ninguna asignatura tiene preguntas en <strong>reserva</strong>. La reserva es el
            15 % que las sesiones normales no muestran nunca, para que el simulacro
            no te pregunte lo que ya has repasado veinte veces. Se marca al
            importar, con <code style="font-family:var(--pixel)">"reserva": true</code>.
          </p>
        </div>
      {:else}
        <p class="apagado" style="margin:0 0 12px">Las preguntas salen de la reserva de cada asignatura.</p>
        <div style="display:flex; flex-direction:column; gap:8px">
          {#each eligiendo as a (a.id)}
            <button class="opcion" onclick={() => elegir(a.id)}>
              <span class="texto">{a.nombre}</span>
              <span class="marca">{a.reserva} EN RESERVA{a.duracion_examen_min ? ` · ${a.duracion_examen_min} MIN` : ''}</span>
            </button>
          {/each}
        </div>
      {/if}
    </div>
    <div class="controles"><button class="secundaria" onclick={() => ir('inicio')}>INICIO</button></div>

  {:else if preguntas.length === 0}
    <header class="cabecera"><h1>SIMULACRO</h1></header>
    <div class="cuerpo"><p>No hay preguntas en reserva para esta asignatura.</p></div>
    <div class="controles"><button class="principal" onclick={() => ir('inicio')}>VOLVER AL INICIO</button></div>

  {:else}
    <header class="invertido" style="flex-shrink:0; padding:10px 16px 12px">
      <div style="display:flex; align-items:center; justify-content:space-between">
        <div>
          <div class="etiqueta" style="font-size:11px">SIMULACRO · {asignatura?.nombre ?? ''}</div>
          <div style="font-family:var(--pixel); font-size:15px; letter-spacing:0.5px; margin-top:2px">
            PREGUNTA {i + 1} / {preguntas.length}
          </div>
        </div>
        <div style="text-align:right">
          <div style="font-family:var(--pixel); font-size:34px; font-weight:700; line-height:1; font-variant-numeric:tabular-nums">{reloj}</div>
          <div class="etiqueta" style="font-size:11px">RESTANTE</div>
        </div>
      </div>

      {#if apurado}
        <div style="margin-top:10px; display:flex; align-items:center; gap:8px; border:2px solid var(--papel); padding:7px 9px">
          <Icono tipo="aviso" tam={13} />
          <span style="font-family:var(--pixel); font-size:12px; letter-spacing:0.5px">
            ÚLTIMOS 5 MIN · {sinResponder} SIN RESPONDER
          </span>
        </div>
      {/if}
    </header>

    <div class="cuerpo">
      {#if reanudado && respuestas.size === 0}
        <div class="caja trama" style="margin-bottom:14px">
          <p style="margin:0; font-size:14px; line-height:1.45">
            Sigues donde lo dejaste, con el mismo orden de preguntas y de opciones.
            El tiempo ha seguido corriendo.
          </p>
        </div>
      {/if}

      {#if mapaAbierto}
        <div class="etiqueta" style="margin-bottom:8px">TOCA UNA PARA IR</div>
        <div class="mapa">
          {#each preguntas as _, n}
            <button
              class:respondida={respuestas.has(n)}
              class:actual={n === i}
              aria-label={`Pregunta ${n + 1}${respuestas.has(n) ? ', respondida' : ', en blanco'}`}
              onclick={() => { i = n; mapaAbierto = false; }}
            >{n + 1}</button>
          {/each}
        </div>
      {:else}
        <h1 style="margin:4px 0 0; font-size:19px; font-weight:600; line-height:1.35">{actual.enunciado}</h1>
        {#if respuestas.has(i)}
          <p class="apagado" style="margin:14px 0 0">Ya respondida. Sin corrección hasta el final.</p>
        {/if}
      {/if}
    </div>

    <div class="controles">
      {#if !mapaAbierto}
        {#each actual.opciones_mostradas as o, n (o.id)}
          <button
            class="opcion"
            class:correcta={respuestas.get(i) === o.id}
            style="min-height:54px"
            disabled={respuestas.has(i)}
            onclick={() => responder(o.id)}
          >
            <span class="tecla">{String.fromCharCode(65 + n)}</span>
            <span class="texto">{o.texto}</span>
          </button>
        {/each}
      {/if}

      <button
        onclick={() => (mapaAbierto = !mapaAbierto)}
        style="justify-content:space-between; min-height:48px"
      >
        <span>{mapaAbierto ? 'VOLVER A LA PREGUNTA' : 'MAPA'}</span>
        <span class="marca">{sinResponder} EN BLANCO</span>
      </button>

      <div style="display:flex; gap:8px">
        <button class="icono" style="width:56px; min-height:52px; border:2px solid var(--tinta)" aria-label="Pregunta anterior" disabled={i === 0} onclick={() => (i -= 1)}>
          <Icono tipo="atras" tam={18} />
        </button>
        <button class="punteada" style="flex-grow:1" onclick={avanzar}>SALTAR Y SEGUIR</button>
        <button class="principal icono" style="width:56px; min-height:52px" aria-label="Pregunta siguiente" disabled={i + 1 >= preguntas.length} onclick={() => (i += 1)}>
          <Icono tipo="adelante" tam={18} />
        </button>
      </div>

      <button class="sutil" onclick={terminar}>Terminar y ver la nota</button>
    </div>
  {/if}
</div>
