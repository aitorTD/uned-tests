<script>
  import { metricas, cobertura, catalogo, reanudarSimulacro, reportadas } from '../datos/api.js';
  import { estadoSincronizacion } from '../datos/sincronizacion.js';
  import Icono from './Icono.svelte';

  let { ir } = $props();

  let cifras = $state(null);
  let filas = $state([]);
  let asignaturas = $state([]);
  let simulacroAMedias = $state(false);
  let retiradas = $state(0);
  let sync = $state(null);
  let fallo = $state(null);

  // Dos números, escritos aquí para no calibrarlos tres veces a mano.
  const DIAS_DESCUIDADO = 10;
  const VISTAS_MINIMAS = 0.5;

  async function cargar() {
    try {
      await cargarTodo();
    } catch (e) {
      // Una pantalla en blanco sin explicacion es peor que un error feo.
      fallo = e?.message ?? String(e);
    }
  }

  async function cargarTodo() {
    cifras = await metricas();
    filas = await cobertura();
    const cat = await catalogo();
    asignaturas = cat.asignaturas;
    simulacroAMedias = (await reanudarSimulacro()) !== null;
    retiradas = (await reportadas()).length;
    sync = await estadoSincronizacion();
  }

  $effect(() => { cargar(); });

  const hayPreguntas = $derived(asignaturas.length > 0 && (cifras?.preguntas_totales ?? 0) > 0);

  function descuidado(f) {
    if (f.total === 0) return false;
    if (f.vistas === 0) return true;
    if (f.dias_desde !== null && f.dias_desde >= DIAS_DESCUIDADO) return true;
    return f.vistas / f.total < VISTAS_MINIMAS;
  }

  // Diez celdas siempre: la proporción se lee de un vistazo mejor que «8/21».
  const celdas = (f) => Math.round((f.vistas / Math.max(1, f.total)) * 10);
  const pct = (x) => (x === null ? '—' : `${Math.round(x * 100)}%`);

  const diasAlExamen = $derived.by(() => {
    const fechas = asignaturas.map((a) => a.fecha_examen).filter(Boolean).sort();
    if (fechas.length === 0) return null;
    const ms = Date.parse(`${fechas[0]}T00:00:00Z`) - Date.now();
    return Math.max(0, Math.ceil(ms / 86400000));
  });
</script>

<div class="pantalla">
  <header class="cabecera">
    <h1>TESTS UNED</h1>
    {#if diasAlExamen !== null}
      <span class="etiqueta">{diasAlExamen} DÍAS</span>
    {/if}
  </header>

  <div class="cuerpo">
    {#if fallo}
      <div class="caja trama" style="margin-bottom:14px">
        <strong>No se han podido leer tus datos.</strong>
        <p style="margin:6px 0 0; font-size:14px; line-height:1.5">{fallo}</p>
        <p style="margin:6px 0 0; font-size:14px; line-height:1.5">
          Si tienes otra pestaña de la app abierta, ciérrala y vuelve a entrar.
        </p>
      </div>
    {/if}

    {#if cifras}
      <div class="rejilla-2" style="margin-bottom:16px">
        <div class="caja">
          <div class="cifra-grande">{cifras.respondidas_hoy}</div>
          <div class="etiqueta" style="margin-top:4px">
            HOY{cifras.acierto_hoy === null ? '' : ` · ${pct(cifras.acierto_hoy)} ACIERTO`}
          </div>
        </div>
        <div class="caja trama">
          <div class="cifra-grande">{cifras.dias_con_sesion}</div>
          <div class="etiqueta" style="margin-top:4px">DÍAS CON SESIÓN</div>
        </div>
      </div>
    {/if}

    {#if filas.length === 0}
      <p class="apagado">
        Todavía no hay preguntas. Pega un lote generado por el modelo para empezar.
      </p>
    {:else}
      <section class="caja" style="padding:0">
        <div style="padding:10px 12px; border-bottom:2px solid var(--tinta); display:flex; align-items:baseline; justify-content:space-between">
          <span style="font-family:var(--pixel); font-size:14px; font-weight:600; letter-spacing:0.5px">COBERTURA</span>
          <span class="etiqueta">VISTAS · ACIERTO · DÍAS</span>
        </div>

        {#each filas as f (f.asignatura_id + f.tema_id)}
          <div class="fila-tema" class:descuidado={descuidado(f)}>
            <div style="flex-grow:1; min-width:0">
              <div style="font-size:14px; font-weight:600; display:flex; align-items:center; gap:6px">
                {#if descuidado(f)}
                  <Icono tipo="aviso" tam={13} etiqueta="Tema descuidado" />
                {/if}
                <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis">{f.tema_nombre}</span>
              </div>
              <div class="mini-barra" aria-label={`${f.vistas} de ${f.total} vistas`}>
                {#each Array(10) as _, i}
                  <span class:lleno={i < celdas(f)}></span>
                {/each}
              </div>
            </div>
            <div class="cifras-tema">
              <div style="font-weight:600">{pct(f.acierto_ultima_pasada)}</div>
              <div style="font-size:12px; color:var(--tinta-2)">{f.dias_desde === null ? '—' : `${f.dias_desde} d`}</div>
            </div>
          </div>
        {/each}

        <div style="padding:8px 12px; border-top:2px solid var(--tinta); display:flex; align-items:flex-start; gap:7px" class="apagado">
          <span style="flex-shrink:0; padding-top:3px"><Icono tipo="aviso" tam={11} /></span>
          <span style="flex-grow:1">Tramado = sin tocar en {DIAS_DESCUIDADO} días o más, o a medio ver.</span>
        </div>
      </section>
    {/if}
  </div>

  <nav class="controles">
    {#if simulacroAMedias}
      <button class="principal" onclick={() => ir('simulacro')}>SEGUIR EL SIMULACRO</button>
    {:else if hayPreguntas}
      <button class="principal" onclick={() => ir('sesion', { n: 10, tipo: 'repaso' })}>REPASO DE HOY</button>
    {/if}

    {#if hayPreguntas}
      <div class="rejilla-2">
        <button onclick={() => ir('test-a-medida')}>TEST A MEDIDA</button>
        <button onclick={() => ir('simulacro')}>SIMULACRO</button>
      </div>
    {/if}

    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px">
      <button class="sutil" onclick={() => ir('importar')}>IMPORTAR</button>
      {#if retiradas > 0}
        <button class="sutil" onclick={() => ir('reportadas')}>RETIRADAS · {retiradas}</button>
      {/if}
      <button class="sutil" onclick={() => ir('datos')}>DATOS</button>
    </div>

    {#if sync}
      <p class="etiqueta" style="text-align:center; margin:0">
        {#if sync.pendientes > 0}
          {sync.pendientes} SIN SUBIR · SE REINTENTA SOLO
        {:else if sync.ultima}
          SINCRONIZADO {new Date(sync.ultima).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
        {:else}
          SIN SINCRONIZAR TODAVÍA
        {/if}
      </p>
    {/if}
  </nav>
</div>
