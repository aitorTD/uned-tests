<script>
  import { catalogo } from '../datos/api.js';

  let { ir } = $props();

  let asignaturas = $state([]);
  let temas = $state([]);
  let asignaturaId = $state('');
  let elegidos = $state([]);
  let n = $state(10);

  $effect(() => {
    catalogo().then(({ asignaturas: a, temas: t }) => {
      asignaturas = a;
      temas = t;
      if (!asignaturaId && a.length > 0) asignaturaId = a[0].id;
    });
  });

  const temasDe = $derived(temas.filter((t) => t.asignatura_id === asignaturaId));

  function alternar(id) {
    elegidos = elegidos.includes(id) ? elegidos.filter((x) => x !== id) : [...elegidos, id];
  }
</script>

<div class="pantalla">
  <div class="cabecera">
    <h1>Test a medida</h1>
    <button class="sutil" onclick={() => ir('inicio')}>Inicio</button>
  </div>

  <div class="cuerpo">
    <label class="apagado" for="asig">Asignatura</label>
    <select id="asig" bind:value={asignaturaId} style="margin:6px 0 16px">
      {#each asignaturas as a}<option value={a.id}>{a.nombre}</option>{/each}
    </select>

    <p class="apagado" style="margin:0 0 6px">
      Temas · {elegidos.length === 0 ? 'todos' : `${elegidos.length} elegidos`}
    </p>
    <div style="display:grid;gap:8px">
      {#each temasDe as t (t.id)}
        <button
          onclick={() => alternar(t.id)}
          style={elegidos.includes(t.id) ? 'border-color:var(--acento)' : ''}
        >{t.nombre}</button>
      {/each}
    </div>

    <label class="apagado" for="n" style="display:block;margin:16px 0 6px">
      Cuántas preguntas: {n}
    </label>
    <input id="n" type="range" min="5" max="50" step="5" bind:value={n} />
  </div>

  <div class="controles">
    <button
      class="principal"
      onclick={() => ir('sesion', { asignatura_id: asignaturaId, temas: elegidos, n, tipo: 'a_medida' })}
    >Empezar</button>
  </div>
</div>
