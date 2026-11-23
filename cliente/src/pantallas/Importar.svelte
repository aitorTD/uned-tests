<script>
  import { importarLote, catalogoComoTexto } from '../datos/api.js';

  let { ir } = $props();

  let texto = $state('');
  let informe = $state(null);
  let importadas = $state(0);
  let trabajando = $state(false);
  let plantilla = $state('');

  $effect(() => { catalogoComoTexto().then((t) => (plantilla = t)); });

  async function previsualizar() {
    trabajando = true;
    informe = await importarLote(texto);
    trabajando = false;
  }

  async function confirmar() {
    trabajando = true;
    const resultado = await importarLote(texto, { confirmar: true });
    importadas = resultado.importadas;
    informe = resultado;
    trabajando = false;
  }
</script>

<div class="pantalla">
  <div class="cabecera">
    <h1>Importar</h1>
    <button class="sutil" onclick={() => ir('inicio')}>Inicio</button>
  </div>

  <div class="cuerpo">
    {#if importadas > 0}
      <div class="aviso">
        Importadas <b>{importadas}</b> preguntas. Entraron todas en una sola
        transacción.
      </div>
      <button class="principal" onclick={() => ir('inicio')}>Volver al inicio</button>
    {:else}
      <p class="apagado" style="margin-top:0">
        Pega el JSON tal como salió del modelo. Las vallas de código y el texto de
        cortesía se quitan solos.
      </p>
      <textarea bind:value={texto} placeholder={'{\n  "formato": "uned-tests/importacion",\n  ...\n}'}></textarea>

      {#if informe}
        {#if informe.erroresFichero.length > 0}
          <div class="aviso malo" style="margin-top:12px">
            <b>No se importa nada.</b>
            <ul class="lista-motivos">
              {#each informe.erroresFichero as e}<li>{e}</li>{/each}
            </ul>
          </div>
        {/if}

        <div class="aviso" style="margin-top:12px">
          Entran <b>{informe.ok ? informe.aceptadas.length : 0}</b> ·
          se rechazan <b>{informe.rechazadas.length}</b> ·
          duplicadas <b>{informe.duplicadas.length}</b>

          {#if informe.crear.asignatura || informe.crear.tema}
            <p style="margin:8px 0 0">
              Se va a crear
              {#if informe.crear.asignatura}la asignatura <code>{informe.crear.asignatura.id}</code>{/if}
              {#if informe.crear.asignatura && informe.crear.tema} y {/if}
              {#if informe.crear.tema}el tema <code>{informe.crear.tema.id}</code>{/if}.
            </p>
          {/if}

          {#if informe.rechazadas.length > 0}
            <p style="margin:10px 0 0">Rechazadas, con el motivo de cada una:</p>
            <ul class="lista-motivos">
              {#each informe.rechazadas as r}<li>Pregunta {r.numero}: {r.motivo}</li>{/each}
            </ul>
          {/if}

          {#if informe.duplicadas.length > 0}
            <p style="margin:10px 0 0">Duplicadas, no entran y no rompen el lote:</p>
            <ul class="lista-motivos">
              {#each informe.duplicadas as d}<li>Pregunta {d.numero}: {d.motivo}</li>{/each}
            </ul>
          {/if}

          {#if informe.avisos.length > 0}
            <p style="margin:10px 0 0">Avisos, entran igual:</p>
            <ul class="lista-motivos">
              {#each informe.avisos as a}<li>Pregunta {a.numero}: {a.motivo}</li>{/each}
            </ul>
          {/if}
        </div>
      {/if}

      {#if plantilla}
        <details style="margin-top:12px">
          <summary class="apagado">Catálogo para pegar en el prompt</summary>
          <pre class="apagado" style="white-space:pre-wrap;font-size:13px">{plantilla}</pre>
        </details>
      {/if}
    {/if}
  </div>

  {#if importadas === 0}
    <div class="controles">
      <button onclick={previsualizar} disabled={trabajando || texto.trim() === ''}>
        Previsualizar
      </button>
      <button class="principal" onclick={confirmar} disabled={trabajando || !informe?.ok}>
        Confirmar e importar
      </button>
    </div>
  {/if}
</div>
