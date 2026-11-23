<script>
  import Inicio from './pantallas/Inicio.svelte';
  import Importar from './pantallas/Importar.svelte';
  import TestAMedida from './pantallas/TestAMedida.svelte';
  import Sesion from './pantallas/Sesion.svelte';
  import Simulacro from './pantallas/Simulacro.svelte';
  import Resultado from './pantallas/Resultado.svelte';
  import Reportadas from './pantallas/Reportadas.svelte';
  import Datos from './pantallas/Datos.svelte';
  import { sincronizar } from './datos/sincronizacion.js';

  // Navegación explícita: en modo instalado no hay botón Atrás del navegador.
  let pantalla = $state('inicio');
  let filtros = $state(null);

  // El contador fuerza una instancia nueva en cada salto. Sin él, ir de
  // «sesión» a «sesión» para empezar otra tanda reutilizaría el componente con
  // el estado de la anterior, y verías la sesión vieja ya terminada.
  let viaje = $state(0);

  // Al abrir y al volver al inicio, nunca en mitad de una sesión: sincronizar
  // mientras respondes no aporta nada y puede dar un tirón en el móvil.
  // Si falla, se encola; la app no enseña un error que no puedes arreglar.
  //
  // Y si ha traído algo, hay que volver a pintar: sincronizar por detrás y
  // dejar la pantalla como estaba es lo mismo que no sincronizar, porque lo que
  // ves sigue siendo lo viejo.
  function sincronizarYRefrescar() {
    sincronizar().then((r) => {
      if (r?.ok && r.bajados > 0) viaje += 1;
    });
  }

  $effect(() => { sincronizarYRefrescar(); });

  function ir(destino, datos = null) {
    filtros = datos;
    pantalla = destino;
    viaje += 1;
    if (destino === 'inicio') sincronizarYRefrescar();
  }
</script>

{#key viaje}
  {#if pantalla === 'inicio'}
    <Inicio {ir} />
  {:else if pantalla === 'importar'}
    <Importar {ir} />
  {:else if pantalla === 'test-a-medida'}
    <TestAMedida {ir} />
  {:else if pantalla === 'sesion'}
    <Sesion {ir} {filtros} />
  {:else if pantalla === 'simulacro'}
    <Simulacro {ir} {filtros} />
  {:else if pantalla === 'resultado'}
    <Resultado {ir} {filtros} />
  {:else if pantalla === 'reportadas'}
    <Reportadas {ir} />
  {:else if pantalla === 'datos'}
    <Datos {ir} />
  {/if}
{/key}
