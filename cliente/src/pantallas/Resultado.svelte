<script>
  import { resultadoDe } from '../datos/api.js';

  let { ir, filtros } = $props();

  let r = $state(null);

  $effect(() => { resultadoDe(filtros.sesion_id).then((x) => (r = x)); });

  const regla = $derived(r?.asignatura?.calificacion ?? null);

  const formula = $derived.by(() => {
    if (!r || regla?.tipo === 'otra' || !regla) return null;
    if (regla.tipo === 'fraccion_errores') return `(${r.aciertos} − ${r.fallos}/${regla.divisor}) ÷ ${r.total} × 10`;
    return `${r.aciertos} ÷ ${r.total} × 10`;
  });

  // Lo que te habrían costado los blancos si los hubieras arriesgado y fallado.
  // Es la cifra que convierte «3 blancos» en una decisión, no en un dato.
  const siHubieraArriesgado = $derived.by(() => {
    if (!r || r.blancos === 0 || regla?.tipo !== 'fraccion_errores') return null;
    const bruto = ((r.aciertos - (r.fallos + r.blancos) / regla.divisor) / r.total) * 10;
    return Math.max(0, bruto);
  });

  const minutos = $derived.by(() => {
    if (!r?.sesion?.iniciada_en || !r?.sesion?.terminada_en) return null;
    return Math.round((Date.parse(r.sesion.terminada_en) - Date.parse(r.sesion.iniciada_en)) / 60000);
  });
</script>

<div class="pantalla">
  <header class="cabecera">
    <h1>RESULTADO</h1>
    {#if minutos !== null && r?.sesion?.duracion_limite_min}
      <span class="etiqueta">{minutos} DE {r.sesion.duracion_limite_min} MIN</span>
    {/if}
  </header>

  <div class="cuerpo">
    {#if !r}
      <p class="apagado">Calculando…</p>
    {:else}
      {#if r.nota === null}
        <div class="caja trama" style="margin-bottom:14px">
          <p style="margin:0; line-height:1.5">
            Esta asignatura no tiene fórmula de nota calculable{r.descripcion ? ` (${r.descripcion})` : ''}.
            Te doy los recuentos.
          </p>
        </div>
      {:else}
        <div class="invertido" style="padding:18px 16px; margin-bottom:14px; display:flex; align-items:flex-end; justify-content:space-between; gap:12px">
          <div>
            <div style="font-family:var(--pixel); font-size:64px; font-weight:700; line-height:0.95; font-variant-numeric:tabular-nums">
              {r.nota.toFixed(2).replace('.', ',')}
            </div>
            <div class="etiqueta" style="margin-top:6px">SOBRE 10 · {r.asignatura.nombre}</div>
          </div>
          <div style="font-family:var(--pixel); font-size:13px; letter-spacing:1px; border:2px solid var(--papel); padding:5px 8px; flex-shrink:0">
            {r.nota >= 5 ? 'APRUEBAS' : 'SUSPENDES'}
          </div>
        </div>
      {/if}

      <div class="rejilla-3" style="margin-bottom:14px">
        <div class="caja">
          <div class="cifra-grande" style="font-size:30px">{r.aciertos}</div>
          <div class="etiqueta" style="margin-top:3px">ACIERTOS</div>
        </div>
        <div class="caja trama">
          <div class="cifra-grande" style="font-size:30px">{r.fallos}</div>
          <div class="etiqueta" style="margin-top:3px">FALLOS</div>
        </div>
        <div style="border:2px dashed var(--tinta-2); padding:12px">
          <div class="cifra-grande" style="font-size:30px; color:var(--tinta-2)">{r.blancos}</div>
          <div class="etiqueta" style="margin-top:3px">BLANCOS</div>
        </div>
      </div>

      {#if formula}
        <div class="caja" style="margin-bottom:14px">
          <div class="etiqueta" style="margin-bottom:8px">CÓMO SALE ESA NOTA</div>
          <p style="margin:0; font-family:var(--pixel); font-size:15px; line-height:1.5">{formula}</p>
          {#if siHubieraArriesgado !== null}
            <p class="apagado" style="margin:8px 0 0">
              Los {r.blancos} blancos no restan. Si los hubieras arriesgado y fallado,
              la nota sería <strong style="color:var(--tinta)">{siHubieraArriesgado.toFixed(2).replace('.', ',')}</strong>.
            </p>
          {/if}
        </div>
      {/if}

      <div style="border-top:2px solid var(--tinta); padding-top:12px">
        <div class="etiqueta" style="line-height:1.6">
          ESTE SIMULACRO NO MUEVE LA PLANIFICACIÓN.<br>
          RESPONDER {r.total} DE GOLPE INFLARÍA LOS INTERVALOS.
        </div>
      </div>
    {/if}
  </div>

  <div class="controles">
    <button class="principal" onclick={() => ir('inicio')}>VOLVER AL INICIO</button>
  </div>
</div>
