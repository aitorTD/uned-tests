<script>
  import { exportarTodo, restaurarCopia, metricas } from '../datos/api.js';

  let { ir } = $props();

  let ultima = $state(null);
  let mensaje = $state(null);
  let error = $state(null);
  let trabajando = $state(false);

  $effect(() => { metricas().then((m) => (ultima = m.ultima_exportacion)); });

  async function exportar() {
    trabajando = true;
    const datos = await exportarTodo();
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `uned-tests-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    ultima = datos.exportado_en;
    mensaje = `Exportadas ${datos.preguntas.length} preguntas y ${datos.historial.length} eventos.`;
    trabajando = false;
  }

  async function restaurar(evento) {
    const fichero = evento.target.files?.[0];
    if (!fichero) return;
    error = null;
    mensaje = null;
    trabajando = true;
    try {
      const datos = JSON.parse(await fichero.text());
      const r = await restaurarCopia(datos);
      mensaje = `Restauradas ${r.preguntas} preguntas y ${r.eventos} eventos. El estado del planificador se ha reconstruido desde el historial (${r.estados} preguntas).`;
    } catch (e) {
      error = e.message;
    }
    trabajando = false;
    evento.target.value = '';
  }
</script>

<div class="pantalla">
  <div class="cabecera">
    <h1>Datos</h1>
    <button class="sutil" onclick={() => ir('inicio')}>Inicio</button>
  </div>

  <div class="cuerpo">
    <p class="apagado" style="margin-top:0">
      Las preguntas se le vuelven a pedir al modelo en una tarde. Dos meses de
      repasos no. El historial es lo único que no se puede regenerar.
    </p>

    <div class="aviso">
      {ultima
        ? `Última copia: ${new Date(ultima).toLocaleString('es-ES')}`
        : 'Todavía no has hecho ninguna copia.'}
      <p class="apagado" style="margin:6px 0 0">
        Una copia que nunca se ha restaurado no es una copia. Restaura una en el
        PC y comprueba que las respuestas están.
      </p>
    </div>

    {#if mensaje}<div class="aviso">{mensaje}</div>{/if}
    {#if error}<div class="aviso malo">{error}</div>{/if}
  </div>

  <div class="controles">
    <button class="principal" onclick={exportar} disabled={trabajando}>
      Exportar todo a JSON
    </button>
    <label class="boton-fichero">
      Restaurar una copia
      <input type="file" accept="application/json,.json" onchange={restaurar} />
    </label>
    <p class="apagado" style="text-align:center;margin:0">
      Restaurar reemplaza la base local entera.
    </p>
  </div>
</div>

<style>
  .boton-fichero {
    display: block;
    text-align: center;
    background: var(--fondo-alto);
    border: 1px solid var(--borde);
    border-radius: var(--radio);
    padding: 15px 16px;
    min-height: 52px;
    cursor: pointer;
    font-size: 17px;
  }
  .boton-fichero input { display: none; }
</style>
