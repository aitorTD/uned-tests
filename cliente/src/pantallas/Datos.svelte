<script>
  import { exportarTodo, restaurarCopia, resumenDatos } from '../datos/api.js';
  import { sincronizar, estadoSincronizacion } from '../datos/sincronizacion.js';
  import Icono from './Icono.svelte';

  let { ir } = $props();

  let resumen = $state(null);
  let sync = $state(null);
  let mensaje = $state(null);
  let error = $state(null);
  let trabajando = $state(false);

  async function cargar() {
    try {
      resumen = await resumenDatos();
      sync = await estadoSincronizacion();
    } catch (e) {
      error = e?.message ?? String(e);
    }
  }

  async function sincronizarAhora() {
    trabajando = true;
    error = null;
    mensaje = null;
    const r = await sincronizar();
    if (r.ok) mensaje = `Sincronizado: subidos ${r.subidos}, bajados ${r.bajados}.`;
    else error = `No se ha podido sincronizar: ${r.error}. Se reintenta solo al abrir la app.`;
    await cargar();
    trabajando = false;
  }
  $effect(() => { cargar(); });

  async function exportar() {
    trabajando = true;
    error = null;
    const datos = await exportarTodo();
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `uned-tests-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    mensaje = `Exportadas ${datos.preguntas.length} preguntas y ${datos.historial.length} respuestas.`;
    await cargar();
    trabajando = false;
  }

  async function restaurar(evento) {
    const fichero = evento.target.files?.[0];
    if (!fichero) return;
    error = null;
    mensaje = null;
    trabajando = true;
    try {
      const r = await restaurarCopia(JSON.parse(await fichero.text()));
      mensaje = `Restauradas ${r.preguntas} preguntas y ${r.eventos} respuestas. El estado del planificador se ha reconstruido desde el historial.`;
      await cargar();
    } catch (e) {
      error = e.message;
    }
    trabajando = false;
    evento.target.value = '';
  }

  const fecha = (iso) => new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
</script>

<div class="pantalla">
  <header class="cabecera">
    <button class="icono" aria-label="Volver al inicio" onclick={() => ir('inicio')}><Icono tipo="atras" /></button>
    <h1>DATOS Y COPIAS</h1>
  </header>

  <div class="cuerpo">
    {#if resumen}
      <!-- Una fecha suelta no dice nada. Lo que dice algo es cuántas respuestas
           existen solo en este teléfono. -->
      <div class="caja trama" style="margin-bottom:14px">
        <div style="display:flex; align-items:center; gap:8px; margin-bottom:8px">
          <Icono tipo="aviso" tam={14} />
          <span style="font-family:var(--pixel); font-size:14px; font-weight:600; letter-spacing:0.5px">
            {#if resumen.ultima_exportacion === null}
              NUNCA HAS HECHO UNA COPIA
            {:else}
              {resumen.dias_sin_copia} {resumen.dias_sin_copia === 1 ? 'DÍA' : 'DÍAS'} SIN COPIA
            {/if}
          </span>
        </div>
        <p style="margin:0; font-size:14px; line-height:1.5">
          {#if resumen.ultima_exportacion !== null}Última: <strong>{fecha(resumen.ultima_exportacion)}</strong>. {/if}
          <strong>{resumen.sin_respaldar}</strong>
          {resumen.sin_respaldar === 1 ? 'respuesta existe' : 'respuestas existen'} solo en este teléfono.
        </p>
      </div>

      <div class="caja" style="padding:0; margin-bottom:14px">
        <div style="padding:12px; border-bottom:2px solid var(--tinta)">
          <div class="etiqueta" style="margin-bottom:8px">QUÉ SE RECUPERA Y QUÉ NO</div>
          <div style="display:flex; align-items:flex-start; gap:10px; margin-bottom:10px">
            <span style="flex-shrink:0; width:20px; height:20px; border:2px solid var(--linea); margin-top:2px"></span>
            <div style="flex-grow:1; font-size:14px; line-height:1.45">
              <strong>{resumen.preguntas} preguntas.</strong>
              <span class="apagado">Se le vuelven a pedir al modelo en una tarde.</span>
            </div>
          </div>
          <div style="display:flex; align-items:flex-start; gap:10px">
            <span style="flex-shrink:0; width:20px; height:20px; background:var(--tinta); margin-top:2px"></span>
            <div style="flex-grow:1; font-size:14px; line-height:1.45">
              <strong>{resumen.respuestas} respuestas.</strong>
              <span class="apagado">Esto no vuelve.</span>
            </div>
          </div>
        </div>
        <div class="apagado" style="padding:10px 12px">
          Una copia que nunca has restaurado no es una copia. Prueba una en el portátil.
        </div>
      </div>
    {/if}

    {#if sync}
      <div class="caja-apagada" style="margin-bottom:14px">
        <div class="etiqueta" style="margin-bottom:8px">DÓNDE ESTÁN TUS DATOS</div>
        <div style="display:flex; align-items:center; gap:8px; font-size:14px; margin-bottom:6px">
          <span style="width:10px; height:10px; background:var(--tinta); flex-shrink:0"></span>
          <span style="flex-grow:1">Este dispositivo</span>
          <span class="etiqueta">AL DÍA</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px; font-size:14px">
          <span style="width:10px; height:10px; flex-shrink:0; {sync.pendientes > 0 ? 'border:2px solid var(--tinta)' : 'background:var(--tinta)'}"></span>
          <span style="flex-grow:1">Raspberry Pi</span>
          <span class="etiqueta">
            {#if sync.pendientes > 0}{sync.pendientes} SIN SUBIR{:else if sync.ultima}AL DÍA{:else}SIN SINCRONIZAR{/if}
          </span>
        </div>
        <p class="apagado" style="margin:8px 0 0">
          {#if sync.ultima}
            Última sincronización: {fecha(sync.ultima)}.
          {:else}
            Todavía no se ha sincronizado nunca.
          {/if}
          {#if sync.error} Último intento fallido: {sync.error}{/if}
        </p>
      </div>
    {/if}

    {#if mensaje}<div class="caja" style="margin-bottom:12px"><p style="margin:0; font-size:14px; line-height:1.5">{mensaje}</p></div>{/if}
    {#if error}<div class="caja trama" style="margin-bottom:12px"><p style="margin:0; font-size:14px; line-height:1.5">{error}</p></div>{/if}
  </div>

  <div class="controles">
    <button class="principal" onclick={sincronizarAhora} disabled={trabajando}>SINCRONIZAR AHORA</button>
    <button onclick={exportar} disabled={trabajando}>EXPORTAR TODO A JSON</button>
    <label for="copia" class="boton" style="justify-content:center; margin:0; font-size:15px; color:var(--tinta)">
      ELEGIR UNA COPIA PARA RESTAURAR…
    </label>
    <input id="copia" type="file" accept="application/json,.json" onchange={restaurar} style="position:absolute; width:1px; height:1px; opacity:0; pointer-events:none" />
    <p class="apagado" style="margin:0; text-align:center">Restaurar reemplaza todo lo que hay en este teléfono.</p>
  </div>
</div>
