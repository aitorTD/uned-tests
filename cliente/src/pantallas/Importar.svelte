<script>
  import { importarLote, catalogoComoTexto } from '../datos/api.js';
  import Icono from './Icono.svelte';

  let { ir } = $props();

  let texto = $state('');
  let informe = $state(null);
  let importadas = $state(0);
  let trabajando = $state(false);
  let plantilla = $state('');
  let fallo = $state(null);

  $effect(() => { catalogoComoTexto().then((t) => (plantilla = t)); });

  // La reserva entra pero las sesiones normales no la muestran nunca. Sin
  // decirlo aquí, importas 25 y luego ves 21 sin saber por qué.
  const enReserva = $derived(informe?.aceptadas?.filter((p) => p.reserva).length ?? 0);
  const enRevision = $derived(informe?.aceptadas?.filter((p) => p.revisar).length ?? 0);
  const visibles = $derived((informe?.aceptadas?.length ?? 0) - enReserva - enRevision);

  // Sin este try/catch, un error dejaba la pantalla bloqueada con todos los
  // botones deshabilitados y sin decir por qué: `trabajando` se quedaba en true
  // para siempre. Es el mismo fallo silencioso de antes, en otro sitio.
  async function previsualizar() {
    trabajando = true;
    fallo = null;
    try {
      informe = await importarLote(texto);
    } catch (e) {
      fallo = e?.message ?? String(e);
    }
    trabajando = false;
  }

  async function confirmar() {
    trabajando = true;
    fallo = null;
    try {
      const r = await importarLote(texto, { confirmar: true });
      importadas = r.importadas;
      informe = r;
    } catch (e) {
      fallo = e?.message ?? String(e);
    }
    trabajando = false;
  }
</script>

