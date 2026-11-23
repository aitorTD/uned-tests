<script>
  import { catalogo, contarPorTema } from '../datos/api.js';
  import Icono from './Icono.svelte';

  let { ir } = $props();

  let asignaturas = $state([]);
  let temas = $state([]);
  let conteos = $state(new Map());
  let asignaturaId = $state('');
  let elegidos = $state([]);
  let n = $state(10);

  const TAMANOS = [5, 10, 20, 30, 50];

  $effect(() => {
    (async () => {
      const cat = await catalogo();
      asignaturas = cat.asignaturas;
      temas = cat.temas;
      if (!asignaturaId && cat.asignaturas.length > 0) asignaturaId = cat.asignaturas[0].id;
      conteos = await contarPorTema();
    })();
  });

  const temasDe = $derived(temas.filter((t) => t.asignatura_id === asignaturaId));

  // Cuántas hay de verdad en la selección: el aviso va ANTES de empezar, no
  // cuando ya estás dentro y te faltan.
  const disponibles = $derived.by(() => {
    const ids = elegidos.length > 0 ? elegidos : temasDe.map((t) => t.id);
    return ids.reduce((suma, id) => suma + (conteos.get(`${asignaturaId}\u0000${id}`) ?? 0), 0);
  });

  function alternar(id) {
    elegidos = elegidos.includes(id) ? elegidos.filter((x) => x !== id) : [...elegidos, id];
  }
</script>

<div class="pantalla">
  <header class="cabecera">
    <button class="icono" aria-label="Volver al inicio" onclick={() => ir('inicio')}>
      <Icono tipo="atras" />
    </button>
    <h1>TEST A MEDIDA</h1>
  </header>

  <div class="cuerpo">
    <label for="asig">ASIGNATURA</label>
    <select id="asig" bind:value={asignaturaId} style="margin-bottom:18px">
      {#each asignaturas as a (a.id)}<option value={a.id}>{a.nombre}</option>{/each}
    </select>

    <div style="display:flex; align-items:baseline; justify-content:space-between; margin-bottom:8px">
      <span class="etiqueta">TEMAS · {elegidos.length === 0 ? 'TODOS' : `${elegidos.length} DE ${temasDe.length}`}</span>
      <button class="sutil" onclick={() => (elegidos = [])} disabled={elegidos.length === 0}>TODOS</button>
    </div>

    <div style="display:flex; flex-direction:column; gap:8px">
      {#each temasDe as t (t.id)}
        {@const marcado = elegidos.includes(t.id)}
        <button
          class="opcion"
          class:correcta={marcado}
          style="min-height:52px"
          aria-pressed={marcado}
          onclick={() => alternar(t.id)}
        >
          <span style="flex-shrink:0; width:18px; height:18px; border:2px solid currentColor; display:grid; place-items:center">
            {#if marcado}<span style="width:8px; height:8px; background:currentColor"></span>{/if}
          </span>
          <span class="texto">{t.nombre}</span>
          <span class="marca">{conteos.get(`${asignaturaId}\u0000${t.id}`) ?? 0}</span>
        </button>
      {/each}
    </div>

    <div class="etiqueta" style="margin:20px 0 8px">CUÁNTAS PREGUNTAS</div>
    <div style="display:grid; grid-template-columns:repeat(5, minmax(0,1fr)); gap:6px">
      {#each TAMANOS as t}
        <button
          class:principal={n === t}
          style="min-height:52px; padding:0; font-size:16px"
          aria-pressed={n === t}
          onclick={() => (n = t)}
        >{t}</button>
      {/each}
    </div>
  </div>

  <div class="controles">
    <p class="apagado" style="margin:0">
      {#if disponibles === 0}
        No hay preguntas en esa selección.
      {:else if disponibles < n}
        Solo hay {disponibles} en la selección. Te las doy todas; no te quito ninguna en silencio.
      {:else}
        {disponibles} en la selección. Empezarás por las que fallaste y las que no has visto nunca.
      {/if}
    </p>
    <button
      class="principal"
      disabled={disponibles === 0}
      onclick={() => ir('sesion', { asignatura_id: asignaturaId, temas: elegidos, n, tipo: 'a_medida' })}
    >EMPEZAR · {Math.min(n, disponibles)} PREGUNTAS</button>
  </div>
</div>
