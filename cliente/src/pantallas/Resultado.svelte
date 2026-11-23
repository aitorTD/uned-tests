<script>
  import { resultadoDe } from '../datos/api.js';

  let { ir, filtros } = $props();

  let r = $state(null);

  $effect(() => { resultadoDe(filtros.sesion_id).then((x) => (r = x)); });

  const regla = $derived(
    r?.asignatura?.calificacion?.tipo === 'fraccion_errores'
      ? `(aciertos − fallos/${r.asignatura.calificacion.divisor}) / total × 10`
      : r?.asignatura?.calificacion?.tipo === 'sin_penalizacion'
        ? 'aciertos / total × 10'
        : null
  );
</script>

<div class="pantalla">
  <div class="cabecera"><h1>Resultado</h1></div>

  <div class="cuerpo">
    {#if !r}
      <p class="apagado">Calculando…</p>
    {:else}
      {#if r.nota === null}
        <div class="aviso">
          Esta asignatura no tiene fórmula de nota calculable
          {#if r.descripcion}({r.descripcion}){/if}. Te doy los recuentos.
        </div>
      {:else}
        <div class="cifra" style="text-align:center;margin-bottom:16px">
          <b style="font-size:52px">{r.nota.toFixed(2)}</b>
          <span>sobre 10 · {r.asignatura.nombre}</span>
        </div>
      {/if}

      <table>
        <tbody>
          <tr><td>Aciertos</td><td>{r.aciertos}</td></tr>
          <tr><td>Fallos</td><td>{r.fallos}</td></tr>
          <tr><td>Blancos</td><td>{r.blancos}</td></tr>
          <tr><td><b>Total</b></td><td><b>{r.total}</b></td></tr>
        </tbody>
      </table>

      {#if regla}
        <p class="apagado" style="margin-top:14px">Fórmula de la asignatura: {regla}</p>
      {/if}

      <p class="apagado">
        Los blancos van aparte a propósito: te dicen si tu problema es que no
        sabes o que no te arriesgas.
      </p>
      <p class="apagado">
        Este simulacro queda en el registro pero <b>no mueve la planificación</b>:
        responder de golpe preguntas que no habías tocado hoy inflaría los
        intervalos sin aprendizaje proporcional.
      </p>
    {/if}
  </div>

  <div class="controles">
    <button class="principal" onclick={() => ir('inicio')}>Volver al inicio</button>
  </div>
</div>