<div class="pantalla">
  <header class="cabecera">
    <button class="icono" aria-label="Volver al inicio" onclick={() => ir('inicio')}><Icono tipo="atras" /></button>
    <h1>{informe && importadas === 0 ? 'PREVISUALIZACIÓN' : 'IMPORTAR'}</h1>
  </header>

  <div class="cuerpo">
    {#if fallo}
      <div class="caja trama" style="margin-bottom:12px">
        <strong>No se ha podido leer el lote.</strong>
        <p style="margin:6px 0 0; font-size:14px; line-height:1.5">{fallo}</p>
      </div>
    {/if}

    {#if importadas > 0}
      <div class="caja invertido" style="margin-bottom:14px">
        <div style="display:flex; align-items:baseline; gap:10px">
          <span class="cifra-grande">{importadas}</span>
          <span style="font-size:15px; line-height:1.4">importadas en una sola transacción.</span>
        </div>
      </div>
      {#if enReserva > 0 || enRevision > 0}
        <p class="apagado" style="margin:0">
          {#if enReserva > 0}{enReserva} van a reserva: solo salen en simulacros.{/if}
          {#if enRevision > 0} {enRevision} quedan marcadas para revisión, en «Retiradas».{/if}
          En sesiones normales verás {visibles}.
        </p>
      {/if}

    {:else if informe}
      <div class="rejilla-3" style="margin-bottom:12px">
        <div class="caja">
          <div class="cifra-grande" style="font-size:30px">{informe.ok ? informe.aceptadas.length : 0}</div>
          <div class="etiqueta" style="margin-top:3px">ENTRAN</div>
        </div>
        <div class="caja-apagada">
          <div class="cifra-grande" style="font-size:30px; color:var(--tinta-2)">{informe.rechazadas.length}</div>
          <div class="etiqueta" style="margin-top:3px">RECHAZADAS</div>
        </div>
        <div class="caja-apagada">
          <div class="cifra-grande" style="font-size:30px; color:var(--tinta-2)">{informe.duplicadas.length}</div>
          <div class="etiqueta" style="margin-top:3px">DUPLICADAS</div>
        </div>
      </div>

      {#if informe.ok}
        <div class="caja invertido" style="margin-bottom:12px">
          <div class="etiqueta" style="margin-bottom:6px">EN SESIONES NORMALES VERÁS</div>
          <div style="display:flex; align-items:baseline; gap:10px">
            <span class="cifra-grande" style="font-size:42px">{visibles}</span>
            <span style="font-size:14px; line-height:1.4">
              {#if enReserva > 0}{enReserva} van a <strong>reserva</strong>: solo salen en simulacros.{/if}
              {#if enRevision > 0} {enRevision} quedan para revisar.{/if}
              {#if enReserva === 0 && enRevision === 0}Todas las que entran.{/if}
            </span>
          </div>
        </div>
      {/if}

      {#if informe.erroresFichero.length > 0}
        <div class="caja trama" style="margin-bottom:12px">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:6px">
            <Icono tipo="aviso" tam={14} />
            <strong style="font-family:var(--pixel); font-size:13px; letter-spacing:0.5px">NO SE IMPORTA NADA</strong>
          </div>
          <ul style="margin:0; padding-left:18px; font-size:14px; line-height:1.5">
            {#each informe.erroresFichero as e}<li>{e}</li>{/each}
          </ul>
        </div>
      {/if}

      {#if informe.crear.asignatura || informe.crear.tema}
        <div class="caja trama" style="margin-bottom:12px">
          <div class="etiqueta" style="color:var(--tinta); margin-bottom:4px">SE VAN A CREAR</div>
          <p style="margin:0; font-size:14px; line-height:1.5">
            {#if informe.crear.asignatura}La asignatura <code style="font-family:var(--pixel)">{informe.crear.asignatura.id}</code>{/if}{#if informe.crear.asignatura && informe.crear.tema} y {/if}{#if informe.crear.tema}el tema <code style="font-family:var(--pixel)">{informe.crear.tema.id}</code>{/if}.
          </p>
        </div>

        {#if informe.crear.asignatura && informe.cabecera}
          <div class="caja-apagada" style="margin-bottom:12px">
            <div class="etiqueta" style="margin-bottom:6px">SOLO SE LEEN AHORA, AL CREARLA</div>
            <div style="font-size:14px; line-height:1.7">
              <div style="display:flex; justify-content:space-between"><span class="apagado">Examen</span><strong>{informe.cabecera.asignatura.fecha_examen}</strong></div>
              {#if informe.cabecera.asignatura.duracion_examen_min}
                <div style="display:flex; justify-content:space-between"><span class="apagado">Duración</span><strong>{informe.cabecera.asignatura.duracion_examen_min} min</strong></div>
              {/if}
              <div style="display:flex; justify-content:space-between">
                <span class="apagado">Penalización</span>
                <strong>
                  {#if informe.cabecera.asignatura.calificacion?.tipo === 'fraccion_errores'}fallos ÷ {informe.cabecera.asignatura.calificacion.divisor}{:else}ninguna{/if}
                </strong>
              </div>
            </div>
            <p class="apagado" style="margin:8px 0 0">Cambiarlo en lotes posteriores no hará nada. Revísalo ahora.</p>
          </div>
        {/if}
      {/if}

      {#if informe.rechazadas.length > 0}
        <div class="caja-apagada" style="margin-bottom:12px">
          <div class="etiqueta" style="margin-bottom:6px">RECHAZADAS, CON SU MOTIVO</div>
          <ul style="margin:0; padding-left:18px; font-size:13px; line-height:1.5; color:var(--tinta-2)">
            {#each informe.rechazadas as r}<li>Pregunta {r.numero}: {r.motivo}</li>{/each}
          </ul>
        </div>
      {/if}

      {#if informe.duplicadas.length > 0}
        <div class="caja-apagada" style="margin-bottom:12px">
          <div class="etiqueta" style="margin-bottom:6px">DUPLICADAS · NO ENTRAN, NO ROMPEN EL LOTE</div>
          <ul style="margin:0; padding-left:18px; font-size:13px; line-height:1.5; color:var(--tinta-2)">
            {#each informe.duplicadas as d}<li>Pregunta {d.numero}: {d.motivo}</li>{/each}
          </ul>
        </div>
      {/if}

      {#if informe.avisos.length > 0}
        <div class="caja-apagada">
          <div class="etiqueta" style="margin-bottom:6px">AVISOS · ENTRAN IGUAL</div>
          <ul style="margin:0; padding-left:18px; font-size:13px; line-height:1.5; color:var(--tinta-2)">
            {#each informe.avisos as a}<li>Pregunta {a.numero}: {a.motivo}</li>{/each}
          </ul>
        </div>
      {/if}

    {:else}
      <p class="apagado" style="margin:0 0 10px">
        Pega el JSON tal como salió del modelo. Las vallas de código y el texto de
        cortesía se quitan solos.
      </p>
      <label for="lote" class="sr-only" style="position:absolute; left:-9999px">Lote en JSON</label>
      <textarea id="lote" bind:value={texto} placeholder={'{\n  "formato": "uned-tests/importacion",\n  ...\n}'}></textarea>

      {#if plantilla}
        <details style="margin-top:12px">
          <summary class="etiqueta" style="min-height:44px; display:flex; align-items:center; cursor:pointer">CATÁLOGO PARA PEGAR EN EL PROMPT</summary>
          <pre class="apagado" style="white-space:pre-wrap; font-family:var(--pixel); font-size:13px; margin:4px 0 0">{plantilla}</pre>
        </details>
      {/if}
    {/if}
  </div>

  <div class="controles">
    {#if importadas > 0}
      <button class="principal" onclick={() => ir('inicio')}>VOLVER AL INICIO</button>
    {:else if informe}
      <button class="principal" onclick={confirmar} disabled={trabajando || !informe.ok}>
        {informe.ok ? `CONFIRMAR · ENTRAN ${informe.aceptadas.length}` : 'NO SE PUEDE IMPORTAR'}
      </button>
      <button class="secundaria" onclick={() => (informe = null)}>VOLVER AL TEXTO</button>
    {:else}
      <button class="principal" onclick={previsualizar} disabled={trabajando || texto.trim() === ''}>PREVISUALIZAR</button>
    {/if}
  </div>
</div>
