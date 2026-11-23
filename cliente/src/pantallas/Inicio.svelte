<script>
  import { metricas, cobertura, catalogo, reanudarSimulacro, reportadas } from '../datos/api.js';

  let { ir } = $props();

  let cifras = $state(null);
  let filas = $state([]);
  let hayPreguntas = $state(false);
  let asignaturas = $state([]);
  let simulacroAMedias = $state(false);
  let retiradas = $state(0);

  const DIAS_EN_ROJO = 10;
  const VISTAS_MINIMAS = 0.5;

  async function cargar() {
    cifras = await metricas();
    filas = await cobertura();
    const cat = await catalogo();
    asignaturas = cat.asignaturas;
    hayPreguntas = asignaturas.length > 0 && cifras.preguntas_totales > 0;
    simulacroAMedias = (await reanudarSimulacro()) !== null;
    retiradas = (await reportadas()).length;
  }

  $effect(() => { cargar(); });

  // Un tema está en rojo si lleva demasiados días sin tocarse O si tiene
  // muchas preguntas sin ver. Nunca un porcentaje único: subiría mientras
  // aprendes menos.
  function enRojo(f) {
    if (f.vistas === 0) return true;
    if (f.dias_desde !== null && f.dias_desde >= DIAS_EN_ROJO) return true;
    return f.vistas / f.total < VISTAS_MINIMAS;
  }

  const pct = (x) => (x === null ? '—' : `${Math.round(x * 100)} %`);
</script>

<div class="pantalla">
  <div class="cabecera"><h1>Tests UNED</h1></div>

  <div class="cuerpo">
    {#if cifras}
      <div class="cifras">
        <div class="cifra">
          <b>{cifras.respondidas_hoy}</b>
          <span>respondidas hoy{cifras.acierto_hoy === null ? '' : ` · ${pct(cifras.acierto_hoy)} de acierto`}</span>
        </div>
        <div class="cifra">
          <b>{cifras.dias_con_sesion}</b>
          <span>días con sesión</span>
        </div>
      </div>
    {/if}

    {#if filas.length === 0}
      <p class="apagado">
        Todavía no hay preguntas. Pega un lote generado por el modelo para empezar.
      </p>
    {:else}
      <h2 style="font-size:16px;margin:0 0 8px">Cobertura del programa</h2>
      <p class="apagado" style="margin:0 0 10px">
        El examen muestrea el programa, no tu banco de preguntas. Las tres columnas
        se leen juntas: «visto» no es «sabido».
      </p>
      <table>
        <thead>
          <tr><th>Tema</th><th>Vistas</th><th>Acierto</th><th>Días</th></tr>
        </thead>
        <tbody>
          {#each filas as f (f.asignatura_id + f.tema_id)}
            <tr class={enRojo(f) ? 'rojo' : ''}>
              <td>{f.tema_nombre}</td>
              <td>{f.vistas}/{f.total}</td>
              <td>{pct(f.acierto_ultima_pasada)}</td>
              <td>{f.dias_desde === null ? '—' : f.dias_desde}</td>
            </tr>
          {/each}
        </tbody>
      </table>
    {/if}
  </div>

  <div class="controles">
    {#if simulacroAMedias}
      <button class="principal" onclick={() => ir('simulacro')}>
        Seguir el simulacro a medias
      </button>
    {:else if hayPreguntas}
      <button class="principal" onclick={() => ir('sesion', { n: 10, tipo: 'repaso' })}>
        Repaso de hoy
      </button>
    {/if}

    {#if hayPreguntas}
      <button onclick={() => ir('test-a-medida')}>Test a medida</button>
      {#each asignaturas as a (a.id)}
        <button onclick={() => ir('simulacro', { asignatura_id: a.id, n: 20 })}>
          Simulacro · {a.nombre}
          <span class="apagado">
            {a.duracion_examen_min ? ` · ${a.duracion_examen_min} min` : ''}
          </span>
        </button>
      {/each}
    {/if}

    <button onclick={() => ir('importar')}>Importar un lote</button>
    {#if retiradas > 0}
      <button onclick={() => ir('reportadas')}>Retiradas · {retiradas}</button>
    {/if}
    <button onclick={() => ir('datos')}>Datos y copias</button>
    {#if cifras}
      <p class="apagado" style="text-align:center;margin:4px 0 0">
        {cifras.ultima_exportacion
          ? `Última copia: ${new Date(cifras.ultima_exportacion).toLocaleString('es-ES')}`
          : 'Todavía no has hecho ninguna copia.'}
      </p>
    {/if}
  </div>
</div>
